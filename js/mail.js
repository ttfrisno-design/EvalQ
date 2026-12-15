/* global google */
// Envoi d'e-mails avec pièces jointes.
// 1) Automatique via Gmail (compte Google de l'utilisateur, autorisation « envoyer des e-mails » uniquement).
// 2) Sinon : partage du fichier (tablette / téléphone) ou téléchargement + e-mail préparé (ordinateur).
import { clientId, loadGIS, getStatus } from './sync.js';
import { shareOrDownload } from './util.js';

const SCOPE = 'https://www.googleapis.com/auth/gmail.send';
const TOKEN_KEY = 'evalq.gmail';
const MODE_KEY = 'evalq.mailmode';

let tok = (() => {
  try {
    return JSON.parse(localStorage.getItem(TOKEN_KEY) || '{}');
  } catch {
    return {};
  }
})();
const hasToken = () => !!tok.access && Date.now() < tok.exp;

/** Mode d'envoi choisi sur cet appareil : 'gmail' (automatique) ou 'manual'. */
export const mailMode = () => localStorage.getItem(MODE_KEY) || (clientId() ? 'gmail' : 'manual');
export const setMailMode = (m) => localStorage.setItem(MODE_KEY, m);

/**
 * Demande l'autorisation d'envoyer des e-mails (fenêtre Google).
 * À appeler directement depuis un appui de l'utilisateur, avant toute autre attente.
 */
function authorize() {
  if (hasToken()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const start = () => {
      const client = google.accounts.oauth2.initTokenClient({
        client_id: clientId(),
        scope: SCOPE,
        hint: getStatus().email || undefined,
        callback: (r) => {
          if (r.error) return reject(new Error(r.error_description || r.error));
          if (google.accounts.oauth2.hasGrantedAllScopes && !google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) {
            return reject(new Error('Autorisation d’envoi d’e-mails non accordée.'));
          }
          tok = { access: r.access_token, exp: Date.now() + (Number(r.expires_in) - 60) * 1000 };
          localStorage.setItem(TOKEN_KEY, JSON.stringify(tok));
          resolve();
        },
        error_callback: (e) => reject(new Error(e?.type === 'popup_closed' ? 'Fenêtre Google fermée' : e?.message || e?.type || 'Connexion Google impossible')),
      });
      client.requestAccessToken({ prompt: '' });
    };
    if (window.google?.accounts?.oauth2) start();
    else loadGIS().then(start, reject);
  });
}

const b64 = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const b64utf8 = (str) => b64(new TextEncoder().encode(str));
const wrap = (s) => s.replace(/.{1,76}/g, '$&\r\n');
const encHeader = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64utf8(s)}?=`);

async function buildMime({ to, cc, subject, text, attachments }) {
  const boundary = 'evalq_' + Math.random().toString(36).slice(2);
  let m =
    `To: ${to.join(', ')}\r\n` +
    (cc?.length ? `Cc: ${cc.join(', ')}\r\n` : '') +
    `Subject: ${encHeader(subject)}\r\nMIME-Version: 1.0\r\n` +
    `Content-Type: multipart/mixed; boundary="${boundary}"\r\n\r\n` +
    `--${boundary}\r\nContent-Type: text/plain; charset="UTF-8"\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrap(b64utf8(text))}`;
  for (const a of attachments) {
    const bytes = new Uint8Array(await a.blob.arrayBuffer());
    m +=
      `--${boundary}\r\nContent-Type: ${a.type || a.blob.type || 'application/octet-stream'}; name="${encHeader(a.filename)}"\r\n` +
      `Content-Disposition: attachment; filename="${encHeader(a.filename)}"\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrap(b64(bytes))}`;
  }
  return m + `--${boundary}--`;
}

async function sendGmail(mail) {
  const raw = btoa(await buildMime(mail)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tok.access}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw }),
  });
  if (r.ok) return;
  let msg = '';
  try {
    const j = await r.json();
    msg = j.error?.message || '';
    if (/has not been used|disabled|accessNotConfigured/i.test(msg + JSON.stringify(j.error?.errors || ''))) {
      msg = 'L’API Gmail n’est pas activée dans votre projet Google Cloud (API et services → Bibliothèque → Gmail API → Activer).';
    }
  } catch {
    /* ignoré */
  }
  if (r.status === 401) {
    tok = {};
    localStorage.removeItem(TOKEN_KEY);
  }
  throw new Error(msg || `Envoi Gmail impossible (erreur ${r.status})`);
}

/**
 * Envoie un e-mail. `make()` produit les pièces jointes (appelé après l'autorisation Google,
 * pour que la fenêtre Google s'ouvre bien suite à l'appui de l'utilisateur).
 * Renvoie { sent: true, method } ou { sent: false } si l'utilisateur a abandonné.
 */
export async function sendMail({ to, cc = [], subject, text, make }) {
  to = to.filter(Boolean);
  if (!to.length) throw new Error('Aucun destinataire : renseignez l’adresse e-mail dans Réglages → Établissement.');
  if (mailMode() === 'gmail' && clientId()) {
    let authErr = null;
    try {
      await authorize();
    } catch (e) {
      authErr = e;
    }
    if (!authErr) {
      const attachments = await make();
      await sendGmail({ to, cc, subject, text, attachments });
      return { sent: true, method: 'gmail' };
    }
    if (!confirm(`Envoi automatique par Gmail impossible :\n${authErr.message}\n\nEnvoyer avec votre application de messagerie à la place ?`)) {
      return { sent: false };
    }
  }
  const attachments = await make();
  const files = attachments.map((a) => new File([a.blob], a.filename, { type: a.type || a.blob.type }));
  if (navigator.canShare?.({ files }) && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ files, title: subject, text: `À : ${to.join(', ')}\n\n${text}` });
      return { sent: true, method: 'share' };
    } catch (e) {
      if (e.name === 'AbortError') return { sent: false };
    }
  }
  for (const a of attachments) await shareOrDownload(a.blob, a.filename, a.type || a.blob.type);
  const names = attachments.map((a) => a.filename).join(', ');
  window.location.href =
    `mailto:${to.map(encodeURIComponent).join(',')}?` +
    (cc.length ? `cc=${cc.map(encodeURIComponent).join(',')}&` : '') +
    `subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${text}\n\n(Pièce(s) jointe(s) à ajouter : ${names})`)}`;
  return confirm(`Le document a été téléchargé et un e-mail préparé.\nJoignez « ${names} » puis envoyez.\n\nMarquer comme envoyé ?`)
    ? { sent: true, method: 'mailto' }
    : { sent: false };
}

// Liaison avec l'Atelier câblage : identifiants des élèves et import des notes.
// Le serveur est un script Google (Apps Script) du Drive du professeur.
import { state, save, uid, todayISO, studentsOf, studentById, classById, sortedCompetences, evalById, normTitle } from './store.js';
import { esc, $, $$, toast } from './util.js';

const CFG_KEY = 'evalq.atelier';
const cfg = () => {
  try {
    return JSON.parse(localStorage.getItem(CFG_KEY) || '{}');
  } catch {
    return {};
  }
};
const setCfg = (c) => localStorage.setItem(CFG_KEY, JSON.stringify(c));
let roster = null; // [{evalqId, classe, nom, prenom, identifiant, compte}]
let notes = null; // notes reçues
let busy = false;

async function call(action, data = {}) {
  const c = cfg();
  if (!c.url || !c.key) throw new Error('Renseignez l’adresse du script et la clé professeur.');
  let r;
  try {
    r = await fetch(c.url, { method: 'POST', body: JSON.stringify({ action, key: c.key, ...data }) });
  } catch {
    throw new Error('Serveur de notes injoignable (connexion internet ?).');
  }
  const j = await r.json().catch(() => ({ ok: false, error: 'Réponse illisible du serveur.' }));
  if (!j.ok) throw new Error(j.error || 'Erreur du serveur.');
  return j;
}

/** Note sur 20 → note de critère sur 10 (au demi-point). */
const to10 = (n) => Math.round(n) / 2;
const fmtN = (v) => String(v).replace('.', ',');
const dateFR = (iso) => {
  const d = new Date(iso);
  return isNaN(d) ? '' : d.toLocaleDateString('fr-FR') + ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
};

export function atelierSectionHTML() {
  const c = cfg();
  return `<section class="card stack" id="atelierCard">
    <h2>Atelier câblage</h2>
    <p class="muted small">Les élèves se connectent à l’Atelier câblage avec un <b>identifiant unique</b> créé ici, puis choisissent leur mot de passe.
      Quand ils demandent la correction, l’exercice est terminé et la note (sur 20) arrive ici : importez-la dans une évaluation (convertie sur 10).</p>
    <label class="field"><span>Adresse du script Google (…/exec)</span>
      <input id="at-url" value="${esc(c.url || '')}" placeholder="https://script.google.com/macros/s/…/exec"></label>
    <label class="field"><span>Clé professeur</span>
      <input id="at-key" type="password" value="${esc(c.key || '')}" autocomplete="off"></label>
    <div class="row gap-s wrap">
      <button class="btn" data-at="save">Enregistrer</button>
      <button class="btn" data-at="roster">Envoyer la liste des élèves</button>
      <button class="btn primary" data-at="notes">Voir les notes reçues</button>
    </div>
    <p class="small" id="at-msg" role="status"></p>
    <div id="at-roster"></div>
    <div id="at-notes"></div>
  </section>`;
}

function msg(t, bad) {
  const m = $('#at-msg');
  if (!m) return;
  m.textContent = t;
  m.style.color = bad ? 'var(--danger, #c62f2f)' : '';
}

async function run(fn) {
  if (busy) return;
  busy = true;
  $$('#atelierCard [data-at]').forEach((b) => (b.disabled = true));
  try {
    await fn();
  } catch (e) {
    msg(e.message, true);
  } finally {
    busy = false;
    $$('#atelierCard [data-at]').forEach((b) => (b.disabled = false));
  }
}

/* ---------- Identifiants ---------- */
function rosterHTML() {
  if (!roster) return '';
  const classes = state.classes.filter((c) => roster.some((r) => r.classe === c.id));
  if (!classes.length) return '<p class="muted small">Aucun élève sur le serveur.</p>';
  return classes
    .map((c) => {
      const list = roster.filter((r) => r.classe === c.id).sort((a, b) => (a.nom + a.prenom).localeCompare(b.nom + b.prenom, 'fr'));
      return `<details class="guide"><summary>Identifiants ${esc(c.name)} (${list.filter((r) => r.compte).length}/${list.length} comptes créés)</summary>
        <div class="row gap-s wrap" style="margin:8px 0"><button class="btn small" data-at="print" data-class="${esc(c.id)}">Imprimer les étiquettes</button></div>
        <table class="at-table"><thead><tr><th>Élève</th><th>Identifiant</th><th>Compte</th><th></th></tr></thead><tbody>
        ${list
          .map(
            (r) => `<tr><td>${esc(r.nom)} ${esc(r.prenom)}</td><td><code>${esc(r.identifiant)}</code></td>
            <td>${r.compte ? '✓ créé' : '<span class="muted">pas encore</span>'}</td>
            <td>${r.compte ? `<button class="btn small ghost" data-at="reset" data-id="${esc(r.evalqId)}">Réinitialiser le mot de passe</button>` : ''}</td></tr>`,
          )
          .join('')}</tbody></table></details>`;
    })
    .join('');
}

function printSlips(classId) {
  const list = roster.filter((r) => r.classe === classId).sort((a, b) => (a.nom + a.prenom).localeCompare(b.nom + b.prenom, 'fr'));
  const site = decodeURI(new URL('../sch%C3%A9ma/', location.href).href);
  const w = window.open('', '_blank');
  if (!w) return msg('Autorisez les fenêtres pop-up pour imprimer.', true);
  w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Identifiants Atelier câblage – ${esc(classById(classId)?.name || classId)}</title>
    <style>body{font-family:system-ui,sans-serif;margin:12mm}.g{display:grid;grid-template-columns:1fr 1fr;gap:0}
    .s{border:1px dashed #888;padding:5mm;break-inside:avoid}.n{font-weight:700;font-size:15px}.c{font:700 22px ui-monospace,Consolas,monospace;letter-spacing:.12em;margin:3mm 0}
    .u{font-size:11px;color:#444}</style></head><body><div class="g">
    ${list
      .map(
        (r) => `<div class="s"><div class="n">${esc(r.nom)} ${esc(r.prenom)} · ${esc(classById(r.classe)?.name || r.classe)}</div>
      <div>Atelier câblage – votre identifiant :</div><div class="c">${esc(r.identifiant)}</div>
      <div class="u">${esc(site)} → « Créer mon compte », puis choisissez un mot de passe.</div></div>`,
      )
      .join('')}</div><script>print()<\/script></body></html>`);
  w.document.close();
}

/* ---------- Notes reçues ---------- */
function notesHTML() {
  if (!notes) return '';
  const todo = notes.filter((n) => !n.importe);
  const groups = {};
  for (const n of todo) (groups[n.exoId + '|' + n.classe] ||= []).push(n);
  const comps = sortedCompetences();
  const critOptions = (sel) =>
    comps
      .map(
        (c) => `<optgroup label="${esc(c.id + ' – ' + c.label)}">${(c.criteres || [])
          .map((k) => `<option value="${esc(c.id + '|' + k.id)}" ${k.id === sel ? 'selected' : ''}>${esc(k.id + ' – ' + k.label)}</option>`)
          .join('')}</optgroup>`,
      )
      .join('');
  const allCrit = comps.flatMap((c) => c.criteres || []);
  const defCrit =
    (allCrit.some((k) => k.id === cfg().lastCrit) && cfg().lastCrit) ||
    allCrit.find((k) => /sch[ée]ma propos/i.test(k.label))?.id ||
    allCrit.find((k) => /sch[ée]ma/i.test(k.label))?.id ||
    '';
  let h = '';
  if (!todo.length) h += '<p class="small">Aucune nouvelle note à importer.</p>';
  for (const [g, list] of Object.entries(groups)) {
    const [exoId, classId] = g.split('|');
    const evs = state.evaluations.filter((e) => e.classId === classId && e.source !== 'pfmp').sort((a, b) => b.date.localeCompare(a.date));
    // Évaluation existante du même nom : les notes y sont ajoutées (une seule ligne par exercice).
    const same = evs.find((e) => e.type === 'ecole' && normTitle(e.title) === normTitle('Atelier câblage – ' + list[0].exercice));
    const unknown = list.filter((n) => !studentById(n.evalqId)).length;
    h += `<div class="card stack at-group" data-g="${esc(g)}">
      <h3 style="margin:0">${esc(list[0].exercice)} · ${esc(classById(classId)?.name || classId)} <span class="muted small">(${list.length} note${list.length > 1 ? 's' : ''})</span></h3>
      <table class="at-table"><thead><tr><th>Élève</th><th>Date</th><th>Note /20</th><th>→ /10</th><th>Détail</th><th></th></tr></thead><tbody>
      ${list
        .sort((a, b) => (a.nom + a.prenom).localeCompare(b.nom + b.prenom, 'fr'))
        .map(
          (n) => `<tr><td>${esc(n.nom)} ${esc(n.prenom)}${studentById(n.evalqId) ? '' : ' <span class="muted">(inconnu dans EvalQ)</span>'}</td><td>${esc(dateFR(n.date))}</td>
          <td><b>${fmtN(n.note)}</b></td><td>${fmtN(to10(n.note))}</td>
          <td class="small muted">${n.detail ? `liaisons ${esc(n.detail.liaisons || '')} · couleurs ${esc(n.detail.couleurs || '')} · sections ${esc(n.detail.sections || '')}` : ''}</td>
          <td><button class="btn small ghost" data-at="retry" data-row="${esc(n.rowId)}" title="Supprime cette note : l’élève pourra refaire l’exercice">Nouvel essai</button></td></tr>`,
        )
        .join('')}</tbody></table>
      <div class="row gap-s wrap">
        <label class="field grow"><span>Évaluation</span><select data-f="eval">
          <option value="__new">Nouvelle évaluation « Atelier câblage – ${esc(list[0].exercice)} »</option>
          ${evs.map((e) => `<option value="${esc(e.id)}" ${e === same ? 'selected' : ''}>${esc(e.title)} (${esc(e.date)})${e === same ? ' – même exercice' : ''}</option>`).join('')}
        </select></label>
        <label class="field grow"><span>Critère noté</span><select data-f="crit">${critOptions(defCrit)}</select></label>
      </div>
      <div class="row gap-s wrap"><button class="btn primary" data-at="import">Importer ${list.length - unknown} note${list.length - unknown > 1 ? 's' : ''}</button></div>
    </div>`;
  }
  const done = notes.filter((n) => n.importe).length;
  if (done) h += `<p class="muted small">${done} note${done > 1 ? 's' : ''} déjà importée${done > 1 ? 's' : ''} (visible${done > 1 ? 's' : ''} dans l’onglet « Notes » de la feuille Google).</p>`;
  return h;
}

async function importGroup(card) {
  const g = card.dataset.g;
  const [exoId, classId] = g.split('|');
  const list = notes.filter((n) => !n.importe && n.exoId === exoId && n.classe === classId && studentById(n.evalqId));
  if (!list.length) return msg('Aucun élève de cette liste n’est connu dans EvalQ.', true);
  const [compId, critId] = card.querySelector('[data-f="crit"]').value.split('|');
  if (!critId) return msg('Choisissez le critère à noter.', true);
  setCfg({ ...cfg(), lastCrit: critId });
  let evId = card.querySelector('[data-f="eval"]').value;
  let ev;
  if (evId === '__new') {
    ev = {
      id: uid(),
      title: 'Atelier câblage – ' + list[0].exercice,
      date: todayISO(),
      classId,
      type: 'ecole',
      place: '',
      selection: {},
      students: studentsOf(classId).map((s) => s.id),
      notes: {},
      absent: {},
      comments: {},
      companies: {},
    };
    state.evaluations.push(ev);
  } else ev = evalById(evId);
  if (!ev) return msg('Évaluation introuvable.', true);
  const sel = (ev.selection[compId] ||= []);
  if (!sel.includes(critId)) sel.push(critId);
  for (const n of list) {
    if (!ev.students.includes(n.evalqId)) ev.students.push(n.evalqId);
    (ev.notes[n.evalqId] ||= {})[critId] = to10(n.note);
  }
  save();
  await call('markImported', { rowIds: list.map((n) => n.rowId) });
  list.forEach((n) => (n.importe = true));
  $('#at-notes').innerHTML = notesHTML();
  toast(`${list.length} note${list.length > 1 ? 's' : ''} importée${list.length > 1 ? 's' : ''} dans « ${ev.title} »`);
  msg(`Notes importées dans « ${ev.title} » (critère ${critId}).`);
}

export function wireAtelierSection() {
  const card = $('#atelierCard');
  if (!card) return;
  if (roster) $('#at-roster').innerHTML = rosterHTML();
  if (notes) $('#at-notes').innerHTML = notesHTML();
  card.addEventListener('click', (e) => {
    const b = e.target.closest('[data-at]');
    if (!b) return;
    e.stopPropagation();
    const act = b.dataset.at;
    if (act === 'save') {
      setCfg({ ...cfg(), url: $('#at-url').value.trim(), key: $('#at-key').value.trim() });
      return run(async () => {
        await call('checkKey');
        msg('Connexion au serveur de notes réussie.');
      });
    }
    if (act === 'roster')
      return run(async () => {
        const students = state.students
          .filter((s) => !s.archived)
          .map((s) => ({ evalqId: s.id, classe: s.classId, nom: s.nom, prenom: s.prenom }));
        const r = await call('setRoster', { students });
        roster = r.roster;
        $('#at-roster').innerHTML = rosterHTML();
        msg(`${students.length} élèves envoyés. Distribuez les identifiants (bouton « Imprimer les étiquettes »).`);
      });
    if (act === 'print') return printSlips(b.dataset.class);
    if (act === 'reset') {
      const s = roster.find((r) => r.evalqId === b.dataset.id);
      if (!confirm(`Réinitialiser le mot de passe de ${s.prenom} ${s.nom} ? L’élève devra recréer son compte avec le même identifiant.`)) return;
      return run(async () => {
        await call('resetPassword', { evalqId: b.dataset.id });
        s.compte = false;
        $('#at-roster').innerHTML = rosterHTML();
        msg(`Mot de passe réinitialisé : ${s.prenom} ${s.nom} peut recréer son compte avec l’identifiant ${s.identifiant}.`);
      });
    }
    if (act === 'notes')
      return run(async () => {
        const [r, n] = await Promise.all([call('getRoster'), call('getNotes')]);
        roster = r.roster;
        notes = n.notes;
        $('#at-roster').innerHTML = rosterHTML();
        $('#at-notes').innerHTML = notesHTML();
        const k = notes.filter((x) => !x.importe).length;
        msg(k ? `${k} note${k > 1 ? 's' : ''} à importer.` : 'Aucune nouvelle note.');
      });
    if (act === 'retry') {
      const n = notes.find((x) => x.rowId === b.dataset.row);
      if (!confirm(`Supprimer la note de ${n.prenom} ${n.nom} (${fmtN(n.note)}/20) ? L’élève pourra refaire l’exercice « ${n.exercice} ».`)) return;
      return run(async () => {
        await call('deleteNote', { rowId: n.rowId });
        notes = notes.filter((x) => x !== n);
        $('#at-notes').innerHTML = notesHTML();
        msg(`Note supprimée : ${n.prenom} ${n.nom} peut refaire l’exercice.`);
      });
    }
    if (act === 'import') return run(() => importGroup(b.closest('.at-group')));
  });
}

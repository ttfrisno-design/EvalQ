// Écrans des formulaires vie scolaire : liste, rapport d'incident, demande de retenue, demande d'absence.
import { state, save, uid, studentById, studentsOf, fullName, classById, todayISO } from './store.js';
import { esc, $, $$, dateFR, toast, shareOrDownload, ICONS } from './util.js';
import { etab } from './pfmp.js';
import {
  INCIDENT,
  FORM_KINDS,
  DEFAULT_RETENUE_MOTIFS,
  DEFAULT_RETENUE_TRAVAUX,
  composeChoices,
  ATELIER_ACTIVITES,
  ATELIER_WORKS,
  atelierWork,
} from './forms-ref.js';
import { putMedia, getMedia, resizeImage } from './media.js';
import { openSignaturePad } from './sigpad.js';
import { sendMail, mailMode } from './mail.js';

const formById = (id) => state.forms.find((f) => f.id === id);

export const retenueMotifs = () => etab().retenueMotifs || DEFAULT_RETENUE_MOTIFS;
export const retenueTravaux = () => etab().retenueTravaux || DEFAULT_RETENUE_TRAVAUX;

/** Recalcule les textes « motif » et « travail » (utilisés par le PDF et l'e-mail). */
function composeRetenue(d) {
  if (!Array.isArray(d.motifs)) {
    // Fiches créées avant les listes : le texte saisi devient « autre ».
    d.motifs = [];
    d.motifOther = d.motifOther ?? d.motif ?? '';
    d.works = [];
    d.workOther = d.workOther ?? d.work ?? '';
  }
  d.motif = composeChoices(d.motifs, d.motifOther);
  d.work = composeChoices(d.works, d.workOther);
}

/** Catalogue des activités de l'Atelier câblage, par groupe (repliable). */
function atelierPicker(selected) {
  return `<div class="atelier-groups">${ATELIER_ACTIVITES.map((g) => {
    const n = g.items.filter((i) => selected.includes(atelierWork(g, i))).length;
    return `<details class="atelier-group" ${n ? 'open' : ''}>
      <summary><span class="grow">${esc(g.label)}</span><span class="muted small">${n ? `${n} choisie(s) · ` : ''}${g.items.length} activités</span></summary>
      <div class="choice-list">${g.items
        .map((i) => {
          const v = atelierWork(g, i);
          return `<label class="check choice"><input type="checkbox" data-choice="works" value="${esc(v)}" ${selected.includes(v) ? 'checked' : ''}>
            <span>${esc(i)}</span></label>`;
        })
        .join('')}</div></details>`;
  }).join('')}</div>`;
}

function choiceList(name, options, selected) {
  const extra = (selected || []).filter((x) => !options.includes(x) && !ATELIER_WORKS.has(x));
  return `<div class="choice-list">${[...options, ...extra]
    .map(
      (o) => `<label class="check choice"><input type="checkbox" data-choice="${name}" value="${esc(o)}" ${(selected || []).includes(o) ? 'checked' : ''}>
        <span>${esc(o)}</span></label>`,
    )
    .join('')}</div>`;
}

function newForm(kind, preset = {}) {
  const e = etab();
  const today = todayISO();
  const base = {
    incident: {
      kind: 'incident',
      reporterName: [e.teacherNom, e.teacherPrenom].filter(Boolean).join(' ') || e.teacherName || '',
      reporterRole: 'Professeur',
      date: today,
      time: '',
      place: '',
      reportDate: today,
      studentIds: [],
      authorsOther: '',
      witnesses: '',
      unidentified: '',
      degree: '',
      natures: [],
      natureOther: '',
      description: '',
      followups: [],
      sentTo: ['cpe'],
      sentToOther: '',
      ppEmail: '',
      otherEmail: '',
      followedBy: [],
      signature: e.teacherSignature || null,
    },
    retenue: {
      date: today,
      studentIds: [],
      teacherName: [e.teacherNom, e.teacherPrenom].filter(Boolean).join(' ') || e.teacherName || '',
      discipline: e.teacherDiscipline || '',
      hours: 1,
      motifs: [],
      motifOther: '',
      works: [],
      workOther: '',
      motif: '',
      work: '',
    },
    absence: {
      requestDate: today,
      nom: e.teacherNom || '',
      prenom: e.teacherPrenom || '',
      grade: e.teacherGrade || '',
      startDate: '',
      endDate: '',
      startTime: '',
      endTime: '',
      motif: '',
      classes: '',
      recovery: [{ classe: '', jour: '', heure: '' }],
      attachment: null,
      signature: e.teacherSignature || null,
    },
  }[kind];
  const f = { id: uid(), kind, classId: state.currentClass, createdAt: new Date().toISOString(), sentAt: null, sentTo: [], data: { ...base, ...preset } };
  state.forms.push(f);
  save();
  return f;
}

const recipients = (f) => {
  const e = etab();
  if (f.kind === 'retenue') return [e.vieScolaireEmail];
  if (f.kind === 'absence') return [e.secretariatEmail];
  const d = f.data;
  const map = { direction: e.directionEmail, cpe: e.cpeEmail || e.vieScolaireEmail, pp: d.ppEmail, autre: d.otherEmail };
  return [...new Set((d.sentTo || []).map((k) => map[k]).filter(Boolean))];
};

const studentsText = (ids) => (ids || []).map((sid) => fullName(studentById(sid))).filter(Boolean).join(', ');

function summary(f) {
  const d = f.data;
  if (f.kind === 'absence') return `${d.startDate ? dateFR(d.startDate) : 'date à préciser'} · ${d.motif || 'motif à préciser'}`;
  return `${dateFR(d.date)} · ${studentsText(d.studentIds) || 'aucun élève choisi'}`;
}

// ======================================================================
// Liste
// ======================================================================

export function viewForms(ctx) {
  const list = [...state.forms].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const e = etab();
  const missing = [
    !e.vieScolaireEmail && 'vie scolaire',
    !e.secretariatEmail && 'secrétariat de direction',
    !(e.cpeEmail || e.vieScolaireEmail) && 'CPE',
  ].filter(Boolean);
  ctx.view.innerHTML = `
    <div class="page-head"><h1>Formulaires</h1></div>
    ${
      missing.length
        ? `<a class="card small warn-card" href="#/reglages?etab">⚠ Adresse e-mail à renseigner (Réglages → Établissement) : ${esc(missing.join(', '))}.</a>`
        : ''
    }
    <div class="form-tiles">
      <a class="card form-tile" href="#/form/new/incident"><b>${ICONS.edit} Rapport d’incident / d’exclusion</b>
        <span class="muted small">Élève(s) de la classe, motif, faits, suite demandée → envoyé à la direction / au CPE</span></a>
      <a class="card form-tile" href="#/form/new/retenue"><b>${ICONS.eval} Demande de retenue</b>
        <span class="muted small">Un ou plusieurs élèves, motif, travail à faire → envoyée à la vie scolaire</span></a>
      <a class="card form-tile" href="#/form/new/absence"><b>${ICONS.user} Demande d’autorisation d’absence</b>
        <span class="muted small">Votre absence, récupération des heures → envoyée au secrétariat de direction</span></a>
    </div>
    <h3 class="group-title">Historique</h3>
    <div class="list">${
      list
        .map(
          (f) => `<a class="card form-row ${f.sentAt ? 'sent' : ''}" href="#/form/${f.id}">
            <div class="grow"><b>${esc(FORM_KINDS[f.kind].label)}</b><div class="muted small">${esc(summary(f))}</div></div>
            <span class="badge ${f.sentAt ? 'badge-sent' : 'badge-draft'}">${
              f.sentAt ? `Envoyé le ${new Date(f.sentAt).toLocaleDateString('fr-FR')}` : 'Brouillon'
            }</span></a>`,
        )
        .join('') || '<p class="muted">Aucun formulaire pour le moment.</p>'
    }</div>`;
}

export function viewFormNew(ctx, kind) {
  if (!FORM_KINDS[kind]) return ctx.go('#/forms');
  const f = newForm(kind);
  history.replaceState(null, '', '#/form/' + f.id);
  viewForm(ctx, f);
}

// ======================================================================
// Éditeur
// ======================================================================

const chk = (name, key, list, label) =>
  `<label class="check"><input type="checkbox" data-list="${name}" value="${key}" ${(list || []).includes(key) ? 'checked' : ''}><span>${esc(label)}</span></label>`;
const inp = (k, label, v, type = 'text', extra = '') =>
  `<label class="field"><span>${esc(label)}</span><input data-k="${k}" type="${type}" value="${esc(v ?? '')}" ${extra}></label>`;
const area = (k, label, v, rows = 4, ph = '') =>
  `<label class="field"><span>${esc(label)}</span><textarea data-k="${k}" rows="${rows}" placeholder="${esc(ph)}">${esc(v || '')}</textarea></label>`;

function studentPicker(f) {
  const cid = f.classId;
  const classes = state.classes.map((c) => `<option value="${esc(c.id)}" ${c.id === cid ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
  return `<section class="card stack">
    <div class="row between wrap gap-s"><h2>Élève(s)</h2>
      <select class="select" data-class style="width:auto">${classes}</select></div>
    <div class="student-picks">${studentsOf(cid)
      .map((s) => `<label class="check pick"><input type="checkbox" data-student="${s.id}" ${f.data.studentIds.includes(s.id) ? 'checked' : ''}><span>${esc(fullName(s))}</span></label>`)
      .join('')}</div>
  </section>`;
}

function signatureBlock(d) {
  const e = etab();
  return `<div class="sig-tile"><h3>Signature</h3><div class="sig-img">${
    d.signature ? `<img data-media='${esc(JSON.stringify(d.signature))}' alt="Signature">` : '<span class="muted small">Non signé</span>'
  }</div>
    <div class="row gap-s wrap">
      ${e.teacherSignature && e.teacherSignature.id !== d.signature?.id ? `<button type="button" class="btn small primary" data-act="sigSaved">Apposer ma signature</button>` : ''}
      <button type="button" class="btn small" data-act="sign">Signer</button>
      ${d.signature ? `<button type="button" class="btn small ghost" data-act="unsign">Effacer</button>` : ''}
    </div></div>`;
}

export function viewForm(ctx, f) {
  if (!f) return ctx.go('#/forms');
  const d = f.data;
  const to = recipients(f);
  let body = '';

  if (f.kind === 'incident') {
    body = `
      <section class="card stack">
        <div class="segmented" style="max-width:420px">
          <button type="button" data-kindsel="incident" class="${d.kind !== 'exclusion' ? 'on' : ''}">Rapport d’incident</button>
          <button type="button" data-kindsel="exclusion" class="${d.kind === 'exclusion' ? 'on' : ''}">Rapport d’exclusion</button>
        </div>
        <h2>Auteur du rapport</h2>
        <div class="grid2">
          ${inp('reporterName', 'Nom', d.reporterName)}
          ${inp('reporterRole', 'Qualité (professeur, vie scolaire, autre)', d.reporterRole)}
          ${inp('date', 'Date de l’incident', d.date, 'date')}
          ${inp('time', 'Heure', d.time, 'time')}
          ${inp('place', 'Lieu', d.place, 'text', 'placeholder="ex. atelier B12"')}
          ${inp('reportDate', 'Date de remise du rapport', d.reportDate, 'date')}
        </div>
      </section>
      ${studentPicker(f)}
      <section class="card stack">
        ${inp('authorsOther', 'Autre(s) auteur(s) identifié(s) (autre classe…)', d.authorsOther)}
        <div class="grid2">${inp('witnesses', 'Témoins éventuels', d.witnesses)}${inp('unidentified', 'Non identifié', d.unidentified)}</div>
      </section>
      <section class="card stack">
        <h2>I. Le motif</h2>
        <h3>Degré des faits reprochés</h3>
        <div class="chips">${INCIDENT.degrees
          .map(([k, l]) => `<button type="button" class="chip ${d.degree === k ? 'on' : ''}" data-degree="${k}">${esc(l)}</button>`)
          .join('')}</div>
        <h3>Nature des faits reprochés</h3>
        <div class="check-grid">${INCIDENT.natures.map(([k, l]) => chk('natures', k, d.natures, l)).join('')}</div>
        ${inp('natureOther', 'Autres (à préciser)', d.natureOther)}
        ${area('description', 'Description circonstanciée des faits', d.description, 7, 'Faits, propos tenus, chronologie… (le rapport peut être communiqué aux familles et à l’autorité académique)')}
      </section>
      <section class="card stack">
        <h2>II. Suivi</h2>
        <p class="muted small">En cas d’exclusion de cours, il ne peut y avoir cumul de punition.</p>
        <h3>Suite donnée et/ou demandée</h3>
        <div class="check-grid">${INCIDENT.followups.map(([k, l]) => chk('followups', k, d.followups, l)).join('')}</div>
        ${
          d.followups.includes('retenue')
            ? `<div><button type="button" class="btn small" data-act="toRetenue">${ICONS.plus}Créer la demande de retenue correspondante</button></div>`
            : ''
        }
        <h3>Rapport transmis à</h3>
        <div class="check-grid">${INCIDENT.recipients.map(([k, l]) => chk('sentTo', k, d.sentTo, l)).join('')}</div>
        <div class="grid2">
          ${d.sentTo.includes('pp') ? inp('ppEmail', 'E-mail du professeur principal', d.ppEmail, 'email') : ''}
          ${d.sentTo.includes('autre') ? inp('sentToOther', 'Autre destinataire (fonction)', d.sentToOther) + inp('otherEmail', 'E-mail de l’autre destinataire', d.otherEmail, 'email') : ''}
        </div>
        <h3>Suivi assuré par</h3>
        <div class="check-grid">${INCIDENT.recipients.map(([k, l]) => chk('followedBy', k, d.followedBy, l)).join('')}</div>
        ${signatureBlock(d)}
      </section>`;
  }

  if (f.kind === 'retenue') {
    composeRetenue(d);
    body = `
      ${studentPicker(f)}
      <section class="card stack">
        <div class="grid2">
          ${inp('date', 'Date de l’incident', d.date, 'date')}
          <label class="field"><span>Nombre d’heure(s) souhaité</span>
            <select class="select" data-k="hours">${[1, 2, 3, 4].map((h) => `<option ${+d.hours === h ? 'selected' : ''}>${h}</option>`).join('')}</select></label>
          ${inp('teacherName', 'Retenue donnée par M/Mme', d.teacherName)}
          ${inp('discipline', 'Professeur de', d.discipline)}
        </div>
      </section>
      <section class="card stack">
        <h2>Motif de la retenue</h2>
        ${choiceList('motifs', retenueMotifs(), d.motifs)}
        ${area('motifOther', 'Autre motif / précisions', d.motifOther, 3, 'Écrivez vous-même le motif ou des précisions…')}
      </section>
      <section class="card stack">
        <h2>Travail à faire</h2>
        <h3>Activités de l’Atelier câblage</h3>
        ${atelierPicker(d.works)}
        <h3>Autres travaux</h3>
        ${choiceList('works', retenueTravaux(), d.works)}
        ${area('workOther', 'Autre travail / précisions', d.workOther, 3, 'ex. schéma n° 4 de l’Atelier câblage, pages 12 à 14 du dossier…')}
        <p class="muted small">Listes modifiables dans Réglages → Établissement et PFMP.</p>
        <p class="muted small">Le cadre « Mis en retenue le … de … à … » est laissé vierge pour la vie scolaire.
          Une page par élève dans le PDF.</p>
      </section>`;
  }

  if (f.kind === 'absence') {
    const soon = d.startDate && new Date(d.startDate + 'T' + (d.startTime || '08:00')) - Date.now() < 48 * 3600e3;
    body = `
      <section class="card stack">
        <p class="muted small">À établir au moins 48 h avant l’absence.</p>
        <div class="grid2">
          ${inp('requestDate', 'Date de la demande', d.requestDate, 'date')}
          ${inp('grade', 'Grade – discipline', d.grade, 'text', 'placeholder="ex. PLP Génie électrique"')}
          ${inp('nom', 'Nom', d.nom)}
          ${inp('prenom', 'Prénom', d.prenom)}
        </div>
        <h3>Sollicite l’autorisation de m’absenter</h3>
        <div class="grid2">
          ${inp('startDate', 'Le (ou du)', d.startDate, 'date')}
          ${inp('endDate', 'Au (si plusieurs jours)', d.endDate, 'date')}
          ${inp('startTime', 'De', d.startTime, 'time')}
          ${inp('endTime', 'À', d.endTime, 'time')}
        </div>
        ${soon ? '<p class="small sync-error">⚠ Moins de 48 h avant l’absence.</p>' : ''}
        ${inp('motif', 'Pour le motif suivant', d.motif)}
        <div class="row gap-s wrap">
          <label class="btn small">${ICONS.plus}${d.attachment ? 'Remplacer le justificatif' : 'Joindre un justificatif (photo ou PDF)'}
            <input type="file" accept="image/*,application/pdf" data-act="attach" hidden></label>
          ${d.attachment ? `<span class="small">✔ ${esc(d.attachment.name)}</span><button type="button" class="btn small ghost" data-act="detach">Retirer</button>` : ''}
        </div>
      </section>
      <section class="card stack">
        <h2>Les professeurs</h2>
        <div class="chips">${state.classes
          .map((c) => {
            const on = d.classes.split(/,\s*/).includes(c.name);
            return `<button type="button" class="chip ${on ? 'on' : ''}" data-cls="${esc(c.name)}">${esc(c.name)}</button>`;
          })
          .join('')}</div>
        ${inp('classes', 'Classes concernées par l’absence', d.classes)}
        <h3>Récupération des heures proposées</h3>
        <div class="recovery">${d.recovery
          .map(
            (r, i) => `<div class="recovery-row" data-i="${i}">
              <input data-rk="classe" placeholder="Classe(s)" value="${esc(r.classe)}">
              <input data-rk="jour" placeholder="Jour(s)" value="${esc(r.jour)}">
              <input data-rk="heure" placeholder="Heure(s)" value="${esc(r.heure)}">
              <button type="button" class="btn ghost icon" data-delrow="${i}" aria-label="Supprimer">${ICONS.trash}</button></div>`,
          )
          .join('')}</div>
        <div><button type="button" class="btn small" data-act="addrow">${ICONS.plus}Ligne</button></div>
        ${signatureBlock(d)}
        <p class="muted small">Les cadres « Décision du Proviseur » et « Proviseur-adjoint » restent vierges.</p>
      </section>`;
  }

  ctx.view.innerHTML = `
    <div class="page-head">
      <a class="btn ghost icon" href="#/forms" aria-label="Retour">${ICONS.back}</a>
      <h1>${esc(FORM_KINDS[f.kind].label)}</h1>
      <button class="btn ghost icon danger" data-act="delete" aria-label="Supprimer">${ICONS.trash}</button>
    </div>
    ${f.sentAt ? `<div class="card small sent-card">✔ Envoyé le ${new Date(f.sentAt).toLocaleString('fr-FR')} à ${esc(f.sentTo.join(', '))}</div>` : ''}
    <form id="ff" class="stack" onsubmit="return false">${body}</form>
    <div class="actions sticky-actions">
      <span class="small muted grow">${to.length ? `→ ${esc(to.join(', '))}` : '<span class="sync-error">Destinataire à renseigner</span>'}
        ${mailMode() === 'gmail' ? ' · envoi automatique (Gmail)' : ''}</span>
      <button class="btn" data-act="pdf">${ICONS.pdf}PDF</button>
      <button class="btn primary" data-act="send">${f.sentAt ? 'Renvoyer' : 'Envoyer'}</button>
    </div>`;

  for (const img of $$('img[data-media]', ctx.view)) {
    getMedia(JSON.parse(img.dataset.media)).then((u) => u && (img.src = u));
  }

  const persist = () => save();
  const rerender = () => viewForm(ctx, f);

  ctx.view.oninput = (ev) => {
    const t = ev.target;
    if (t.dataset.k) {
      d[t.dataset.k] = t.value;
      if (f.kind === 'retenue') composeRetenue(d);
      persist();
    }
    if (t.dataset.rk) {
      d.recovery[+t.closest('.recovery-row').dataset.i][t.dataset.rk] = t.value;
      persist();
    }
  };

  ctx.view.onchange = async (ev) => {
    const t = ev.target;
    if (t.dataset.choice) {
      const k = t.dataset.choice;
      d[k] = t.checked ? [...d[k].filter((x) => x !== t.value), t.value] : d[k].filter((x) => x !== t.value);
      composeRetenue(d);
      persist();
    }
    if (t.dataset.list) {
      const l = d[t.dataset.list];
      if (t.checked && !l.includes(t.value)) l.push(t.value);
      if (!t.checked) d[t.dataset.list] = l.filter((x) => x !== t.value);
      persist();
      if (['followups', 'sentTo'].includes(t.dataset.list)) rerender();
    }
    if (t.dataset.student) {
      if (t.checked) d.studentIds.push(t.dataset.student);
      else d.studentIds = d.studentIds.filter((x) => x !== t.dataset.student);
      persist();
    }
    if (t.dataset.class !== undefined && t.matches('[data-class]')) {
      f.classId = t.value;
      persist();
      rerender();
    }
    if (t.dataset.k === 'startDate' || t.dataset.k === 'startTime') rerender();
    if (t.dataset.act === 'attach' && t.files[0]) {
      const file = t.files[0];
      try {
        let url;
        if (file.type.startsWith('image/')) url = await resizeImage(file, 1600, 0.8);
        else {
          if (file.size > 4e6) return alert('Fichier trop volumineux (4 Mo maximum).');
          url = await new Promise((res, rej) => {
            const r = new FileReader();
            r.onload = () => res(r.result);
            r.onerror = () => rej(r.error);
            r.readAsDataURL(file);
          });
        }
        d.attachment = { ...(await putMedia(url)), name: file.type.startsWith('image/') ? file.name.replace(/\.\w+$/, '') + '.jpg' : file.name };
        persist();
        rerender();
      } catch (err) {
        alert(err.message);
      }
    }
  };

  ctx.view.onclick = async (ev) => {
    const t = ev.target;
    const kb = t.closest('[data-kindsel]');
    if (kb) {
      d.kind = kb.dataset.kindsel;
      persist();
      return rerender();
    }
    const dg = t.closest('[data-degree]');
    if (dg) {
      d.degree = d.degree === dg.dataset.degree ? '' : dg.dataset.degree;
      persist();
      return rerender();
    }
    const cl = t.closest('[data-cls]');
    if (cl) {
      const set = new Set(d.classes.split(/,\s*/).filter(Boolean));
      if (set.has(cl.dataset.cls)) set.delete(cl.dataset.cls);
      else set.add(cl.dataset.cls);
      d.classes = [...set].join(', ');
      persist();
      return rerender();
    }
    const dr = t.closest('[data-delrow]');
    if (dr) {
      d.recovery.splice(+dr.dataset.delrow, 1);
      if (!d.recovery.length) d.recovery.push({ classe: '', jour: '', heure: '' });
      persist();
      return rerender();
    }
    const act = t.closest('[data-act]')?.dataset.act;
    if (!act || act === 'attach') return;
    if (act === 'addrow') {
      d.recovery.push({ classe: '', jour: '', heure: '' });
      persist();
      return rerender();
    }
    if (act === 'detach') {
      d.attachment = null;
      persist();
      return rerender();
    }
    if (act === 'sigSaved') {
      d.signature = etab().teacherSignature;
      persist();
      return rerender();
    }
    if (act === 'unsign') {
      d.signature = null;
      persist();
      return rerender();
    }
    if (act === 'sign') {
      const url = await openSignaturePad('Signature', d.reporterName || [d.nom, d.prenom].join(' ') || '');
      if (!url) return;
      d.signature = await putMedia(url);
      if (!etab().teacherSignature && confirm('Enregistrer cette signature pour la réutiliser ?')) etab().teacherSignature = d.signature;
      persist();
      return rerender();
    }
    if (act === 'toRetenue') {
      const motifs = retenueMotifs().filter((m) =>
        (d.natures || []).some((n) => ({ refus: /refus/i, insolence: /insolence/i, oublis: /oubli/i, perturbation: /perturbateur/i, degradation: /dégradation/i }[n] || /^$/).test(m)),
      );
      const r = newForm('retenue', { date: d.date, studentIds: [...d.studentIds], motifs, motifOther: d.description });
      composeRetenue(r.data);
      r.classId = f.classId;
      save();
      return ctx.go('#/form/' + r.id);
    }
    if (act === 'delete') {
      if (!confirm('Supprimer ce formulaire ?')) return;
      state.forms = state.forms.filter((x) => x.id !== f.id);
      save();
      return ctx.go('#/forms');
    }
    if (act === 'pdf' || act === 'send') {
      const problem = validate(f);
      if (problem) return alert(problem);
      const make = async () => {
        const m = await import('./forms-pdf.js');
        const fn = { incident: m.incidentPDF, retenue: m.retenuePDF, absence: m.absencePDF }[f.kind];
        const pdf = await fn(f);
        const files = [{ ...pdf, type: 'application/pdf' }];
        if (f.kind === 'absence' && d.attachment) {
          const url = await getMedia(d.attachment);
          if (url) {
            const blob = await (await fetch(url)).blob();
            files.push({ blob, filename: d.attachment.name, type: blob.type });
          }
        }
        return files;
      };
      if (act === 'pdf') {
        return ctx.withBusy(async () => {
          const [pdf] = await make();
          await shareOrDownload(pdf.blob, pdf.filename, 'application/pdf');
        });
      }
      const to2 = recipients(f);
      if (!to2.length) return alert('Aucun destinataire : renseignez les adresses e-mail dans Réglages → Établissement et PFMP.');
      const { subject, text } = mailText(f);
      document.body.classList.add('busy');
      try {
        const res = await sendMail({ to: to2, subject, text, make });
        if (res.sent) {
          f.sentAt = new Date().toISOString();
          f.sentTo = to2;
          f.sentMethod = res.method;
          persist();
          toast(res.method === 'gmail' ? `Envoyé à ${to2.join(', ')}` : 'Envoi enregistré');
        }
      } catch (err) {
        alert('Envoi impossible : ' + err.message);
      } finally {
        document.body.classList.remove('busy');
      }
      return rerender();
    }
  };
}

function validate(f) {
  const d = f.data;
  if (f.kind === 'incident') {
    if (!d.studentIds.length && !d.authorsOther && !d.unidentified) return 'Indiquez au moins un élève (ou « non identifié »).';
    if (!d.description.trim()) return 'Décrivez les faits.';
  }
  if (f.kind === 'retenue') {
    if (!d.studentIds.length) return 'Choisissez au moins un élève.';
    composeRetenue(d);
    if (!d.motif.trim()) return 'Choisissez ou écrivez le motif de la retenue.';
  }
  if (f.kind === 'absence') {
    if (!d.startDate) return 'Indiquez la date de l’absence.';
    if (!d.motif.trim()) return 'Indiquez le motif.';
  }
  return '';
}

function mailText(f) {
  const d = f.data;
  const e = etab();
  const me = [e.teacherPrenom, e.teacherNom].filter(Boolean).join(' ') || e.teacherName || '';
  const cls = classById(f.classId)?.name || '';
  if (f.kind === 'retenue') {
    return {
      subject: `Demande de retenue – ${cls} – ${studentsText(d.studentIds)}`,
      text: `Bonjour,\n\nVeuillez trouver ci-joint une demande de retenue (${d.hours} h) pour ${studentsText(d.studentIds)} (${cls}), suite à l’incident du ${dateFR(d.date)}.\nMotif : ${d.motif}\n${d.work ? `Travail à faire : ${d.work}\n` : ''}\nCordialement,\n${me}`,
    };
  }
  if (f.kind === 'absence') {
    const when = d.endDate && d.endDate !== d.startDate ? `du ${dateFR(d.startDate)} au ${dateFR(d.endDate)}` : `le ${dateFR(d.startDate)}`;
    return {
      subject: `Demande d’autorisation d’absence – ${[d.nom, d.prenom].join(' ')} – ${dateFR(d.startDate)}`,
      text: `Bonjour,\n\nVeuillez trouver ci-joint ma demande d’autorisation d’absence ${when}${d.startTime ? ` de ${d.startTime}` : ''}${d.endTime ? ` à ${d.endTime}` : ''}.\nMotif : ${d.motif}\n${d.classes ? `Classes concernées : ${d.classes}\n` : ''}\nCordialement,\n${me || [d.prenom, d.nom].join(' ')}`,
    };
  }
  const k = d.kind === 'exclusion' ? 'Rapport d’exclusion' : 'Rapport d’incident';
  return {
    subject: `${k} – ${cls} – ${studentsText(d.studentIds) || d.authorsOther || 'élève non identifié'} – ${dateFR(d.date)}`,
    text: `Bonjour,\n\nVeuillez trouver ci-joint un ${k.toLowerCase()} concernant ${studentsText(d.studentIds) || d.authorsOther || 'un élève non identifié'} (${cls}), le ${dateFR(d.date)}${d.time ? ' à ' + d.time : ''}${d.place ? ', ' + d.place : ''}.\n\nCordialement,\n${d.reporterName || me}`,
  };
}

export { formById };

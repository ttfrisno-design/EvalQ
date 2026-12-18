// Estimation des notes au bac MELEC (E2, E31, E32) à partir des moyennes de compétences.
// Pondération : points sur 240 = barème × coefficient (tableau de l'équipe pédagogique).
import { state, evalsFor, compAverage, studentsOf, mean, isNum, yearRange, todayISO } from './store.js';

export const BAC = [
  { comp: 'C1', bareme: 6, coef: 3, epreuve: 'E2' },
  { comp: 'C2', bareme: 3.6, coef: 7, epreuve: 'E31' },
  { comp: 'C3', bareme: 4, coef: 3, epreuve: 'E2' },
  { comp: 'C4', bareme: 6, coef: 7, epreuve: 'E31' },
  { comp: 'C5', bareme: 2, coef: 7, epreuve: 'E31' },
  { comp: 'C6', bareme: 2, coef: 7, epreuve: 'E31' },
  { comp: 'C7', bareme: 2, coef: 7, epreuve: 'E31' },
  { comp: 'C8', bareme: 14, coef: 2, epreuve: 'E32' },
  { comp: 'C9', bareme: 6, coef: 2, epreuve: 'E32' },
  { comp: 'C10', bareme: 6, coef: 3, epreuve: 'E2' },
  { comp: 'C11', bareme: 4, coef: 3, epreuve: 'E2' },
  { comp: 'C12', bareme: 2.4, coef: 7, epreuve: 'E31' },
  { comp: 'C13', bareme: 2, coef: 7, epreuve: 'E31' },
].map((r) => ({ ...r, points: Math.round(r.bareme * r.coef * 10) / 10 }));

export const EPREUVES = [
  { id: 'E2', label: 'E2 – Préparation', duree: '3 h', color: '#2563eb' },
  { id: 'E31', label: 'E31 – Réalisation et mise en service', duree: '11 h', color: '#ea580c' },
  { id: 'E32', label: 'E32 – Maintenance', duree: '3 h', color: '#7c3aed' },
];
export const TOTAL_POINTS = BAC.reduce((n, r) => n + r.points, 0); // 240
export const epreuvePoints = (id) => BAC.filter((r) => r.epreuve === id).reduce((n, r) => n + r.points, 0);

/**
 * Notes d'un élève : pour chaque épreuve et au total, note /20 sur les compétences déjà évaluées,
 * points obtenus et part du barème couverte.
 */
/** Une évaluation compte pour le bac sauf si elle a été décochée (« bacExclude »). */
export const countsForBac = (e) => !e.bacExclude;

export function bacScores(sid, evals) {
  evals = evals.filter(countsForBac);
  const avg = Object.fromEntries(BAC.map((r) => [r.comp, compAverage(sid, r.comp, evals)]));
  const calc = (rows) => {
    const done = rows.filter((r) => isNum(avg[r.comp]));
    const pts = done.reduce((n, r) => n + r.points, 0);
    const got = done.reduce((n, r) => n + (avg[r.comp] / 10) * r.points, 0);
    const all = rows.reduce((n, r) => n + r.points, 0);
    return { note: pts ? (got / pts) * 20 : null, got, pts, all, coverage: all ? pts / all : 0 };
  };
  const out = { total: calc(BAC) };
  for (const e of EPREUVES) out[e.id] = calc(BAC.filter((r) => r.epreuve === e.id));
  return out;
}

/** Lundis de chaque semaine, de la rentrée à aujourd'hui (ou à la fin de l'année). */
export function weeks(until = null) {
  const y = yearRange();
  const start = new Date((y.start || todayISO()) + 'T12:00:00');
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); // lundi
  const limit = until ? new Date(until + 'T12:00:00').getTime() : Date.now();
  const end = new Date(Math.min(limit, new Date((y.end || todayISO()) + 'T12:00:00').getTime()));
  const out = [];
  for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 7)) {
    const sunday = new Date(d);
    sunday.setDate(sunday.getDate() + 6);
    out.push({ monday: iso(d), sunday: iso(sunday) });
  }
  return out;
}
const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/** Évolution semaine par semaine (notes calculées avec toutes les évaluations faites jusqu'au dimanche). */
export function weeklySeries({ classId, sid, until = null }) {
  const all = evalsFor({ classId, sid }).filter(countsForBac);
  const sids = sid ? [sid] : studentsOf(classId).map((s) => s.id);
  const series = { labels: [], E2: [], E31: [], E32: [], total: [] };
  let started = false;
  for (const w of weeks(until)) {
    const evs = all.filter((e) => e.date <= w.sunday && (!until || e.date <= until));
    const sc = sids.map((x) => bacScores(x, evs));
    const val = (k) => mean(sc.map((s) => s[k].note));
    const t = val('total');
    if (!started && t === null) continue; // on commence à la première semaine notée
    started = true;
    series.labels.push(new Date(w.monday + 'T12:00:00').toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }));
    for (const e of EPREUVES) series[e.id].push(round(val(e.id)));
    series.total.push(round(t));
  }
  return series;
}
const round = (v) => (isNum(v) ? Math.round(v * 100) / 100 : null);

export const bacConfigRows = () => BAC.map((r) => ({ ...r, label: state.competences.find((c) => c.id === r.comp)?.label || r.comp }));

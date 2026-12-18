/* global XLSX */
// Export des notes d'une classe (classeur Excel), une colonne par évaluation avec son intitulé.
import {
  classById,
  studentsOf,
  evalsFor,
  rangeById,
  techCompetences,
  behaviorComp,
  compById,
  compScore,
  evalScore,
  compAverage,
  globalAverage,
  behaviorAverage,
  classCompAverage,
  mean,
  isNum,
  groupEvals,
  groupScore,
} from './store.js';
import { shareOrDownload } from './util.js';
import { EPREUVES, bacScores, epreuvePoints } from './bac.js';

const dateFR = (iso) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR') : '');
const round = (v) => (isNum(v) ? Math.round(v * 100) / 100 : '');
const evalLabel = (e) => `${dateFR(e.date)} – ${e.title}${e.type === 'entreprise' ? ' [Entreprise]' : ''}`;
/** Intitulé d'un groupe de séances : dates puis titre. */
const groupLabel = (g) => {
  const ds = g.evals.map((e) => e.date);
  const when = ds.length === 1 ? dateFR(ds[0]) : `${ds.length} séances (${ds.map((d) => dateFR(d).slice(0, 5)).join(', ')}/${ds[0].slice(0, 4)})`;
  return `${when} – ${g.title}${g.type === 'entreprise' ? ' [Entreprise]' : ''}`;
};
const compsOf = (e) =>
  Object.keys(e.selection)
    .filter((c) => e.selection[c]?.length)
    .sort((a, b) => (parseInt(a.slice(1)) || 999) - (parseInt(b.slice(1)) || 999));
const compName = (id) => (compById(id)?.behavior ? 'Comportement' : id);

/** Cellule d'un groupe : moyenne des séances où l'élève a été noté, « Abs. » s'il n'a été qu'absent. */
function groupCell(g, sid, fn) {
  const mine = g.evals.filter((e) => e.students.includes(sid));
  if (!mine.length) return '';
  if (mine.every((e) => e.absent?.[sid])) return 'Abs.';
  return round(groupScore(g, sid, fn));
}

/** Cellule de note : nombre, « Abs. » ou vide si l'élève n'est pas concerné. */
function cell(e, sid, value) {
  if (!e.students.includes(sid)) return '';
  if (e.absent?.[sid]) return 'Abs.';
  return round(value);
}

function sheet(rows, widths) {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = widths.map((w) => ({ wch: w }));
  // Notes affichées avec une décimale
  for (const [ref, c] of Object.entries(ws)) {
    if (!ref.startsWith('!') && c.t === 'n') c.z = '0.0';
  }
  return ws;
}

export async function exportNotes({ classId, rangeId, type = 'all' }) {
  const r = rangeById(rangeId);
  const cls = classById(classId);
  const students = studentsOf(classId);
  const evals = evalsFor({ classId, start: r.start, end: r.end, type });
  // Évaluations du même nom (même classe, même lieu) rassemblées dans une seule colonne.
  const groups = groupEvals(evals).sort((a, b) => a.evals[0].date.localeCompare(b.evals[0].date));
  const compsOfGroup = (g) => [...new Set(g.evals.flatMap(compsOf))].sort((a, b) => (parseInt(a.slice(1)) || 999) - (parseInt(b.slice(1)) || 999));
  const comps = techCompetences();
  const beh = behaviorComp();
  const typeLabel = { all: 'école + entreprise', ecole: 'école', entreprise: 'entreprise' }[type];
  const wb = XLSX.utils.book_new();

  // 1. Une colonne par évaluation (note /10 = moyenne des compétences évaluées)
  const head1 = ['Élève', ...groups.map(groupLabel), 'Moyenne compétences', ...(beh ? ['Comportement'] : [])];
  const head2 = ['Compétences évaluées', ...groups.map((g) => compsOfGroup(g).map(compName).join(', ')), '', ...(beh ? [''] : [])];
  const body = students.map((s) => [
    `${s.nom} ${s.prenom}`,
    ...groups.map((g) => groupCell(g, s.id, evalScore)),
    round(globalAverage(s.id, evals)),
    ...(beh ? [round(behaviorAverage(s.id, evals))] : []),
  ]);
  const avgRow = [
    'Moyenne de la classe',
    ...groups.map((g) => round(mean([...new Set(g.evals.flatMap((e) => e.students))].map((sid) => groupScore(g, sid))))),
    round(mean(students.map((s) => globalAverage(s.id, evals)))),
    ...(beh ? [round(classCompAverage(classId, beh.id, evals))] : []),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    sheet([head1, head2, ...body, [], avgRow], [28, ...groups.map(() => 24), 14, ...(beh ? [14] : [])]),
    'Notes par évaluation',
  );

  // 2. Détail : une colonne par compétence de chaque évaluation
  const pairs = groups.flatMap((g) => compsOfGroup(g).map((c) => [g, c]));
  XLSX.utils.book_append_sheet(
    wb,
    sheet(
      [
        ['Élève', ...pairs.map(([g]) => groupLabel(g))],
        ['Compétence', ...pairs.map(([, c]) => `${compName(c)}${compById(c) ? ' – ' + compById(c).label : ''}`)],
        ...students.map((s) => [`${s.nom} ${s.prenom}`, ...pairs.map(([g, c]) => groupCell(g, s.id, (e, sid) => compScore(e, sid, c)))]),
      ],
      [28, ...pairs.map(() => 18)],
    ),
    'Détail par compétence',
  );

  // 3. Moyennes de la période par compétence
  XLSX.utils.book_append_sheet(
    wb,
    sheet(
      [
        ['Élève', ...comps.map((c) => `${c.id} – ${c.label}`), 'Moyenne compétences', ...(beh ? ['Comportement'] : [])],
        ...students.map((s) => [
          `${s.nom} ${s.prenom}`,
          ...comps.map((c) => round(compAverage(s.id, c.id, evals))),
          round(globalAverage(s.id, evals)),
          ...(beh ? [round(behaviorAverage(s.id, evals))] : []),
        ]),
        [],
        [
          'Moyenne de la classe',
          ...comps.map((c) => round(classCompAverage(classId, c.id, evals))),
          round(mean(students.map((s) => globalAverage(s.id, evals)))),
          ...(beh ? [round(classCompAverage(classId, beh.id, evals))] : []),
        ],
      ],
      [28, ...comps.map(() => 14), 14, ...(beh ? [14] : [])],
    ),
    'Moyennes par compétence',
  );

  // 4. Notes au bac (toutes les évaluations à ce jour)
  const allEv = evalsFor({ classId });
  const bacRows = students.map((s) => ({ s, sc: bacScores(s.id, allEv) }));
  XLSX.utils.book_append_sheet(
    wb,
    sheet(
      [
        ['Élève', ...EPREUVES.map((e) => `${e.id} /20 (${epreuvePoints(e.id)} pts)`), 'Note globale /20', 'Points obtenus', 'Points évalués', '% du barème évalué'],
        ...bacRows.map(({ s, sc }) => [
          `${s.nom} ${s.prenom}`,
          ...EPREUVES.map((e) => round(sc[e.id].note)),
          round(sc.total.note),
          round(sc.total.got),
          round(sc.total.pts),
          Math.round(sc.total.coverage * 100),
        ]),
      ],
      [28, 18, 18, 18, 16, 14, 14, 16],
    ),
    'Bac',
  );

  // 5. Liste des évaluations
  XLSX.utils.book_append_sheet(
    wb,
    sheet(
      [
        [`Classe ${cls?.name ?? classId} – ${r.name} (du ${dateFR(r.start)} au ${dateFR(r.end)}) – évaluations ${typeLabel}`],
        ['Notes sur 10 ; note d’une compétence = moyenne des critères évalués ; note d’une évaluation = moyenne des compétences évaluées.'],
        [],
        ['Date', 'Intitulé', 'Lieu', 'Compétences', 'Nombre de critères', 'Élèves', 'Séance'],
        ...evals.map((e) => [
          dateFR(e.date),
          e.title,
          e.type === 'entreprise' ? `Entreprise${e.place ? ' – ' + e.place : ''}` : 'École',
          compsOf(e).map(compName).join(', '),
          Object.values(e.selection).reduce((n, l) => n + l.length, 0),
          e.students.length,
          (() => {
            const g = groups.find((x) => x.evals.includes(e));
            return g.evals.length > 1 ? `${g.evals.indexOf(e) + 1} / ${g.evals.length}` : '';
          })(),
        ]),
      ],
      [12, 40, 22, 30, 18, 8, 8],
    ),
    'Évaluations',
  );

  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  const name = `Notes_${cls?.name ?? classId}_${r.name}${type === 'all' ? '' : '_' + type}.xlsx`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\-.]+/g, '_');
  await shareOrDownload(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  return evals.length;
}

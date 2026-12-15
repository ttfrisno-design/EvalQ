// Rubriques de classement des évaluations (mêmes rubriques que l'Atelier électricité).
import { compById, normTitle } from './store.js';
import { ATELIER_ACTIVITES } from './forms-ref.js';

export const RUBRIQUES = [
  { id: 'symboles', label: 'Symboles', num: '0' },
  { id: 'base', label: 'Câblage de base', num: '1' },
  { id: 'residentiel', label: 'Installations électriques dans les bâtiments résidentiels', num: '2' },
  { id: 'tertiaire', label: 'Installations tertiaires CFA', num: '3' },
  { id: 'sysind', label: 'Systèmes industriels', num: '4' },
  { id: 'puissance', label: 'Puissance', num: '5' },
  { id: 'securite', label: 'Sécurité électrique', num: '6' },
  { id: 'electrotech', label: 'Électrotechnique', num: '7' },
  { id: 'mes', label: 'Mise en service', num: '8' },
  { id: 'prof', label: 'Exercices du professeur', num: '+' },
  { id: 'epreuves', label: 'Épreuves', num: 'E' },
  { id: 'qcm', label: 'QCM', num: 'Q' },
  { id: 'pfmp', label: 'PFMP / entreprise', num: '' },
  { id: 'comportement', label: 'Comportement', num: '' },
  { id: 'autres', label: 'Autres', num: '' },
];
// Groupes du catalogue de l'Atelier → rubrique
const GROUP_RUB = { symboles: 'symboles', base: 'base', fonctions: 'sysind', guide: 'sysind', puissance: 'puissance' };
export const rubriqueById = (id) => RUBRIQUES.find((r) => r.id === id) || RUBRIQUES.at(-1);

// Intitulés des activités de l'Atelier, sans « Câblage n : » ni les calibres entre parenthèses.
const strip = (s) =>
  normTitle(s)
    .replace(/^cablage \d+ : /, '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .trim();
const ATELIER_INDEX = ATELIER_ACTIVITES.flatMap((g) => g.items.map((i) => ({ rub: GROUP_RUB[g.id] || 'autres', key: strip(i) }))).sort(
  (a, b) => b.key.length - a.key.length,
);

/** Rubrique d'une évaluation : choisie à la main, sinon devinée d'après l'intitulé et le contenu. */
export function rubriqueOf(e) {
  if (e.rubrique && RUBRIQUES.some((r) => r.id === e.rubrique)) return e.rubrique;
  return guessRubrique(e);
}

export function guessRubrique(e) {
  if (e.source === 'pfmp' || e.type === 'entreprise') return 'pfmp';
  const comps = Object.keys(e.selection || {}).filter((c) => e.selection[c]?.length);
  if (comps.length && comps.every((c) => compById(c)?.behavior)) return 'comportement';
  const t = strip(e.title).replace(/^atelier cablage\s*[-–]\s*/, '');
  // Activité de l'Atelier câblage reconnue par son nom
  const hit = ATELIER_INDEX.find((a) => t === a.key || (a.key.length > 6 && t.includes(a.key)));
  if (hit) return hit.rub;
  if (/\bqcm\b/.test(t)) return 'qcm';
  if (/symbole/.test(t)) return 'symboles';
  if (/\b(ccf|epreuve|examen|bac|e2|e31|e32|e33|e2-1|e2-2)\b/.test(t)) return 'epreuves';
  if (/exercice du professeur|exercices du professeur/.test(t)) return 'prof';
  if (/mise en service|essai|mesure/.test(t)) return 'mes';
  if (/securite|habilitation|consignation|risque electrique/.test(t)) return 'securite';
  if (/tertiaire|\bcfa\b|courant faible|\bvdi\b|reseau informatique|alarme|\bssi\b/.test(t)) return 'tertiaire';
  if (/residentiel|logement|habitat|tableau de communication|gtl|nf c 15-100/.test(t)) return 'residentiel';
  if (/platine|cablage guide|armoire|convoyeur|automate|ladder|grafcet|sfc|fbd|capteur|detecteur|module logique|bouton poussoir|temporisation|systeme industriel/.test(t))
    return 'sysind';
  if (/puissance|triphase|moteur asynchrone|relais thermique|sectionneur|transformateur|demarrage/.test(t)) return 'puissance';
  if (/electrotechnique|loi d.ohm|resistance|tension|intensite|courant alternatif|condensateur|bobine/.test(t)) return 'electrotech';
  if (/allumage|va-et-vient|va et vient|telerupteur|minuterie|prise|sonnette|interrupteur horaire|televariateur|contacteur heures creuses/.test(t))
    return 'base';
  return 'autres';
}

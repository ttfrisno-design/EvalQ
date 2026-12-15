// Contenu des formulaires vie scolaire (repris des formulaires du lycée).

export const INCIDENT = {
  degrees: [
    ['info', 'Information'],
    ['grave', 'Grave'],
    ['tres', 'Très grave'],
    ['except', 'Exceptionnellement grave'],
  ],
  natures: [
    ['violencePhys', 'Violence physique'],
    ['intrusion', 'Intrusion'],
    ['perturbation', 'Perturbation de cours'],
    ['violenceVerb', 'Violence verbale (insultes...)'],
    ['vol', 'Vol'],
    ['refus', 'Refus de travail'],
    ['insolence', 'Insolence'],
    ['degradation', 'Dégradation de matériel'],
    ['oublis', 'Oublis répétés de matériel'],
  ],
  followups: [
    ['classe', 'Traité en classe'],
    ['excuses', 'Excuses'],
    ['famille', 'Entretien famille'],
    ['travail', 'Travail supplémentaire, signé'],
    ['retenue', 'Retenue'],
  ],
  recipients: [
    ['direction', 'Direction'],
    ['cpe', 'CPE'],
    ['pp', 'Professeur Principal'],
    ['autre', 'Autre'],
  ],
};

export const FORM_KINDS = {
  incident: { label: 'Rapport d’incident / d’exclusion', short: 'Rapport' },
  retenue: { label: 'Demande de retenue', short: 'Retenue' },
  absence: { label: 'Demande d’autorisation d’absence', short: 'Absence' },
};

/** Année scolaire d'une date (« 2026-2027 »). */
export function schoolYear(iso) {
  const d = iso ? new Date(iso + 'T12:00:00') : new Date();
  const y = d.getFullYear();
  return d.getMonth() >= 7 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

// Listes proposées dans la demande de retenue (modifiables dans Réglages).
export const DEFAULT_RETENUE_MOTIFS = [
  'Refus de travail',
  'Travail non fait / devoir non rendu',
  'Oublis répétés de matériel',
  'Comportement perturbateur en cours',
  'Bavardages répétés malgré les avertissements',
  'Insolence envers un adulte',
  'Langage inapproprié',
  'Usage du téléphone portable en cours',
  'Retards répétés',
  'Non-respect des règles de sécurité à l’atelier',
  'Non-port de la tenue de travail / des EPI',
  'Dégradation de matériel',
];

export const DEFAULT_RETENUE_TRAVAUX = [
  'Exercice sur l’Atelier câblage (schéma à câbler)',
  'Schéma de commande et de puissance à réaliser',
  'Schéma développé d’un démarrage moteur (direct, 2 sens, étoile-triangle)',
  'Schéma architectural / unifilaire d’une installation domestique',
  'Identification des symboles et appareils d’un schéma',
  'Exercices de calcul (loi d’Ohm, puissances, sections de câbles)',
  'Fiche de révision : règles de sécurité et habilitation électrique',
  'Recherche documentaire : fiche technique d’un appareil',
  'Rattrapage du travail non fait en cours',
  'Rédaction : réflexion sur l’incident et engagement de comportement',
  'Lecture du règlement intérieur et questionnaire',
];

/** Texte complet à partir des choix cochés et du texte libre. */
export const composeChoices = (choices = [], other = '') =>
  [...choices, other.trim()].filter(Boolean).map((t) => (/[.!?]$/.test(t) ? t : t + '.')).join(' ');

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

// Activités de l'Atelier câblage proposées comme travail à faire en retenue.
const cab = (n, t) => `Câblage ${n} : ${t}`;
export const ATELIER_ACTIVITES = [
  {
    id: 'symboles',
    label: '0 · Symboles',
    prefix: '',
    items: [
      'Symboles 1 : les incontournables',
      'Symboles 2 : la commande',
      'Symboles 3 : la puissance',
      'Symboles 4 : protection et transformation',
    ],
  },
  {
    id: 'base',
    label: '1 · Câblage de base',
    prefix: '',
    items: [
      cab(1, 'Simple allumage (C16)'),
      cab(2, 'Circuit prises (C20)'),
      cab(3, 'Prise commandée (C16)'),
      cab(4, 'Double allumage (C16)'),
      cab(5, 'Va-et-vient (C16)'),
      cab(6, 'Va-et-vient + BAES (C16 + C2)'),
      cab(7, 'Sonnette (C16)'),
      cab(8, 'Télérupteur (C16)'),
      cab(9, 'Minuterie (C16)'),
      cab(10, 'Contacteur heures creuses (C20 + C2)'),
      cab(11, 'Contacteur de puissance (C20 + C2)'),
      cab(12, 'Interrupteur horaire (C16)'),
      cab(13, 'Interrupteur horaire électronique (C16)'),
      cab(14, 'Interrupteur horaire électronique avec relayage (C16 + C2)'),
      cab(15, 'Télévariateur (C16)'),
    ],
  },
  {
    id: 'fonctions',
    label: '4 · Systèmes industriels – Fonctions et composants',
    prefix: 'Systèmes industriels',
    items: [
      'Fiche 1 : boutons poussoirs (applications)',
      'Fiche 2 : contacteurs auxiliaires (applications)',
      'Fiche 3 : mémoires à relais (applications)',
      'Fiche 4 : temporisations (applications)',
      'Fiche 5 : signalisations lumineuses (applications)',
      'Fiche 6 : signalisations sonores (application)',
      'Fiche 8 : interrupteurs de position (applications)',
      'Fiche 9 : détecteurs photoélectriques (applications)',
      'Fiche 10 : modules logiques (applications)',
      'Fiche 11 : fonctions logiques (applications)',
      'Fiche 12 : programmation des modules logiques en FBD',
      'Fiche 13 : terminaux de dialogue (applications)',
      'Fiche 14 : capteurs de proximité (applications)',
      'Fiche 15 : capteurs sans fil (application)',
      'Fiche 16 : automates modulaires (applications)',
      'Fiche 17 : langage ladder (applications)',
      'Fiche 18 : programmation en SFC, bases (applications)',
      'Fiche 19 : programmation en SFC, programmes complexes',
    ],
  },
  {
    id: 'guide',
    label: '4 · Systèmes industriels – Câblage guidé des platines',
    prefix: 'Câblage guidé',
    items: [
      'Moteur, un sens de marche – puissance',
      'Moteur, un sens de marche – commande 24 V',
      'Moteur, deux sens de marche – puissance',
      'Moteur, deux sens de marche – commande 24 V',
      'Armoire de sécurité, folio 3 – alimentations',
      'Armoire de sécurité, folio 5 – module de sécurité',
      'Armoire de sécurité, folio 6 – commande des contacteurs',
      'Armoire de sécurité complète (CCF 1) – folios 3, 5 et 6',
      'Convoyeur, folio 3 – puissance',
      'Convoyeur, folio 4 – commande',
      'Convoyeur, folio 5 – commande (suite)',
    ],
  },
  {
    id: 'puissance',
    label: '5 · Puissance (avec le manuel « Chaîne de puissance »)',
    prefix: 'Puissance',
    items: [
      'Fiche 1 : démarrage direct, un sens de marche',
      'Fiche 2 : le risque électrique',
      'Fiche 3 : alimentation triphasée',
      'Fiche 4 : moteur asynchrone triphasé',
      'Fiche 5 : sectionneur porte-fusibles',
      'Fiche 6 : contacteur',
      'Fiche 7 : relais thermique',
      'Fiche 8 : transformateur d’équipement',
      'Fiche 9 : analyse du schéma de commande',
    ],
  },
];

/** Libellé complet d'une activité, tel qu'il apparaît dans la demande de retenue. */
export const atelierWork = (g, item) => `Atelier câblage – ${g.prefix ? g.prefix + ' – ' : ''}${item}`;
export const ATELIER_WORKS = new Set(ATELIER_ACTIVITES.flatMap((g) => g.items.map((i) => atelierWork(g, i))));

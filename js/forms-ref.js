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

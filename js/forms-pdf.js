// PDF des formulaires vie scolaire : rapport d'incident / d'exclusion, demande de retenue,
// demande d'autorisation d'absence (mises en page reprenant les formulaires du lycée).
import { studentById, classById } from './store.js';
import { etab } from './pfmp.js';
import { getMedia } from './media.js';
import { INCIDENT, schoolYear } from './forms-ref.js';

const clean = (s) =>
  String(s ?? '')
    .replace(/[’‘]/g, "'")
    .replace(/[“”«»]/g, '"')
    .replace(/…/g, '...')
    .replace(/[–—]/g, '-')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .replace(/[^\x00-\xFF]/g, '');
const dateFR = (iso) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR') : '');
const studentLabel = (sid) => {
  const s = studentById(sid);
  return s ? `${s.nom} ${s.prenom} (${classById(s.classId)?.name || s.classId})` : '';
};

function newDoc() {
  const { jsPDF } = window.jspdf;
  return new jsPDF({ unit: 'mm', format: 'a4' });
}

/** En-tête « République française | lycée ». */
function header(doc, withAddress = false) {
  const e = etab();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(20);
  doc.text(['RÉPUBLIQUE', 'FRANÇAISE'].map(clean), 15, 15);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(6);
  doc.text(['Liberté', 'Égalité', 'Fraternité'].map(clean), 15, 23);
  doc.setDrawColor(120);
  doc.line(40, 11, 40, 20);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text(clean(e.schoolName), 42, 14);
  if (withAddress) {
    doc.setFontSize(10);
    const lines = [e.schoolName, ...String(e.schoolAddress || '').split(/,\s*/), e.schoolPhone].filter(Boolean).map(clean);
    doc.text(lines, 140, 13);
  }
}

/** Case à cocher (carré + croix). */
function box(doc, x, y, checked, size = 3) {
  doc.setDrawColor(40);
  doc.rect(x, y - size + 0.4, size, size);
  if (checked) {
    doc.setLineWidth(0.5);
    doc.line(x + 0.5, y - size + 0.9, x + size - 0.5, y - 0.1);
    doc.line(x + size - 0.5, y - size + 0.9, x + 0.5, y - 0.1);
    doc.setLineWidth(0.2);
  }
}
/** Option ronde (radio). */
function radio(doc, x, y, checked, r = 2) {
  doc.setDrawColor(40);
  doc.circle(x + r, y - r + 0.5, r);
  if (checked) {
    doc.setFillColor(20, 20, 20);
    doc.circle(x + r, y - r + 0.5, r - 0.9, 'F');
  }
}
function checkItem(doc, x, y, checked, label, fs = 10) {
  box(doc, x, y, checked);
  doc.setFontSize(fs);
  doc.text(clean(label), x + 4.5, y);
}

async function image(doc, ref, x, y, w, h) {
  const url = await getMedia(ref);
  if (!url) return;
  const s = await new Promise((res) => {
    const i = new Image();
    i.onload = () => res({ w: i.naturalWidth, h: i.naturalHeight });
    i.onerror = () => res(null);
    i.src = url;
  });
  if (!s) return;
  const r = Math.min(w / s.w, h / s.h);
  doc.addImage(url, url.startsWith('data:image/png') ? 'PNG' : 'JPEG', x, y, s.w * r, s.h * r);
}

const fileName = (base) =>
  `${base}.pdf`
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\w\-.]+/g, '_');

// ======================================================================
// Rapport d'incident / d'exclusion
// ======================================================================

export async function incidentPDF(f) {
  const d = f.data;
  const doc = newDoc();
  const W = doc.internal.pageSize.getWidth();
  header(doc);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  radio(doc, 70, 20, d.kind !== 'exclusion', 2.6);
  doc.text(clean('Rapport d’incident'), 78, 20);
  radio(doc, 70, 28, d.kind === 'exclusion', 2.6);
  doc.text(clean('Rapport d’exclusion'), 78, 28);
  doc.setFontSize(10);
  doc.text(clean(`Année ${schoolYear(d.date)}`), 84, 34);

  const authors = [...(d.studentIds || []).map(studentLabel), d.authorsOther].filter(Boolean).join('\n');
  doc.autoTable({
    startY: 40,
    theme: 'grid',
    styles: { fontSize: 9.5, cellPadding: 1.6, lineColor: 40, lineWidth: 0.2, textColor: 20, valign: 'top' },
    headStyles: { fillColor: [255, 255, 255], textColor: 20, fontStyle: 'normal', halign: 'center', fontSize: 11 },
    columnStyles: { 0: { cellWidth: 38 }, 1: { cellWidth: 52 } },
    head: [[{ content: 'Auteur du rapport', colSpan: 2 }, clean('Auteur(s) de l’incident')]],
    body: [
      ['Nom :', clean(d.reporterName), { content: clean(`IDENTIFIÉ(S) : Nom(s), Prénom(s), classe(s)\n${authors}`), rowSpan: 2 }],
      [clean('Qualité :\nProfesseur, vie scolaire, autre'), clean(d.reporterRole)],
      [clean('Date, heure, lieu de l’incident'), clean([dateFR(d.date), d.time, d.place].filter(Boolean).join(' - ')), clean(`Témoins éventuels : ${d.witnesses || ''}`)],
      ['Date de remise de rapport', clean(dateFR(d.reportDate)), clean(`NON IDENTIFIÉ : ${d.unidentified || ''}`)],
    ].map((r) => r.map((c) => (typeof c === 'string' ? clean(c) : c))),
  });
  let y = doc.lastAutoTable.finalY + 5;
  doc.setFontSize(7.5);
  const rappel = doc.splitTextToSize(
    clean(
      'Rappel : Le rapport doit être rédigé d’une façon aussi circonstanciée que possible, afin de pouvoir être, le cas échéant, communiqué aux parents des élèves et à l’autorité académique. Tout incident entraîne la rédaction d’un rapport, tout particulièrement lorsqu’il s’agit d’une exclusion de cours.',
    ),
    W - 34,
  );
  doc.rect(15, y, W - 30, rappel.length * 3.2 + 3);
  doc.text(rappel, 17, y + 3.6);
  y += rappel.length * 3.2 + 9;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('I.   LE MOTIF', 25, y);
  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(clean('Degré des faits reprochés :'), 40, y);
  y += 7;
  let x = 17;
  for (const [k, l] of INCIDENT.degrees) {
    checkItem(doc, x, y, d.degree === k, l);
    x += doc.getTextWidth(clean(l)) + 11;
  }
  y += 8;
  doc.text(clean('Nature des faits reprochés :'), 40, y);
  y += 2;
  const nat = INCIDENT.natures;
  const rows = [];
  for (let i = 0; i < nat.length; i += 3) rows.push(nat.slice(i, i + 3));
  doc.autoTable({
    startY: y,
    theme: 'grid',
    margin: { left: 15, right: 15 },
    styles: { fontSize: 9.5, cellPadding: { left: 6, top: 1.3, bottom: 1.3, right: 1 }, lineColor: 40, lineWidth: 0.2, textColor: 20 },
    body: [
      ...rows.map((r) => r.map(([, l]) => clean(l))),
      [{ content: clean(`Autres (à préciser) : ${d.natureOther || ''}`), colSpan: 3 }],
    ],
    didDrawCell(c) {
      if (c.section !== 'body') return;
      const isOther = c.row.index === rows.length;
      const key = isOther ? 'autre' : rows[c.row.index][c.column.index]?.[0];
      if (!key) return;
      box(doc, c.cell.x + 1.5, c.cell.y + 4.2, isOther ? !!d.natureOther || (d.natures || []).includes('autre') : (d.natures || []).includes(key), 2.8);
    },
  });
  y = doc.lastAutoTable.finalY + 6;
  doc.text(clean('Description circonstanciée des faits :'), 40, y);
  y += 2;
  const desc = doc.splitTextToSize(clean(d.description || ''), W - 36);
  const dh = Math.max(36, desc.length * 4.3 + 6);
  if (y + dh > 270) {
    doc.addPage();
    y = 15;
  }
  doc.rect(15, y, W - 30, dh);
  doc.text(desc, 18, y + 5);
  y += dh + 8;

  if (y > 225) {
    doc.addPage();
    y = 20;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(clean('II.   SUIVI (En cas d’exclusion de cours, il ne peut y avoir cumul de punition)'), 25, y);
  y += 2;
  const col = (list, sel, extra) =>
    list.map(([k, l]) => `${(sel || []).includes(k) ? '[X]' : '[  ]'} ${l}${k === 'autre' && extra ? ' : ' + extra : ''}`).join('\n');
  doc.autoTable({
    startY: y,
    theme: 'grid',
    margin: { left: 15, right: 15 },
    styles: { fontSize: 9, cellPadding: 1.6, lineColor: 40, lineWidth: 0.2, textColor: 20, valign: 'top' },
    headStyles: { fillColor: [255, 255, 255], textColor: 20, fontStyle: 'bold' },
    head: [[clean('Suite donnée et/ou demandée par l’auteur du rapport'), 'Rapport transmis à', clean('Suite donnée'), clean('Suivi assuré par...')]],
    body: [
      [
        clean(col(INCIDENT.followups, d.followups)),
        clean(col(INCIDENT.recipients, d.sentTo, d.sentToOther)),
        clean('\n\n\nLe :      /      / 20...'),
        clean(col(INCIDENT.recipients, d.followedBy)),
      ],
    ],
  });
  y = doc.lastAutoTable.finalY + 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('SIGNATURE :', 17, y);
  doc.line(17, y + 0.6, 40, y + 0.6);
  await image(doc, d.signature, 45, y - 4, 55, 22);

  const who = (d.studentIds || []).map((sid) => studentById(sid)?.nom).filter(Boolean).join('_');
  return { blob: doc.output('blob'), filename: fileName(`Rapport_${d.kind === 'exclusion' ? 'exclusion' : 'incident'}_${d.date}_${who || 'eleve'}`) };
}

// ======================================================================
// Demande de retenue (une page par élève)
// ======================================================================

export async function retenuePDF(f) {
  const d = f.data;
  const doc = newDoc();
  const W = doc.internal.pageSize.getWidth();
  const ids = d.studentIds || [];
  for (let i = 0; i < ids.length; i++) {
    if (i) doc.addPage();
    const s = studentById(ids[i]);
    header(doc, true);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('DEMANDE DE RETENUE', W / 2, 42, { align: 'center' });
    const tw = doc.getTextWidth('DEMANDE DE RETENUE');
    doc.rect(W / 2 - tw / 2 - 2, 35.5, tw + 4, 9);
    doc.rect(15, 50, W - 30, 230);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    let y = 62;
    const field = (label, value, x, w) => {
      doc.text(clean(label), x, y);
      const lx = x + doc.getTextWidth(clean(label)) + 1;
      doc.setLineDashPattern([0.4, 0.8], 0);
      doc.line(lx, y + 0.8, x + w, y + 0.8);
      doc.setLineDashPattern([], 0);
      doc.setFont('helvetica', 'bold');
      doc.text(clean(value || ''), lx + 1, y - 0.3);
      doc.setFont('helvetica', 'normal');
    };
    field('NOM :', s?.nom, 25, 75);
    field('Prénom :', s?.prenom, 110, 80);
    y += 10;
    field('Classe :', classById(s?.classId)?.name || '', 25, 70);
    y += 10;
    field('Date de l’incident :', dateFR(d.date), 25, 95);
    y += 10;
    field('Retenue donnée par M/Mme', d.teacherName, 25, 100);
    field('Professeur de', d.discipline, 128, 62);
    y += 10;
    field('Nombre d’heure(s) souhaité :', d.hours ? String(d.hours) : '', 25, 85);
    y += 13;
    const block = (title, text) => {
      doc.setFont('helvetica', 'bold');
      doc.text(clean(title), 25, y);
      doc.line(25, y + 0.8, 25 + doc.getTextWidth(clean(title.replace(' :', ''))), y + 0.8);
      doc.setFont('helvetica', 'normal');
      y += 8;
      const lines = doc.splitTextToSize(clean(text || ''), W - 55);
      const n = Math.max(5, lines.length);
      for (let k = 0; k < n; k++) {
        doc.setLineDashPattern([0.4, 0.8], 0);
        doc.line(25, y + k * 8 + 0.8, W - 30, y + k * 8 + 0.8);
        doc.setLineDashPattern([], 0);
        if (lines[k]) doc.text(lines[k], 26, y + k * 8);
      }
      y += n * 8 + 4;
    };
    block('MOTIF DE LA RETENUE :', d.motif);
    block('TRAVAIL A FAIRE :', d.work);
    // Cadre réservé à la vie scolaire
    const by = Math.max(y + 2, 218);
    doc.rect(22, by, W - 47, 36);
    doc.text('Mis en retenue :', 25, by + 8);
    doc.text(clean('le .................................................. de .................... à ........................'), 25, by + 15);
    doc.text('Commentaires :', 25, by + 24);
    doc.setFont('helvetica', 'italic');
    doc.text(clean('Cadre réservé à la vie scolaire'), W - 28, by + 33, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(
      doc.splitTextToSize(clean('LA RETENUE DEVRA SYSTEMATIQUEMENT ETRE REMISE AU BUREAU DE LA VIE SCOLAIRE, AVEC LE TRAVAIL A EFFECTUER.'), W - 55),
      25,
      by + 46,
    );
  }
  const names = ids.map((sid) => studentById(sid)?.nom).filter(Boolean);
  return { blob: doc.output('blob'), filename: fileName(`Demande_retenue_${d.date}_${names.length > 3 ? names.length + '_eleves' : names.join('_')}`) };
}

// ======================================================================
// Demande d'autorisation d'absence
// ======================================================================

export async function absencePDF(f) {
  const d = f.data;
  const doc = newDoc();
  const W = doc.internal.pageSize.getWidth();
  const e = etab();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text(clean(e.schoolName), 15, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(clean('DEMANDE D’AUTORISATION D’ABSENCE'), W / 2 + 10, 20, { align: 'center' });
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9.5);
  doc.text(clean('(à établir au moins 48h avant l’absence)'), W / 2 + 10, 27, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  let y = 40;
  const dotted = (label, value, x, x2, bold = true) => {
    doc.text(clean(label), x, y);
    const lx = x + doc.getTextWidth(clean(label)) + 1;
    doc.setLineDashPattern([0.4, 0.8], 0);
    doc.line(lx, y + 0.8, x2, y + 0.8);
    doc.setLineDashPattern([], 0);
    if (value) {
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.text(clean(value), lx + 1, y - 0.3);
      doc.setFont('helvetica', 'normal');
    }
  };
  dotted('DATE DE LA DEMANDE :', dateFR(d.requestDate), 72, 140);
  y += 11;
  dotted('NOM :', d.nom, 15, 100);
  dotted('PRENOM :', d.prenom, 102, W - 15);
  y += 8;
  dotted('Grade – discipline :', d.grade, 15, W - 15);
  y += 8;
  doc.text(clean('Sollicite l’autorisation de m’absenter le :'), 15, y);
  y += 8;
  const multi = d.endDate && d.endDate !== d.startDate;
  dotted('', multi ? `du ${dateFR(d.startDate)} au ${dateFR(d.endDate)}` : dateFR(d.startDate), 15, 105);
  dotted('de', d.startTime, 108, 145);
  dotted('à', d.endTime, 148, W - 15);
  y += 8;
  dotted('Pour le motif suivant (joindre justificatif) :', d.motif, 15, W - 15);
  if (d.motif && doc.getTextWidth(clean(d.motif)) > 95) {
    y += 6;
    doc.setFont('helvetica', 'bold');
    doc.text(doc.splitTextToSize(clean(d.motif), W - 30), 15, y);
    doc.setFont('helvetica', 'normal');
    y += 4;
  }
  y += 9;
  doc.setFont('helvetica', 'bolditalic');
  doc.text(clean('•  Les professeurs :'), 17, y);
  doc.setFont('helvetica', 'normal');
  y += 8;
  dotted('Classes concernées par l’absence :', d.classes, 15, W - 15);
  y += 6;
  doc.text(clean('Récupération des heures proposées :'), 15, y + 5);
  const rec = (d.recovery || []).filter((r) => r.classe || r.jour || r.heure);
  doc.autoTable({
    startY: y,
    margin: { left: 82, right: 15 },
    theme: 'grid',
    styles: { fontSize: 9.5, cellPadding: 1.3, lineColor: 40, lineWidth: 0.2, textColor: 20, halign: 'center' },
    headStyles: { fillColor: [255, 255, 255], textColor: 20, fontStyle: 'normal' },
    head: [['Classe(s)', 'Jour(s)', 'Heure(s)']],
    body: [...rec.map((r) => [r.classe, r.jour, r.heure].map(clean)), ...Array.from({ length: Math.max(0, 3 - rec.length) }, () => ['', '', ''])],
  });
  y = doc.lastAutoTable.finalY + 8;
  doc.setFont('helvetica', 'bolditalic');
  doc.text(clean('•  Les administratifs et Les CPE :'), 17, y);
  doc.setFont('helvetica', 'normal');
  y += 8;
  dotted('Récupération des heures proposées : le', '', 15, 120);
  dotted('de', '', 122, 160);
  dotted('à', '', 162, W - 15);
  y += 8;
  doc.setFont('helvetica', 'bolditalic');
  doc.text(clean('•  Les AED :'), 17, y);
  doc.setFont('helvetica', 'normal');
  y += 8;
  doc.text('Avis des CPE :', 15, y);
  radio(doc, 42, y, false);
  doc.text('accord', 47, y);
  radio(doc, 110, y, false);
  doc.text('refus', 115, y);
  y += 8;
  doc.text(clean('Signature de l’intéressé/e'), 110, y);
  await image(doc, d.signature, 110, y + 2, 55, 18);
  y += 22;
  doc.setLineDashPattern([1, 1], 0);
  doc.line(10, y, W - 10, y);
  doc.setLineDashPattern([], 0);
  y += 9;
  doc.setFont('helvetica', 'bold');
  doc.text(clean('Décision du Proviseur :'), 15, y);
  doc.setFont('helvetica', 'normal');
  y += 9;
  radio(doc, 45, y, false);
  doc.text('accord', 50, y);
  radio(doc, 110, y, false);
  doc.text('refus', 115, y);
  y += 8;
  checkItem(doc, 45, y, false, 'Avec récupération', 10.5);
  y += 8;
  checkItem(doc, 45, y, false, 'Sans récupération', 10.5);
  doc.text('Date : ............................', 110, y + 4);
  doc.text('Le Proviseur', 110, y + 11);
  y += 18;
  doc.text('*'.repeat(95), 10, y);
  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.text('Proviseur-adjoint :', 15, y);
  doc.setFont('helvetica', 'normal');
  y += 9;
  checkItem(doc, 45, y, false, 'Changement possible', 10.5);
  doc.text('Ou', 92, y);
  checkItem(doc, 100, y, false, 'Changement proposé : .................................', 10.5);
  y += 8;
  checkItem(doc, 45, y, false, 'Modification effectuée sur EDT', 10.5);
  y += 12;
  doc.text('Date : ............................', 110, y);
  doc.text('Le Proviseur-Adjoint', 110, y + 7);

  return { blob: doc.output('blob'), filename: fileName(`Demande_absence_${d.nom || ''}_${d.startDate || ''}`) };
}

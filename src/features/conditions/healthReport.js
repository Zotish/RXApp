/* =============================================
   VEDA - Personal health summary (PDF)
   jsPDF's built-in fonts only cover Latin text, so condition names are
   resolved to English from the local database by id where possible, and a
   name written in Bangla is drawn by the browser and placed as a picture.
   ============================================= */
import { conditionDatabase } from '../../data/medicalData';
import { ageLabel } from './conditionSearch.js';
import { parseServerDate } from '../../utils/format';

const LATIN_ONLY = /^[\u0020-\u024F\s]*$/;

function englishName({ condition, name }) {
  // Older entries only kept the name, which may be the Bangla one.
  const match = conditionDatabase.find((c) => (condition ? c.id === condition : c.translations?.bn?.name === name));
  if (match) return match.name;
  return name && LATIN_ONLY.test(name) ? name : 'Health check';
}

const PICTURE_PX = 48; // the size the name is drawn at; it is placed at the size of the text beside it
const BANGLA_FONTS = '"Noto Sans Bengali", "Hind Siliguri", system-ui, sans-serif';

/** A line of text as a picture, for writing the PDF's own fonts cannot show. Null where there is no canvas to draw on. */
async function textPicture(text) {
  if (typeof document === 'undefined') return null;
  try { await document.fonts?.load(`${PICTURE_PX}px ${BANGLA_FONTS}`, text); } catch { /* the phone's own Bangla font will do */ }
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d');
  if (!pen) return null;
  pen.font = `${PICTURE_PX}px ${BANGLA_FONTS}`;
  canvas.width = Math.ceil(pen.measureText(text).width) + 12;
  canvas.height = Math.ceil(PICTURE_PX * 1.6);
  // On white, as a JPEG: the page behind it is white, and the file stays a few kilobytes instead of a hundred.
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.font = `${PICTURE_PX}px ${BANGLA_FONTS}`; // a new size clears what was set
  pen.fillStyle = '#1d332c';
  pen.fillText(text, 6, Math.round(PICTURE_PX * 1.15));
  return { data: canvas.toDataURL('image/jpeg', 0.92), width: canvas.width, height: canvas.height, baseline: Math.round(PICTURE_PX * 1.15) };
}

/**
 * `name`: whose report it is. `familyProfile`: it is a family member's, kept on this device: the account's
 * email and phone are then left out, because they are not that person's.
 */
export async function downloadHealthReport(user, history, { name = user?.name, familyProfile = false } = {}) {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const green = [23, 92, 75];
  const dark = [29, 51, 44];
  const muted = [110, 125, 120];
  const W = doc.internal.pageSize.getWidth();

  doc.setFillColor(...green);
  doc.rect(0, 0, W, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('Veda', 14, 15.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Personal health summary', 34, 15.5);
  doc.setFontSize(8.5);
  doc.text(new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), W - 14, 15.5, { align: 'right' });

  const details = familyProfile ? [['Name', name]] : [
    ['Name', name],
    ['Email', user?.email],
    ['Phone', user?.phone],
    ['Member since', parseServerDate(user?.created_at)?.toLocaleDateString('en-GB')],
  ];

  doc.setTextColor(...dark);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Profile', 14, 36);
  doc.setFontSize(9.5);
  const MM_PER_PX = (9.5 * 0.3528) / PICTURE_PX; // a picture of text is scaled to the 9.5 pt of the text around it
  for (const [i, [label, value]] of details.entries()) {
    const y = 44 + i * 6;
    doc.setFont('helvetica', 'bold');
    doc.text(label, 14, y);
    doc.setFont('helvetica', 'normal');
    const text = value ? String(value) : '';
    const picture = text && !LATIN_ONLY.test(text) ? await textPicture(text) : null;
    if (picture) doc.addImage(picture.data, 'JPEG', 50 - 6 * MM_PER_PX, y - picture.baseline * MM_PER_PX, picture.width * MM_PER_PX, picture.height * MM_PER_PX);
    else doc.text(text && LATIN_ONLY.test(text) ? text : '—', 50, y);
  }

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Symptom checks', 14, 76);

  const rows = history.slice(0, 30).map((h) => [
    parseServerDate(h.at)?.toLocaleDateString('en-GB') || '—',
    englishName(h),
    ageLabel(h.age, 'en') || '—',
  ]);

  autoTable(doc, {
    startY: 80,
    head: [['Date', 'Condition', 'Age group']],
    body: rows.length ? rows : [['—', 'No checks recorded yet', '—']],
    theme: 'striped',
    headStyles: { fillColor: green, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
    styles: { fontSize: 9, cellPadding: 3 },
    alternateRowStyles: { fillColor: [244, 248, 245] },
  });

  const y = doc.lastAutoTable.finalY + 10;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(...muted);
  doc.text(
    'This summary lists the conditions you looked up in Veda. It is not a diagnosis or a prescription. Share it with your doctor for context only.',
    14, y, { maxWidth: W - 28 },
  );

  // Letters of any writing stay in the file's name: a Bangla name is a name too.
  const slug = String(name || 'patient').replace(/[^\p{L}\p{M}\p{N}]+/gu, '_').replace(/^_|_$/g, '') || 'patient';
  doc.save(`Veda_Health_Summary_${slug}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

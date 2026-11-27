/* =============================================
   VEDA - Personal health summary (PDF)
   jsPDF's built-in fonts only cover Latin text, so condition names are
   resolved to English from the local database by id where possible.
   ============================================= */
import { conditionDatabase } from '../../data/medicalData';
import { ageLabel } from '../../features/conditions/conditionSearch';
import { parseServerDate } from '../../utils/format';

const LATIN_ONLY = /^[\u0020-\u024F\s]*$/;

function englishName(entry) {
  const id = entry.follow_up_answers?.condition_id || entry.condition_id;
  const match = id && conditionDatabase.find((c) => c.id === id);
  if (match) return match.name;
  const candidates = [
    entry.condition_name,
    ...(Array.isArray(entry.matched_conditions) ? entry.matched_conditions : []),
    ...(Array.isArray(entry.symptoms) ? entry.symptoms : []),
  ].filter(Boolean);
  const latin = candidates.find((c) => LATIN_ONLY.test(c));
  if (latin) return latin;
  // Look the Bangla name up in the database.
  const bnMatch = conditionDatabase.find((c) => candidates.includes(c.translations?.bn?.name));
  return bnMatch ? bnMatch.name : 'Health check';
}

export async function downloadHealthReport(user, history) {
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

  const safe = (v) => (v && LATIN_ONLY.test(String(v)) ? String(v) : '—');
  const details = [
    ['Name', safe(user?.name)],
    ['Email', safe(user?.email)],
    ['Phone', safe(user?.phone)],
    ['Member since', parseServerDate(user?.created_at)?.toLocaleDateString('en-GB') || '—'],
  ];

  doc.setTextColor(...dark);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Profile', 14, 36);
  doc.setFontSize(9.5);
  details.forEach(([k, v], i) => {
    doc.setFont('helvetica', 'bold');
    doc.text(k, 14, 44 + i * 6);
    doc.setFont('helvetica', 'normal');
    doc.text(v, 50, 44 + i * 6);
  });

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Symptom checks', 14, 76);

  const rows = history.slice(0, 30).map((h) => [
    parseServerDate(h.created_at)?.toLocaleDateString('en-GB') || '—',
    englishName(h),
    ageLabel(h.follow_up_answers?.age_group || h.age_group, 'en') || '—',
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

  const slug = (user?.name || 'patient').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'patient';
  doc.save(`Veda_Health_Summary_${slug}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

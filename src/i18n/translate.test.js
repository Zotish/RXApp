import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_CLINIC_NAME, DUE_FILTERS, FAMILY_ROLES, FOLLOW_LEADS, FOLLOW_STATUSES, PLANS, READINESS_ITEMS, RECORD_KINDS, SAMPLE_CLINIC_NAME, emptyCare, sampleCare,
} from '../care/careStore.js';
import { ALERT_KINDS } from '../care/voiceAlerts.js';
import { BODY_AREAS } from '../features/conditions/bodyAreas.js';
import { KIND_NAMES } from '../features/nearby/kinds.js';
import { CHAMBER_TABS, PATIENT_TABS } from '../ui/screens.js';
import bangla from './bangla.js';
import { formatDay, formatTime, translate } from './translate.js';

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FOLDERS = ['ui', 'care', 'pages', 'features', 'components', 'i18n'];
const NOT_THESE = /CareTools|AgeSelect|Admin|translations|\.test\./; // unused, English-only, or their own texts

const files = FOLDERS.flatMap((dir) => readdirSync(path.join(SRC, dir), { recursive: true, encoding: 'utf8' })
  .filter((f) => /\.jsx?$/.test(f) && !NOT_THESE.test(f)).map((f) => path.join(SRC, dir, f)));

/** Every phrase written as t('…'), including both sides of t(x ? '…' : '…'). */
function phrasesIn(source) {
  const text = String.raw`'((?:[^'\\]|\\.)*)'`;
  const direct = [...source.matchAll(new RegExp(String.raw`\bt\(\s*${text}`, 'g'))].map((m) => m[1]);
  const either = [...source.matchAll(new RegExp(String.raw`\bt\([^()']*\?\s*${text}\s*:\s*${text}`, 'g'))].flatMap((m) => [m[1], m[2]]);
  return [...direct, ...either].map((p) => p.replaceAll("\\'", "'"));
}

test('every phrase on a screen has a Bangla version', () => {
  const used = new Set(files.flatMap((f) => phrasesIn(readFileSync(f, 'utf8'))));
  assert.ok(used.size > 400, `found ${used.size} phrases`);
  assert.deepEqual([...used].filter((p) => bangla[p] === undefined).sort(), []);
});

test('lists shown through t(…) have Bangla versions too', () => {
  const sample = sampleCare('2026-12-14');
  const lists = [
    ...RECORD_KINDS, ...FAMILY_ROLES, ...FOLLOW_LEADS, ...FOLLOW_STATUSES, ...DUE_FILTERS, ...READINESS_ITEMS,
    ...PLANS.flatMap((p) => [p.id, p.desc]), ...ALERT_KINDS.map((k) => k.label), ...BODY_AREAS.map((a) => a.label),
    ...[...PATIENT_TABS, ...CHAMBER_TABS].map((x) => x.label),
    ...Object.values(KIND_NAMES).flat(),
    ...sample.people.flatMap((p) => [p.name, p.role]), ...sample.reminders.map((r) => r.name),
    ...sample.notes.flatMap((n) => [n.title, n.date]), ...sample.records.map((r) => r.name), ...sample.follows.map((f) => f.note),
    ...sample.savedDoctors.map((d) => d.specialization), sample.clinic.role, ...Object.values(sample.visitQuestions),
    // A chamber nobody has named, and what a doctor is asked before an answer to a booking is sent (Appointments.jsx DOCTOR_STEPS).
    emptyCare().clinic.name, sample.clinic.name, DEFAULT_CLINIC_NAME, SAMPLE_CLINIC_NAME,
    'Visit accepted', 'Decline this booking?', 'Booking declined', 'Cancel this visit?', 'Cancel visit', 'Visit cancelled', 'Mark as completed?', 'Mark as completed',
    'Visit completed', 'The patient is told. It cannot be reopened.', 'It cannot be reopened.',
    'Pending', 'Confirmed', 'In progress', 'Completed', 'Cancelled', 'Declined', 'Not answered', 'Critical', 'Moderate',
    // Why a booking is over, for the patient and for the doctor (Appointments.jsx CLOSED), and the way on from there.
    'You cancelled this booking.', 'The patient cancelled this booking.', 'The doctor could not take this booking.', 'You declined this booking.',
    'The doctor cancelled this visit.', 'You cancelled this visit.', 'The clinic cancelled this booking.',
    'The doctor did not answer in time, so this booking was closed.', 'This booking was not answered in time, so it was closed.',
    'This doctor is no longer on Veda, so this visit was cancelled.', 'Book another time', 'Find a doctor',
    'Morning', 'Afternoon', 'Night', 'Emergency', 'Phone', 'Ambulance', 'Helpline', 'Requests', 'Due / overdue', 'Family medicine',
  ];
  assert.deepEqual([...new Set(lists)].filter((p) => bangla[p] === undefined), []);
});

test('Bangla phrases keep the same {values}', () => {
  const slots = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const [en, bn] of Object.entries(bangla)) assert.equal(slots(bn), slots(en), en);
});

test('values are filled in, with Bangla digits in Bangla', () => {
  assert.equal(translate('{n} pending tasks', 'en', { n: 2 }), '2 pending tasks');
  assert.equal(translate('{n} pending tasks', 'bn', { n: 2 }), '২টি কাজ বাকি');
  assert.equal(translate('Not in the list', 'bn'), 'Not in the list');
  assert.equal(translate('{missing}', 'en', { n: 1 }), '{missing}');
});

test('dates and times read naturally in both languages', () => {
  assert.equal(formatDay('2026-12-16'), '16 Dec 2026');
  assert.match(formatDay('2026-12-16', 'bn'), /১৬/);
  assert.equal(formatDay('Sample entry', 'bn'), 'নমুনা');
  assert.equal(formatTime('14:00'), '2:00 PM');
  assert.equal(formatTime('14:00', 'bn'), 'দুপুর ২:০০');
  const bangla = { '00:30': 'রাত ১২:৩০', '03:17': 'রাত ৩:১৭', '09:05': 'সকাল ৯:০৫', '12:00': 'দুপুর ১২:০০', '16:30': 'বিকেল ৪:৩০', '18:00': 'সন্ধ্যা ৬:০০', '21:00': 'রাত ৯:০০' };
  for (const [time, text] of Object.entries(bangla)) assert.equal(formatTime(time, 'bn'), text, time);
  assert.equal(formatTime('soon'), 'soon');
});

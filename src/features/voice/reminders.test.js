/* Reminders and times as people say them. The lines come from the test of 29 December 2026, where most of them went wrong. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { fillReminder, reminderSaid, sameReminder } from './reminders.js';
import { dateSaid, timesIn } from './times.js';
import { understand } from './understand.js';

const times = (text) => (timesIn(text)?.times || []).join(' ');
const home = { path: '/', search: '' };
const reminder = (text, where = home) => {
  const all = [];
  for (let one = understand(text, where); one; one = one.more?.[0] && { ...one.more[0], kind: 'remind', more: one.more.slice(1) }) all.push(one.kind === 'remind' ? `${one.name}@${one.times.join(' ')}${one.save ? ' +save' : ''}` : one.kind);
  return all.join(' | ');
};

test('every hour of a sentence, each with its own part of the day', () => {
  assert.equal(times('সকাল আটটায় আর রাত নয়টায়'), '08:00 21:00');
  assert.equal(times('sokal 8 tay r rat 10 ta'), '08:00 22:00');
  assert.equal(times('8 and 10 pm'), '20:00 22:00');
  assert.equal(times('আটটায় না, নয়টায়'), '09:00', 'the hour that was taken back is not kept');
  assert.equal(times('রাত ৯টা করে দাও'), '21:00', '"make it nine", and not nine each');
  assert.equal(times('২টা করে নাপা রাত ৯টায়'), '21:00', 'two of them, and not two o’clock');
  assert.equal(times('Napa 500 mg'), '');
});

test('how often, and a part of the day without an hour', () => {
  assert.equal(times('দিনে তিনবার'), '08:00 14:00 20:00');
  assert.equal(times('৮ ঘণ্টা পর পর'), '08:00 16:00 00:00');
  assert.equal(times('রোজ সকালে'), '08:00');
  assert.equal(times('রাইতে ঘুমানোর আগে'), '22:00');
  assert.equal(times('1+0+1'), '08:00 20:00');
});

test('a reminder in one sentence: what it is for and when', () => {
  assert.equal(reminder('প্রেসারের ওষুধটা রোজ সকালে খাওয়ার কথা ভুইলা যাই, একটু মনে করাইয়া দিয়েন'), 'প্রেসারের ওষুধ@08:00');
  assert.equal(reminder('নাপা এক্সটেন্ড দিনে তিনবার মনে করায়ে দিয়েন'), 'নাপা এক্সটেন্ড@08:00 14:00 20:00');
  assert.equal(reminder('রাতে ৯টায় অ্যালাট্রল খাওয়ার কথা মনে করিয়ে দিও'), 'অ্যালাট্রল@21:00');
  assert.equal(reminder('অ্যালাট্রল রাত ১১টা রিমাইন্ডার সেভ করে দাও'), 'অ্যালাট্রল@23:00 +save');
  assert.equal(reminder('কমেট সকাল আটটায় আর নাপা রাত নয়টায় মনে করিয়ে দিও'), 'কমেট@08:00 | নাপা@21:00', 'two medicines, two reminders');
  assert.equal(reminder('কমেট সকাল আটটায় আর রাত নয়টায় মনে করিয়ে দিও'), 'কমেট@08:00 21:00', 'one medicine, both its hours');
  assert.equal(reminder('মায়ের জন্য নাপা রাত ৯টায় মনে করিয়ে দিও'), 'মায়ের নাপা@21:00');
  assert.equal(reminder('ওষুধের রিমাইন্ডার দাও'), '@', 'the form opens and asks what for');
});

test('the rest of a talk about a reminder needs no order word', () => {
  assert.equal(reminder('ar calcium dupur 2 tay', home), 'calcium@14:00', 'a name with its hour is enough, on any screen');
  assert.notEqual(understand('ar calcium', home).kind, 'remind');
  assert.equal(reminder('ar calcium dupur 2 tay', { ...home, topic: { kind: 'remind' } }), 'calcium@14:00');
  assert.equal(reminder('নাপা', { path: '/reminders/new', search: '' }), 'নাপা@');
  assert.equal(reminder('প্রেসারের বড়ির জন্য', { path: '/reminders/new', search: '', asked: 'write' }), 'প্রেসারের বড়ি@');
  assert.equal(understand('না থাক', { path: '/reminders/new', search: '', asked: 'time' }).kind, 'write-no');
});

/** The form after each sentence of a talk, and what was saved on the way. */
function talk(lines, saved = []) {
  let form = { id: '', name: '', times: [] };
  const list = [...saved];
  for (const line of lines) {
    const next = fillReminder(form, reminderSaid(line), list);
    if (next.kept) list.push({ ...next.kept, id: next.kept.id || `new-${list.length}` });
    form = next.form;
  }
  return { form: `${form.name}@${form.times.join(' ')}`, id: form.id, saved: list.map((r) => `${r.name}@${r.times.join(' ')}`) };
}

test('a reminder is made over several sentences', () => {
  assert.equal(talk(['ডায়াবেটিসের ওষুধ খাওয়ার কথা মনে করায় দিয়েন', 'সাড়ে সাতটায় দেন নাস্তার আগে', 'রাইতেও একটা আছে ৯টায়']).form, 'ডায়াবেটিসের ওষুধ@07:30 21:00');
  const two = talk(['amar thyroid er oshudh sokal 6 tay mone koraye dio', 'ar calcium dupur 2 tay', 'na na calcium ta rat 9 tay koro']);
  assert.deepEqual([two.saved, two.form], [['thyroid er oshudh@06:00'], 'calcium@21:00'], 'two of them, and the hour put right');
  assert.equal(talk(['নাফা সকাল ৮টায় মনে করিয়ে দিও', 'নাপা সকাল ৮টায়']).form, 'নাপা@08:00', 'a name that was misheard, said again');
});

test('a reminder that is saved already is changed, and loses no hour without a word', () => {
  const napa = [{ id: 'n', name: 'নাপা', times: ['08:00'] }];
  assert.deepEqual([talk(['নাপা রাত ৯টায় মনে করিয়ে দিও'], napa).form, talk(['নাপা রাত ৯টায় মনে করিয়ে দিও'], napa).id], ['নাপা@08:00 21:00', 'n']);
  assert.equal(talk(['নাপার সময়টা বদলে রাত ৯টা করো'], napa).form, 'নাপা@21:00');
  assert.ok(sameReminder('থাইরয়েড', 'থাইরয়েডের ওষুধ') && sameReminder('Napa', 'napa ta') && !sameReminder('ওষুধ', 'নাপা'));
});

test('the hours in which the alerts are quiet', () => {
  assert.deepEqual(understand('রাত ১১টা থেকে সকাল ৭টা পর্যন্ত চুপ থাকবেন', home), { kind: 'quiet', from: '23:00', to: '07:00' });
  assert.equal(understand('চুপ করো', home).kind, 'stop');
});

test('a day of the week is the next one of that name', () => {
  const tuesday = new Date(2026, 11, 29);
  assert.equal(dateSaid('বৃহস্পতিবার সন্ধ্যা সাতটায়', tuesday), '2026-12-31');
  assert.equal(dateSaid('সানডে ইলেভেন এএম', tuesday), '2027-01-03');
  assert.equal(dateSaid('মঙ্গলবার', tuesday), '2027-01-05', 'said on that day itself: a week from now');
});

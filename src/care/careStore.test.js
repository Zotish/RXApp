import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as care from './careStore.js';

const TODAY = '2026-12-14';
const sample = () => care.sampleCare(TODAY);

test('days are counted in local time, across month ends', () => {
  assert.equal(care.isoDay(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(care.addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(care.addDays('2026-03-01', -1), '2026-02-28');
});

test('a new device starts empty, with no made-up patients or follow-ups', () => {
  const state = care.emptyCare();
  assert.equal(state.sample, false);
  for (const key of ['reminders', 'notes', 'records', 'checks', 'patients', 'follows', 'inbox', 'bookings', 'savedDoctors', 'savedFacilities']) {
    assert.deepEqual(state[key], [], key);
  }
  assert.equal(care.nextFollow(state), null);
});

test('sample data matches the prototype on any day', () => {
  const s = care.chamberSummary(sample(), TODAY);
  assert.deepEqual([s.dueToday.length, s.overdue.length, s.pending.length, s.completed], [1, 1, 2, 1]);
  assert.equal(care.nextFollow(sample()).date, '2026-12-16');
  const later = care.sampleCare('2027-02-28');
  assert.equal(care.chamberSummary(later, '2027-02-28').dueToday.length, 1);
});

test('saved data survives a round trip and repairs missing fields', () => {
  const state = care.saveNote(sample(), { id: 'n9', title: 'Hello', body: 'World' }, TODAY);
  assert.deepEqual(care.parseCare(JSON.stringify(state)), state);

  const old = care.parseCare(JSON.stringify({ version: 1, notes: 'broken', voiceAlerts: { enabled: true, types: { task: false } } }));
  assert.deepEqual(old.notes, []);
  assert.equal(old.voiceAlerts.enabled, true);
  assert.equal(old.voiceAlerts.types.task, false);
  assert.equal(old.voiceAlerts.types.medicine, true);
  assert.equal(old.people[0].id, 'self');
});

test('unreadable saved data is ignored', () => {
  for (const raw of [null, '', '{', '[]', '"x"', '{"version":99}']) assert.equal(care.parseCare(raw), null, String(raw));
});

test('family profiles can only be used with permission', () => {
  let s = sample();
  assert.equal(care.switchPerson(s, 'family-1').activePerson, 'self');
  s = care.setAccess(s, { id: 'family-1', access: true });
  s = care.switchPerson(s, 'family-1');
  assert.equal(s.activePerson, 'family-1');
  assert.equal(care.owned(s.notes, s).length, 0, 'their notes are separate');
  s = care.setAccess(s, { id: 'family-1', access: false });
  assert.equal(s.activePerson, 'self', 'losing permission switches back');
  assert.equal(care.setAccess(s, { id: 'self', access: false }).people[0].access, true);
});

test('removing a family profile removes what was saved under it', () => {
  let s = care.setAccess(sample(), { id: 'family-1', access: true });
  s = care.switchPerson(s, 'family-1');
  s = care.saveNote(s, { id: 'x', title: 'Theirs', body: '' }, TODAY);
  s = care.addReminder(s, { id: 'rx', name: 'Theirs', times: ['10:00'] });
  s = care.removePerson(s, 'family-1');
  assert.equal(s.activePerson, 'self');
  assert.ok(!s.notes.some((n) => n.id === 'x') && !s.reminders.some((r) => r.id === 'rx'));
  assert.equal(s.notes.length, 1, 'your own note stays');
  assert.equal(care.removePerson(s, 'self').people.length, 1);
});

test('today lists every reminder time in order, and ticks only count for that day', () => {
  let s = care.saveMedicineReminders(sample(), { medicines: [{ name: 'Tab. A', times: ['20:00', '08:00'] }], detail: 'Fever' });
  assert.deepEqual(care.todayItems(s, TODAY).map((x) => x.time), ['08:00', '09:00', '17:00', '20:00']);
  s = care.toggleDone(s, { id: 't1', time: '09:00' }, TODAY);
  assert.equal(care.todayItems(s, TODAY).filter((x) => x.done).length, 1);
  assert.equal(care.todayItems(s, '2026-12-15').filter((x) => x.done).length, 0);
  const next = care.toggleDone(s, { id: 't2', time: '17:00' }, '2026-12-15');
  assert.equal(next.done.length, 1, 'yesterday’s ticks are dropped');
  assert.equal(care.toggleDone(s, { id: 't1', time: '09:00' }, TODAY).done.length, 0, 'ticking again unticks');
});

test('each medicine is reminded of at its own times, and setting one again replaces them', () => {
  let s = care.saveMedicineReminders(care.emptyCare(), { medicines: [{ name: 'Tab. A', times: ['08:00', '20:00'] }, { name: 'Tab. B', times: ['20:00'] }], detail: '' });
  assert.deepEqual(s.reminders.map((r) => [r.name, r.times.join()]), [['Tab. A', '08:00,20:00'], ['Tab. B', '20:00']]);
  s = care.saveMedicineReminders(s, { medicines: [{ name: 'Tab. A', times: ['21:00'] }], detail: '' });
  assert.deepEqual(s.reminders.map((r) => [r.name, r.times.join()]), [['Tab. B', '20:00'], ['Tab. A', '21:00']]);
});

test('a reminder that came while nobody looked waits until it is ticked or put away', () => {
  const at = (time) => new Date(`${TODAY}T${time}:00`);
  const waiting = (state, time) => care.waitingItems(state, at(time)).map((x) => `${x.name} ${x.time}`);
  let s = care.addReminder(care.emptyCare(), { id: 'a', name: 'Napa', times: ['08:00', '20:00'] }, new Date('2026-12-01T10:00:00'));
  assert.deepEqual(waiting(s, '07:59'), []);
  assert.deepEqual(waiting(s, '08:00'), ['Napa 08:00']);
  assert.deepEqual(waiting(s, '21:00'), ['Napa 20:00', 'Napa 08:00'], 'the latest first');
  assert.deepEqual(waiting(care.toggleDone(s, { id: 'a', time: '08:00' }, TODAY), '12:00'), []);
  s = care.putAway(s, care.waitingItems(s, at('12:00')), TODAY);
  assert.deepEqual(waiting(s, '12:00'), [], 'closed without a tick');
  assert.deepEqual(waiting(s, '20:00'), ['Napa 20:00'], 'the next time is a new one');
  assert.equal(care.todayItems(s, TODAY).filter((x) => x.done).length, 0, 'and it is still to be done in Today');
  // Set at noon for 8 in the morning: that hour is over, it was not missed.
  assert.deepEqual(waiting(care.addReminder(care.emptyCare(), { id: 'b', name: 'New', times: ['08:00', '13:00'] }, at('12:00')), '14:00'), ['New 13:00']);
  assert.deepEqual(waiting({ ...s, notifications: false }, '20:00'), [], 'nothing when the person turned notifications off');
});

test('a paused reminder keeps its times and is not due until it goes on', () => {
  let s = care.addReminder(care.emptyCare(), { id: 'a', name: 'Napa', times: ['08:00'] }, new Date('2026-12-01T10:00:00'));
  s = care.updateReminder(s, 'a', { paused: true });
  assert.deepEqual(care.todayItems(s, TODAY), []);
  assert.deepEqual(care.waitingItems(s, new Date(`${TODAY}T09:00:00`)), []);
  assert.deepEqual(care.updateReminder(s, 'a', { paused: false }).reminders[0].times, ['08:00']);
});

test('what was typed and not saved is kept for the person and the form it was typed on', () => {
  let s = care.addPerson(care.emptyCare(), { id: 'ma', name: 'Ma', role: 'Family member' });
  s = care.saveDraft(s, 'note|new', { title: 'Sugar', body: '7.8' });
  assert.deepEqual(care.draftOf(s, 'note|new'), { title: 'Sugar', body: '7.8' });
  const ma = care.switchPerson(care.setAccess(s, { id: 'ma', access: true }), 'ma');
  assert.equal(care.draftOf(ma, 'note|new'), null, 'not on another person’s form');
  assert.equal(care.draftOf(care.saveDraft(s, 'note|new', null), 'note|new'), null);
  assert.equal(care.saveDraft(care.emptyCare(), 'note|new', null).drafts['self|note|new'], undefined);
  assert.deepEqual(care.parseCare(JSON.stringify(s)).drafts, s.drafts, 'also after the app was closed');
});

test('each person of the family has their own questions for the doctor', () => {
  let s = care.setAccess(care.addPerson(care.emptyCare(), { id: 'ma', name: 'Ma', role: 'Family member' }), { id: 'ma', access: true });
  s = care.saveVisitQuestion(s, 'Mine');
  s = care.saveVisitQuestion(care.switchPerson(s, 'ma'), 'About her pressure');
  assert.equal(care.visitQuestion(s), 'About her pressure');
  assert.equal(care.visitQuestion(care.switchPerson(s, 'self')), 'Mine');
  assert.deepEqual(care.removePerson(s, 'ma').visitQuestions, { self: 'Mine' });
  // One question for everybody, from an earlier version, stays with the profile it was last seen on.
  const old = { ...care.emptyCare(), visitQuestion: 'Old question' };
  delete old.visitQuestions;
  assert.equal(care.visitQuestion(care.parseCare(JSON.stringify(old))), 'Old question');
});

test('medicine reminders from earlier versions are brought in once', () => {
  const legacy = [
    { medicine: 'Tab. A', condition: 'Fever', times: ['20:00', '08:00'], active: true },
    { medicine: 'Tab. B', times: ['08:00'], active: false },
    { medicine: '', times: [] }, null,
  ];
  const s = care.importMedicineReminders(care.emptyCare(), legacy);
  assert.equal(s.reminders.length, 1);
  assert.deepEqual(s.reminders[0].times, ['08:00', '20:00']);
  assert.equal(care.importMedicineReminders(s, legacy).reminders.length, 1);
  assert.equal(care.importMedicineReminders(s, 'nope'), s);
});

test('a saved check stays with the person, newest first, and is sent once', () => {
  const check = (id, condition, age = 'adult') => ({ id, condition, name: condition, age, at: '2026-12-14T08:00:00.000Z' });
  let s = care.saveCheck(care.saveCheck(care.emptyCare(), check('c1', 'fever')), check('c2', 'cough'));
  assert.deepEqual(s.checks.map((c) => [c.id, c.sent]), [['c2', false], ['c1', false]]);
  assert.equal(care.isCheckSaved(s, 'fever', 'adult'), true);
  assert.equal(care.isCheckSaved(s, 'fever', 'child'), false);
  s = care.markCheckSent(s, 'c1');
  assert.deepEqual(s.checks.filter((c) => !c.sent).map((c) => c.id), ['c2']);
  assert.deepEqual(care.parseCare(JSON.stringify(s)).checks, s.checks);
  assert.deepEqual(care.clearChecks(s).checks, []);
  for (let i = 0; i < 60; i += 1) s = care.saveCheck(s, check(`x${i}`, 'fever'));
  assert.equal(s.checks.length, 50);
});

test('a check belongs to the profile in use, and a family member\'s leaves with their profile', () => {
  const check = (id, condition, at) => ({ id, condition, name: condition, age: 'adult', at });
  let s = care.addPerson(care.emptyCare(), { id: 'person-1', name: 'Abba', role: 'Parent / guardian' });
  s = care.saveCheck(s, check('c1', 'fever', '2026-12-14T08:00:00.000Z'));
  s = care.switchPerson(care.setAccess(s, { id: 'person-1', access: true }), 'person-1');
  s = care.saveCheck(s, check('c2', 'cough', '2026-12-14T09:00:00.000Z'));
  assert.deepEqual(care.checksOf(s).map((c) => c.id), ['c2']);
  assert.deepEqual(care.checksOf(s, 'self').map((c) => c.id), ['c1']);
  assert.equal(care.isCheckSaved(s, 'fever', 'adult'), false, 'the person\'s own fever is not their father\'s');
  assert.equal(care.isCheckSaved(s, 'cough', 'adult'), true);
  // A check saved before checks had an owner is the person's own.
  const old = { ...s, checks: [...s.checks, { id: 'c0', condition: 'headache', name: 'Headache', age: 'adult', at: '2026-12-01T08:00:00.000Z', sent: true }] };
  assert.deepEqual(care.checksOf(old, 'self').map((c) => c.id), ['c1', 'c0']);
  assert.deepEqual(care.clearChecks(old, 'person-1').checks.map((c) => c.id), ['c1', 'c0']);
  assert.deepEqual(care.clearChecks(old, 'self').checks.map((c) => c.id), ['c2']);
  assert.deepEqual(care.clearChecks(old).checks, []);
  assert.deepEqual(care.removePerson(old, 'person-1').checks.map((c) => c.id), ['c1', 'c0']);
});

test('what a guest saved joins the account that signs in, and nothing is added twice', () => {
  let account = care.saveNote(care.emptyCare(), { id: 'n-a', title: 'Mine', body: '' }, TODAY);
  account = care.addReminder(account, { id: 'r-a', name: 'Metformin', times: ['08:00'] });
  account = { ...account, notifications: false };
  let guest = care.addReminder(care.emptyCare(), { id: 'r-g', name: 'Pressure tablet', times: ['21:00'] });
  guest = care.addReminder(guest, { id: 'r-same', name: 'Metformin', times: ['08:00'] }); // set again while signed out
  guest = care.saveNote(guest, { id: 'n-g', title: 'Guest note', body: '' }, TODAY);
  guest = care.markCheckSent(care.saveCheck(guest, { id: 'c-g', condition: 'cough', name: 'Cough', age: 'adult', at: '2026-12-14T09:00:00.000Z' }), 'c-g');
  guest = care.toggleFacility(guest, { id: 'h1', name: 'A hospital' });
  guest = care.addPerson(guest, { id: 'person-g', name: 'Ma', role: 'Family member' });
  guest = care.toggleReadiness(guest, 1);
  guest = care.saveVisitQuestion(guest, 'Ask about sugar');

  const merged = care.mergeCare(account, guest);
  assert.deepEqual(merged.reminders.map((r) => r.id), ['r-a', 'r-g'], 'the same reminder is not there twice');
  assert.deepEqual(merged.notes.map((n) => n.id).sort(), ['n-a', 'n-g']);
  assert.deepEqual(merged.checks.map((c) => [c.id, c.sent]), [['c-g', false]], 'the account has not been sent it yet');
  assert.deepEqual(merged.savedFacilities.map((h) => h.id), ['h1']);
  assert.deepEqual(merged.people.map((p) => p.id), ['self', 'person-g']);
  assert.deepEqual(merged.readiness, [false, true, false]);
  assert.equal(care.visitQuestion(merged), 'Ask about sugar');
  assert.equal(merged.notifications, false, 'the account keeps its own settings');
  // The same things on the phone a second time add nothing, and an empty guest changes nothing.
  assert.deepEqual(care.mergeCare(merged, guest), merged);
  assert.deepEqual(care.mergeCare(account, care.emptyCare()), account);
  // Something saved for a family profile the account does not have is not left without an owner.
  const orphan = { ...care.emptyCare(), notes: [{ id: 'n-x', owner: 'person-gone', title: 'Whose?', body: '', date: TODAY }] };
  assert.deepEqual(care.mergeCare(account, orphan).notes.map((n) => n.id), ['n-a']);
});

test('removing a reminder also clears its tick', () => {
  let s = care.toggleDone(sample(), { id: 't1', time: '09:00' }, TODAY);
  s = care.removeReminder(s, 't1');
  assert.equal(s.done.length, 0);
  assert.equal(s.reminders.length, 1);
});

test('a note is edited in place', () => {
  const s = care.saveNote(sample(), { id: 'n1', title: 'New title', body: 'New body' }, TODAY);
  assert.equal(s.notes.length, 1);
  assert.equal(s.notes[0].title, 'New title');
  assert.equal(care.removeNote(s, 'n1').notes.length, 0);
});

test('saving a place, doctor or guide twice removes it', () => {
  const place = { id: 'bd-dmch', name: 'DMCH' };
  let s = care.toggleFacility(care.emptyCare(), place);
  assert.equal(s.savedFacilities.length, 1);
  assert.equal(care.toggleFacility(s, place).savedFacilities.length, 0);
  s = care.toggleDoctor(s, { id: 'd1', name: 'Doctor', specialization: 'Medicine', bio: 'not kept' });
  assert.deepEqual(s.savedDoctors, [{ id: 'd1', name: 'Doctor', specialization: 'Medicine' }]);
  assert.deepEqual(care.toggleGuide(care.toggleGuide(s, 'burns'), 'burns').savedGuides, []);
});

test('voice alert settings need notifications, and details need the main switch', () => {
  const off = care.emptyCare();
  assert.equal(care.toggleAlertKind(off, 'task').voiceAlerts.types.task, true, 'locked while alerts are off');
  const on = care.setVoiceAlerts(off, { enabled: true });
  assert.equal(care.toggleAlertKind(on, 'task').voiceAlerts.types.task, false);
  const silent = care.setNotifications(off, false);
  assert.equal(care.setVoiceAlerts(silent, { enabled: true }).voiceAlerts.enabled, false);
  assert.equal(care.setVoiceAlerts(silent, { sample: 'task' }).voiceAlerts.sample, 'task', 'the preview still works');
  const quiet = care.setQuietHours(off, '23:00', '06:00').voiceAlerts;
  assert.deepEqual([quiet.enabled, quiet.quiet, quiet.quietStart, quiet.quietEnd], [false, true, '23:00', '06:00'], 'the hours that were told are kept for when the alerts are on');
});

test('follow-up status depends on the day', () => {
  const f = { date: TODAY, status: 'Scheduled' };
  assert.equal(care.followStatus(f, TODAY), 'Due today');
  assert.equal(care.followStatus(f, '2026-12-15'), 'Overdue');
  assert.equal(care.followStatus(f, '2026-12-13'), 'Upcoming');
  assert.equal(care.followStatus({ ...f, status: 'Cancelled' }, TODAY), 'Cancelled');
});

test('the patient sees follow-ups only while the clinic is linked', () => {
  let s = care.setClinicLink(sample(), { linked: false });
  assert.deepEqual(care.ownFollows(s), []);
  assert.equal(s.patients[0].consent, false, 'the chamber sees the same consent');
  s = care.setClinicLink(s, { linked: true });
  assert.equal(care.ownFollows(s).length, 1);

  const fresh = care.setClinicLink(care.emptyCare(), { linked: true, name: 'Rahim' });
  assert.deepEqual(fresh.patients, [{ id: 'P-001', name: 'Rahim', consent: true }]);
});

test('staff can stop sharing, but consent has to come from the patient', () => {
  let s = care.changeConsent(sample(), 'P-001');
  assert.equal(s.linked, false);
  assert.deepEqual(care.ownFollows(s), []);
  s = care.changeConsent(s, 'P-001');
  assert.equal(s.patients[0].consent, false, 'staff only send a request');
  assert.equal(s.patients[0].requested, true);
});

test('new chamber patients never take the app user’s number', () => {
  assert.equal(care.nextPatientId(care.emptyCare()), 'P-002');
  assert.equal(care.nextPatientId(sample()), 'P-004');
});

test('follow-ups are added, edited and filtered', () => {
  let s = care.saveFollow(sample(), { id: 'F-9', patient: 'P-002', date: '2026-12-20', time: '09:00', note: '' });
  assert.equal(care.followsFor(s, 'Upcoming', TODAY).length, 2);
  s = care.saveFollow(s, { id: 'F-9', patient: 'P-002', date: '2026-12-20', time: '09:00', note: '', status: 'Cancelled' });
  assert.equal(care.followsFor(s, 'Cancelled', TODAY).length, 1);
  assert.equal(care.followsFor(s, 'All', TODAY).length, 5);
  const dates = care.followsFor(s, 'All', TODAY).map((f) => f.date);
  assert.deepEqual(dates, [...dates].sort());
});

test('booking the sample chamber doctor creates a request, and the answer reaches the patient', () => {
  const booking = { id: 'b1', doctor: { id: 'sample-a', name: 'Sample doctor A' }, date: '2026-12-15', time: '10:00' };
  let s = care.addBooking(sample(), booking);
  assert.equal(s.inbox[0].id, 'b1');
  s = care.answerRequest(s, { id: 'b1', status: 'Confirmed' });
  assert.equal(s.bookings[0].status, 'confirmed');
  assert.equal(care.answerRequest(s, { id: 'b1', status: 'Declined' }), s, 'an answer is final');
  s = care.cancelBooking(s, 'b1');
  assert.ok(!s.bookings.length && !s.inbox.some((r) => r.id === 'b1'));
  assert.equal(care.addBooking(sample(), { ...booking, doctor: { id: 'sample-b', name: 'B' } }).inbox.length, 2);
});

test('remembering the same appointments changes nothing, so nothing re-renders', () => {
  const list = [{ id: 'a', date: TODAY, time: '10:00', name: 'Dr' }];
  const s = care.rememberAppointments(care.emptyCare(), list);
  assert.deepEqual(s.upcoming, list);
  assert.equal(care.rememberAppointments(s, [{ ...list[0] }]), s);
});

test('the CSV export quotes text and cannot start a formula', () => {
  const s = care.addPatient(care.emptyCare(), { id: 'P-002', name: '=HYPERLINK("x")' });
  const csv = care.chamberCsv(care.saveFollow(s, { id: 'f', patient: 'P-002', date: TODAY, time: '10:00', note: '' }), TODAY);
  const [head, row] = csv.split('\n');
  assert.equal(head, '"Patient ID","Patient","Date","Time","Status"');
  assert.equal(row, `"P-002","'=HYPERLINK(""x"")","${TODAY}","10:00","Due today"`);
});

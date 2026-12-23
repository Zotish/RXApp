import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as care from './careStore.js';
import {
  ALERT_KINDS, alertLanguage, alertMessage, dueAlerts, inQuietHours, sampleAlertText, spokenAlert,
} from './voiceAlerts.js';

const at = (time, day = '2026-12-14') => new Date(`${day}T${time}:00`);

test('quiet hours can run past midnight', () => {
  const night = { quiet: true, quietStart: '22:00', quietEnd: '07:00' };
  for (const [time, quiet] of [['21:59', false], ['22:00', true], ['03:00', true], ['06:59', true], ['07:00', false]]) {
    assert.equal(inQuietHours(night, time), quiet, time);
  }
  const noon = { quiet: true, quietStart: '12:00', quietEnd: '14:00' };
  assert.equal(inQuietHours(noon, '13:00'), true);
  assert.equal(inQuietHours(noon, '14:00'), false);
  assert.equal(inQuietHours({ ...night, quiet: false }, '03:00'), false);
  assert.equal(inQuietHours({ quiet: true, quietStart: '08:00', quietEnd: '08:00' }, '08:00'), false);
});

test('private announcements never say what the reminder is about', () => {
  const settings = { ...care.defaultVoiceAlerts(), enabled: true };
  const alert = { kind: 'medicine', name: 'Tab. Napa' };
  const spoken = spokenAlert(settings, alert, 'en', '10:00');
  assert.equal(spoken.text, 'You have a new Veda reminder.');
  assert.match(spokenAlert({ ...settings, private: false }, alert, 'en', '10:00').text, /Tab\. Napa/);
  for (const { id } of ALERT_KINDS) {
    assert.equal(sampleAlertText({ ...settings, sample: id }, 'en'), 'You have a new Veda reminder.');
    assert.ok(sampleAlertText({ ...settings, private: false, sample: id }, 'bn'), id);
  }
});

test('alerts stay silent when off, when that type is off, and in quiet hours', () => {
  const on = { ...care.defaultVoiceAlerts(), enabled: true };
  const alert = { kind: 'task', name: 'Walk' };
  assert.ok(spokenAlert(on, alert, 'en', '10:00'));
  assert.equal(spokenAlert({ ...on, enabled: false }, alert, 'en', '10:00'), null);
  assert.equal(spokenAlert({ ...on, types: { ...on.types, task: false } }, alert, 'en', '10:00'), null);
  assert.equal(spokenAlert(on, alert, 'en', '23:30'), null);
});

test('the alert language follows the app unless one is chosen', () => {
  assert.equal(alertLanguage({ language: 'app' }, 'bn'), 'bn');
  assert.equal(alertLanguage({ language: 'en' }, 'bn'), 'en');
});

test('reminders are due at their time, unless already ticked', () => {
  let s = care.sampleCare('2026-12-14');
  assert.deepEqual(dueAlerts(s, { now: at('17:00') }).map((a) => a.id), ['t2']);
  assert.deepEqual(dueAlerts(s, { now: at('17:01') }), []);
  s = care.toggleDone(s, { id: 't2', time: '17:00' }, '2026-12-14');
  assert.deepEqual(dueAlerts(s, { now: at('17:00') }), []);
});

test('follow-ups are announced on the chosen day', () => {
  const base = care.sampleCare('2026-12-14'); // own follow-up on 16 December
  const days = (lead) => ['2026-12-13', '2026-12-15', '2026-12-16'].filter((day) =>
    dueAlerts(care.setFollowNotices(base, { followLead: lead }), { now: at('09:00', day) }).some((a) => a.kind === 'followup'));
  assert.deepEqual(days('On the day'), ['2026-12-16']);
  assert.deepEqual(days('1 day before'), ['2026-12-15']);
  assert.deepEqual(days('3 days before'), ['2026-12-13']);
  const off = care.setFollowNotices(base, { followNotices: false });
  assert.ok(!dueAlerts(off, { now: at('09:00', '2026-12-15') }).some((a) => a.kind === 'followup'));
});

test('appointments are announced the day before', () => {
  const appointments = [{ id: 'a1', date: '2026-12-15', time: '10:30', name: 'Dr. X' }];
  const [alert] = dueAlerts(care.emptyCare(), { now: at('09:00'), appointments });
  assert.equal(alert.kind, 'appointment');
  assert.equal(alertMessage(alert, 'en'), 'Your appointment is tomorrow at 10:30 AM.');
  assert.match(alertMessage(alert, 'bn'), /আগামীকাল/);
  assert.deepEqual(dueAlerts(care.emptyCare(), { now: at('09:00', '2026-12-15'), appointments }), []);
});

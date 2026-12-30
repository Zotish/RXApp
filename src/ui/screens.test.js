import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAMBER_TABS, PATIENT_TABS, SCREENS, litTab, screenFor } from './screens.js';

test('fixed paths win over ones with an id', () => {
  assert.equal(screenFor('/family/new').id, 'familyAdd');
  assert.equal(screenFor('/family/family-1').id, 'familyAccess');
  assert.equal(screenFor('/first-aid/library').id, 'offline');
  assert.equal(screenFor('/first-aid/burns').id, 'guide');
  assert.equal(screenFor('/follow-ups/clinic').id, 'careLink');
  assert.equal(screenFor('/chamber/patients/P-001/consent').id, 'chamberConsent');
  assert.equal(screenFor('/my-health/').id, 'mycare');
});

test('every screen has its own id, a tab that exists, and a parent that exists', () => {
  assert.equal(new Set(SCREENS.map((s) => s.id)).size, SCREENS.length);
  for (const s of SCREENS) {
    const tabs = s.staff ? CHAMBER_TABS : PATIENT_TABS;
    assert.ok(tabs.some((t) => t.id === s.tab), `${s.id}: tab ${s.tab}`);
    if (s.parent) assert.equal(screenFor(s.parent).path, s.parent, `${s.id}: parent ${s.parent}`);
  }
});

test('the lit tab does not jump between the screens of My health', () => {
  const inHealth = ['/my-health', '/my-health/today', '/my-health/journal', '/reminders', '/reminders/new', '/history', '/report', '/documents', '/body-map'];
  for (const last of ['home', 'profile']) for (const path of inHealth) assert.equal(litTab(screenFor(path), last), last, `${path} from ${last}`);
  for (const path of inHealth) assert.equal(litTab(screenFor(path), ''), 'home', `${path} opened by its address`);
  assert.equal(litTab(screenFor('/nearby'), 'home'), 'near');
  assert.equal(litTab(screenFor('/settings'), 'home'), 'profile');
  assert.equal(litTab(screenFor('/appointments'), 'doctors'), 'profile');
});

test('only the first screen of a tab has no back arrow', () => {
  const roots = SCREENS.filter((s) => !s.parent).map((s) => s.path).sort();
  assert.deepEqual(roots, [...PATIENT_TABS, ...CHAMBER_TABS].map((t) => t.to).sort());
});

test('every screen of the prototype has a place in the app', () => {
  const prototype = [
    'home', 'search', 'voice', 'body', 'mycare', 'today', 'journal', 'noteAdd', 'visitPrep', 'visitSummary',
    'aid', 'guide', 'offline', 'readiness', 'near', 'hospital', 'savedCare',
    'doctors', 'doctor', 'schedule', 'review', 'confirmed',
    'profile', 'auth', 'edit', 'language', 'history', 'reminders', 'reminder', 'appointments', 'appointment', 'report',
    'settings', 'voiceAlerts', 'alertPreview', 'about', 'family', 'familyAdd', 'familyAccess', 'documents', 'documentAdd', 'documentDetail',
    'followups', 'followDetail', 'careLink', 'followReminder',
    'chamberHome', 'chamberPatients', 'chamberPatient', 'chamberAdd', 'chamberSchedule', 'chamberDue', 'chamberEditFollow',
    'chamberRequests', 'chamberReports', 'chamberSettings', 'chamberPlans', 'chamberConsent',
  ]; // age and result are steps of 'search'; map is a view of 'near'; register is a mode of 'auth'
  const ids = new Set(SCREENS.map((s) => s.id));
  assert.deepEqual(prototype.filter((id) => !ids.has(id)), []);
});

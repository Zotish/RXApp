/* =============================================
   VEDA - Care data kept on this device

   Family profiles, journal notes, documents, reminders, saved places,
   follow-ups and the chamber workspace. Plain functions (no React) so every
   rule can be tested in Node. Nothing in here is sent to a server.

   Every change is a function (state, input) => new state.
   ============================================= */

export const CARE_VERSION = 1;
/** What a chamber is called until its doctor names it. Screens show it through t(…), so it reads in the person's language. */
export const DEFAULT_CLINIC_NAME = 'My chamber';
export const SAMPLE_CLINIC_NAME = 'Veda Sample Chamber';
/** In the chamber's patient list, this record is the person using the app. */
export const OWN_PATIENT_ID = 'P-001';
/** The sample doctor whose bookings land in the sample chamber's request list. */
export const CHAMBER_DOCTOR_ID = 'sample-a';

export const RECORD_KINDS = ['Visit summary', 'Test report', 'Prescription record', 'Other'];
export const FAMILY_ROLES = ['Family member', 'Parent / guardian', 'Care recipient'];
export const FOLLOW_LEADS = ['On the day', '1 day before', '3 days before'];
export const FOLLOW_STATUSES = ['Scheduled', 'Completed', 'Cancelled'];
export const DUE_FILTERS = ['All', 'Due today', 'Overdue', 'Upcoming', 'Completed', 'Cancelled'];
export const READINESS_ITEMS = [
  'Know where the first-aid kit is kept',
  'Know how to contact the responsible person',
  'Check when refresher training is due',
];
export const PLANS = [
  { id: 'Solo', price: 500, desc: '1 doctor · 1 chamber · assistant access' },
  { id: 'Clinic', price: 1000, desc: 'Up to 3 doctors · 1 location · staff access' },
];

/* ---------- dates and ids ---------- */
const pad = (n) => String(n).padStart(2, '0');

/** Local calendar day as YYYY-MM-DD. */
export const isoDay = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
/** Local day and minute, "2026-12-29 08:05": these sort and compare as text. */
export const isoMinute = (date = new Date()) => `${isoDay(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;

export function addDays(iso, days) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return isoDay(d);
}

export const newId = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/* ---------- starting data ---------- */
export const defaultVoiceAlerts = () => ({
  enabled: false,
  language: 'app', // 'app' | 'en' | 'bn'
  private: true,
  quiet: true,
  quietStart: '22:00',
  quietEnd: '07:00',
  types: { medicine: true, appointment: true, followup: true, task: true },
  sample: 'followup',
});

const SELF = { id: 'self', name: 'Myself', role: 'Personal profile', access: true };

export function emptyCare() {
  return {
    version: CARE_VERSION,
    sample: false,
    activePerson: 'self',
    people: [{ ...SELF }],
    reminders: [], // { id, owner, kind: 'task' | 'medicine', name, times: ['09:00'], detail, since, paused? }
    done: [], // 'YYYY-MM-DD|reminderId|HH:MM', today only
    putAway: [], // the same, for a reminder whose line at the top of the app was closed without a tick
    notes: [], // { id, owner, title, body, date }
    records: [], // { id, owner, name, kind, date, file?: { name, type, size } }
    visitQuestions: {}, // what each person wants to ask the doctor, by the person's id
    visitIncluded: ['notes', 'records'],
    drafts: {}, // what was typed on a form and not saved yet: 'person|form' → its boxes
    checks: [], // { id, owner, condition, name, age, at, sent }: saved symptom checks; `sent` once the account has it
    savedGuides: [],
    savedFacilities: [], // { id, name, type, lat, lon, phone, … }
    savedDoctors: [], // { id, name, specialization }
    readiness: READINESS_ITEMS.map(() => false),
    notifications: true,
    voiceAlerts: defaultVoiceAlerts(),
    bookings: [], // sample doctors only; real appointments live on the server
    upcoming: [], // { id, date, time, name }: server appointments, copied here for alerts
    clinic: { name: DEFAULT_CLINIC_NAME, hours: '', plan: 'Solo', role: 'Doctor' },
    linked: false,
    followNotices: true,
    followLead: '1 day before',
    patients: [], // { id, name, consent, requested }
    follows: [], // { id, patient, date, time, note, status }
    inbox: [], // { id, name, date, time, status }
  };
}

/** Example data for trying the app. Dates move with today so the statuses stay meaningful. */
export function sampleCare(today = isoDay()) {
  const on = (days) => addDays(today, days);
  return {
    ...emptyCare(),
    sample: true,
    people: [{ ...SELF }, { id: 'family-1', name: 'Sample family member', role: 'Family member', access: false }],
    reminders: [
      { id: 't1', owner: 'self', kind: 'task', name: 'Prepare questions for next visit', times: ['09:00'] },
      { id: 't2', owner: 'self', kind: 'task', name: 'Review follow-up date', times: ['17:00'] },
    ],
    notes: [{ id: 'n1', owner: 'self', title: 'Questions for next visit', body: 'Bring the previous report and ask about follow-up.', date: 'Sample entry' }],
    records: [
      { id: 'r1', owner: 'self', name: 'Previous visit summary', kind: 'Visit summary', date: on(-13) },
      { id: 'r2', owner: 'self', name: 'Sample test report', kind: 'Test report', date: on(-11) },
    ],
    visitQuestions: { self: 'What should I bring to my next appointment?' },
    savedDoctors: [{ id: CHAMBER_DOCTOR_ID, name: 'Sample doctor A', specialization: 'General medicine' }],
    readiness: [true, false, false],
    clinic: { name: SAMPLE_CLINIC_NAME, hours: 'Sat–Thu · 9 AM–5 PM', plan: 'Solo', role: 'Doctor' },
    linked: true,
    patients: [
      { id: OWN_PATIENT_ID, name: 'Demo user', consent: true },
      { id: 'P-002', name: 'Patient B', consent: true },
      { id: 'P-003', name: 'Patient C', consent: false },
    ],
    follows: [
      { id: 'F-001', patient: OWN_PATIENT_ID, date: on(2), time: '10:00', note: 'Bring the previous visit summary.', status: 'Scheduled' },
      { id: 'F-002', patient: 'P-002', date: today, time: '11:00', note: 'Follow-up visit', status: 'Scheduled' },
      { id: 'F-003', patient: 'P-003', date: on(-4), time: '14:00', note: 'Follow-up visit', status: 'Scheduled' },
      { id: 'F-004', patient: 'P-002', date: on(-6), time: '09:30', note: 'Follow-up visit', status: 'Completed' },
    ],
    inbox: [
      { id: 'A-001', name: 'Patient B', date: on(1), time: '10:30', status: 'Pending' },
      { id: 'A-002', name: 'Patient C', date: on(3), time: '11:30', status: 'Pending' },
    ],
  };
}

/** Reads saved data. Missing fields get defaults; anything unreadable returns null. */
export function parseCare(raw) {
  if (!raw) return null;
  let saved;
  try { saved = JSON.parse(raw); } catch { return null; }
  if (!saved || typeof saved !== 'object' || saved.version !== CARE_VERSION) return null;
  const base = emptyCare();
  const state = { ...base };
  for (const key of Object.keys(base)) {
    if (saved[key] === undefined || saved[key] === null) continue;
    if (Array.isArray(base[key]) !== Array.isArray(saved[key])) continue;
    if (typeof base[key] !== typeof saved[key]) continue;
    state[key] = saved[key];
  }
  state.clinic = { ...base.clinic, ...state.clinic };
  state.voiceAlerts = {
    ...base.voiceAlerts, ...state.voiceAlerts, types: { ...base.voiceAlerts.types, ...state.voiceAlerts.types },
  };
  if (!state.people.some((p) => p.id === 'self')) state.people = [{ ...SELF }, ...state.people];
  if (!canUse(state, state.activePerson)) state.activePerson = 'self';
  // There was one question for the whole family. It stays with the person whose profile it was last shown on.
  if (!saved.visitQuestions && typeof saved.visitQuestion === 'string' && saved.visitQuestion) state.visitQuestions = { [state.activePerson]: saved.visitQuestion };
  return state;
}

/** Brings in medicine reminders saved by earlier versions ({ medicine, condition, times, active }). */
export function importMedicineReminders(state, saved) {
  if (!Array.isArray(saved)) return state;
  const incoming = saved
    .filter((r) => r && r.active !== false && r.medicine && Array.isArray(r.times) && r.times.length)
    .filter((r) => !state.reminders.some((x) => x.kind === 'medicine' && x.name === r.medicine))
    .map((r) => ({ id: newId('rem'), owner: 'self', kind: 'medicine', name: r.medicine, detail: r.condition || '', times: [...r.times].sort() }));
  return incoming.length ? { ...state, reminders: [...state.reminders, ...incoming] } : state;
}

/* ---------- family ---------- */
export const personOf = (state, id = state.activePerson) => state.people.find((p) => p.id === id) || state.people[0];
export function canUse(state, id) {
  const p = state.people.find((x) => x.id === id);
  return Boolean(p) && (p.id === 'self' || p.access === true);
}
export const owned = (items, state) => items.filter((x) => x.owner === state.activePerson);

export const addPerson = (state, { id, name, role }) => ({ ...state, people: [...state.people, { id, name, role, access: false }] });

export function setAccess(state, { id, access }) {
  if (id === 'self') return state;
  return {
    ...state,
    people: state.people.map((p) => (p.id === id ? { ...p, access } : p)),
    activePerson: !access && state.activePerson === id ? 'self' : state.activePerson,
  };
}

export const switchPerson = (state, id) => (canUse(state, id) ? { ...state, activePerson: id } : state);

/** Removes a family profile together with everything saved under it. */
export function removePerson(state, id) {
  if (id === 'self') return state;
  const keep = (items) => items.filter((x) => x.owner !== id);
  const without = (entries, gone) => Object.fromEntries(Object.entries(entries).filter(([key]) => !gone(key)));
  return {
    ...state,
    people: state.people.filter((p) => p.id !== id),
    activePerson: state.activePerson === id ? 'self' : state.activePerson,
    reminders: keep(state.reminders),
    notes: keep(state.notes),
    records: keep(state.records),
    checks: keep(state.checks),
    visitQuestions: without(state.visitQuestions, (key) => key === id),
    drafts: without(state.drafts, (key) => key.startsWith(`${id}|`)),
  };
}

/* ---------- saved symptom checks ---------- */
const MAX_CHECKS = 50;
/** Whose check it is. One saved before checks had an owner is the person's own. */
export const checkOwner = (check) => check.owner || 'self';
/** The checks of one person: the profile in use unless another is named. */
export const checksOf = (state, person = state.activePerson) => state.checks.filter((c) => checkOwner(c) === person);
export const isCheckSaved = (state, condition, age) => checksOf(state).some((c) => c.condition === condition && c.age === age);
/** A check belongs to the profile in use, like a note or a reminder: a parent's check is not the person's own. */
export const saveCheck = (state, check) => ({
  ...state, checks: [{ sent: false, owner: state.activePerson, ...check }, ...state.checks].slice(0, MAX_CHECKS),
});
export const markCheckSent = (state, id) => ({ ...state, checks: state.checks.map((c) => (c.id === id ? { ...c, sent: true } : c)) });
/** Deletes one person's checks, or with no person named everybody's. */
export const clearChecks = (state, person = null) => ({
  ...state, checks: person ? state.checks.filter((c) => checkOwner(c) !== person) : [],
});

/* ---------- a guest's data joins an account ---------- */
/**
 * What was saved on this device while nobody was signed in joins the data of the account that signs in: the first
 * time it simply becomes the account's (CareContext), and later it is added to what the account already has here.
 * The account's own settings stay. Nothing is added twice: an item is the same one by its id, and a reminder also
 * by what it says.
 */
export function mergeCare(account, guest) {
  const byId = (mine, theirs) => [...mine, ...theirs.filter((x) => !mine.some((m) => m.id === x.id))];
  const sameReminder = (a, b) => a.id === b.id || (a.owner === b.owner && a.kind === b.kind && a.name === b.name && String(a.times) === String(b.times));
  const people = byId(account.people, guest.people);
  const known = (items) => items.filter((x) => people.some((p) => p.id === (x.owner || 'self')));
  const checks = [...known(guest.checks).filter((c) => !account.checks.some((m) => m.id === c.id)).map((c) => ({ ...c, sent: false })), ...account.checks]
    .sort((a, b) => String(b.at).localeCompare(String(a.at)))
    .slice(0, MAX_CHECKS);
  return {
    ...account,
    people,
    reminders: [...account.reminders, ...known(guest.reminders).filter((r) => !account.reminders.some((m) => sameReminder(m, r)))],
    done: [...new Set([...account.done, ...guest.done])],
    notes: byId(account.notes, known(guest.notes)),
    records: byId(account.records, known(guest.records)),
    checks,
    savedGuides: [...new Set([...account.savedGuides, ...guest.savedGuides])],
    savedFacilities: byId(account.savedFacilities, guest.savedFacilities),
    savedDoctors: byId(account.savedDoctors, guest.savedDoctors),
    readiness: account.readiness.map((ticked, i) => ticked || Boolean(guest.readiness[i])),
    visitQuestions: { ...guest.visitQuestions, ...Object.fromEntries(Object.entries(account.visitQuestions).filter(([, text]) => text)) },
    drafts: { ...guest.drafts, ...account.drafts },
    bookings: byId(account.bookings, guest.bookings),
  };
}

/* ---------- reminders and today ---------- */
/* `since` is when a reminder was set, or last changed: an hour of today that was over by then was not missed. */
export const addReminder = (state, reminder, now = new Date()) => ({
  ...state,
  reminders: [...state.reminders, { kind: 'task', owner: state.activePerson, detail: '', since: isoMinute(now), ...reminder }],
});

/** Saves one reminder for each of the `medicines` ({ name, times }), each at its own times; setting one again replaces its old times. */
export function saveMedicineReminders(state, { medicines, detail }, now = new Date()) {
  const names = medicines.map((m) => m.name);
  const others = state.reminders.filter((r) => !(r.kind === 'medicine' && r.owner === state.activePerson && names.includes(r.name)));
  const added = medicines.map(({ name, times }) => ({ id: newId('rem'), owner: state.activePerson, kind: 'medicine', name, detail, times: [...times].sort(), since: isoMinute(now) }));
  return { ...state, reminders: [...others, ...added] };
}

const notOf = (id) => (key) => key.split('|')[1] !== id;
export const updateReminder = (state, id, change, now = new Date()) => ({
  ...state,
  reminders: state.reminders.map((r) => (r.id === id ? { ...r, ...change, since: isoMinute(now) } : r)),
  done: state.done.filter(notOf(id)), // its times may have moved, so today starts again
  putAway: state.putAway.filter(notOf(id)),
});

export const removeReminder = (state, id) => ({
  ...state,
  reminders: state.reminders.filter((r) => r.id !== id),
  done: state.done.filter(notOf(id)),
  putAway: state.putAway.filter(notOf(id)),
});

const doneKey = (day, id, time) => `${day}|${id}|${time}`;

/** Ticks or unticks one item for today. Ticks from earlier days are dropped. */
export function toggleDone(state, { id, time }, today = isoDay()) {
  const key = doneKey(today, id, time);
  const current = state.done.filter((d) => d.startsWith(`${today}|`));
  return { ...state, done: current.includes(key) ? current.filter((d) => d !== key) : [...current, key] };
}

/**
 * The reminders of today whose time has come and that nobody has ticked or put away, the latest first. Everybody's,
 * as the alerts are. This is what the line at the top of the app shows, so a reminder that came while the app was
 * closed, or that was on the screen for two seconds, is not lost.
 */
export function waitingItems(state, now = new Date()) {
  if (!state.notifications) return [];
  const [today, time] = isoMinute(now).split(' ');
  return state.reminders
    .filter((r) => !r.paused)
    .flatMap((r) => r.times.filter((at) => at <= time && `${today} ${at}` >= (r.since || '')).map((at) => ({ id: r.id, owner: r.owner, name: r.name, kind: r.kind, time: at })))
    .filter((x) => ![...state.done, ...state.putAway].includes(doneKey(today, x.id, x.time)))
    .sort((a, b) => b.time.localeCompare(a.time));
}
/** Closes the line at the top for these items. They stay unticked in Today. */
export const putAway = (state, items, today = isoDay()) => ({
  ...state,
  putAway: [...new Set([...state.putAway.filter((d) => d.startsWith(`${today}|`)), ...items.map((x) => doneKey(today, x.id, x.time))])],
});

/** Everything the current person has to do today, in time order: one entry per reminder time. */
export function todayItems(state, today = isoDay()) {
  return owned(state.reminders, state)
    .filter((r) => !r.paused)
    .flatMap((r) => r.times.map((time) => ({
      id: r.id, name: r.name, kind: r.kind, detail: r.detail, time, done: state.done.includes(doneKey(today, r.id, time)),
    })))
    .sort((a, b) => a.time.localeCompare(b.time));
}

/* ---------- notes, documents, visit ---------- */
export function saveNote(state, { id, title, body }, today = isoDay()) {
  if (state.notes.some((n) => n.id === id && n.owner === state.activePerson)) {
    return { ...state, notes: state.notes.map((n) => (n.id === id ? { ...n, title, body } : n)) };
  }
  return { ...state, notes: [{ id, owner: state.activePerson, title, body, date: today }, ...state.notes] };
}
const NOTE_LINE = 44;
/** What a note is listed by: its title, or the beginning of what was written when it was given none. */
export function noteTitle({ title, body }) {
  if (title) return title;
  const line = String(body || '').trim().split('\n')[0];
  return line.length > NOTE_LINE ? `${line.slice(0, NOTE_LINE).replace(/\s+\S*$/, '')}…` : line;
}
export const removeNote = (state, id) => ({ ...state, notes: state.notes.filter((n) => n.id !== id) });

/** What was typed on a form of the person in use and not saved yet (useDraft.js). `boxes` null: there is nothing to keep any more. */
export const draftOf = (state, form) => state.drafts[`${state.activePerson}|${form}`] || null;
export function saveDraft(state, form, boxes) {
  const key = `${state.activePerson}|${form}`;
  const { [key]: old, ...others } = state.drafts;
  if (boxes) return { ...state, drafts: { ...others, [key]: boxes } };
  return old ? { ...state, drafts: others } : state;
}

/** `file` says what is attached ({ name, type, size }); the photo or file itself is kept apart, see documentFiles.js. */
export const addRecord = (state, { id, name, kind, date, file = null }) => ({
  ...state, records: [...state.records, { id, owner: state.activePerson, name, kind, date, ...(file && { file }) }],
});
export const setRecordFile = (state, id, file) => ({
  ...state,
  records: state.records.map((r) => {
    if (r.id !== id) return r;
    const { file: old, ...rest } = r; // eslint-disable-line no-unused-vars
    return file ? { ...rest, file } : rest;
  }),
});
export const removeRecord = (state, id) => ({ ...state, records: state.records.filter((r) => r.id !== id) });

/** What the person in use wants to ask the doctor. Each person of the family has their own. */
export const visitQuestion = (state) => state.visitQuestions[state.activePerson] || '';
export const saveVisitQuestion = (state, text) => ({ ...state, visitQuestions: { ...state.visitQuestions, [state.activePerson]: text } });
export const toggleVisitPart = (state, part) => ({
  ...state,
  visitIncluded: state.visitIncluded.includes(part) ? state.visitIncluded.filter((x) => x !== part) : [...state.visitIncluded, part],
});

/* ---------- saved places, guides, readiness ---------- */
const toggleById = (list, item) => (list.some((x) => x.id === item.id) ? list.filter((x) => x.id !== item.id) : [...list, item]);

export const toggleFacility = (state, facility) => ({ ...state, savedFacilities: toggleById(state.savedFacilities, facility) });
export const toggleDoctor = (state, doctor) => ({
  ...state,
  savedDoctors: toggleById(state.savedDoctors, { id: doctor.id, name: doctor.name, specialization: doctor.specialization || '' }),
});
export const toggleGuide = (state, id) => ({
  ...state, savedGuides: state.savedGuides.includes(id) ? state.savedGuides.filter((x) => x !== id) : [...state.savedGuides, id],
});
export const toggleReadiness = (state, index) => ({ ...state, readiness: state.readiness.map((v, i) => (i === index ? !v : v)) });

/* ---------- notifications and voice alerts ---------- */
export const setNotifications = (state, on) => ({ ...state, notifications: on });

/** Changes voice alert settings. Only the main switch works while alerts are off. */
export function setVoiceAlerts(state, patch) {
  if (!state.notifications && patch.sample === undefined) return state;
  const onlyWhenOn = Object.keys(patch).some((k) => !['enabled', 'sample'].includes(k));
  if (onlyWhenOn && !state.voiceAlerts.enabled) return state;
  return { ...state, voiceAlerts: { ...state.voiceAlerts, ...patch } };
}
/** The hours without spoken alerts, told by voice. They are kept also while the alerts are off, for when they are turned on. */
export const setQuietHours = (state, quietStart, quietEnd) => ({ ...state, voiceAlerts: { ...state.voiceAlerts, quiet: true, quietStart, quietEnd } });
export const toggleAlertKind = (state, kind) => setVoiceAlerts(state, {
  types: { ...state.voiceAlerts.types, [kind]: !state.voiceAlerts.types[kind] },
});

/* ---------- follow-ups (the patient's side) ---------- */
export const isScheduled = (follow) => follow.status === 'Scheduled';

export function followStatus(follow, today = isoDay()) {
  if (!isScheduled(follow)) return follow.status;
  if (follow.date < today) return 'Overdue';
  return follow.date === today ? 'Due today' : 'Upcoming';
}

const byDate = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);

/** Follow-ups shared with the person using the app; none unless they linked the clinic. */
export function ownFollows(state) {
  const me = state.patients.find((p) => p.id === OWN_PATIENT_ID);
  if (!state.linked || !me?.consent) return [];
  return state.follows.filter((f) => f.patient === OWN_PATIENT_ID).sort(byDate);
}
export const nextFollow = (state) => ownFollows(state).find(isScheduled) || null;

/** Turns clinic access on or off; the chamber sees the same consent. */
export function setClinicLink(state, { linked, name }) {
  const known = state.patients.some((p) => p.id === OWN_PATIENT_ID);
  const patients = known
    ? state.patients.map((p) => (p.id === OWN_PATIENT_ID ? { ...p, consent: linked, requested: false } : p))
    : linked ? [{ id: OWN_PATIENT_ID, name: name || 'Myself', consent: true }, ...state.patients] : state.patients;
  return { ...state, linked, patients };
}

export const setFollowNotices = (state, { followNotices = state.followNotices, followLead = state.followLead }) => ({
  ...state, followNotices, followLead,
});

/* ---------- chamber workspace ---------- */
export const patientName = (state, id) => state.patients.find((p) => p.id === id)?.name || '';

export function nextPatientId(state) {
  const highest = state.patients.reduce((max, p) => Math.max(max, Number(p.id.slice(2)) || 0), 1);
  return `P-${String(highest + 1).padStart(3, '0')}`;
}
export const addPatient = (state, { id, name }) => ({ ...state, patients: [...state.patients, { id, name, consent: false }] });

/** Staff can stop sharing at once, but can only ask for consent: the patient has to approve. */
export function changeConsent(state, id) {
  const patient = state.patients.find((p) => p.id === id);
  if (!patient) return state;
  const next = patient.consent ? { ...patient, consent: false } : { ...patient, requested: true };
  return {
    ...state,
    patients: state.patients.map((p) => (p.id === id ? next : p)),
    linked: patient.consent && id === OWN_PATIENT_ID ? false : state.linked,
  };
}

export function saveFollow(state, { id, patient, date, time, note, status = 'Scheduled' }) {
  const exists = state.follows.some((f) => f.id === id);
  const entry = { id, patient, date, time, note, status };
  return { ...state, follows: exists ? state.follows.map((f) => (f.id === id ? entry : f)) : [...state.follows, entry] };
}

export const followsFor = (state, filter = 'All', today = isoDay()) => state.follows
  .filter((f) => filter === 'All' || followStatus(f, today) === filter)
  .sort(byDate);

export function chamberSummary(state, today = isoDay()) {
  const scheduled = state.follows.filter(isScheduled).sort(byDate);
  return {
    dueToday: scheduled.filter((f) => f.date === today),
    overdue: scheduled.filter((f) => f.date < today),
    upcoming: scheduled.filter((f) => f.date >= today),
    pending: state.inbox.filter((r) => r.status === 'Pending'),
    completed: state.follows.filter((f) => f.status === 'Completed').length,
    confirmed: state.inbox.filter((r) => r.status === 'Confirmed').length,
  };
}

export function answerRequest(state, { id, status }) {
  const request = state.inbox.find((r) => r.id === id);
  if (request?.status !== 'Pending' || !['Confirmed', 'Declined'].includes(status)) return state;
  return {
    ...state,
    inbox: state.inbox.map((r) => (r.id === id ? { ...r, status } : r)),
    bookings: state.bookings.map((b) => (b.id === id ? { ...b, status: status.toLowerCase() } : b)),
  };
}

export const saveClinic = (state, patch) => ({ ...state, clinic: { ...state.clinic, ...patch } });

/** Rows for the follow-up export, including a header. */
export const chamberCsv = (state, today = isoDay()) => {
  const cell = (value) => {
    const text = String(value ?? '');
    // A leading = + - @ would run as a formula in a spreadsheet.
    return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
  };
  return [
    ['Patient ID', 'Patient', 'Date', 'Time', 'Status'],
    ...[...state.follows].sort(byDate).map((f) => [f.patient, patientName(state, f.patient), f.date, f.time, followStatus(f, today)]),
  ].map((row) => row.map(cell).join(',')).join('\n');
};

/* ---------- appointments ---------- */
/** Copies upcoming server appointments so they can be announced later. Same list, same state. */
export function rememberAppointments(state, upcoming) {
  return JSON.stringify(upcoming) === JSON.stringify(state.upcoming) ? state : { ...state, upcoming };
}

export function addBooking(state, { id, doctor, date, time, notes = '', name = 'Demo user', forName = '' }) {
  const booking = { id, doctor_id: doctor.id, doctor_name: doctor.name, date, time, notes, for_name: forName, fee: doctor.consultation_fee, status: 'pending' };
  const inbox = doctor.id === CHAMBER_DOCTOR_ID
    ? [{ id, name, date, time, status: 'Pending' }, ...state.inbox]
    : state.inbox;
  return { ...state, bookings: [booking, ...state.bookings], inbox };
}
export const cancelBooking = (state, id) => ({
  ...state, bookings: state.bookings.filter((b) => b.id !== id), inbox: state.inbox.filter((r) => r.id !== id),
});

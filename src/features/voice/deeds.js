/* What the voice assistant does for the wishes that take more than one step: a form of two boxes, a note, a day and an hour for a visit,
   the spoken alerts, a doctor's fee, the nearest hospital, an answer about the app. VoiceContext.jsx carries out everything else, and lends
   these its hands (`kit`): say, ask, go, press, write. No React here. */
import { addDays } from '../../care/careStore.js';
import { DIVISIONS } from '../../data/divisions.js';
import { formatDay, formatNumber, formatTime, translate } from '../../i18n/translate.js';
import { doctorTypeShort, kindOfDoctor } from '../doctors/doctorTypes.js';
import { WEEK, dhakaDay, parseDays, parseHours, sitsOn } from '../doctors/schedule.js';
import { doctorKindSaid, doctorsIn } from '../doctors/spoken.js';
import { knownDoctors } from '../doctors/useDoctors.js';
import { phoneNumbers, placeName, placePath } from '../nearby/hospitals.js';
import { KIND_NAMES } from '../nearby/kinds.js';
import { chooseArea, chooseKind, chooseQuery, namedPlace, placeAfter, retryLocation, showNamed } from '../nearby/useHospitals.js';
import { controlFor } from './controls.js';
import { formParts, relationOption } from './forms.js';
import { pageLine } from './pages.js';
import { reply } from './replies.js';
import { closeSheet, formError, goBack, lookAtScreen, medicineLines, openSheetTitle, screenTitle, tap } from './screen.js';
import { dateSaid, weekdaySaid } from './times.js';
import { fold } from './words.js';

const AFTER_A_TAP_MS = 450; // as long as VoiceContext waits to see what a tap has done
const REDRAWN_MS = 120; // how long a form takes to draw what was written in it
const WAIT_MS = 2500; // how long a page may take to know what it is asked for
const A_SATURDAY = '2026-12-26'; // to name the days of the week

/* ---------- lines made of parts ---------- */
/** "1+0+1" → "সকালে ১টা, দুপুরে না, রাতে ১টা". */
export function doseLine(dose, language) {
  const bangla = language === 'bn';
  const when = bangla ? ['সকালে', 'দুপুরে', 'রাতে'] : ['morning', 'noon', 'night'];
  const amount = (n) => (n === '½' ? (bangla ? 'অর্ধেকটা' : 'half') : n === '0' ? (bangla ? 'না' : 'none') : bangla ? `${formatNumber(n, 'bn')}টা` : n);
  return dose.map((n, i) => `${when[i]} ${amount(n)}`).join(', ');
}
/** "শনি – বৃহস্পতি, সন্ধ্যা ৬:০০ – রাত ৯:০০"; '' when nobody has set the days or the hours. */
export function whenSits(doctor, language) {
  const days = parseDays(doctor.available_days);
  const hours = parseHours(doctor.available_hours);
  if (!days && !hours) return '';
  const name = (code) => formatDay(addDays(A_SATURDAY, WEEK.indexOf(code)), language, { weekday: 'long' });
  const inARow = days && days.length > 2 && WEEK.indexOf(days.at(-1)) - WEEK.indexOf(days[0]) === days.length - 1;
  const which = !days || days.length === WEEK.length ? (language === 'bn' ? 'প্রতিদিন' : 'every day') : inARow ? `${name(days[0])} – ${name(days.at(-1))}` : days.map(name).join(', ');
  return hours ? `${which}, ${formatTime(hours.from, language)} – ${formatTime(hours.to, language)}` : which;
}
const hoursLine = (doctor, language) => { const hours = parseHours(doctor.available_hours); return hours ? `${formatTime(hours.from, language)} – ${formatTime(hours.to, language)}` : ''; };
const feeOf = (doctor, language) => formatNumber(doctor.consultation_fee, language);
const hasFee = (doctor) => doctor.consultation_fee > 0;
const weekdayName = (iso, language) => formatDay(iso, language, { weekday: 'long' });

/* ---------- the two short forms and a note ---------- */
/** After something was written in the form for a person or a document: asks for its name while that is missing, adds it when that was said, or asks whether to. */
function finishForm(kit, start, { press = false } = {}) {
  const path = window.location.pathname;
  const added = (name) => () => { if (window.location.pathname !== path) kit.say('formAdded', { name }); else kit.respond(formError() || kit.named(screenTitle())); };
  setTimeout(() => {
    const screen = lookAtScreen();
    const { nameBox, add } = formParts(path, screen);
    if (!screen.fields[nameBox] || !screen.controls[add]) { if (start) kit.respond(start); return; }
    const line = (key) => [start, reply(key, kit.language)].filter(Boolean).join(' ');
    if (!screen.fields[nameBox].el.value.trim()) { kit.wait(screen.fields[nameBox]); kit.ask('write', line(path === '/family/new' ? 'personName' : 'documentName')); return; }
    const done = added(screen.fields[nameBox].el.value.trim());
    if (press) { tap(screen.controls[add].el); setTimeout(done, AFTER_A_TAP_MS); return; }
    kit.wait({ ...screen.controls[add], done });
    kit.ask('tap', line('addAsk'));
  }, REDRAWN_MS);
}
/** The note is written: it is said back and kept when the person says yes. */
function finishNote(kit, value) {
  setTimeout(() => {
    const { controls } = lookAtScreen();
    const save = controlFor('save', controls, '');
    if (!save) return;
    const path = window.location.pathname;
    kit.wait({ ...controls[save.index], done: () => { if (window.location.pathname !== path) kit.say('noteSaved'); else kit.respond(formError() || kit.named(screenTitle())); } });
    kit.ask('tap', reply('noteAsk', kit.language, { value: value.length > 90 ? `${value.slice(0, 90).trim()}…` : value }));
  }, REDRAWN_MS);
}
const ON_A_NOTE = /^\/my-health\/journal\/[^/]+$/;
/** What is said after a box was written in: on the two short forms what is still missing, on a note whether to keep it, anywhere else only what was written. */
export function afterWriting(kit, line, { field = null, value = '', press = false } = {}) {
  const path = window.location.pathname;
  if (path === '/family/new' || path === '/documents/new') finishForm(kit, line, { press });
  else if (field?.type === 'textarea' && ON_A_NOTE.test(path)) finishNote(kit, value);
  else kit.respond(line);
}

/* ---------- a day and an hour for a visit ---------- */
/** Chooses them on the page that is open, as a tap would, and says what is chosen, or what is free instead. */
function chooseVisitTime(kit, { weekday = -1, date = '', time = '', pick = '', part = '' }) {
  const { language, say } = kit;
  const id = decodeURIComponent(window.location.pathname.split('/')[2] || '');
  const name = (knownDoctors() || []).find((doctor) => doctor.id === id)?.name || '';
  const until = Date.now() + WAIT_MS;
  const look = () => {
    const { ready, days, now } = kit.tell('voice-visit-time', { weekday, date, time, pick, part });
    if (!ready) { if (Date.now() < until) setTimeout(look, 150); else say('opened'); return; }
    const some = (list, show) => list.slice(0, 5).map(show).join(', ');
    if (!days.length) { say('doctorHoursNone', { name }); return; }
    if (!now) {
      const wanted = date ? formatDay(date, language, { day: 'numeric', month: 'long' }) : formatDay(addDays(A_SATURDAY, (weekday + 1) % 7), language, { weekday: 'long' });
      say('visitDayNone', { wanted, choices: some(days, (iso) => formatDay(iso, language, { weekday: 'long', day: 'numeric', month: 'long' })) });
      return;
    }
    const day = formatDay(now.date, language, { weekday: 'long', day: 'numeric', month: 'long' });
    if (!now.free.length) say('visitNoTime', { day });
    else if (!now.time) say('visitTimeTaken', { day, wanted: part ? reply(`part-${part}`, language) : formatTime(time, language), choices: some(now.free, (at) => formatTime(at, language)) });
    else say('visitTime', { name, day, time: formatTime(now.time, language) });
  };
  look();
}

/* ---------- doctors ---------- */
const doctorOfPage = () => (knownDoctors() || []).find((doctor) => doctor.id === decodeURIComponent(window.location.pathname.match(/^\/teleconsultation\/([^/]+)/)?.[1] || ''));
/** The doctors of the list in front of the person. */
const doctorsShown = () => {
  if (window.location.pathname !== '/teleconsultation') return [];
  const ids = new Set([...document.querySelectorAll('.screen a[href^="/teleconsultation/"]')].map((a) => decodeURIComponent(a.getAttribute('href').split(/[/?]/)[2] || '')));
  return (knownDoctors() || []).filter(({ id }) => ids.has(id));
};
/** The doctors a sentence is about: named in it, or the only one that is shown, or the one whose page is open, or the one the talk is about. */
const doctorsMeant = (text, talk) => {
  const named = doctorsIn(text, knownDoctors() || []);
  if (named.length) return named;
  const shown = doctorsShown();
  if (shown.length === 1) return shown;
  return [doctorOfPage() || (knownDoctors() || []).find(({ id }) => id === talk?.doctor)].filter(Boolean);
};

/* ---------- switches ---------- */
const switchNamed = (label) => lookAtScreen().controls.find((control) => control.kind === 'switch' && control.names.includes(label));
const isOn = (control) => control.el.getAttribute('aria-checked') === 'true';
const ALERTS = '/settings/voice-alerts';
/** Opens the spoken alerts with the notifications they depend on turned on, then does `then`. */
function withAlertsOn(kit, then) {
  kit.go(ALERTS);
  kit.onceOpen(ALERTS, () => {
    const spoken = switchNamed('Spoken alerts');
    if (!spoken) return;
    if (!spoken.disabled) { if (!isOn(spoken)) tap(spoken.el); setTimeout(then, REDRAWN_MS); return; }
    kit.go('/settings');
    kit.onceOpen('/settings', () => {
      const all = switchNamed('Notification preferences');
      if (all && !isOn(all)) tap(all.el);
      setTimeout(() => {
        kit.go(ALERTS);
        kit.onceOpen(ALERTS, () => { const again = switchNamed('Spoken alerts'); if (!again || again.disabled) { kit.say('alertsNeed'); return; } if (!isOn(again)) tap(again.el); setTimeout(then, REDRAWN_MS); });
      }, REDRAWN_MS);
    });
  });
}
const KINDS_OF_ALERT = { medicine: 'Medicine reminders', appointment: 'Appointments', followup: 'Follow-ups', care: 'Health tasks' };

/* The button of a page that takes away what the page is about: "Remove reminder", "Delete note", "Cancel booking". Not "Remove file". */
const VISIT_OVER = /Completed|Cancelled|Declined|Not answered|সম্পন্ন|বাতিল|প্রত্যাখ্যাত|উত্তর মেলেনি/;
const TAKES_IT_AWAY = /^(?:remove (?:reminder|document|profile)|delete note|cancel (?:demo )?(?:booking|visit))$/i;
/* A line of the list itself, and not one that leads to another screen ("Voice alerts", whose notes these are). */
const opensOne = (el) => { const to = el.getAttribute('href') || ''; return to.startsWith(`${window.location.pathname}/`) || to.startsWith('/reminders/new?id='); };

/* ---------- each wish ---------- */
export const DEEDS = {
  /* ---------- the app itself ---------- */
  answer({ about, dose }, kit) {
    const { language, say, on, go } = kit;
    if (about === 'Dose') { say('factDose', { parts: doseLine(dose, language) }); return; }
    if (about === 'Contact') { if (kit.contact) say('factContact', { contact: kit.contact }); else say('factNoContact'); return; }
    // On the sign-in form the button is right there: it is tapped, and the answer is what it opens.
    const button = { Password: 'Forgot password?', SeePassword: 'Show password' }[about];
    const control = button && on.screen.controls.find(({ names, disabled }) => !disabled && names.includes(button));
    if (control) { kit.press(control); return; }
    // On a hospital's own page the question is about that one, and its number is right there.
    if (['Bed', 'Unit'].includes(about) && /^\/nearby\/./.test(window.location.pathname)) { say(`fact${about}Here`); return; }
    if (['Bed', 'Blood', 'Unit'].includes(about)) { chooseQuery(''); chooseKind('hospital'); chooseArea('near-5'); if (window.location.pathname !== '/nearby') go('/nearby'); }
    if (about === 'Woman') go('/teleconsultation');
    if (about === 'Photo') go('/documents/new');
    say(`fact${about}`);
  },
  'page-help': (action, { say, on }) => say(pageLine(on.path) || 'help'),
  leave(action, kit) {
    if (closeSheet()) { kit.say('closed'); return; }
    if (window.location.pathname === '/') { kit.say('ok'); return; }
    const from = kit.addressNow();
    goBack();
    kit.later(() => { if (kit.addressNow() !== from && !kit.speaksForItself() && screenTitle()) kit.respond(kit.named(screenTitle())); });
  },
  'sheet-yes'(action, kit) {
    const buttons = kit.on.screen.controls.filter((control) => control.kind === 'button' && !control.disabled && !control.names.includes('Close'));
    const yes = buttons.find((control) => control.careful) || buttons.at(-1);
    if (!yes) kit.nothing(); else if (yes.byHand) kit.say('tapYourself', { name: yes.name }); else kit.press(yes);
  },
  /* "নাপার রিমাইন্ডারটা মুছে দাও": its page is opened and its own button tapped, which asks. Nothing goes without that yes. */
  'line-gone'(action, kit) {
    const line = kit.on.screen.controls[action.index];
    const from = kit.addressNow();
    const until = Date.now() + WAIT_MS;
    tap(line.el);
    const look = () => {
      const button = kit.addressNow() !== from && lookAtScreen().controls.find((control) => !control.disabled && control.names.some((name) => TAKES_IT_AWAY.test(name)));
      if (!button) { if (Date.now() < until) setTimeout(look, 120); else kit.respond(kit.named(screenTitle())); return; }
      tap(button.el);
      kit.later(() => kit.respond(`${kit.named(line.name)} ${openSheetTitle()}`.trim()));
    };
    setTimeout(look, REDRAWN_MS);
  },
  'gone-which'(action, kit) {
    // A booking that is over cannot be called off, so it is none of those that are meant.
    const linesOf = (screen) => screen.controls.map((control, index) => ({ control, index })).filter(({ control }) => control.row && opensOne(control.el) && !(window.location.pathname === '/appointments' && VISIT_OVER.test(control.el.textContent)));
    const lines = linesOf(kit.on.screen);
    if (!lines.length) { // the list may still be on its way
      const until = Date.now() + WAIT_MS;
      const look = () => {
        if (linesOf(lookAtScreen()).length) kit.follow(action.text);
        else if (Date.now() < until && document.querySelector('.screen .loading-icon')) setTimeout(look, 150);
        else kit.say(window.location.pathname === '/appointments' ? 'noOpenVisit' : 'listEmpty');
      };
      look();
      return;
    }
    // The only one there is needs no name, unless another one was named.
    if (lines.length === 1 && !action.named) DEEDS['line-gone'](lines[0], kit); else kit.ask('gone', reply(action.named ? 'goneNone' : 'goneWhich', kit.language));
  },
  'sheet-ask': (action, kit) => kit.say('sheetAsk', { name: openSheetTitle() }),
  'read-medicines'(action, kit) { const lines = medicineLines(); if (lines.length) kit.respond(lines.join(' ')); else kit.say('nothingToRead'); },
  'check-all'(action, kit) {
    let left = 20;
    const next = () => {
      const open = lookAtScreen().controls.find((control) => control.kind === 'check' && control.row && !control.disabled && control.el.getAttribute('aria-pressed') === 'false');
      if (!open || !left) { kit.say('checkedAll'); return; }
      left -= 1;
      tap(open.el);
      setTimeout(next, 60);
    };
    next();
  },

  /* ---------- the family, and a note ---------- */
  person({ relation, name }, kit) {
    const fill = (screen) => {
      const { nameBox, relationBox } = formParts('/family/new', screen);
      const lines = [];
      if (name && screen.fields[nameBox]) lines.push(kit.put(screen.fields[nameBox], name));
      const choice = relation && screen.fields[relationBox] ? relationOption(screen.fields[relationBox], relation) : '';
      if (choice) lines.push(kit.put(screen.fields[relationBox], choice));
      finishForm(kit, lines.join(' '));
    };
    if (window.location.pathname === '/family/new') fill(lookAtScreen()); else { kit.go('/family/new'); kit.onceOpen('/family/new', fill); }
  },
  note({ value }, kit) {
    const write = (screen) => {
      const box = screen.fields.find((field) => field.type === 'textarea');
      if (!box) { kit.say('noField'); return; }
      if (!value) { kit.wait(box); kit.ask('write', reply('noteWhat', kit.language)); return; }
      kit.put(box, value, { more: true });
      finishNote(kit, value);
    };
    if (ON_A_NOTE.test(window.location.pathname)) write(lookAtScreen()); else { kit.go('/my-health/journal/new'); kit.onceOpen('/my-health/journal/new', write); }
  },

  /* ---------- spoken alerts ---------- */
  alerts(action, kit) {
    const { say } = kit;
    if (action.offer) { kit.wait({ names: ['Spoken alerts'], el: document.body, run: () => DEEDS.alerts({ on: true }, kit) }); kit.ask('tap', reply('alertsOffer', kit.language)); return; }
    if (action.play) {
      const path = `${ALERTS}/preview`;
      const played = (screen) => { const play = screen.controls.find(({ names }) => names.includes('Play sample')); if (!play || play.disabled) return false; tap(play.el); return true; };
      const turnOn = () => withAlertsOn(kit, () => { kit.go(path); kit.onceOpen(path, (screen) => { if (!played(screen)) say('alertsKind'); }); });
      kit.go(path);
      kit.onceOpen(path, (screen) => { if (!played(screen)) { kit.wait({ names: ['Spoken alerts'], el: document.body, run: turnOn }); kit.ask('tap', reply('alertsHear', kit.language)); } });
      return;
    }
    if (action.on === false) { kit.go(ALERTS); kit.onceOpen(ALERTS, () => { const spoken = switchNamed('Spoken alerts'); if (spoken) kit.flip(spoken, false); }); return; }
    withAlertsOn(kit, () => {
      if (action.hush) { const hush = switchNamed('Private announcements'); if (hush) kit.flip(hush, true); return; }
      if (!action.only) { const spoken = switchNamed('Spoken alerts'); if (spoken) say('switchedOn', { name: spoken.name }); return; }
      const wanted = KINDS_OF_ALERT[action.only];
      const kinds = Object.values(KINDS_OF_ALERT);
      const next = (i) => {
        if (i === kinds.length) { say('alertsOnly', { name: switchNamed(wanted)?.name || wanted }); return; }
        const one = switchNamed(kinds[i]);
        if (one && isOn(one) !== (kinds[i] === wanted)) tap(one.el);
        setTimeout(() => next(i + 1), 60);
      };
      next(0);
    });
  },
  'sounds-off'(action, kit) {
    kit.go('/settings');
    kit.onceOpen('/settings', () => { const all = switchNamed('Notification preferences'); if (all) kit.flip(all, false); });
  },

  /* ---------- doctors ---------- */
  'doctor-fee'({ cheapest, text }, kit) {
    const { language, say } = kit;
    kit.withDoctors((doctors) => {
      // "বাচ্চাদের যিনি দেখেন ওনার ভিজিট কত": the doctor of that kind, when there is one, and what is said next is about that doctor as well.
      const kind = doctorKindSaid(text);
      const ofKind = kind && !doctorsIn(text, doctors).length ? doctors.filter((doctor) => kindOfDoctor(doctor) === kind) : [];
      const meant = ofKind.length ? ofKind : doctorsMeant(text, kit.talk);
      if (meant.length === 1) kit.about({ kind: 'visit', doctor: meant[0].id });
      if (meant.length === 1 && !cheapest) { say(hasFee(meant[0]) ? 'doctorFee' : 'doctorNoFee', { name: meant[0].name, fee: feeOf(meant[0], language) }); return; }
      const known = doctors.filter((doctor) => hasFee(doctor) && (!kind || kindOfDoctor(doctor) === kind)).sort((a, b) => a.consultation_fee - b.consultation_fee);
      if (window.location.pathname !== '/teleconsultation') kit.go(kind ? `/teleconsultation?type=${kind}` : '/teleconsultation');
      if (!known.length) say(doctors.length ? 'doctorFeesNone' : 'doctorsNone');
      else if (cheapest || known.length === 1) say('doctorCheapest', { name: known[0].name, fee: feeOf(known[0], language) });
      else say('doctorFees', { list: known.slice(0, 3).map((doctor) => `${doctor.name} ${feeOf(doctor, language)}`).join(', ') });
    });
  },
  'doctor-hours'({ text }, kit) {
    const { language, say } = kit;
    kit.withDoctors(() => {
      const [doctor, other] = doctorsMeant(text, kit.talk);
      if (!doctor || other) { say('doctorHoursWhich'); return; }
      kit.about({ doctor: doctor.id });
      const { name } = doctor;
      const when = whenSits(doctor, language);
      if (!when) { say('doctorHoursNone', { name }); return; }
      const weekday = weekdaySaid(text);
      const day = weekday >= 0 ? addDays(A_SATURDAY, (weekday + 1) % 7) : dateSaid(text, new Date(`${dhakaDay()}T12:00:00`));
      if (!day) { say('doctorSitsDays', { name, when }); return; }
      if (!sitsOn(doctor, day)) { say('doctorSitsNot', { name, day: weekdayName(day, language), when }); return; }
      const hours = hoursLine(doctor, language);
      say(hours ? 'doctorSits' : 'doctorSitsDays', { name, day: weekdayName(day, language), when: hours || when });
    });
  },
  'visit-time': (action, kit) => chooseVisitTime(kit, action),
  book(action, kit) {
    const { say, language } = kit;
    const wantsATime = action.weekday >= 0 || action.date || action.time || action.pick || action.part;
    const open = (doctor) => {
      const path = `/teleconsultation/${encodeURIComponent(doctor.id)}/schedule`;
      kit.go(path);
      if (wantsATime) kit.onceOpen(path, () => chooseVisitTime(kit, action)); else say('book', { name: doctor.name });
    };
    kit.withDoctors((doctors) => {
      if (!doctors.length) { kit.go('/teleconsultation'); say('doctorsNone'); return; }
      const named = doctorsIn(action.words || '', doctors);
      const kind = doctorKindSaid(action.words || '');
      const [first, second] = named.length > 1 && kind ? named.filter((doctor) => kindOfDoctor(doctor) === kind) : named;
      if (first && !second) { open(first); return; }
      if (second) { kit.tell('voice-doctor-filter', { ids: named.map(({ id }) => id) }); kit.go('/teleconsultation'); say('doctorSeveral'); return; }
      const ofPage = doctorOfPage();
      if (ofPage) { open(ofPage); return; }
      if (kind) {
        const one = doctors.find((doctor) => kindOfDoctor(doctor) === kind);
        if (one) { open(one); return; }
        kit.go('/teleconsultation');
        say('doctorKindNone', { name: doctorTypeShort(kind, language) });
        return;
      }
      const ofTalk = doctors.find(({ id }) => id === kit.talk?.doctor);
      if (ofTalk) { open(ofTalk); return; }
      if (action.only && doctorsShown().length > 1) { say('doctorHoursWhich'); return; } // an hour alone, and several doctors to choose from
      // Nobody was named: the first of the list, as "the first one" would be.
      const { name } = kit.tell('voice-book-appointment');
      if (!name) { if (window.location.pathname === '/teleconsultation') say('bookNone'); else { kit.go('/teleconsultation'); say('doctors'); } return; }
      if (!wantsATime) { say('book', { name }); return; }
      kit.later(() => { if (window.location.pathname.endsWith('/schedule')) chooseVisitTime(kit, action); });
    });
  },

  /* ---------- hospitals ---------- */
  'hospital-near'({ about, call, clinic }, kit) {
    chooseQuery('');
    chooseKind(about === 'Test' ? 'diagnostic' : about === 'OpenNow' ? 'hospital' : 'all');
    chooseArea('near-5');
    retryLocation();
    if (window.location.pathname !== '/nearby') kit.go('/nearby');
    if (about) { kit.respond(`${reply(about === 'Test' ? 'testsNear' : 'hospitalsNear', kit.language)} ${reply(`place${about}`, kit.language)}`); return; }
    // The name of the nearest one is what the person needs to hear. The page knows it once it knows where they are.
    const until = Date.now() + WAIT_MS;
    const look = () => {
      const { name, distance, hospital } = kit.tell('voice-nearest', { clinic });
      if (name && call) { // its number was asked for: the nearest that has one, on its own page
        const one = kit.tell('voice-hospital-open', { call: true, clinic });
        kit.say(one.phone ? 'hospitalOpened' : 'hospitalOpenedOnly', { name: one.name });
      } else if (name) kit.say(hospital ? 'hospitalNearest' : 'placeNearest', { name, distance });
      else if (Date.now() < until) setTimeout(look, 200);
      else kit.say('hospitalsNear');
    };
    setTimeout(look, 250);
  },
  /* The nearest one, or with `top` the first line of the list, on its own page. After "is there a clinic near" the nearest may be a clinic. */
  'hospital-open'({ top, call }, kit) {
    const { name, phone, without } = kit.tell('voice-hospital-open', { top, call, clinic: kit.talk?.clinic });
    if (!name) kit.say('hospitalNone');
    else if (without) kit.say('hospitalOpenedNext', { name, first: without });
    else kit.say(phone ? 'hospitalOpened' : 'hospitalOpenedOnly', { name });
  },
  'hospital-division'({ division, about }, kit) {
    const { id, bn, en } = DIVISIONS.find((one) => one.id === division);
    chooseQuery('');
    if (about) chooseKind(about === 'Test' ? 'diagnostic' : 'hospital');
    chooseArea(id);
    if (window.location.pathname !== '/nearby') kit.go('/nearby');
    const line = reply('hospitalsDivision', kit.language, { name: kit.language === 'bn' ? bn : en });
    kit.respond(about ? `${line} ${reply(`place${about}`, kit.language)}` : line);
  },
  'hospital-kind'({ id }, kit) {
    chooseKind(id);
    if (window.location.pathname !== '/nearby') kit.go('/nearby');
    kit.say('hospitalKind', { name: translate(id === 'all' ? 'All places' : KIND_NAMES[id][1], kit.language) });
  },
  'hospital-place'({ words, sure, about, near, orKind, orOpen, keep }, kit) {
    // A hospital was plainly asked for ("… মেডিকেল"), or all of the words are a name Veda has. Anything else on this screen is not a search.
    const known = namedPlace(words, true);
    if (!known && orKind) { DEEDS['hospital-kind']({ id: orKind }, kit); return; }
    if (!known && orOpen) { DEEDS['hospital-open'](orOpen, kit); return; } // "ফোন দেন তো ভাই": no name after all
    if (!sure && !known) { kit.nothing(); return; }
    // "হাসপাতালে নিমু, কাছে কোনটা আছে": near the person, and the other word is no place. A division's name may be of one that is not on the phone.
    const ofDivision = words.split(' ').some((word) => DIVISIONS.some((d) => [d.bn, d.en, ...d.names].some((name) => fold(word).startsWith(fold(name)))));
    if (near && !known && !ofDivision) { DEEDS['hospital-near']({ about }, kit); return; }
    if (about === 'Test') chooseKind('diagnostic');
    kit.go('/nearby?view=list', { replace: window.location.pathname === '/nearby' });
    showNamed(words).then((name) => {
      if (name) {
        const line = reply('hospitalsNamed', kit.language, { words: name });
        kit.respond(about ? `${line} ${reply(`place${about}`, kit.language)}` : keep ? `${line} ${reply('toKeepOne', kit.language)}` : line);
        return;
      }
      chooseQuery('');
      chooseArea('near-5');
      kit.say('hospitalNotFound', { words });
    });
  },
  'hospital-another'(action, kit) {
    // Nobody answers at this one: the next that can be phoned. The window with the numbers of this one is closed first.
    const withNumber = Boolean(openSheetTitle()) || action.call;
    closeSheet();
    const next = placeAfter(decodeURIComponent(window.location.pathname.split('/')[2] || ''), { withNumber });
    if (!next) { DEEDS['hospital-near']({}, kit); return; } // no list to go on in: the ones near the person
    kit.go(placePath(next), { replace: true, state: { place: next } });
    kit.say(phoneNumbers(next).length ? 'hospitalOpened' : 'hospitalOpenedOnly', { name: placeName(next, kit.language === 'bn') });
  },
  'hospital-call'(action, kit) {
    const call = kit.on.screen.controls.find(({ names }) => names.includes('Call'));
    if (!call) { kit.nothing(); return; }
    if (call.disabled) { kit.say('noNumber'); return; }
    if (!openSheetTitle()) tap(call.el); // the numbers, each of which rings when it is tapped
    kit.say('hospitalCall');
  },
};

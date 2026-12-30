/* =============================================
   VEDA - Spoken alerts: settings, wording, and what is due right now.
   Plain functions so the timing rules can be tested in Node.
   ============================================= */
import { addDays, isScheduled, isoDay, ownFollows } from './careStore.js';

export const ALERT_KINDS = [
  { id: 'medicine', label: 'Medicine reminders' },
  { id: 'appointment', label: 'Appointments' },
  { id: 'followup', label: 'Follow-ups' },
  { id: 'task', label: 'Health tasks' },
];

/** Appointments and follow-ups have no time of day of their own, so they are announced in the morning. */
export const DAY_ALERT_TIME = '09:00';

export const alertLanguage = (settings, appLanguage) => (settings.language === 'app' ? appLanguage : settings.language);

/** True when `time` (HH:MM) falls in the quiet period, which may run past midnight. */
export function inQuietHours({ quiet, quietStart, quietEnd }, time) {
  if (!quiet || quietStart === quietEnd) return false;
  return quietStart < quietEnd
    ? time >= quietStart && time < quietEnd
    : time >= quietStart || time < quietEnd;
}

const PRIVATE_TEXT = { en: 'You have a new Veda reminder.', bn: 'আপনার একটি নতুন ভেদা রিমাইন্ডার এসেছে।' };
const SAMPLE_TEXT = {
  medicine: { en: 'You have a scheduled medicine reminder.', bn: 'আপনার নির্ধারিত ওষুধের রিমাইন্ডার এসেছে।' },
  appointment: { en: 'Your appointment is tomorrow at ten AM.', bn: 'আগামীকাল সকাল দশটায় আপনার অ্যাপয়েন্টমেন্ট রয়েছে।' },
  followup: { en: 'Your follow-up appointment is tomorrow at ten AM.', bn: 'আগামীকাল সকাল দশটায় আপনার ফলো-আপ অ্যাপয়েন্টমেন্ট রয়েছে।' },
  task: { en: 'You have a health task scheduled for today.', bn: 'আজ আপনার একটি স্বাস্থ্যসংক্রান্ত কাজ নির্ধারিত আছে।' },
};

/** What the preview screen says for the chosen alert type. */
export const sampleAlertText = (settings, language) => (settings.private ? PRIVATE_TEXT : SAMPLE_TEXT[settings.sample])[language];

const clock = (time, language) => {
  const [h, m] = time.split(':').map(Number);
  return new Date(2026, 0, 1, h, m).toLocaleTimeString(language === 'bn' ? 'bn-BD-u-nu-beng' : 'en-US', { hour: 'numeric', minute: '2-digit' });
};
const dayWord = (days, language) => {
  if (days === 0) return language === 'bn' ? 'আজ' : 'today';
  if (days === 1) return language === 'bn' ? 'আগামীকাল' : 'tomorrow';
  return language === 'bn' ? `${days.toLocaleString('bn-BD-u-nu-beng')} দিন পর` : `in ${days} days`;
};

const WORDING = {
  medicine: (a, bn) => (bn ? `ওষুধের সময়: ${a.name}` : `Time to take: ${a.name}`),
  task: (a, bn) => (bn ? `মনে করিয়ে দিচ্ছি: ${a.name}` : `Reminder: ${a.name}`),
  followup: (a, bn, when) => (bn ? `${when} আপনার ফলো-আপ রয়েছে।` : `Your follow-up is ${when}.`),
  appointment: (a, bn, when) => (bn ? `${when} আপনার অ্যাপয়েন্টমেন্ট রয়েছে।` : `Your appointment is ${when}.`),
};

/** The full sentence for a due alert, used in the notification. */
export function alertMessage(alert, language) {
  const bn = language === 'bn';
  const when = alert.days === undefined ? '' : `${dayWord(alert.days, language)}${bn ? ' ' : ' at '}${clock(alert.time, language)}${bn ? '-এ' : ''}`;
  return WORDING[alert.kind](alert, bn, when);
}

/** What is said out loud, or null when this alert should stay silent. */
export function spokenAlert(settings, alert, appLanguage, time) {
  if (!settings.enabled || !settings.types[alert.kind] || inQuietHours(settings, time)) return null;
  const language = alertLanguage(settings, appLanguage);
  return { language, text: settings.private ? PRIVATE_TEXT[language] : alertMessage(alert, language) };
}

const LEAD_DAYS = { 'On the day': 0, '1 day before': 1, '3 days before': 3 };

/**
 * Alerts due in this minute.
 * `appointments` are upcoming bookings as { id, date: 'YYYY-MM-DD', time: 'HH:MM' }.
 */
export function dueAlerts(state, { now = new Date(), appointments = [] } = {}) {
  const today = isoDay(now);
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const due = state.reminders
    .filter((r) => !r.paused && r.times.includes(time) && !state.done.includes(`${today}|${r.id}|${time}`))
    .map((r) => ({ id: r.id, kind: r.kind, name: r.name, detail: r.detail || '' }));
  if (time !== DAY_ALERT_TIME) return due;

  if (state.followNotices) {
    const lead = LEAD_DAYS[state.followLead] ?? 1;
    ownFollows(state)
      .filter((f) => isScheduled(f) && addDays(f.date, -lead) === today)
      .forEach((f) => due.push({ id: f.id, kind: 'followup', name: state.clinic.name, days: lead, time: f.time }));
  }
  appointments
    .filter((a) => addDays(a.date, -1) === today)
    .forEach((a) => due.push({ id: a.id, kind: 'appointment', name: a.name || '', days: 1, time: a.time }));
  return due;
}

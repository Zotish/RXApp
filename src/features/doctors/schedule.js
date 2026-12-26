/* When a doctor can be booked (no React, no browser APIs). The app and the API both use this file,
   so the times offered and the times accepted are always the same.
   All times are Bangladesh time (UTC+6, no summer time). */

/** The order a week is shown in Bangladesh. */
export const WEEK = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'];
const BY_UTC_DAY = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
export const SLOT_MINUTES = 30;
/** Offered while no hours have been set for a doctor. */
export const DEFAULT_SLOTS = ['10:00', '10:30', '11:00', '15:00', '15:30', '16:00'];
export const DAYS_OFFERED = 5;
const LOOK_AHEAD_DAYS = 28;
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
/** A booking in one of these states keeps its time. */
export const OPEN_STATUSES = ['pending', 'confirmed', 'in_progress'];

const pad = (n) => String(n).padStart(2, '0');
const clock = (minutes) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/** "sat,sun,mon" → ['sat', 'sun', 'mon'] in week order. Null when no days are set, or the text is something else. */
export function parseDays(text) {
  const wanted = String(text || '').toLowerCase().split(/[\s,]+/).filter(Boolean);
  if (!wanted.length || !wanted.every((d) => WEEK.includes(d))) return null;
  return WEEK.filter((d) => wanted.includes(d));
}

/** "18:00-21:00" → { from: '18:00', to: '21:00' }. Null when not set, or not a range on the hour or half hour. */
export function parseHours(text) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-4]):([0-5]\d)$/.exec(String(text || '').trim());
  if (!m) return null;
  const from = Number(m[1]) * 60 + Number(m[2]);
  const to = Number(m[3]) * 60 + Number(m[4]);
  if (from % SLOT_MINUTES || to % SLOT_MINUTES || to - from < SLOT_MINUTES || to > 24 * 60) return null;
  return { from: clock(from), to: clock(to), fromMinutes: from, toMinutes: to };
}

/** The times of day a doctor can be booked, as 'HH:MM'. */
export function slotsFor(doctor) {
  const hours = parseHours(doctor?.available_hours);
  if (!hours) return DEFAULT_SLOTS;
  const slots = [];
  for (let m = hours.fromMinutes; m + SLOT_MINUTES <= hours.toMinutes; m += SLOT_MINUTES) slots.push(clock(m));
  return slots;
}

const weekday = (isoDate) => BY_UTC_DAY[new Date(`${isoDate}T00:00:00Z`).getUTCDay()];
/** Every day counts while no days have been set. */
export function sitsOn(doctor, isoDate) {
  const days = parseDays(doctor?.available_days);
  return !days || days.includes(weekday(isoDate));
}

export const dhakaDay = (date = new Date()) => new Date(date.getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
export const dhakaTime = (date) => new Date(date.getTime() + DHAKA_OFFSET_MS).toISOString().slice(11, 16);
/** The moment a date and time in Bangladesh stand for. */
export const slotInstant = (isoDate, time) => new Date(`${isoDate}T${time}:00+06:00`);
/** Whether this device's own clock is not Bangladesh's at that moment: someone abroad, whose 10:00 is another moment. */
export const awayFromDhaka = (when = new Date()) => when.getTimezoneOffset() !== -DHAKA_OFFSET_MS / 60000;

/** The next days the doctor sits, starting tomorrow so every time offered is still ahead. */
export function bookingDays(today = dhakaDay(), doctor = null) {
  const start = Date.parse(`${today}T00:00:00Z`);
  const days = [];
  for (let i = 1; i <= LOOK_AHEAD_DAYS && days.length < DAYS_OFFERED; i += 1) {
    const day = new Date(start + i * DAY_MS).toISOString().slice(0, 10);
    if (sitsOn(doctor, day)) days.push(day);
  }
  return days;
}

/** Is this moment one of the doctor's times? */
export function isDoctorSlot(doctor, when) {
  return when.getTime() % 60000 === 0 && sitsOn(doctor, dhakaDay(when)) && slotsFor(doctor).includes(dhakaTime(when));
}

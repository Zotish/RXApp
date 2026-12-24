/* Booking rules (no React): which days and times are offered, and how a chosen
   time travels in the address as at=YYYY-MM-DDTHH:MM (local time). */
import { addDays, isoDay } from '../../care/careStore.js';

export const SLOTS = ['10:00', '10:30', '11:00', '15:00', '15:30', '16:00'];
export const DAYS_OFFERED = 5;

/** The next days, starting tomorrow so every time offered is still ahead. */
export const bookingDays = (today = isoDay()) => Array.from({ length: DAYS_OFFERED }, (_, i) => addDays(today, i + 1));

/** Reads at=… from the address. Returns null when it is malformed or already past. */
export function parseSlot(at, now = new Date()) {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(at || '');
  if (!match) return null;
  const when = new Date(`${at}:00`);
  if (Number.isNaN(when.getTime()) || isoDay(when) !== match[1] || when <= now) return null;
  return { date: match[1], time: match[2], when };
}

/** "December 2026", or "December 2026 – January 2027" when the days cross into a new month. */
export function monthLabel(days, language = 'en') {
  const name = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-GB', { month: 'long', year: 'numeric' });
  const [first, last] = [name(days[0]), name(days[days.length - 1])];
  return first === last ? first : `${first} – ${last}`;
}

const OPEN = ['pending', 'confirmed', 'in_progress'];
/** Still to come: open, and no more than two hours past its start. */
export const isUpcoming = ({ status, when }, now = new Date()) => OPEN.includes(status) && (!when || when.getTime() > now.getTime() - 2 * 3600 * 1000);
export const canCancel = (appointment, now) => ['pending', 'confirmed'].includes(appointment.status) && isUpcoming(appointment, now);

/** Upcoming first (soonest on top), then earlier ones (latest on top). */
export function sortAppointments(list, now = new Date()) {
  const at = (a) => a.when?.getTime() || 0;
  const next = list.filter((a) => isUpcoming(a, now)).sort((a, b) => at(a) - at(b));
  const past = list.filter((a) => !isUpcoming(a, now)).sort((a, b) => at(b) - at(a));
  return [...next, ...past];
}

/** On a phone the call page would first ask to install its own app; this setting opens the call straight away. */
export const joinLink = (link) => (link?.startsWith('https://meet.jit.si/') && !link.includes('#') ? `${link}#config.deeplinking.disabled=true` : link || '');

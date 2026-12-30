/* Booking rules (no React): which days and times are offered, and how a chosen
   time travels in the address as at=YYYY-MM-DDTHH:MM (Bangladesh time). */
import { bookingDays, dhakaDay, slotInstant } from './schedule.js';

export { bookingDays };

/** Reads at=… from the address. Returns null when it is malformed or already past. */
export function parseSlot(at, now = new Date()) {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(at || '');
  if (!match) return null;
  const when = slotInstant(match[1], match[2]);
  // 31 February rolls over into March, so the day it lands on must be the day that was written.
  if (Number.isNaN(when.getTime()) || dhakaDay(when) !== match[1] || when <= now) return null;
  return { date: match[1], time: match[2], when };
}

/* The parts of the day as people name them, by the hours each covers. */
const PART_HOURS = { dawn: [4, 7], morning: [6, 12], noon: [12, 15], afternoon: [15, 18], evening: [17, 20], night: [19, 24] };
/** Whether a time ('HH:MM') is in that part of the day: "কাল সকালে" is any time before noon. */
export function isInPart(time, part) {
  const [from, to] = PART_HOURS[part] || [0, 24];
  const hour = Number(time.split(':')[0]);
  return hour >= from && hour < to;
}

/** "December 2026", or "December 2026 – January 2027" when the days cross into a new month. */
export function monthLabel(days, language = 'en') {
  const name = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(language === 'bn' ? 'bn-BD-u-nu-beng' : 'en-GB', { month: 'long', year: 'numeric' });
  const [first, last] = [name(days[0]), name(days[days.length - 1])];
  return first === last ? first : `${first} – ${last}`;
}

/** Who or what called a booking off, as the server keeps it (consultations.closed_by). */
export const CLOSED_BY = ['patient', 'doctor_declined', 'doctor', 'clinic', 'unanswered', 'doctor_left'];

const OPEN = ['pending', 'confirmed', 'in_progress'];
/** Still to come: open, and no more than two hours past its start. */
export const isUpcoming = ({ status, when }, now = new Date()) => OPEN.includes(status) && (!when || when.getTime() > now.getTime() - 2 * 3600 * 1000);
export const canCancel = (appointment, now) => ['pending', 'confirmed'].includes(appointment.status) && isUpcoming(appointment, now);

/**
 * The next visit to put in front of the person, or undefined: the soonest still to come, answered or not. A booking that waits for
 * the reader's own answer as a doctor is counted elsewhere. `person`: only those for that member of the family ('' for the account's owner).
 */
export const nextVisit = (appointments, { person, now } = {}) => appointments.find((a) => isUpcoming(a, now)
  && !(a.asDoctor && a.status === 'pending') && (person === undefined || (a.asDoctor ? '' : a.forName) === person));

/** Upcoming first (soonest on top), then earlier ones (latest on top). */
export function sortAppointments(list, now = new Date()) {
  const at = (a) => a.when?.getTime() || 0;
  const next = list.filter((a) => isUpcoming(a, now)).sort((a, b) => at(a) - at(b));
  const past = list.filter((a) => !isUpcoming(a, now)).sort((a, b) => at(b) - at(a));
  return [...next, ...past];
}

/** On a phone the call page would first ask to install its own app; this setting opens the call straight away. */
export const joinLink = (link) => (link?.startsWith('https://meet.jit.si/') && !link.includes('#') ? `${link}#config.deeplinking.disabled=true` : link || '');

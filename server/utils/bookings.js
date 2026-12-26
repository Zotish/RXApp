/* =============================================
   VEDA - Bookings that time has overtaken
   Nothing runs on a clock on the server, so they are put right whenever somebody looks at bookings.
   ============================================= */
import config from '../config.js';
import db from '../db.js';

/** A visit this long past its start can no longer be accepted; the app stops offering it then too. */
export const LATE_MS = 2 * 60 * 60 * 1000;
/** A visit that was on is taken to be over a day after its start, when its doctor has not said so. */
const OVER_AFTER_MS = 24 * 60 * 60 * 1000;
const EVERY_MS = 30_000; // the lists are asked for every half minute or so: once in that time is enough
let last = 0;

/**
 * A booking nobody answered by its time is called off as "unanswered", so the patient is not left looking at
 * "Pending" for ever and it stops counting as waiting. A confirmed visit a day old is marked as completed.
 */
export async function closeLapsed(now = Date.now()) {
  if (!config.isTest && now - last < EVERY_MS) return;
  last = now;
  await db.batch([
    [`UPDATE consultations SET status = 'cancelled', closed_by = 'unanswered', updated_at = datetime('now')
      WHERE status = 'pending' AND scheduled_at < ?`, new Date(now - LATE_MS).toISOString()],
    [`UPDATE consultations SET status = 'completed', updated_at = datetime('now')
      WHERE status IN ('confirmed', 'in_progress') AND scheduled_at < ?`, new Date(now - OVER_AFTER_MS).toISOString()],
  ]);
}

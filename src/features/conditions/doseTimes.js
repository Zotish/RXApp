/* When a medicine of a guidance page is taken, read from the dose the clinic wrote: "১+০+১", "২ চামচ x ৩ বার", "১ চামচ x রাতে",
   "সন্ধ্যা ৭ টায় খাবেন". A reminder follows this, so that nobody is told to take at night what the page gives for the morning. */
import { digits } from '../voice/words.js';
import { timesADay, timesIn, timesOfDose } from '../voice/times.js';

const nfc = (text) => digits(String(text || '').normalize('NFC'));
const words = (list) => new RegExp(list.map((word) => word.normalize('NFC')).join('|'), 'i');
/* Taken only in some case ("জ্বর হলে", "As needed"), or added when something does not get better. */
const IF_NEEDED = words(['হলে', 'থাকলে', 'কমলে', 'প্রয়োজন', 'as needed', 'if needed', 'when needed']);
/* "পায়খানা নরম হলে বন্ধ" says when to stop, and is no such case. */
const WHEN_TO_STOP = new RegExp('[^,;/()]*?(?:হলে|কমলে) বন্ধ'.normalize('NFC'), 'g');
/* Not taken every day, or not by the clock: a reminder that rings each day would be wrong for these. */
const NOT_BY_THE_CLOCK = words(['প্রতিবার', '\\dম দিন', '\\d(?:য়|র্থ) দিন', 'সপ্তাহে', 'একদিন পর', 'every other', 'weekly']);
const AN_HOUR = new RegExp('(?:ভোর|সকাল|দুপুর|বিকাল|বিকেল|সন্ধ্যা|রাত)\\s*\\d{1,2}\\s*টায়'.normalize('NFC'));
const AT_NIGHT = words(['রাতে', 'at night', 'at bedtime']);
const SO_OFTEN = new RegExp('(\\d)\\s*বার|(\\d)\\s*times'.normalize('NFC'));

/** { times: ['08:00', '20:00'], ifNeeded } for a medicine. `times` is [] when the page gives it no time of the day. */
export function doseTimes({ dose = '', timing = '', duration = '' } = {}) {
  const [much, when, long] = [nfc(dose), nfc(timing), nfc(duration)];
  const all = `${much} | ${when} | ${long}`;
  const ifNeeded = IF_NEEDED.test(all.replace(WHEN_TO_STOP, ' '));
  if (NOT_BY_THE_CLOCK.test(all)) return { times: [], ifNeeded };
  const hour = when.match(AN_HOUR);
  if (hour) return { times: timesIn(hour[0].replace(/(\d)\s+(?=ট)/, '$1')).times, ifNeeded };
  const pattern = timesOfDose(much);
  if (pattern.length) return { times: pattern, ifNeeded };
  const often = much.match(SO_OFTEN);
  if (often) return { times: timesADay(Number(often[1] || often[2])), ifNeeded };
  return { times: AT_NIGHT.test(much) ? ['20:00'] : [], ifNeeded };
}

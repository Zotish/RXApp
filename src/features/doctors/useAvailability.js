import { addDays } from '../../care/careStore.js';
import { useLang } from '../../i18n/LanguageContext';
import { WEEK, parseDays, parseHours } from './schedule.js';

const A_SATURDAY = '2026-12-26'; // to name the days of the week in the person's language

/** "Sat – Thu · 6:00 PM – 9:00 PM", from the days and hours set for a doctor; '' when neither is set. */
export default function useAvailability() {
  const { t, day, time } = useLang();
  return (doctor) => {
    const days = parseDays(doctor.available_days);
    const hours = parseHours(doctor.available_hours);
    if (!days && !hours) return '';
    const name = (code) => day(addDays(A_SATURDAY, WEEK.indexOf(code)), { weekday: 'short' });
    const inARow = days && days.length > 2 && WEEK.indexOf(days.at(-1)) - WEEK.indexOf(days[0]) === days.length - 1;
    const when = !days || days.length === WEEK.length ? t('Every day') : inARow ? `${name(days[0])} – ${name(days.at(-1))}` : days.map(name).join(', ');
    return hours ? `${when} · ${time(hours.from)} – ${time(hours.to)}` : when;
  };
}

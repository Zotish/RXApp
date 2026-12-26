/* How a visit's time is said. Visits are booked and kept in Bangladesh time. On a phone whose own clock is set
   to another country, a bare "10:00 AM" would be read as that country's: there the time is named as Bangladesh's,
   and the same moment on the phone's own clock is given beside it. */
import { isoDay } from '../../care/careStore.js';
import { useLang } from '../../i18n/LanguageContext';
import { awayFromDhaka } from './schedule.js';

const clock = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** { short(time, when), onThisPhone(date, when), away(when) } */
export default function useVisitTime() {
  const { t, time, day } = useLang();
  return {
    away: (when) => Boolean(when) && awayFromDhaka(when),
    /** "10:00 AM"; abroad "10:00 AM (Bangladesh)". */
    short: (hhmm, when) => (when && awayFromDhaka(when) ? t('{time} (Bangladesh)', { time: time(hhmm) }) : time(hhmm)),
    /** Abroad: the same moment on the phone's own clock, with the day when it is another day there. Otherwise ''. */
    onThisPhone: (date, when) => {
      if (!when || !awayFromDhaka(when)) return '';
      const local = isoDay(when);
      return local === date ? time(clock(when)) : `${day(local, { day: 'numeric', month: 'short' })} · ${time(clock(when))}`;
    },
  };
}

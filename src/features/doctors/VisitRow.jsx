import { useLang } from '../../i18n/LanguageContext';
import { Row } from '../../ui/kit';
import useVisitTime from './useVisitTime.js';

const SHORT_DAY = { day: 'numeric', month: 'short' };

/** The next visit as a line that opens it: "31 Dec · 7:00 PM · Dr. Eva Rahman · for Ma · Pending". */
export default function VisitRow({ visit, ...rest }) {
  const { t, day } = useLang();
  const when = useVisitTime();
  const parts = [
    day(visit.date, SHORT_DAY), when.short(visit.time, visit.when), visit.asDoctor ? visit.patient : visit.doctor,
    !visit.asDoctor && visit.forName, visit.status === 'pending' && t('Pending'),
  ];
  return <Row lead="video" label={t('Next appointment')} sub={parts.filter(Boolean).join(' · ')} to={`/appointments/${encodeURIComponent(visit.id)}`} {...rest} />;
}

/* A reminder whose time has come, at the top of the app until it is ticked or put away. A message is gone after some
   seconds, and one that came while Veda was closed was never there: without this line nobody would know of it. */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '../i18n/LanguageContext';
import Icon from '../ui/Icon';
import { useCare } from './CareContext';
import { personOf, putAway, toggleDone, waitingItems } from './careStore.js';

const CHECK_MS = 15_000;

export default function ReminderBar() {
  const { t, time } = useLang();
  const { care, change } = useCare();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const look = () => setNow(new Date());
    const timer = setInterval(look, CHECK_MS);
    document.addEventListener('visibilitychange', look); // back from the lock screen
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', look); };
  }, []);

  const items = waitingItems(care, now);
  if (!items.length) return null;
  const [first] = items;
  const whose = first.owner === care.activePerson ? '' : `${t(personOf(care, first.owner).name)}: `;
  return (
    <div className="netbar reminderbar" role="status">
      <Icon name="bell" size={16} />
      <Link to="/my-health/today"><b>{whose}{t(first.name)}</b> · {time(first.time)}{items.length > 1 && ` · ${t('{n} more', { n: items.length - 1 })}`}</Link>
      <button type="button" className="bardone" onClick={() => change(toggleDone, { id: first.id, time: first.time })}>{t('Done')}</button>
      <button type="button" className="barclose" aria-label={t('Close')} onClick={() => change(putAway, items)}><Icon name="close" size={15} /></button>
    </div>
  );
}

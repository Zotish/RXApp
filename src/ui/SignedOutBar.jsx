/* Shown once a sign-in has ended by itself: it ran out, or the password was changed on another phone.
   The app is a guest's again then, and the person's own reminders, notes and appointments wait behind
   their sign-in. Without this line the app only looked empty, and a medicine reminder stopped without a word. */
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../i18n/LanguageContext';
import Icon from './Icon';

export default function SignedOutBar() {
  const { t } = useLang();
  const { lapsed, dismissLapsed } = useAuth();
  const { pathname, search } = useLocation();
  // The sign-in page says the same in its own words.
  if (!lapsed || pathname === '/login') return null;
  return (
    <div className="netbar signedout" role="status">
      <Icon name="lock" size={16} />
      <span>{t('You were signed out. Sign in to get your reminders and notes back.')}</span>
      <Link className="inline-link" to={`/login?redirect=${encodeURIComponent(pathname + search)}`}>{t('Sign in')}</Link>
      <button type="button" className="barclose" aria-label={t('Close')} onClick={dismissLapsed}><Icon name="close" size={15} /></button>
    </div>
  );
}

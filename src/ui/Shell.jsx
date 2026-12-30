/* =============================================
   VEDA UI - the phone frame: top bar, scrolling screen, tab bar
   Pages render inside it. Sheets and messages are drawn over it.
   `top` goes under the header, `aboveTabs` over the tab bar, `overlay` on top.
   ============================================= */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useVoice } from '../context/VoiceContext';
import { useLang } from '../i18n/LanguageContext';
import Icon from './Icon';
import { IconButton } from './kit';
import { CHAMBER_TABS, PATIENT_TABS, litTab, screenFor } from './screens.js';
import { ToastHost, useToast } from './ToastContext';
import useGoBack from './useGoBack.js';

/** New screens start at the top; going back returns to where the reader was. */
function useScrollMemory(ref) {
  const { key } = useLocation();
  const type = useNavigationType();
  const positions = useRef(new Map()); // by place in the history, which `replace` keeps and the key does not
  useLayoutEffect(() => {
    const el = ref.current;
    const at = window.history.state?.idx ?? 0;
    if (type !== 'POP') positions.current.delete(at);
    el.scrollTop = positions.current.get(at) || 0;
    const remember = () => positions.current.set(at, el.scrollTop);
    el.addEventListener('scroll', remember, { passive: true });
    return () => el.removeEventListener('scroll', remember);
  }, [ref, key, type]);
}

const SITE_TITLE = typeof document === 'undefined' ? '' : document.title;

/** The browser tab, the phone's app switcher and screen readers name a page by its heading, which may arrive after loading. */
function usePageTitle(ref) {
  useEffect(() => {
    const name = () => {
      const heading = ref.current.querySelector('h1')?.textContent.trim();
      const title = heading ? `${heading} – Veda` : SITE_TITLE;
      if (document.title !== title) document.title = title;
    };
    name();
    const watcher = new MutationObserver(name);
    watcher.observe(ref.current, { childList: true, subtree: true, characterData: true });
    return () => { watcher.disconnect(); document.title = SITE_TITLE; };
  }, [ref]);
}

export default function Shell({ top, aboveTabs, overlay, children }) {
  const { t } = useLang();
  const { user, logout } = useAuth();
  const { voiceEnabled, setVoiceEnabled } = useVoice();
  const showToast = useToast();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const screenRef = useRef(null);
  useScrollMemory(screenRef);
  usePageTitle(screenRef);

  const screen = screenFor(pathname);
  // A condition's age and guidance steps live on the same path as the list.
  const parent = screen.id === 'search' && new URLSearchParams(search).has('id') ? '/symptom-checker' : screen.parent;
  const goBack = useGoBack(parent || '/');
  const tabs = screen.staff ? CHAMBER_TABS : PATIENT_TABS;
  // My health, Family and Documents are opened from Home and from Profile: the tab the person came by stays lit.
  const [cameBy, setCameBy] = useState('');
  if (!screen.shared && cameBy !== screen.tab) setCameBy(screen.tab);
  const lit = litTab(screen, cameBy);

  // Keyboard and screen-reader users land on the new screen, not back at the tab bar.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    if (!screenRef.current.contains(document.activeElement)) screenRef.current.focus({ preventScroll: true });
  }, [pathname, search]);

  // The voice assistant asks for these by event.
  useEffect(() => {
    const open = () => navigate('/profile');
    const signOut = () => {
      setVoiceEnabled(false);
      logout();
      navigate('/profile');
      showToast(t('Signed out'));
    };
    window.addEventListener('veda-open-menu', open);
    window.addEventListener('veda-logout', signOut);
    return () => {
      window.removeEventListener('veda-open-menu', open);
      window.removeEventListener('veda-logout', signOut);
    };
  }, [navigate, setVoiceEnabled, logout, showToast, t]);

  return (
    <div className="stage" id="app-root">
      <div className={`phone ${screen.staff ? 'staff-phone' : 'patient-phone'}`} data-screen={screen.id}>
        <header className="phone-header">
          <div className="header-left">
            {parent && <IconButton name="back" className="back" label={t('Back')} onClick={goBack} />}
            <Link className="brand" to={screen.staff ? '/chamber' : '/'} aria-label={t('Veda home')}>Veda</Link>
            {screen.staff && <span className="role-name">{t('Chamber')}</span>}
          </div>
          <div className="header-actions">
            {!screen.staff && screen.id !== 'auth' && (
              <IconButton name="mic" className={`voice-control${voiceEnabled ? ' is-on' : ''}`} label={t('Voice control')} to="/voice" />
            )}
            {screen.staff
              ? <IconButton name="user" label={t('Patient app')} to="/" />
              : (
                <Link className="iconbtn" to="/profile" aria-label={t('Profile')} title={t('Profile')}>
                  {user?.avatar ? <img className="header-photo" src={user.avatar} alt="" /> : <Icon name="user" size={22} />}
                </Link>
              )}
          </div>
        </header>

        {top}
        <main className="screen" id="main-content" tabIndex={-1} ref={screenRef}>{children}</main>
        {/* Right above the voice bar while that is there, so that neither hides the other. */}
        <div className="toastplace"><ToastHost /></div>
        {aboveTabs}

        <nav className="bottom" aria-label={screen.staff ? t('Chamber navigation') : t('Main navigation')}>
          {tabs.map((tab) => {
            const active = tab.id === lit;
            return (
              <Link
                key={tab.id} to={tab.to} aria-current={active ? 'page' : undefined}
                className={`navbtn${active ? ' active' : ''}${tab.filled ? ' filled' : ''}`}
              >
                <Icon name={tab.icon} size={23} /><span>{t(tab.label)}</span>
              </Link>
            );
          })}
        </nav>
        <div id="sheet-root" />
        {overlay}
      </div>
    </div>
  );
}

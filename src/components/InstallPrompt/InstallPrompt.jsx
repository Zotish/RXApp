/* The installed app and the network: connection bar, "new version" bar, and the install card. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useVoice } from '../../context/VoiceContext';
import { useLang } from '../../i18n/LanguageContext';
import { NEW_VERSION, newVersionWaits, takeNewVersion } from '../../pwa.js';
import Icon from '../../ui/Icon';
import { Button } from '../../ui/kit';
import Sheet from '../../ui/Sheet';
import { useToast } from '../../ui/ToastContext';

const SNOOZE_KEY = 'veda_pwa_dismissed_at';
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;
const CARD_DELAY_MS = 4000;

const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches
  || window.navigator.standalone === true || document.referrer.includes('android-app://');
const isIOS = () => {
  const ua = window.navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(ua) || (ua.includes('macintosh') && navigator.maxTouchPoints > 1);
};
function isSnoozed() {
  try {
    const at = Number(localStorage.getItem(SNOOZE_KEY));
    return Number.isFinite(at) && Date.now() - at < SNOOZE_MS;
  } catch { return false; }
}

/** A thin bar under the header while offline, and for a moment after coming back. */
export function NetworkBar() {
  const { t } = useLang();
  const [state, setState] = useState(() => (navigator.onLine === false ? 'offline' : ''));
  useEffect(() => {
    let timer;
    const online = () => { setState('back'); clearTimeout(timer); timer = setTimeout(() => setState(''), 3500); };
    const offline = () => { clearTimeout(timer); setState('offline'); };
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
    };
  }, []);
  if (!state) return null;
  return (
    <div className="netbar" role="status">
      <Icon name={state === 'offline' ? 'offline' : 'check'} size={16} />
      <span>{state === 'offline' ? t('You are offline. First aid and saved data still work.') : t('Back online')}</span>
    </div>
  );
}

/** A new version is ready, and the person decides when. It comes with the next screen, so that nothing moves under a finger. */
export function UpdateBar() {
  const { t } = useLang();
  const { pathname } = useLocation();
  const [foundOn, setFoundOn] = useState(() => (newVersionWaits() ? pathname : ''));
  const [shown, setShown] = useState(false);
  const [taking, setTaking] = useState(false);
  useEffect(() => {
    const onFound = () => setFoundOn(window.location.pathname);
    window.addEventListener(NEW_VERSION, onFound);
    return () => window.removeEventListener(NEW_VERSION, onFound);
  }, []);
  if (foundOn && !shown && pathname !== foundOn) setShown(true);
  if (!shown) return null;
  return (
    <div className="netbar updatebar" role="status">
      <Icon name="refresh" size={16} />
      <span>{t('A new version of Veda is ready.')}</span>
      <button type="button" className="bardone" disabled={taking} onClick={() => { setTaking(true); takeNewVersion(); }}>{t('Reload')}</button>
    </div>
  );
}

export default function InstallPrompt() {
  const { t } = useLang();
  const showToast = useToast();
  const { pathname } = useLocation();
  const { voiceEnabled } = useVoice();
  const [installed, setInstalled] = useState(isInstalled);
  const [showCard, setShowCard] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const promptRef = useRef(null); // the browser's own install prompt, when it offers one

  const install = useCallback(async () => {
    setShowCard(false);
    const prompt = promptRef.current;
    if (prompt) {
      prompt.prompt();
      const choice = await prompt.userChoice.catch(() => null);
      if (choice?.outcome === 'accepted') promptRef.current = null;
    } else if (isInstalled()) {
      showToast(t('Veda is already installed on this device.'));
    } else if (isIOS()) {
      setShowGuide(true);
    } else {
      showToast(t('Open your browser menu and choose “Install app” or “Add to Home screen”.'));
    }
  }, [showToast, t]);

  useEffect(() => {
    let timer;
    const onOffer = (e) => {
      e.preventDefault();
      promptRef.current = e;
      if (!isInstalled() && !isSnoozed()) timer = setTimeout(() => setShowCard(true), CARD_DELAY_MS);
    };
    const onInstalled = () => { promptRef.current = null; setShowCard(false); setInstalled(true); };
    window.addEventListener('beforeinstallprompt', onOffer);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', onOffer);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  // Settings → Install app
  useEffect(() => {
    window.addEventListener('veda-trigger-install', install);
    return () => window.removeEventListener('veda-trigger-install', install);
  }, [install]);

  const later = () => {
    setShowCard(false);
    try { localStorage.setItem(SNOOZE_KEY, String(Date.now())); } catch { /* ignore */ }
  };

  return (
    <>
      {/* Only on Home: it must never cover medicines, first-aid steps or the voice bar. */}
      {showCard && !installed && pathname === '/' && !voiceEnabled && (
        <aside className="install-card" aria-label={t('Install app')}>
          <div className="person">
            <img src="/pwa-192x192.png" alt="" />
            <div className="person-info"><b>{t('Install the Veda app')}</b><span>{t('Open it in one tap and use first-aid guides offline.')}</span></div>
          </div>
          <div className="inline-actions">
            <Button variant="secondary" onClick={later}>{t('Not now')}</Button>
            <Button onClick={install}>{t('Install')}</Button>
          </div>
        </aside>
      )}
      {showGuide && (
        <Sheet title={t('Install on iPhone or iPad')} onClose={() => setShowGuide(false)}>
          <p className="smallnote lead">1. {t('Tap the Share button in the Safari toolbar.')}</p>
          <p className="smallnote lead">2. {t('Scroll down and tap “Add to Home Screen”.')}</p>
          <p className="smallnote lead">3. {t('Tap “Add” in the top right.')}</p>
          <Button onClick={() => setShowGuide(false)}>{t('Done')}</Button>
        </Sheet>
      )}
    </>
  );
}

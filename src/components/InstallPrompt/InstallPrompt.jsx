import { useState, useEffect, useRef } from 'react';
import { Download, X, Smartphone, Share, PlusSquare, WifiOff, CheckCircle2, RefreshCw } from 'lucide-react';
import './InstallPrompt.css';

const SNOOZE_KEY = 'veda_pwa_dismissed_at';
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;

function detectStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches
    || window.navigator.standalone === true
    || document.referrer.includes('android-app://');
}

function detectIOS() {
  const ua = window.navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(ua) || (ua.includes('macintosh') && navigator.maxTouchPoints > 1);
}

function isSnoozed() {
  try {
    const at = Number(localStorage.getItem(SNOOZE_KEY));
    return Number.isFinite(at) && Date.now() - at < SNOOZE_MS;
  } catch {
    return false;
  }
}

export default function InstallPrompt({ language = 'en' }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(detectStandalone);
  const [isIOS] = useState(detectIOS);
  const [showBanner, setShowBanner] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [isOffline, setIsOffline] = useState(typeof navigator !== 'undefined' && navigator.onLine === false);
  const [justCameOnline, setJustCameOnline] = useState(false);
  const [hasUpdate, setHasUpdate] = useState(false);
  const [hint, setHint] = useState('');
  const promptRef = useRef(null);

  const isBn = language === 'bn';
  // Keep the latest language available to the long-lived listeners below.
  const isBnRef = useRef(isBn);
  useEffect(() => { isBnRef.current = isBn; }, [isBn]);

  useEffect(() => {
    const standaloneMode = detectStandalone();
    const iOSDevice = detectIOS();

    let bannerTimer;
    let hintTimer;
    const onlineTimer = { id: null };

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      promptRef.current = e;
      setDeferredPrompt(e);
      if (!standaloneMode && !isSnoozed()) {
        bannerTimer = setTimeout(() => setShowBanner(true), 4000);
      }
    };

    const handleAppInstalled = () => {
      setIsStandalone(true);
      setShowBanner(false);
      promptRef.current = null;
      setDeferredPrompt(null);
    };

    const handleManualTrigger = async () => {
      const promptEvent = promptRef.current;
      if (promptEvent) {
        promptEvent.prompt();
        const choice = await promptEvent.userChoice.catch(() => null);
        if (choice?.outcome === 'accepted') {
          promptRef.current = null;
          setDeferredPrompt(null);
          setShowBanner(false);
        }
        return;
      }
      if (iOSDevice && !standaloneMode) {
        setShowIOSGuide(true);
        return;
      }
      setHint(standaloneMode
        ? (isBnRef.current ? 'Veda ইতিমধ্যে ইনস্টল করা আছে।' : 'Veda is already installed on this device.')
        : (isBnRef.current
          ? 'ব্রাউজারের মেনু থেকে "Install app" বা "Add to Home screen" বেছে নিন।'
          : 'Open your browser menu and choose “Install app” or “Add to Home screen”.'));
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => setHint(''), 5000);
    };

    const handleOnline = () => {
      setIsOffline(false);
      setJustCameOnline(true);
      clearTimeout(onlineTimer.id);
      onlineTimer.id = setTimeout(() => setJustCameOnline(false), 3500);
    };
    const handleOffline = () => setIsOffline(true);
    const handleUpdate = () => setHasUpdate(true);

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('veda-trigger-install', handleManualTrigger);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('veda-sw-update-available', handleUpdate);

    return () => {
      clearTimeout(bannerTimer);
      clearTimeout(hintTimer);
      clearTimeout(onlineTimer.id);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('veda-trigger-install', handleManualTrigger);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('veda-sw-update-available', handleUpdate);
    };
  }, []);

  const handleInstallClick = () => window.dispatchEvent(new CustomEvent('veda-trigger-install'));

  const handleDismiss = () => {
    setShowBanner(false);
    try { localStorage.setItem(SNOOZE_KEY, String(Date.now())); } catch { /* ignore */ }
  };

  const reloadApp = () => {
    window.location.reload();
  };

  // If already standalone and no network/update alerts, return null
  if (isStandalone && !isOffline && !justCameOnline && !hasUpdate && !hint) {
    return null;
  }

  return (
    <>
      {/* ── Offline Banner ── */}
      {isOffline && (
        <div className="pwa-offline-bar" role="status" aria-live="polite">
          <WifiOff size={16} />
          <span>
            {isBn
              ? 'আপনি অফলাইনে আছেন। পূর্বের ফার্স্ট এইড ও লক্ষণ গাইড কাজ করছে।'
              : 'You are offline. First aid and saved guides still work.'}
          </span>
        </div>
      )}

      {/* ── Back Online Banner ── */}
      {justCameOnline && (
        <div className="pwa-online-bar" role="status" aria-live="polite">
          <CheckCircle2 size={16} />
          <span>{isBn ? 'ইন্টারনেট সংযোগ পুনরায় সক্রিয় হয়েছে!' : 'Back online! Reconnected successfully.'}</span>
        </div>
      )}

      {/* ── App Update Toast ── */}
      {hasUpdate && (
        <div className="pwa-update-toast" role="alert">
          <div className="pwa-update-text">
            <strong>{isBn ? 'নতুন সংস্করণ উপলব্ধ' : 'New Version Available'}</strong>
            <p>{isBn ? 'আপডেট প্রয়োগ করতে অ্যাপটি রিলোড করুন।' : 'Reload to get the latest features and fixes.'}</p>
          </div>
          <button className="pwa-reload-btn" onClick={reloadApp}>
            <RefreshCw size={15} />
            <span>{isBn ? 'রিলোড' : 'Reload'}</span>
          </button>
        </div>
      )}

      {hint && (
        <div className="toast" role="status">
          <span>{hint}</span>
          <button type="button" onClick={() => setHint('')} aria-label={isBn ? 'বন্ধ করুন' : 'Dismiss'}>×</button>
        </div>
      )}

      {/* ── Install Floating Banner (Desktop & Mobile) ── */}
      {showBanner && !isStandalone && (deferredPrompt || isIOS) && (
        <aside className="pwa-install-banner" aria-label="Install App Prompt">
          <button className="pwa-banner-close" onClick={handleDismiss} aria-label={isBn ? 'বন্ধ করুন' : 'Close'}>
            <X size={18} />
          </button>
          <div className="pwa-banner-content">
            <div className="pwa-banner-icon-box">
              <img src="/pwa-192x192.png" alt="Veda Logo" className="pwa-banner-logo" />
            </div>
            <div className="pwa-banner-copy">
              <div className="pwa-banner-tag">{isBn ? 'অফিসিয়াল অ্যাপ' : 'Official App'}</div>
              <h4 className="pwa-banner-title">
                {isBn ? 'Veda অ্যাপ ইনস্টল করুন' : 'Install the Veda app'}
              </h4>
              <p className="pwa-banner-desc">
                {isBn
                  ? 'এক ট্যাপে খুলুন, অফলাইনেও প্রাথমিক চিকিৎসার গাইড দেখুন।'
                  : 'Open it in one tap and use first aid guides offline.'}
              </p>
            </div>
          </div>
          <div className="pwa-banner-actions">
            <button className="pwa-banner-btn-secondary" onClick={handleDismiss}>
              {isBn ? 'এখন না' : 'Not now'}
            </button>
            <button className="pwa-banner-btn-primary" onClick={handleInstallClick}>
              <Download size={16} />
              <span>{isBn ? 'ইনস্টল' : 'Install'}</span>
            </button>
          </div>
        </aside>
      )}

      {/* ── iOS Add-To-Home-Screen Instructions Modal ── */}
      {showIOSGuide && (
        <div className="pwa-modal-backdrop" onClick={() => setShowIOSGuide(false)}>
          <div className="pwa-ios-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pwa-ios-header">
              <div className="pwa-ios-title-wrap">
                <Smartphone size={22} className="pwa-ios-icon" />
                <h3>{isBn ? 'আইফোনে অ্যাপ ইনস্টল করুন' : 'Install on iPhone / iPad'}</h3>
              </div>
              <button className="pwa-modal-close" onClick={() => setShowIOSGuide(false)}>
                <X size={18} />
              </button>
            </div>

            <div className="pwa-ios-steps">
              <div className="pwa-step-item">
                <span className="pwa-step-number">1</span>
                <div className="pwa-step-text">
                  <p>
                    {isBn ? 'Safari ব্রাউজারের নিচে ' : 'Tap the '}
                    <strong>{isBn ? 'শেয়ার বাটন (Share)' : 'Share button'}</strong>
                    <Share size={16} className="inline-icon" />
                    {isBn ? ' চাপুন।' : ' in Safari toolbar.'}
                  </p>
                </div>
              </div>

              <div className="pwa-step-item">
                <span className="pwa-step-number">2</span>
                <div className="pwa-step-text">
                  <p>
                    {isBn ? 'তালিকাটি স্ক্রোল করে ' : 'Scroll down and tap '}
                    <strong>{isBn ? '"Add to Home Screen"' : '"Add to Home Screen"'}</strong>
                    <PlusSquare size={16} className="inline-icon" />
                    {isBn ? ' অপশন সিলেক্ট করুন।' : '.'}
                  </p>
                </div>
              </div>

              <div className="pwa-step-item">
                <span className="pwa-step-number">3</span>
                <div className="pwa-step-text">
                  <p>
                    {isBn ? 'উপরে ডানদিকে ' : 'Tap '}
                    <strong>{isBn ? '"Add"' : '"Add"'}</strong>
                    {isBn
                      ? ' চাপলে আপনার হোম স্ক্রিনে Veda যোগ হয়ে যাবে!'
                      : ' in the top right to complete installation!'}
                  </p>
                </div>
              </div>
            </div>

            <button className="pwa-ios-done-btn" onClick={() => setShowIOSGuide(false)}>
              {isBn ? 'বুঝেছি' : 'Got it!'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

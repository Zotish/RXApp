import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';

import { AuthProvider, useAuth } from './context/AuthContext';
import { VoiceProvider } from './context/VoiceContext';
import VoiceAssistant from './components/VoiceAssistant/VoiceAssistant';
import Navbar from './components/Navbar/Navbar';
import BottomNav from './components/BottomNav/BottomNav';
import InstallPrompt from './components/InstallPrompt/InstallPrompt';
import ErrorBoundary from './components/ErrorBoundary/ErrorBoundary';
import Home from './pages/Home/Home';

import './App.css';
import './redesign.css';
import './motion.css';
import './veda-ui.css';

// Secondary pages are loaded on demand to keep the first load small.
const SymptomChecker = lazy(() => import('./pages/SymptomChecker/SymptomChecker'));
const FirstAid = lazy(() => import('./pages/FirstAid/FirstAid'));
const BodyMap = lazy(() => import('./pages/BodyMap/BodyMap'));
const About = lazy(() => import('./pages/About/About'));
const Teleconsultation = lazy(() => import('./pages/Teleconsultation/Teleconsultation'));
const AuthPage = lazy(() => import('./pages/Auth/AuthPage'));
const AdminPanel = lazy(() => import('./pages/Admin/AdminPanel'));
const Dashboard = lazy(() => import('./pages/Dashboard/Dashboard'));
const Settings = lazy(() => import('./pages/Settings/Settings'));
const Profile = lazy(() => import('./pages/Profile/Profile'));
const Nearby = lazy(() => import('./pages/Nearby/Nearby'));

const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;

// ── Medicine reminders saved on this device — checked once a minute ──
function ReminderChecker() {
  useEffect(() => {
    if (!notificationsSupported()) return undefined;
    const check = () => {
      if (Notification.permission !== 'granted') return;
      try {
        const reminders = JSON.parse(localStorage.getItem('veda_reminders') || '[]');
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        reminders.filter((r) => r.active && Array.isArray(r.times)).forEach((r) => {
          if (r.times.includes(timeStr)) {
            new Notification('Veda medicine reminder', {
              body: `Time to take: ${r.medicine}${r.condition ? ` — ${r.condition}` : ''}`,
              icon: '/veda-icon.svg',
            });
          }
        });
      } catch { /* Ignore malformed local reminder data. */ }
    };
    check();
    const iv = setInterval(check, 60_000);
    return () => clearInterval(iv);
  }, []);
  return null;
}

// Syncs the app language from the signed-in user's profile once per login.
function LanguageSync({ setLanguage }) {
  const { user } = useAuth();
  const syncedUserId = useRef(null);

  useEffect(() => {
    if (user?.id && user.id !== syncedUserId.current) {
      syncedUserId.current = user.id;
      if (user.language) setLanguage(user.language);
    } else if (!user) {
      syncedUserId.current = null;
    }
  }, [user, setLanguage]);

  return null;
}

function PageFallback() {
  return (
    <div className="page-loading" role="status" aria-live="polite">
      <span className="page-loading-spinner" aria-hidden="true" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

function readLanguage() {
  try { return localStorage.getItem('veda_language') === 'bn' ? 'bn' : 'en'; } catch { return 'en'; }
}

export default function App() {
  const [language, setLanguageState] = useState(readLanguage);
  const setLanguage = useCallback((lang) => {
    const next = lang === 'bn' ? 'bn' : 'en';
    try { localStorage.setItem('veda_language', next); } catch { /* ignore */ }
    setLanguageState(next);
  }, []);
  const location = useLocation();

  useEffect(() => { document.documentElement.lang = language; }, [language]);
  useEffect(() => { window.scrollTo(0, 0); }, [location.pathname]);

  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <VoiceProvider>
          <LanguageSync setLanguage={setLanguage} />
          <ReminderChecker />
          <div className={`app-wrapper${location.pathname === '/admin' ? '' : ' veda-ui'}`} id="app-root">
            <a className="skip-link" href="#main-content">{language === 'bn' ? 'মূল অংশে যান' : 'Skip to content'}</a>
            <Navbar language={language} setLanguage={setLanguage} />
            <div className="page-wrapper" id="main-content">
              <ErrorBoundary language={language} resetKey={location.pathname}>
                <Suspense fallback={<PageFallback />}>
                  {/* Keyed by path so each page plays its fade-in on navigation. */}
                  <div className="route-view" key={location.pathname}>
                    <Routes>
                      <Route path="/" element={<Home language={language} />} />
                      <Route path="/symptom-checker" element={<SymptomChecker language={language} />} />
                      <Route path="/first-aid" element={<FirstAid language={language} />} />
                      <Route path="/body-map" element={<BodyMap language={language} />} />
                      <Route path="/about" element={<About language={language} />} />
                      <Route path="/teleconsultation" element={<Teleconsultation language={language} />} />
                      <Route path="/nearby" element={<Nearby language={language} />} />
                      <Route path="/login" element={<AuthPage language={language} setLanguage={setLanguage} />} />
                      <Route path="/dashboard" element={<Dashboard language={language} />} />
                      <Route path="/profile" element={<Profile language={language} setLanguage={setLanguage} />} />
                      <Route path="/settings" element={<Settings language={language} setLanguage={setLanguage} />} />
                      <Route path="/admin" element={<AdminPanel />} />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                  </div>
                </Suspense>
              </ErrorBoundary>
            </div>
            <BottomNav language={language} />
          </div>
          <InstallPrompt language={language} />
          <VoiceAssistant language={language} />
        </VoiceProvider>
      </AuthProvider>
    </MotionConfig>
  );
}

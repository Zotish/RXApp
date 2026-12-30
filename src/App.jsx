import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useSearchParams } from 'react-router-dom';

import AlertRunner from './care/AlertRunner';
import ReminderBar from './care/ReminderBar';
import { CareProvider, useDemoScreens } from './care/CareContext';
import ErrorBoundary from './components/ErrorBoundary/ErrorBoundary';
import InstallPrompt, { NetworkBar, UpdateBar } from './components/InstallPrompt/InstallPrompt';
import VoiceAssistant from './components/VoiceAssistant/VoiceAssistant';
import { AuthProvider, useAuth } from './context/AuthContext';
import { VoiceProvider } from './context/VoiceContext';
import CheckSync from './features/conditions/CheckSync';
import ClinicContentSync from './features/content/ClinicContentSync';
import BookingAlertsSync from './features/doctors/BookingAlertsSync';
import { firstLanguage } from './i18n/firstLanguage.js';
import { LanguageProvider, useLang } from './i18n/LanguageContext';
import Home from './pages/Home/Home';
import { Loading } from './ui/kit';
import Shell from './ui/Shell';
import SignedOutBar from './ui/SignedOutBar';
import { ToastProvider } from './ui/ToastContext';

import './shared.css';
import './ui/veda.css';

// Everything but Home is loaded on demand, one file per area, to keep the first load small.
const from = (load) => (name) => lazy(() => load().then((m) => ({ default: m[name] })));
const SymptomChecker = lazy(() => import('./pages/SymptomChecker/SymptomChecker'));
const VoiceControl = lazy(() => import('./pages/Voice/VoiceControl'));
const BodyMap = lazy(() => import('./pages/BodyMap/BodyMap'));
const AuthPage = lazy(() => import('./pages/Auth/AuthPage'));
const AdminPanel = lazy(() => import('./pages/Admin/AdminPanel'));

const health = from(() => import('./pages/Health/Health'));
const [MyHealth, Today, Journal, NoteEditor, VisitPrep, VisitSummary, History, Report, Reminders, ReminderNew] = [
  'MyHealth', 'Today', 'Journal', 'NoteEditor', 'VisitPrep', 'VisitSummary', 'History', 'Report', 'Reminders', 'ReminderNew'].map(health);
const firstAid = from(() => import('./pages/FirstAid/FirstAid'));
const [FirstAid, Guide, OfflineLibrary, Readiness] = ['FirstAid', 'Guide', 'OfflineLibrary', 'Readiness'].map(firstAid);
const nearby = from(() => import('./pages/Nearby/Nearby'));
const [Nearby, HospitalDetail, SavedCare] = ['Nearby', 'HospitalDetail', 'SavedCare'].map(nearby);
const doctors = from(() => import('./pages/Doctors/Doctors'));
const [Doctors, DoctorDetail, Schedule, Review, Confirmed] = ['Doctors', 'DoctorDetail', 'Schedule', 'Review', 'Confirmed'].map(doctors);
const DoctorApply = from(() => import('./pages/Doctors/Apply'))('DoctorApply');
const appointments = from(() => import('./pages/Doctors/Appointments'));
const [Appointments, AppointmentDetail] = ['Appointments', 'AppointmentDetail'].map(appointments);
const profile = from(() => import('./pages/Profile/Profile'));
const [Profile, EditProfile, LanguagePage, About] = ['Profile', 'EditProfile', 'LanguagePage', 'About'].map(profile);
const settings = from(() => import('./pages/Settings/Settings'));
const [Settings, ChangePassword, DeleteAccount, VoiceAlerts, AlertPreview] = [
  'default', 'ChangePassword', 'DeleteAccount', 'VoiceAlerts', 'AlertPreview'].map(settings);
const family = from(() => import('./pages/Family/Family'));
const [Family, FamilyAdd, FamilyAccess] = ['Family', 'FamilyAdd', 'FamilyAccess'].map(family);
const documents = from(() => import('./pages/Documents/Documents'));
const [Documents, DocumentAdd, DocumentDetail] = ['Documents', 'DocumentAdd', 'DocumentDetail'].map(documents);
const followUps = from(() => import('./pages/FollowUps/FollowUps'));
const [FollowUps, FollowUpDetail, ClinicAccess, FollowReminder] = ['FollowUps', 'FollowUpDetail', 'ClinicAccess', 'FollowReminder'].map(followUps);
const chamber = from(() => import('./pages/Chamber/Chamber'));
const [ChamberToday, ChamberRequests, ChamberReports, ChamberPatients, ChamberPatient, ChamberAddPatient, ChamberConsent,
  ChamberSchedule, ChamberDue, ChamberEditFollow, ChamberSettings, ChamberPlans] = [
  'ChamberToday', 'ChamberRequests', 'ChamberReports', 'ChamberPatients', 'ChamberPatient', 'ChamberAddPatient', 'ChamberConsent',
  'ChamberSchedule', 'ChamberDue', 'ChamberEditFollow', 'ChamberSettings', 'ChamberPlans'].map(chamber);

// Syncs the app language from the signed-in user's profile once per login.
function LanguageSync() {
  const { user } = useAuth();
  const { setLanguage } = useLang();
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

/** Keeps links from earlier versions working: <Moved when={{ 'view=history': '/history' }}>. */
function Moved({ when, children }) {
  const [params] = useSearchParams();
  const match = Object.entries(when).find(([key]) => {
    const [name, value] = key.split('=');
    return params.get(name) === value;
  });
  return match ? <Navigate to={match[1]} replace /> : children;
}

function PageLoading() {
  const { t } = useLang();
  return <Loading>{t('Loading…')}</Loading>;
}

/** The chamber workspace and clinic access are demo screens (CareContext useDemoScreens): anybody else is sent on to `to`. */
function DemoOnly({ to, children }) {
  const demo = useDemoScreens();
  const { loading } = useAuth();
  if (demo) return children;
  return loading ? <PageLoading /> : <Navigate to={to} replace />;
}
const chamberOnly = (page) => <DemoOnly to="/profile">{page}</DemoOnly>;

function PhoneApp() {
  const { language } = useLang();
  const { pathname } = useLocation();
  return (
    <Shell top={<><NetworkBar /><UpdateBar /><SignedOutBar /><ReminderBar /></>} aboveTabs={<VoiceAssistant />} overlay={<InstallPrompt />}>
      <ErrorBoundary language={language} resetKey={pathname}>
        <Suspense fallback={<PageLoading />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/symptom-checker" element={<SymptomChecker />} />
            <Route path="/voice" element={<VoiceControl />} />
            <Route path="/body-map" element={<BodyMap />} />

            <Route path="/my-health" element={<MyHealth />} />
            <Route path="/my-health/today" element={<Today />} />
            <Route path="/my-health/journal" element={<Journal />} />
            <Route path="/my-health/journal/:id" element={<NoteEditor />} />
            <Route path="/my-health/visit" element={<VisitPrep />} />
            <Route path="/my-health/visit/summary" element={<VisitSummary />} />
            <Route path="/history" element={<History />} />
            <Route path="/report" element={<Report />} />
            <Route path="/reminders" element={<Reminders />} />
            <Route path="/reminders/new" element={<ReminderNew />} />

            <Route path="/first-aid" element={<FirstAid />} />
            <Route path="/first-aid/library" element={<OfflineLibrary />} />
            <Route path="/first-aid/readiness" element={<Readiness />} />
            <Route path="/first-aid/:id" element={<Guide />} />

            <Route path="/nearby" element={<Nearby />} />
            <Route path="/nearby/:id" element={<HospitalDetail />} />
            <Route path="/saved" element={<SavedCare />} />

            <Route path="/teleconsultation" element={<Moved when={{ 'view=appointments': '/appointments' }}><Doctors /></Moved>} />
            <Route path="/teleconsultation/apply" element={<DoctorApply />} />
            <Route path="/teleconsultation/:id" element={<DoctorDetail />} />
            <Route path="/teleconsultation/:id/schedule" element={<Schedule />} />
            <Route path="/teleconsultation/:id/review" element={<Review />} />
            <Route path="/teleconsultation/:id/confirmed" element={<Confirmed />} />
            <Route path="/appointments" element={<Appointments />} />
            <Route path="/appointments/:id" element={<AppointmentDetail />} />

            <Route path="/profile" element={<Profile />} />
            <Route path="/profile/edit" element={<EditProfile />} />
            <Route path="/profile/language" element={<LanguagePage />} />
            <Route path="/login" element={<AuthPage />} />
            <Route path="/about" element={<About />} />
            <Route path="/settings" element={<Moved when={{ 'section=profile': '/profile/edit', 'section=data': '/report' }}><Settings /></Moved>} />
            <Route path="/settings/password" element={<ChangePassword />} />
            <Route path="/settings/delete-account" element={<DeleteAccount />} />
            <Route path="/settings/voice-alerts" element={<VoiceAlerts />} />
            <Route path="/settings/voice-alerts/preview" element={<AlertPreview />} />

            <Route path="/family" element={<Family />} />
            <Route path="/family/new" element={<FamilyAdd />} />
            <Route path="/family/:id" element={<FamilyAccess />} />
            <Route path="/documents" element={<Documents />} />
            <Route path="/documents/new" element={<DocumentAdd />} />
            <Route path="/documents/:id" element={<DocumentDetail />} />

            <Route path="/follow-ups" element={<FollowUps />} />
            <Route path="/follow-ups/clinic" element={<DemoOnly to="/follow-ups"><ClinicAccess /></DemoOnly>} />
            <Route path="/follow-ups/reminders" element={<FollowReminder />} />
            <Route path="/follow-ups/:id" element={<FollowUpDetail />} />

            <Route path="/chamber" element={chamberOnly(<ChamberToday />)} />
            <Route path="/chamber/patients" element={chamberOnly(<ChamberPatients />)} />
            <Route path="/chamber/patients/new" element={chamberOnly(<ChamberAddPatient />)} />
            <Route path="/chamber/patients/:id" element={chamberOnly(<ChamberPatient />)} />
            <Route path="/chamber/patients/:id/consent" element={chamberOnly(<ChamberConsent />)} />
            <Route path="/chamber/schedule" element={chamberOnly(<ChamberSchedule />)} />
            <Route path="/chamber/follow-ups" element={chamberOnly(<ChamberDue />)} />
            <Route path="/chamber/follow-ups/:id" element={chamberOnly(<ChamberEditFollow />)} />
            <Route path="/chamber/requests" element={chamberOnly(<ChamberRequests />)} />
            <Route path="/chamber/reports" element={chamberOnly(<ChamberReports />)} />
            <Route path="/chamber/settings" element={chamberOnly(<ChamberSettings />)} />
            <Route path="/chamber/plans" element={chamberOnly(<ChamberPlans />)} />

            <Route path="/dashboard" element={<Moved when={{ 'view=history': '/history' }}><Navigate to="/my-health" replace /></Moved>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </Shell>
  );
}

function readLanguage() {
  try { return firstLanguage(localStorage.getItem('veda_language'), navigator.language); } catch { return 'en'; }
}

export default function App() {
  const [language, setLanguageState] = useState(readLanguage);
  const setLanguage = useCallback((lang) => {
    const next = lang === 'bn' ? 'bn' : 'en';
    try { localStorage.setItem('veda_language', next); } catch { /* ignore */ }
    setLanguageState(next);
  }, []);
  useEffect(() => { document.documentElement.lang = language; }, [language]);

  return (
    <LanguageProvider language={language} setLanguage={setLanguage}>
      <AuthProvider>
        <VoiceProvider>
          <CareProvider>
            <ToastProvider>
              <LanguageSync />
              <AlertRunner />
              <CheckSync />
              <ClinicContentSync />
              <BookingAlertsSync />
              <a className="skip-link" href="#main-content">{language === 'bn' ? 'মূল অংশে যান' : 'Skip to content'}</a>
              <Routes>
                <Route path="/admin" element={<Suspense fallback={null}><AdminPanel /></Suspense>} />
                <Route path="*" element={<PhoneApp />} />
              </Routes>
            </ToastProvider>
          </CareProvider>
        </VoiceProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}

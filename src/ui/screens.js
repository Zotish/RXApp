/* =============================================
   VEDA UI - every screen of the app, in one table
   path    route pattern
   id      screen name; veda.css uses it for a few per-screen sizes
   tab     which tab is highlighted
   shared  opened from Home and from Profile alike: the tab the person came by stays lit (litTab)
   parent  where the back arrow goes when there is no history (none = a tab's
           first screen, which has no back arrow)
   ============================================= */

export const PATIENT_TABS = [
  { id: 'home', to: '/', label: 'Home', icon: 'home', filled: true },
  { id: 'aid', to: '/first-aid', label: 'First aid', icon: 'aid' },
  { id: 'near', to: '/nearby', label: 'Nearby', icon: 'pin' },
  { id: 'doctors', to: '/teleconsultation', label: 'Doctors', icon: 'doctor' },
  { id: 'profile', to: '/profile', label: 'Profile', icon: 'user', filled: true },
];
export const CHAMBER_TABS = [
  { id: 'today', to: '/chamber', label: 'Today', icon: 'home' },
  { id: 'patients', to: '/chamber/patients', label: 'Patients', icon: 'users' },
  { id: 'schedule', to: '/chamber/schedule', label: 'Schedule', icon: 'calendar' },
  { id: 'settings', to: '/chamber/settings', label: 'Settings', icon: 'settings' },
];

const screen = (path, id, tab, parent = null) => ({ path, id, tab, parent, staff: path.startsWith('/chamber') });

export const SCREENS = [
  // Home
  screen('/', 'home', 'home'),
  screen('/symptom-checker', 'search', 'home', '/'),
  screen('/voice', 'voice', 'home', '/'),
  screen('/body-map', 'body', 'home', '/my-health'),
  screen('/my-health', 'mycare', 'home', '/'),
  screen('/my-health/today', 'today', 'home', '/my-health'),
  screen('/my-health/journal', 'journal', 'home', '/my-health'),
  screen('/my-health/journal/:id', 'noteAdd', 'home', '/my-health/journal'),
  screen('/my-health/visit', 'visitPrep', 'home', '/my-health'),
  screen('/my-health/visit/summary', 'visitSummary', 'home', '/my-health/visit'),
  // First aid
  screen('/first-aid', 'aid', 'aid'),
  screen('/first-aid/library', 'offline', 'aid', '/first-aid'),
  screen('/first-aid/readiness', 'readiness', 'aid', '/first-aid'),
  screen('/first-aid/:id', 'guide', 'aid', '/first-aid'),
  // Nearby
  screen('/nearby', 'near', 'near'),
  screen('/nearby/:id', 'hospital', 'near', '/nearby'),
  screen('/saved', 'savedCare', 'near', '/nearby'),
  // Doctors
  screen('/teleconsultation', 'doctors', 'doctors'),
  screen('/teleconsultation/apply', 'doctorApply', 'doctors', '/teleconsultation'),
  screen('/teleconsultation/:id', 'doctor', 'doctors', '/teleconsultation'),
  screen('/teleconsultation/:id/schedule', 'schedule', 'doctors', '/teleconsultation'),
  screen('/teleconsultation/:id/review', 'review', 'doctors', '/teleconsultation'),
  screen('/teleconsultation/:id/confirmed', 'confirmed', 'doctors', '/teleconsultation'),
  // Profile
  screen('/profile', 'profile', 'profile'),
  screen('/profile/edit', 'edit', 'profile', '/profile'),
  screen('/profile/language', 'language', 'profile', '/profile'),
  screen('/login', 'auth', 'profile', '/profile'),
  screen('/history', 'history', 'home', '/my-health'),
  screen('/report', 'report', 'home', '/my-health'),
  screen('/reminders', 'reminders', 'home', '/my-health'),
  screen('/reminders/new', 'reminder', 'home', '/reminders'),
  screen('/appointments', 'appointments', 'profile', '/profile'),
  screen('/appointments/:id', 'appointment', 'profile', '/appointments'),
  screen('/settings', 'settings', 'profile', '/profile'),
  screen('/settings/password', 'password', 'profile', '/settings'),
  screen('/settings/delete-account', 'deleteAccount', 'profile', '/settings'),
  screen('/settings/voice-alerts', 'voiceAlerts', 'profile', '/profile'),
  screen('/settings/voice-alerts/preview', 'alertPreview', 'profile', '/settings/voice-alerts'),
  screen('/about', 'about', 'profile', '/profile'),
  screen('/family', 'family', 'profile', '/profile'),
  screen('/family/new', 'familyAdd', 'profile', '/family'),
  screen('/family/:id', 'familyAccess', 'profile', '/family'),
  screen('/documents', 'documents', 'home', '/my-health'),
  screen('/documents/new', 'documentAdd', 'home', '/documents'),
  screen('/documents/:id', 'documentDetail', 'home', '/documents'),
  // Follow-ups
  screen('/follow-ups', 'followups', 'profile', '/'),
  screen('/follow-ups/clinic', 'careLink', 'profile', '/follow-ups'),
  screen('/follow-ups/reminders', 'followReminder', 'profile', '/follow-ups'),
  screen('/follow-ups/:id', 'followDetail', 'profile', '/follow-ups'),
  // Chamber workspace
  screen('/chamber', 'chamberHome', 'today'),
  screen('/chamber/patients', 'chamberPatients', 'patients'),
  screen('/chamber/patients/new', 'chamberAdd', 'patients', '/chamber/patients'),
  screen('/chamber/patients/:id', 'chamberPatient', 'patients', '/chamber/patients'),
  screen('/chamber/patients/:id/consent', 'chamberConsent', 'patients', '/chamber/patients'),
  screen('/chamber/schedule', 'chamberSchedule', 'schedule'),
  screen('/chamber/follow-ups', 'chamberDue', 'schedule', '/chamber/schedule'),
  screen('/chamber/follow-ups/:id', 'chamberEditFollow', 'schedule', '/chamber/follow-ups'),
  screen('/chamber/requests', 'chamberRequests', 'schedule', '/chamber'),
  screen('/chamber/reports', 'chamberReports', 'today', '/chamber'),
  screen('/chamber/settings', 'chamberSettings', 'settings'),
  screen('/chamber/plans', 'chamberPlans', 'settings', '/chamber/settings'),
];

/* My health and what belongs to it, Family, Documents and the visits are reached from Home and from Profile. */
const SHARED = ['/my-health', '/body-map', '/history', '/report', '/reminders', '/documents', '/family', '/follow-ups', '/appointments'];
const isShared = (path) => SHARED.some((area) => path === area || path.startsWith(`${area}/`));
/** The tab to light on a screen. `last`: the tab of the last screen that belongs to one tab only. */
export const litTab = (screen, last) => (screen.shared && ['home', 'profile'].includes(last) ? last : screen.tab);

const toPattern = (path) => new RegExp(`^${path.replace(/:[a-z]+/g, '[^/]+')}/?$`);
// Fixed paths first, so /family/new is not read as a family profile called "new".
const ORDERED = [...SCREENS]
  .sort((a, b) => (a.path.includes(':') ? 1 : 0) - (b.path.includes(':') ? 1 : 0))
  .map((s) => ({ ...s, shared: isShared(s.path), pattern: toPattern(s.path) }));

export const screenFor = (pathname) => ORDERED.find((s) => s.pattern.test(pathname)) || ORDERED[0];

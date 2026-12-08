import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Calendar, ChevronRight, Search, Settings as SettingsIcon, UserRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useVoice } from '../../context/VoiceContext';
import { publicAPI } from '../../services/api';
import { ageLabel } from '../../features/conditions/conditionSearch';
import { formatDate, formatDateTime } from '../../utils/format';
import './Dashboard.css';

const STATUS = {
  en: { pending: 'Awaiting confirmation', confirmed: 'Confirmed', in_progress: 'In progress', completed: 'Completed', cancelled: 'Cancelled' },
  bn: { pending: 'নিশ্চিতকরণের অপেক্ষায়', confirmed: 'নিশ্চিত', in_progress: 'চলছে', completed: 'সম্পন্ন', cancelled: 'বাতিল' },
};

function readLocalHistory() {
  try { return JSON.parse(localStorage.getItem('veda_local_history') || '[]'); } catch { return []; }
}

/** Normalise server and on-device history entries into { id, title, age, date }. */
function toHistoryRow(entry) {
  const conditions = Array.isArray(entry.matched_conditions) ? entry.matched_conditions : [];
  const symptoms = Array.isArray(entry.symptoms) ? entry.symptoms : [];
  return {
    id: entry.id,
    title: entry.condition_name || conditions[0] || symptoms.slice(0, 3).join(', ') || '—',
    age: entry.follow_up_answers?.age_group || entry.age_group || null,
    date: entry.created_at,
  };
}

export default function Dashboard({ language = 'en' }) {
  const bn = language === 'bn';
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const historyOnly = params.get('view') === 'history';
  const { voiceEnabled, speakAndListen, setPageBusy } = useVoice();
  const greetedRef = useRef(false);

  const [history, setHistory] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) navigate(`/login?redirect=${encodeURIComponent(historyOnly ? '/dashboard?view=history' : '/dashboard')}`, { replace: true });
  }, [authLoading, user, navigate, historyOnly]);

  useEffect(() => {
    if (!user) return undefined;
    let cancelled = false;
    Promise.allSettled([publicAPI.getMyHistory(), publicAPI.getMyConsultations()]).then(([hist, cons]) => {
      if (cancelled) return;
      const serverHistory = hist.status === 'fulfilled' ? hist.value.history || [] : null;
      // Offline: fall back to checks saved on this device.
      setHistory((serverHistory ?? readLocalHistory()).map(toHistoryRow));
      if (cons.status === 'fulfilled') setAppointments(cons.value.consultations || []);
      setLoaded(true);
    });
    return () => { cancelled = true; };
  }, [user]);

  // Voice: page commands + a short spoken summary.
  useEffect(() => {
    const onCommand = (e) => {
      const lower = e.detail?.lower || '';
      if (lower.includes('হিস্ট্রি') || lower.includes('history')) {
        document.getElementById('history-section')?.scrollIntoView({ behavior: 'smooth' });
      } else if (lower.includes('প্রোফাইল') || lower.includes('profile') || lower.includes('রিপোর্ট') || lower.includes('report')) {
        navigate('/settings');
      } else if (lower.includes('নতুন') || lower.includes('new check')) {
        navigate('/symptom-checker');
      }
    };
    window.addEventListener('voice-page-command', onCommand);
    return () => {
      window.removeEventListener('voice-page-command', onCommand);
      setPageBusy(false);
    };
  }, [navigate, setPageBusy]);

  useEffect(() => {
    if (!voiceEnabled || !user || !loaded || greetedRef.current) return undefined;
    greetedRef.current = true;
    setPageBusy(true);
    const timer = setTimeout(() => {
      const msg = bn
        ? `স্বাগতম, ${user.name}। আপনার ${history.length}টি লক্ষণ পরীক্ষা আছে। নতুন চেক করতে "নতুন চেক" বলুন, প্রোফাইলের জন্য "প্রোফাইল" বলুন।`
        : `Welcome, ${user.name}. You have ${history.length} symptom checks. Say "new check" to start one, or "profile" for your settings.`;
      speakAndListen(msg);
    }, 500);
    return () => clearTimeout(timer);
  }, [voiceEnabled, user, loaded, history.length, bn, setPageBusy, speakAndListen]);

  const clearHistory = async () => {
    if (!window.confirm(bn ? 'সব লক্ষণ পরীক্ষার ইতিহাস মুছে ফেলবেন? এটি ফেরত আনা যাবে না।' : 'Delete all your symptom check history? This cannot be undone.')) return;
    setClearing(true);
    try {
      await publicAPI.clearMyHistory();
      try { localStorage.removeItem('veda_local_history'); } catch { /* ignore */ }
      setHistory([]);
    } catch (err) {
      window.alert(err.message);
    } finally {
      setClearing(false);
    }
  };

  if (authLoading || !user) {
    return <div className="page-loading" role="status"><span className="page-loading-spinner" /></div>;
  }

  const upcoming = appointments.filter((a) => ['pending', 'confirmed', 'in_progress'].includes(a.status));
  const statusLabel = (s) => STATUS[bn ? 'bn' : 'en'][s] || s;

  return (
    <main className="dashboard-page" id="dashboard-page">
      <div className="dash-container stagger">
        <header className="dash-head" hidden={historyOnly}>
          <div className="dash-identity">
            {user.avatar
              ? <img src={user.avatar} alt="" className="dash-avatar" />
              : <span className="dash-avatar dash-avatar-fallback" aria-hidden="true"><UserRound size={22} /></span>}
            <div>
              <h1>{user.name}</h1>
            </div>
          </div>
          <div className="dash-head-actions">
            <button type="button" className="btn btn-secondary" onClick={() => navigate('/settings')}>
              <SettingsIcon size={16} /> {bn ? 'সেটিংস' : 'Settings'}
            </button>
            <button type="button" className="btn btn-primary" onClick={() => navigate('/symptom-checker')}>
              <Search size={16} /> {bn ? 'নতুন চেক' : 'New check'}
            </button>
          </div>
        </header>

        <section className="dash-card" aria-labelledby="dash-appointments" hidden={historyOnly}>
          <div className="dash-card-head">
            <h2 id="dash-appointments">{bn ? 'আসন্ন অ্যাপয়েন্টমেন্ট' : 'Upcoming appointments'}</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/teleconsultation')}>
              {bn ? 'সব দেখুন' : 'View all'} <ChevronRight size={15} />
            </button>
          </div>
          {!loaded ? (
            <div className="dash-skeleton" />
          ) : upcoming.length === 0 ? (
            <p className="dash-empty">
              {bn ? 'কোনো আসন্ন অ্যাপয়েন্টমেন্ট নেই।' : 'No upcoming appointments.'}{' '}
              <button type="button" onClick={() => navigate('/teleconsultation')}>{bn ? 'ডাক্তার দেখুন' : 'Find a doctor'}</button>
            </p>
          ) : (
            <ul className="dash-list">
              {upcoming.slice(0, 3).map((a) => (
                <li key={a.id}>
                  <div>
                    <strong>{a.doctor_name || (bn ? 'ডাক্তার' : 'Doctor')}</strong>
                    <span><Calendar size={13} aria-hidden="true" /> {formatDateTime(a.scheduled_at, language)}</span>
                  </div>
                  <span className={`status-pill status-${a.status}`}>{statusLabel(a.status)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="dash-card" id="history-section" aria-labelledby="dash-history">
          <div className="dash-card-head">
            <h2 id="dash-history">{bn ? 'সাম্প্রতিক লক্ষণ পরীক্ষা' : 'Recent checks'}</h2>
            {history.length > 0 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={clearHistory} disabled={clearing}>
                {bn ? 'ইতিহাস মুছুন' : 'Clear history'}
              </button>
            )}
          </div>
          {!loaded ? (
            <div className="dash-skeleton" />
          ) : history.length === 0 ? (
            <p className="dash-empty">
              {bn ? 'এখনো কোনো পরীক্ষা করা হয়নি।' : 'You have not checked anything yet.'}{' '}
              <button type="button" onClick={() => navigate('/symptom-checker')}>{bn ? 'শুরু করুন' : 'Start a check'}</button>
            </p>
          ) : (
            <ul className="dash-list">
              {history.slice(0, 10).map((h) => (
                <li key={h.id}>
                  <div>
                    <strong>{h.title}</strong>
                    {h.age && <span>{ageLabel(h.age, language)}</span>}
                  </div>
                  <time className="dash-date" dateTime={String(h.date || '')}>{formatDate(h.date, language)}</time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}

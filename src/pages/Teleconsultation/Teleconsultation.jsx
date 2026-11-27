import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, RefreshCw, Star, Video, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { publicAPI } from '../../services/api';
import { formatDateTime, parseServerDate, toLocalInputValue } from '../../utils/format';
import './Teleconsultation.css';

const STATUS_LABELS = {
  en: { pending: 'Awaiting confirmation', confirmed: 'Confirmed', in_progress: 'In progress', completed: 'Completed', cancelled: 'Cancelled' },
  bn: { pending: 'নিশ্চিতকরণের অপেক্ষায়', confirmed: 'নিশ্চিত', in_progress: 'চলছে', completed: 'সম্পন্ন', cancelled: 'বাতিল' },
};

const initials = (name = '') =>
  name.replace(/^dr\.?\s*/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || 'DR';

const isPast = (date) => date.getTime() < Date.now();

function defaultSlot() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(10, 0, 0, 0);
  return toLocalInputValue(d);
}

export default function Teleconsultation({ language = 'en' }) {
  const bn = language === 'bn';
  const { user } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [filter, setFilter] = useState('');
  const [loadState, setLoadState] = useState('loading'); // loading | ready | error
  const [appointments, setAppointments] = useState([]);
  const [bookingDoctor, setBookingDoctor] = useState(null);
  const [slot, setSlot] = useState(defaultSlot);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState('');
  const [pageOpenedAt] = useState(() => Date.now());
  const toastTimer = useRef(null);

  const showToast = (message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 4000);
  };
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const fetchDoctors = useCallback(() => publicAPI.getDoctors()
    .then((data) => { setDoctors(data.doctors || []); setLoadState('ready'); })
    .catch(() => setLoadState('error')), []);

  const retryDoctors = () => {
    setLoadState('loading');
    fetchDoctors();
  };

  const loadAppointments = useCallback(() => {
    if (!user) return Promise.resolve();
    return publicAPI.getMyConsultations()
      .then((data) => setAppointments(data.consultations || []))
      .catch(() => {});
  }, [user]);

  useEffect(() => { fetchDoctors(); }, [fetchDoctors]);
  useEffect(() => { loadAppointments(); }, [loadAppointments]);

  // Voice filter: match on a word stem ("cardiology" → "cardio" matches "Cardiologist").
  // If nothing matches, keep showing everyone rather than an empty page.
  const filtered = useMemo(() => {
    if (!filter) return null;
    const stem = filter.length > 6 ? filter.slice(0, 6) : filter;
    return doctors.filter((d) => `${d.specialization} ${d.name}`.toLowerCase().includes(stem));
  }, [doctors, filter]);
  const filterMissed = Boolean(filter) && filtered?.length === 0;
  const visibleDoctors = filtered && filtered.length > 0 ? filtered : doctors;

  const openBooking = useCallback((doctor) => {
    if (!user) {
      navigate('/login?redirect=%2Fteleconsultation');
      return;
    }
    setBookingDoctor(doctor);
    setSlot(defaultSlot());
    setNotes('');
    setFormError('');
  }, [user, navigate]);

  // Voice assistant hooks.
  useEffect(() => {
    const aliases = { 'হৃদরোগ': 'cardio', 'হার্ট': 'cardio', 'শিশু': 'pediatr', 'চর্মরোগ': 'dermat', 'মেডিসিন': 'medicine' };
    const onFilter = (e) => {
      const pref = String(e.detail?.preference || '').toLowerCase();
      if (!pref || ['সব', 'all', 'show all'].includes(pref)) { setFilter(''); return; }
      setFilter(aliases[pref] || pref);
    };
    const onBook = () => { if (visibleDoctors[0]) openBooking(visibleDoctors[0]); };
    const onHistory = () => document.getElementById('my-consultations')?.scrollIntoView({ behavior: 'smooth' });
    const onDoctors = () => document.getElementById('doctors-section')?.scrollIntoView({ behavior: 'smooth' });
    const onCommand = (e) => {
      const lower = e.detail?.lower || '';
      if (lower.includes('ইতিহাস') || lower.includes('history')) onHistory();
      else if (lower.includes('বুক') || lower.includes('book')) onBook();
      else if (lower.includes('ডাক্তার') || lower.includes('doctor')) onDoctors();
    };
    const handlers = {
      'voice-doctor-filter': onFilter,
      'voice-book-appointment': onBook,
      'voice-show-history': onHistory,
      'voice-show-doctors': onDoctors,
      'voice-page-command': onCommand,
    };
    Object.entries(handlers).forEach(([n, fn]) => window.addEventListener(n, fn));
    return () => Object.entries(handlers).forEach(([n, fn]) => window.removeEventListener(n, fn));
  }, [visibleDoctors, openBooking]);

  useEffect(() => {
    if (!bookingDoctor) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setBookingDoctor(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [bookingDoctor]);

  const submitBooking = async (e) => {
    e.preventDefault();
    setFormError('');
    const when = slot ? new Date(slot) : null;
    if (!when || Number.isNaN(when.getTime())) {
      setFormError(bn ? 'তারিখ ও সময় বেছে নিন।' : 'Please choose a date and time.');
      return;
    }
    if (isPast(when)) {
      setFormError(bn ? 'ভবিষ্যতের একটি সময় বেছে নিন।' : 'Please choose a time in the future.');
      return;
    }
    setSubmitting(true);
    try {
      await publicAPI.bookConsultation({ doctor_id: bookingDoctor.id, scheduled_at: when.toISOString(), notes: notes.trim() });
      setBookingDoctor(null);
      loadAppointments();
      showToast(bn ? 'অনুরোধ পাঠানো হয়েছে। নিশ্চিত হলে ভিডিও লিংক দেখা যাবে।' : 'Request sent. The video link appears once it is confirmed.');
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const cancelAppointment = async (id) => {
    if (!window.confirm(bn ? 'এই অ্যাপয়েন্টমেন্ট বাতিল করবেন?' : 'Cancel this appointment?')) return;
    try {
      await publicAPI.cancelConsultation(id);
      loadAppointments();
      showToast(bn ? 'অ্যাপয়েন্টমেন্ট বাতিল হয়েছে।' : 'Appointment cancelled.');
    } catch (err) {
      showToast(err.message);
    }
  };

  const upcoming = appointments.filter((a) => {
    const when = parseServerDate(a.scheduled_at);
    return ['pending', 'confirmed', 'in_progress'].includes(a.status) && (!when || when.getTime() > pageOpenedAt - 2 * 3600 * 1000);
  });
  const past = appointments.filter((a) => !upcoming.includes(a));
  const statusLabel = (s) => STATUS_LABELS[bn ? 'bn' : 'en'][s] || s;

  return (
    <main className="tele-page" id="teleconsultation-page">
      <div className="tele-container">
        <header className="page-head">
          <h1>{bn ? 'ডাক্তারের পরামর্শ' : 'Talk to a doctor'}</h1>
          <p>
            {bn
              ? 'একজন ডাক্তার বেছে নিয়ে অনলাইন পরামর্শের অনুরোধ করুন। ক্লিনিক সময় নিশ্চিত করলে ভিডিও লিংক পাবেন।'
              : 'Choose a doctor and request an online consultation. Once the clinic confirms, you get a video link here.'}
          </p>
        </header>

        {user && appointments.length > 0 && (
          <section className="tele-section" id="my-consultations" aria-labelledby="appointments-title">
            <h2 id="appointments-title" className="tele-section-title">{bn ? 'আপনার অ্যাপয়েন্টমেন্ট' : 'Your appointments'}</h2>
            <ul className="appt-list">
              {[...upcoming, ...past.slice(0, 5)].map((a) => {
                const canCancel = ['pending', 'confirmed'].includes(a.status) && upcoming.includes(a);
                return (
                  <li key={a.id} className="appt-item">
                    <div className="appt-main">
                      <strong>{a.doctor_name || (bn ? 'ডাক্তার' : 'Doctor')}</strong>
                      <span>{a.specialization}</span>
                      <span className="appt-when"><Calendar size={14} aria-hidden="true" /> {formatDateTime(a.scheduled_at, language)}</span>
                    </div>
                    <div className="appt-actions">
                      <span className={`status-pill status-${a.status}`}>{statusLabel(a.status)}</span>
                      {a.meeting_link && (
                        <a href={a.meeting_link} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
                          <Video size={15} /> {bn ? 'যোগ দিন' : 'Join'}
                        </a>
                      )}
                      {canCancel && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => cancelAppointment(a.id)}>
                          {bn ? 'বাতিল' : 'Cancel'}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section className="tele-section" id="doctors-section" aria-labelledby="doctors-title">
          <div className="tele-section-head">
            <h2 id="doctors-title" className="tele-section-title">{bn ? 'ডাক্তার' : 'Doctors'}</h2>
            {filter && !filterMissed && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFilter('')}>
                {bn ? 'সব দেখুন' : 'Show all'} <X size={14} />
              </button>
            )}
          </div>

          {filterMissed && loadState === 'ready' && (
            <div className="notice tele-filter-notice" role="status">
              <p>{bn ? 'এই বিশেষজ্ঞ এখন নেই। সব ডাক্তার দেখানো হচ্ছে।' : 'No doctor for that specialty right now. Showing all doctors.'}</p>
            </div>
          )}

          {loadState === 'loading' && (
            <div className="doctor-grid" aria-busy="true">
              {[0, 1, 2].map((i) => <div key={i} className="doctor-card skeleton" />)}
            </div>
          )}

          {loadState === 'error' && (
            <div className="empty-state" role="alert">
              <h3>{bn ? 'ডাক্তারদের তালিকা লোড হয়নি' : 'Could not load doctors'}</h3>
              <p>{bn ? 'ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।' : 'Check your connection and try again.'}</p>
              <button type="button" className="btn btn-secondary" onClick={retryDoctors}>
                <RefreshCw size={16} /> {bn ? 'আবার চেষ্টা' : 'Try again'}
              </button>
            </div>
          )}

          {loadState === 'ready' && visibleDoctors.length === 0 && (
            <div className="empty-state">
              <h3>{bn ? 'এখন কোনো ডাক্তার পাওয়া যাচ্ছে না' : 'No doctors are available yet'}</h3>
              <p>{bn ? 'জরুরি প্রয়োজনে কাছের হাসপাতালে যান।' : 'If you need care now, please visit a nearby hospital.'}</p>
              <button type="button" className="btn btn-secondary" onClick={() => navigate('/nearby')}>
                {bn ? 'কাছের হাসপাতাল' : 'Find a hospital'}
              </button>
            </div>
          )}

          {loadState === 'ready' && visibleDoctors.length > 0 && (
            <div className="doctor-grid">
              {visibleDoctors.map((d) => (
                <article key={d.id} className="doctor-card" id={`doctor-${d.id}`}>
                  <div className="doctor-top">
                    <span className="doctor-initials" aria-hidden="true">{initials(d.name)}</span>
                    <div className="doctor-id">
                      <h3>{d.name}</h3>
                      {d.specialization && <p>{d.specialization}</p>}
                    </div>
                  </div>
                  <ul className="doctor-facts">
                    {d.qualification && <li>{d.qualification}</li>}
                    {d.experience_years > 0 && <li>{bn ? `${d.experience_years}+ বছরের অভিজ্ঞতা` : `${d.experience_years}+ years experience`}</li>}
                    {d.rating > 0 && <li><Star size={13} aria-hidden="true" /> {Number(d.rating).toFixed(1)}</li>}
                  </ul>
                  {d.bio && <p className="doctor-bio">{d.bio}</p>}
                  <div className="doctor-foot">
                    <span className="doctor-fee">
                      {d.consultation_fee > 0 ? `$${d.consultation_fee}` : (bn ? 'ফি নির্ধারিত নয়' : 'Fee on request')}
                    </span>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => openBooking(d)}>
                      {bn ? 'অ্যাপয়েন্টমেন্ট নিন' : 'Book'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {bookingDoctor && (
        <div className="modal-backdrop" onClick={() => setBookingDoctor(null)}>
          <form
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-title"
            onClick={(e) => e.stopPropagation()}
            onSubmit={submitBooking}
          >
            <div className="modal-head">
              <h2 id="booking-title">{bn ? 'অ্যাপয়েন্টমেন্টের অনুরোধ' : 'Request an appointment'}</h2>
              <button type="button" className="modal-close" onClick={() => setBookingDoctor(null)} aria-label={bn ? 'বন্ধ করুন' : 'Close'}>
                <X size={18} />
              </button>
            </div>
            <p className="booking-with">
              {bookingDoctor.name}{bookingDoctor.specialization ? ` · ${bookingDoctor.specialization}` : ''}
            </p>
            <div className="field">
              <label htmlFor="booking-slot">{bn ? 'পছন্দের তারিখ ও সময়' : 'Preferred date and time'}</label>
              <input
                id="booking-slot"
                type="datetime-local"
                value={slot}
                min={toLocalInputValue(new Date())}
                onChange={(e) => setSlot(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="booking-notes">{bn ? 'সমস্যার সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)' : 'What is it about? (optional)'}</label>
              <textarea
                id="booking-notes"
                rows={3}
                maxLength={1000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={bn ? 'যেমন: ৩ দিন ধরে জ্বর ও কাশি' : 'e.g. fever and cough for 3 days'}
              />
            </div>
            {formError && <div className="notice notice-error" role="alert"><p>{formError}</p></div>}
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setBookingDoctor(null)}>{bn ? 'বাতিল' : 'Cancel'}</button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? (bn ? 'পাঠানো হচ্ছে…' : 'Sending…') : (bn ? 'অনুরোধ পাঠান' : 'Send request')}
              </button>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <div className="toast" role="status">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast('')} aria-label={bn ? 'বন্ধ করুন' : 'Dismiss'}>×</button>
        </div>
      )}
    </main>
  );
}

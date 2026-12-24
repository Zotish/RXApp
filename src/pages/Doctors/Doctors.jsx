/* Doctors: directory, a doctor's details, and booking (time → review → requested). */
import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useCare } from '../../care/CareContext';
import { addBooking, addDays, newId, toggleDoctor } from '../../care/careStore.js';
import { useAuth } from '../../context/AuthContext';
import { bookingDays, monthLabel, parseSlot } from '../../features/doctors/booking.js';
import { doctorTypeName, kindOfDoctor, kindsFrom } from '../../features/doctors/doctorTypes.js';
import { WEEK, isDoctorSlot, parseDays, parseHours, slotInstant, slotsFor } from '../../features/doctors/schedule.js';
import { useDoctors } from '../../features/doctors/useDoctors';
import { useLang } from '../../i18n/LanguageContext';
import { publicAPI } from '../../services/api';
import Icon from '../../ui/Icon';
import {
  Button, Detail, Empty, Field, FilterButton, FormError, Loading, PersonRow, PersonTop, Row, SearchBar, Section, Title,
} from '../../ui/kit';
import Sheet from '../../ui/Sheet';
import { useToast } from '../../ui/ToastContext';

const PATH = '/teleconsultation';
const doctorPath = (id, step = '') => `${PATH}/${encodeURIComponent(id)}${step}`;

/** Bangla words people say for a specialty → the start of its English name. */
const SPOKEN = { 'হৃদরোগ': 'cardio', 'হার্ট': 'cardio', 'শিশু': 'pediat', 'চর্মরোগ': 'dermat', 'মেডিসিন': 'medicin' };

export function Doctors() {
  const { t, language } = useLang();
  const navigate = useNavigate();
  const showToast = useToast();
  const { doctors, status, retry } = useDoctors();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [choosing, setChoosing] = useState(false);

  // Coming from a condition's page: the kinds of doctor suggested there ("?type=ent,medicine").
  const wanted = useMemo(() => kindsFrom(params.get('type')), [params]);
  const suggested = useMemo(() => doctors.filter((d) => wanted.includes(kindOfDoctor(d))), [doctors, wanted]);
  // Veda may have no doctor of that kind yet: then everyone is shown, and the page says so.
  const noneOfKind = wanted.length > 0 && status === 'ready' && doctors.length > 0 && !suggested.length;
  const byKind = wanted.length > 0 && !noneOfKind;
  const pool = byKind ? suggested : doctors;
  const kindName = doctorTypeName(wanted[0], language);
  const dropKind = () => { if (wanted.length) setParams({}, { replace: true }); };

  const specialties = useMemo(() => [...new Set(doctors.map((d) => d.specialization).filter(Boolean))].sort(), [doctors]);
  const typed = query.trim().toLowerCase();
  const visible = pool.filter((d) => (!specialty || d.specialization === specialty)
    && (!typed || `${d.name} ${d.specialization || ''} ${d.qualification || ''}`.toLowerCase().includes(typed)));
  const choose = (next) => { setSpecialty(next); dropKind(); setChoosing(false); };

  // Voice: "medicine", "book now".
  useEffect(() => {
    const onFilter = (e) => {
      const said = String(e.detail?.preference || '').toLowerCase();
      setQuery('');
      if (!said || ['সব', 'all', 'show all'].includes(said)) { setSpecialty(''); return; }
      const stem = Object.entries(SPOKEN).find(([word]) => said.includes(word))?.[1] || said.slice(0, 6);
      const match = specialties.find((s) => s.toLowerCase().includes(stem));
      setSpecialty(match || '');
      if (!match) showToast(t('No match, so all doctors are shown'));
    };
    const onBook = () => { if (visible[0]) navigate(doctorPath(visible[0].id, '/schedule')); };
    window.addEventListener('voice-doctor-filter', onFilter);
    window.addEventListener('voice-book-appointment', onBook);
    return () => {
      window.removeEventListener('voice-doctor-filter', onFilter);
      window.removeEventListener('voice-book-appointment', onBook);
    };
  }, [visible, specialties, navigate, showToast, t]);

  return (
    <>
      <h1 className="sr-only">{t('Doctors')}</h1>
      <div className="searchrow">
        <SearchBar label={t('Search doctors')} value={query} onChange={setQuery} />
        <FilterButton name={t('Specialty')} label={specialty ? t(specialty) : byKind ? kindName : t('All')} onClick={() => setChoosing(true)} />
      </div>
      {noneOfKind && <p className="smallnote">{t('No {kind} in Veda yet, so all doctors are shown.', { kind: kindName })}</p>}
      <div className="list near-search">
        {visible.map((d) => (
          <PersonRow key={d.id} name={d.name} sub={d.specialization ? t(d.specialization) : doctorTypeName(kindOfDoctor(d), language)} to={doctorPath(d.id)} />
        ))}
        {status === 'loading' && <Loading>{t('Loading…')}</Loading>}
        {status === 'ready' && !visible.length && <Empty>{doctors.length ? t('No matching doctor') : t('No doctors available yet')}</Empty>}
        {status === 'error' && <Empty>{t('Could not load doctors')}</Empty>}
      </div>
      {status === 'error' && <Button variant="secondary" icon="refresh" onClick={retry}>{t('Try again')}</Button>}
      {status === 'ready' && !doctors.length && <Button variant="secondary" to="/nearby">{t('Nearby hospitals')}</Button>}

      {choosing && (
        <Sheet title={t('Specialty')} onClose={() => setChoosing(false)}>
          {['', ...specialties].map((s) => (
            <Row key={s || 'all'} label={s ? t(s) : t('All')} tail={s === specialty && !(byKind && !s) ? 'check' : ''} onClick={() => choose(s)} />
          ))}
        </Sheet>
      )}
    </>
  );
}

/** Loads the doctor in the address, then hands over to one of the screens below. */
function WithDoctor({ children }) {
  const { id } = useParams();
  const { t } = useLang();
  const { doctors, status, retry } = useDoctors();
  const doctor = doctors.find((d) => d.id === id);
  if (doctor) return children(doctor);
  if (status === 'loading') return <Loading>{t('Loading…')}</Loading>;
  if (status === 'error') return <><Empty>{t('Could not load doctors')}</Empty><Button variant="secondary" icon="refresh" onClick={retry}>{t('Try again')}</Button></>;
  return <><Empty>{t('This doctor is not available')}</Empty><Button to={PATH}>{t('Find a doctor')}</Button></>;
}

const useFee = () => {
  const { t, num } = useLang();
  return (doctor) => (doctor.consultation_fee > 0 ? `৳${num(doctor.consultation_fee)}` : t('On request'));
};

const A_SATURDAY = '2026-12-26'; // to name the days of the week in the person's language

/** "Sat – Thu · 6:00 PM – 9:00 PM", from the days and hours the clinic set for a doctor. */
const useAvailability = () => {
  const { t, day, time } = useLang();
  return (doctor) => {
    const days = parseDays(doctor.available_days);
    const hours = parseHours(doctor.available_hours);
    if (!days && !hours) return '';
    const name = (code) => day(addDays(A_SATURDAY, WEEK.indexOf(code)), { weekday: 'short' });
    const inARow = days && days.length > 2 && WEEK.indexOf(days.at(-1)) - WEEK.indexOf(days[0]) === days.length - 1;
    const when = !days || days.length === WEEK.length ? t('Every day') : inARow ? `${name(days[0])} – ${name(days.at(-1))}` : days.map(name).join(', ');
    return hours ? `${when} · ${time(hours.from)} – ${time(hours.to)}` : when;
  };
};

export function DoctorDetail() {
  const { t, num } = useLang();
  const { care, change } = useCare();
  const showToast = useToast();
  const fee = useFee();
  const availability = useAvailability();
  return (
    <WithDoctor>
      {(d) => {
        const saved = care.savedDoctors.some((x) => x.id === d.id);
        return (
          <>
            <PersonTop heading large name={d.name} sub={d.specialization && t(d.specialization)} />
            <Detail label={t('Consultation')}>{t('Video')}</Detail>
            <Detail label={t('Fee')}>{fee(d)}</Detail>
            <Detail label={t('Registration')}>{d.sample ? t('Not verified · demo') : t('Not verified')}</Detail>
            {d.qualification && <Detail label={t('Qualification')}>{d.qualification}</Detail>}
            {d.experience_years > 0 && <Detail label={t('Experience')}>{t('{n}+ years', { n: d.experience_years })}</Detail>}
            {d.rating > 0 && <Detail label={t('Rating')}>{num(d.rating, { maximumFractionDigits: 1, minimumFractionDigits: 1 })}</Detail>}
            {availability(d) && <Detail label={t('Available')}>{availability(d)}</Detail>}
            {d.bio && <Section title={t('About')}><p>{d.bio}</p></Section>}
            <div className="sp18" />
            <Button to={doctorPath(d.id, '/schedule')}>{t('Book appointment')}</Button>
            <div className="sp12" />
            <Button variant="secondary" icon="bookmark" aria-pressed={saved} onClick={() => { change(toggleDoctor, d); showToast(t('Saved care updated')); }}>
              {saved ? t('Remove from saved') : t('Save doctor')}
            </Button>
          </>
        );
      }}
    </WithDoctor>
  );
}

export function Schedule() {
  return <WithDoctor>{(d) => <ScheduleFor d={d} />}</WithDoctor>;
}

/** The doctor's next days and their times; a time someone else already has cannot be chosen. */
function ScheduleFor({ d }) {
  const { t, language, day, time, num } = useLang();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [days] = useState(() => bookingDays(undefined, d));
  const slots = slotsFor(d);
  const chosen = parseSlot(params.get('at'));
  const [date, setDate] = useState(days.includes(chosen?.date) ? chosen.date : days[0]);
  const [picked, setPicked] = useState(chosen?.time);
  const [taken, setTaken] = useState(() => (d.sample ? new Set() : null)); // null until the server has answered

  useEffect(() => {
    if (d.sample) return undefined;
    let current = true;
    const known = (list) => { if (current) setTaken(new Set(list)); };
    // Without an answer every time stays open; the server still refuses one that is gone.
    publicAPI.getTakenTimes(d.id).then((data) => known(data.taken || [])).catch(() => known([]));
    return () => { current = false; };
  }, [d.id, d.sample]);

  if (!days.length) {
    return <><Title>{t('Choose a time')}</Title><Empty>{t('No times to book yet')}</Empty><Button variant="secondary" to={PATH}>{t('Find a doctor')}</Button></>;
  }
  const isFree = (s) => !taken?.has(slotInstant(date, s).toISOString());
  const free = slots.filter(isFree);
  const slot = free.includes(picked) ? picked : free[0];

  const next = () => {
    const at = `at=${date}T${slot}`;
    const review = doctorPath(d.id, `/review?${at}`);
    navigate(doctorPath(d.id, `/schedule?${at}`), { replace: true }); // going back keeps the choice
    navigate(d.sample || user ? review : `/login?redirect=${encodeURIComponent(review)}`);
  };
  return (
    <>
      <Title>{t('Choose a time')}</Title>
      <span className="label">{monthLabel(days, language)}</span>
      <div className="dategrid" role="group" aria-label={t('Date')}>
        {days.map((iso) => (
          <button key={iso} type="button" className={iso === date ? 'active' : undefined} aria-pressed={iso === date} aria-label={day(iso)} onClick={() => setDate(iso)}>
            <span>{day(iso, { weekday: 'short' })}</span><strong>{num(iso.slice(8))}</strong>
          </button>
        ))}
      </div>
      <span className="label">{t('Time')}</span>
      <div className="slotgrid" role="group" aria-label={t('Time')}>
        {slots.map((s) => (
          <button key={s} type="button" disabled={!isFree(s)} className={s === slot ? 'active' : undefined} aria-pressed={s === slot} onClick={() => setPicked(s)}>{time(s)}</button>
        ))}
      </div>
      {!free.length && <p className="smallnote">{t('No free time on this day. Choose another day.')}</p>}
      <div className="sp24" />
      <Button disabled={!slot || !taken} onClick={next}>{t('Continue')}</Button>
    </>
  );
}

const FULL_DAY = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };

export function Review() {
  const { t, day, time } = useLang();
  const { user } = useAuth();
  const { change } = useCare();
  const navigate = useNavigate();
  const fee = useFee();
  const [params] = useSearchParams();
  const slot = parseSlot(params.get('at'));
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const confirm = async (d) => {
    const done = doctorPath(d.id, `/confirmed?at=${params.get('at')}`);
    if (d.sample) {
      change(addBooking, { id: newId('booking'), doctor: d, date: slot.date, time: slot.time, notes: notes.trim() });
      navigate(done, { replace: true });
      return;
    }
    if (!user) {
      navigate(`/login?redirect=${encodeURIComponent(doctorPath(d.id, `/review?at=${params.get('at')}`))}`);
      return;
    }
    setError('');
    setSending(true);
    try {
      await publicAPI.bookConsultation({ doctor_id: d.id, scheduled_at: slot.when.toISOString(), notes: notes.trim() });
      navigate(done, { replace: true });
    } catch (err) {
      setError(err.message);
      setSending(false);
    }
  };

  return (
    <WithDoctor>
      {(d) => (slot && (d.sample || isDoctorSlot(d, slot.when)) ? (
        <>
          <Title>{t('Review booking')}</Title>
          <div className="person booking-with">
            <div className="avatar"><Icon name="user" size={24} /></div>
            <div className="person-info"><b>{d.name}</b>{d.specialization && <span>{t(d.specialization)}</span>}</div>
          </div>
          <Detail label={t('Date')}>{day(slot.date, FULL_DAY)}</Detail>
          <Detail label={t('Time')}>{time(slot.time)}</Detail>
          <Detail label={t('Type')}>{t('Video consultation')}</Detail>
          <Detail label={d.sample ? t('Sample fee') : t('Fee')}>{fee(d)}</Detail>
          <Field
            as="textarea" label={t('What is it about? (optional)')} value={notes} maxLength={1000}
            placeholder={t('e.g. fever and cough for 3 days')} onChange={(e) => setNotes(e.target.value)}
          />
          <FormError>{t(error)}</FormError>
          {error && <Button variant="secondary" to={doctorPath(d.id, '/schedule')}>{t('Choose another time')}</Button>}
          <Button disabled={sending} onClick={() => confirm(d)}>
            {sending ? t('Sending…') : d.sample ? t('Confirm demo booking') : t('Confirm booking')}
          </Button>
        </>
      ) : <Navigate to={doctorPath(d.id, '/schedule')} replace />)}
    </WithDoctor>
  );
}

export function Confirmed() {
  const { t, day, time } = useLang();
  const [params] = useSearchParams();
  const slot = parseSlot(params.get('at'));
  return (
    <WithDoctor>
      {(d) => (
        <>
          <div className="centertext">
            <div className="success"><Icon name="check" size={32} /></div>
            <Title>{t('Booking requested')}</Title>
          </div>
          <div className="sp24" />
          <Detail label={t('Doctor')}>{d.name}</Detail>
          {slot && <Detail label={t('Date')}>{day(slot.date, FULL_DAY)}</Detail>}
          {slot && <Detail label={t('Time')}>{time(slot.time)}</Detail>}
          <div className="sp24" />
          <Button to="/appointments">{t('View appointments')}</Button>
        </>
      )}
    </WithDoctor>
  );
}

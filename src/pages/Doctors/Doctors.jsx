/* Doctors: directory, a doctor's details, and booking (time → review → requested). */
import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useCare } from '../../care/CareContext';
import { addBooking, newId, toggleDoctor } from '../../care/careStore.js';
import { useAuth } from '../../context/AuthContext';
import { bookingDays, monthLabel, parseSlot } from '../../features/doctors/booking.js';
import { doctorTypeName, doctorTypeShort, kindOfDoctor, kindsFrom, specialityOf } from '../../features/doctors/doctorTypes.js';
import { awayFromDhaka, isDoctorSlot, slotInstant, slotsFor } from '../../features/doctors/schedule.js';
import useAvailability from '../../features/doctors/useAvailability.js';
import useDoctorRequest from '../../features/doctors/useDoctorRequest.js';
import { useDoctors } from '../../features/doctors/useDoctors';
import useVisitTime from '../../features/doctors/useVisitTime.js';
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

/** The line under a doctor's name, in the reader's language. */
const useSpeciality = () => {
  const { t, language } = useLang();
  return (doctor) => specialityOf(doctor, language, doctor.specialization && t(doctor.specialization));
};

/** Bangla words people say for a specialty → the start of its English name. */
const SPOKEN = { 'হৃদরোগ': 'cardio', 'হার্ট': 'cardio', 'শিশু': 'pediat', 'চর্মরোগ': 'dermat', 'মেডিসিন': 'medicin' };

export function Doctors() {
  const { t, language } = useLang();
  const navigate = useNavigate();
  const showToast = useToast();
  const { user } = useAuth();
  const { doctors, status, retry } = useDoctors();
  const lineOf = useSpeciality();
  // A doctor who is not listed yet asks to join from here; their own row then says how the request stands.
  const { request } = useDoctorRequest();
  const mayJoin = !user || user.role === 'user';
  const joining = request?.status === 'pending' ? t('Your request to join is waiting for approval')
    : request?.status === 'rejected' ? t('Your request to join was not approved')
      : t('Are you a doctor? Apply to join');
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

  // The specialties to choose from are the lines the list shows, so they read in the person's language.
  const specialties = [...new Set(doctors.map(lineOf).filter(Boolean))].sort();
  const chosen = specialties.includes(specialty) ? specialty : ''; // a choice made in the other language no longer names one
  const typed = query.trim().toLowerCase();
  const visible = pool.filter((d) => (!chosen || lineOf(d) === chosen)
    && (!typed || `${d.name} ${lineOf(d)} ${d.specialization || ''} ${d.qualification || ''}`.toLowerCase().includes(typed)));
  const choose = (next) => { setSpecialty(next); dropKind(); setChoosing(false); };

  // Voice: "medicine", "book now".
  useEffect(() => {
    const onFilter = (e) => {
      const said = String(e.detail?.preference || '').toLowerCase();
      setQuery('');
      if (!said || ['সব', 'all', 'show all'].includes(said)) { setSpecialty(''); return; }
      const stem = Object.entries(SPOKEN).find(([word]) => said.includes(word))?.[1] || said.slice(0, 6);
      const match = doctors.find((d) => { const text = `${lineOf(d)} ${d.specialization || ''}`.toLowerCase(); return text.includes(stem) || text.includes(said); });
      setSpecialty(match ? lineOf(match) : '');
      if (!match) showToast(t('No match, so all doctors are shown'));
    };
    const onBook = () => { if (visible[0]) navigate(doctorPath(visible[0].id, '/schedule')); };
    window.addEventListener('voice-doctor-filter', onFilter);
    window.addEventListener('voice-book-appointment', onBook);
    return () => {
      window.removeEventListener('voice-doctor-filter', onFilter);
      window.removeEventListener('voice-book-appointment', onBook);
    };
  }, [visible, doctors, lineOf, navigate, showToast, t]);

  return (
    <>
      <h1 className="sr-only">{t('Doctors')}</h1>
      <div className="searchrow">
        <SearchBar label={t('Search doctors')} value={query} onChange={setQuery} />
        <FilterButton name={t('Specialty')} label={chosen || (byKind ? doctorTypeShort(wanted[0], language) : t('All'))} onClick={() => setChoosing(true)} />
      </div>
      {noneOfKind && <p className="smallnote">{t('No {kind} in Veda yet, so all doctors are shown.', { kind: kindName })}</p>}
      <div className="list near-search">
        {visible.map((d) => (
          <PersonRow key={d.id} name={d.name} sub={lineOf(d)} to={doctorPath(d.id)} />
        ))}
        {status === 'loading' && <Loading>{t('Loading…')}</Loading>}
        {status === 'ready' && !visible.length && <Empty>{doctors.length ? t('No matching doctor') : t('No doctors available yet')}</Empty>}
        {status === 'error' && <Empty>{t('Could not load doctors')}</Empty>}
      </div>
      {status === 'error' && <Button variant="secondary" icon="refresh" onClick={retry}>{t('Try again')}</Button>}
      {status === 'ready' && !doctors.length && <Button variant="secondary" to="/nearby">{t('Nearby hospitals')}</Button>}
      {mayJoin && <div className="list join-row"><Row lead="doctor" label={joining} to="/teleconsultation/apply" /></div>}

      {choosing && (
        <Sheet title={t('Specialty')} onClose={() => setChoosing(false)}>
          {['', ...specialties].map((s) => (
            <Row key={s || 'all'} label={s || t('All')} tail={s === chosen && !(byKind && !s) ? 'check' : ''} onClick={() => choose(s)} />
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

export function DoctorDetail() {
  const { t, num } = useLang();
  const { care, change } = useCare();
  const showToast = useToast();
  const fee = useFee();
  const lineOf = useSpeciality();
  const availability = useAvailability();
  return (
    <WithDoctor>
      {(d) => {
        const saved = care.savedDoctors.some((x) => x.id === d.id);
        return (
          <>
            <PersonTop heading large name={d.name} sub={lineOf(d)} />
            <Detail label={t('Consultation')}>{t('Video')}</Detail>
            <Detail label={t('Fee')}>{fee(d)}</Detail>
            <Detail label={t('Registration')}>{d.bmdc_number ? t('BMDC {n}', { n: d.bmdc_number }) : d.sample ? t('Not verified · demo') : t('Not verified')}</Detail>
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
      {/* A phone set to another country's clock: these are not its hours. */}
      {awayFromDhaka(slotInstant(date, slots[0])) && <p className="smallnote">{t('These times are Bangladesh time.')}</p>}
      <div className="sp24" />
      <Button disabled={!slot || !taken} onClick={next}>{t('Continue')}</Button>
    </>
  );
}

const FULL_DAY = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };

export function Review() {
  const { t, serverText, day } = useLang();
  const { user } = useAuth();
  const { change } = useCare();
  const navigate = useNavigate();
  const fee = useFee();
  const lineOf = useSpeciality();
  const visit = useVisitTime();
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
      setError(serverText(err.message));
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
            <div className="person-info"><b>{d.name}</b>{lineOf(d) && <span>{lineOf(d)}</span>}</div>
          </div>
          <Detail label={t('Date')}>{day(slot.date, FULL_DAY)}</Detail>
          <Detail label={t('Time')}>{visit.short(slot.time, slot.when)}</Detail>
          {visit.away(slot.when) && <Detail label={t('On this phone')}>{visit.onThisPhone(slot.date, slot.when)}</Detail>}
          <Detail label={t('Type')}>{t('Video consultation')}</Detail>
          <Detail label={d.sample ? t('Sample fee') : t('Fee')}>{fee(d)}</Detail>
          <Field
            as="textarea" label={t('What is it about? (optional)')} value={notes} maxLength={1000}
            placeholder={t('e.g. fever and cough for 3 days')} onChange={(e) => setNotes(e.target.value)}
          />
          <FormError>{error}</FormError>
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
  const { t, day } = useLang();
  const visit = useVisitTime();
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
          {slot && <Detail label={t('Time')}>{visit.short(slot.time, slot.when)}</Detail>}
          {slot && visit.away(slot.when) && <Detail label={t('On this phone')}>{visit.onThisPhone(slot.date, slot.when)}</Detail>}
          <div className="sp24" />
          <Button to="/appointments">{t('View appointments')}</Button>
        </>
      )}
    </WithDoctor>
  );
}

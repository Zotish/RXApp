/* The person's appointments, and one appointment's details. */
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useCare } from '../../care/CareContext';
import { cancelBooking } from '../../care/careStore.js';
import { useAuth } from '../../context/AuthContext';
import { canCancel, isUpcoming } from '../../features/doctors/booking.js';
import { useBookingAlerts } from '../../features/doctors/useBookingAlerts.js';
import { useAppointments } from '../../features/doctors/useDoctors';
import useFee from '../../features/doctors/useFee.js';
import useVisitTime from '../../features/doctors/useVisitTime.js';
import { useLang } from '../../i18n/LanguageContext';
import { publicAPI } from '../../services/api';
import { Button, Detail, Empty, FormError, Loading, Row, Section, Title, Toggle } from '../../ui/kit';
import Sheet from '../../ui/Sheet';
import { useToast } from '../../ui/ToastContext';
import useGoBack from '../../ui/useGoBack.js';

const STATUS = {
  pending: 'Pending', confirmed: 'Confirmed', in_progress: 'In progress', completed: 'Completed', cancelled: 'Cancelled', declined: 'Declined',
};
/** A booking that was called off says by whom: a doctor's "no" and a booking nobody answered are not the patient's own cancelling. */
const statusOf = (a) => (a.status === 'cancelled' && a.closedBy === 'doctor_declined' ? 'Declined'
  : a.status === 'cancelled' && a.closedBy === 'unanswered' ? 'Not answered'
    : STATUS[a.status] || a.status);
/* Why it is over, for the patient and for the doctor it was booked with. */
const CLOSED = {
  patient: { patient: 'You cancelled this booking.', doctor: 'The patient cancelled this booking.' },
  doctor_declined: { patient: 'The doctor could not take this booking.', doctor: 'You declined this booking.' },
  doctor: { patient: 'The doctor cancelled this visit.', doctor: 'You cancelled this visit.' },
  clinic: { patient: 'The clinic cancelled this booking.', doctor: 'The clinic cancelled this booking.' },
  unanswered: { patient: 'The doctor did not answer in time, so this booking was closed.', doctor: 'This booking was not answered in time, so it was closed.' },
  doctor_left: { patient: 'This doctor is no longer on Veda, so this visit was cancelled.', doctor: '' },
};

const FULL_DAY = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };
const DAY_MS = 24 * 60 * 60 * 1000;

/** Be told when a booking is confirmed or called off, even while Veda is closed. */
function AlertSwitch() {
  const { t } = useLang();
  const showToast = useToast();
  const { supported, on, busy, change } = useBookingAlerts();
  if (!supported) return null;
  const onChange = async (want) => {
    const problem = await change(want);
    if (problem) showToast(problem === 'blocked' ? t('Allow notifications in your browser to be alerted.') : t('Could not change alerts. Please try again.'));
  };
  return <Toggle label={busy ? t('Please wait…') : t('Booking alerts')} on={on} disabled={busy} onChange={onChange} />;
}

export function Appointments() {
  const { t, day } = useLang();
  const visit = useVisitTime();
  const { user } = useAuth();
  const { appointments, status, reload } = useAppointments();
  const isDoctor = user?.role === 'doctor';
  return (
    <>
      <Title>{t('Appointments')}</Title>
      {user && <AlertSwitch />}
      <div className="list">
        {appointments.map((a) => (
          <Row
            key={a.id} bold lead={a.asDoctor ? 'user' : 'calendar'} to={`/appointments/${encodeURIComponent(a.id)}`}
            label={a.asDoctor ? a.patient || t('Patient') : a.doctor || t('Doctor')}
            sub={[!a.asDoctor && a.forName, day(a.date, { day: 'numeric', month: 'short' }), visit.short(a.time, a.when), t(statusOf(a))].filter(Boolean).join(' · ')}
          />
        ))}
        {!appointments.length && status === 'loading' && <Loading>{t('Loading…')}</Loading>}
        {!appointments.length && status === 'ready' && <Empty>{user ? t('No appointments yet') : t('Sign in to see your appointments')}</Empty>}
        {status === 'error' && <Empty>{t('Could not load appointments')}</Empty>}
      </div>
      {status === 'error' && <><Button variant="secondary" icon="refresh" onClick={reload}>{t('Try again')}</Button><div className="sp12" /></>}
      {!user && !appointments.length && <><Button variant="secondary" to="/login?redirect=%2Fappointments">{t('Sign in')}</Button><div className="sp12" /></>}
      {!isDoctor && <Button to="/teleconsultation">{t('Find a doctor')}</Button>}
    </>
  );
}

/* What the doctor can say about a booking made with them, each asked once more before it is sent: none can be taken back. */
const DOCTOR_STEPS = {
  decline: { answer: 'cancel', title: 'Decline this booking?', note: 'The patient is told. It cannot be reopened.', button: 'Decline', done: 'Booking declined' },
  cancel: { answer: 'cancel', title: 'Cancel this visit?', note: 'The patient is told. It cannot be reopened.', button: 'Cancel visit', done: 'Visit cancelled' },
  complete: { answer: 'complete', title: 'Mark as completed?', note: 'It cannot be reopened.', button: 'Mark as completed', done: 'Visit completed' },
};

export function AppointmentDetail() {
  const { id } = useParams();
  const { t, serverText, day } = useLang();
  const visit = useVisitTime();
  const fee = useFee();
  const { user } = useAuth();
  const { change } = useCare();
  const { appointments, status, reload } = useAppointments();
  const showToast = useToast();
  const goBack = useGoBack('/appointments');
  const [asking, setAsking] = useState(''); // '', 'patient' (cancel their own booking) or one of DOCTOR_STEPS
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const a = appointments.find((x) => x.id === id);
  // A visit can be marked as over from its start. The page is often opened a little before, to join the call,
  // and is still open afterwards, so it looks at the clock again at that moment.
  const startsAt = a?.when ? a.when.getTime() : 0;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const wait = startsAt - Date.now();
    if (!startsAt || wait > DAY_MS || wait < -60_000) return undefined;
    const timer = setTimeout(() => setNow(Date.now()), Math.max(wait, 0) + 1000);
    return () => clearTimeout(timer);
  }, [startsAt]);
  if (!a) {
    return status === 'loading'
      ? <Loading>{t('Loading…')}</Loading>
      : <><Empty>{t('Appointment not found')}</Empty><Button to="/appointments">{t('Appointments')}</Button></>;
  }

  const cancel = async () => {
    setBusy(true);
    setError('');
    try {
      if (a.sample) change(cancelBooking, a.id);
      else await publicAPI.cancelConsultation(a.id);
      showToast(t('Appointment cancelled'));
      goBack();
    } catch (err) {
      setError(serverText(err.message));
      setBusy(false);
    }
  };

  /** The doctor's own answer. The page stays open and shows the new state: the video link after a yes. */
  const answer = async (what, done) => {
    setBusy(true);
    setError('');
    try {
      await publicAPI.answerConsultation(a.id, what);
      await reload();
      setAsking('');
      showToast(t(done));
    } catch (err) {
      setError(serverText(err.message));
      reload(); // somebody else may have answered it meanwhile
    } finally { setBusy(false); }
  };
  const openSheet = (which) => { setError(''); setAsking(which); };
  const step = DOCTOR_STEPS[asking];
  // A booking made with this doctor waits for their yes or no; an accepted one can be called off, and marked as over once it has begun.
  const theirs = a.asDoctor && !a.sample;
  const toAnswer = theirs && a.status === 'pending' && isUpcoming(a);
  const toClose = theirs && ['confirmed', 'in_progress'].includes(a.status);
  const started = startsAt <= now;
  // Called off, and not by the patient: the page says by whom, and the patient is shown the way to another time.
  const closedLine = a.status === 'cancelled' ? CLOSED[a.closedBy]?.[a.asDoctor ? 'doctor' : 'patient'] || '' : '';
  const again = a.status !== 'cancelled' || a.asDoctor || a.sample || !a.closedBy || a.closedBy === 'patient' ? null
    : a.closedBy === 'doctor_left' || !a.doctorId ? { to: '/teleconsultation', label: 'Find a doctor' }
      : { to: `/teleconsultation/${encodeURIComponent(a.doctorId)}`, label: 'Book another time' };

  return (
    <>
      <Title>{t('Appointment details')}</Title>
      <div className="sp12" />
      {a.asDoctor
        ? <Detail label={t('Patient')}>{a.patient || '—'}</Detail>
        : <Detail label={t('Doctor')}>{a.doctor || '—'}</Detail>}
      {a.asDoctor ? a.bookedBy && <Detail label={t('Booked by')}>{a.bookedBy}</Detail> : (a.forName || user?.name) && <Detail label={t('Patient')}>{a.forName || user.name}</Detail>}
      <Detail label={t('Date')}>{day(a.date, FULL_DAY)}</Detail>
      <Detail label={t('Time')}>{visit.short(a.time, a.when)}</Detail>
      {visit.away(a.when) && <Detail label={t('On this phone')}>{visit.onThisPhone(a.date, a.when)}</Detail>}
      <Detail label={t('Status')}>{t(statusOf(a))}</Detail>
      <Detail label={t('Type')}>{t('Video consultation')}</Detail>
      <Detail label={t('Fee')}>{fee(a.fee)}</Detail>
      {closedLine && <p className="smallnote">{t(closedLine)}</p>}
      {a.notes && <Section title={a.asDoctor ? t('Patient’s note') : t('Your note')}><p>{a.notes}</p></Section>}
      <div className="sp24" />
      {again && <Button to={again.to}>{t(again.label)}</Button>}
      {a.link ? (
        <>
          <Button icon="video" href={a.link} target="_blank" rel="noopener noreferrer">{t('Join video visit')}</Button>
          <p className="smallnote centertext">
            {a.asDoctor ? t('To start the call, tap Log-in there and use Google.') : t('The call starts when the doctor joins.')}
          </p>
        </>
      ) : a.status === 'pending' && !toAnswer && <p className="smallnote">{t('When the doctor confirms, the video link appears here.')}</p>}
      <div className="sp12" />
      {canCancel(a) && !a.asDoctor && !a.sample && a.doctorId && (
        <><Button variant="secondary" to={`/teleconsultation/${encodeURIComponent(a.doctorId)}/schedule?move=${encodeURIComponent(a.id)}`}>{t('Change time')}</Button><div className="sp12" /></>
      )}
      {canCancel(a) && !a.asDoctor && <Button variant="secondary" aria-haspopup="dialog" onClick={() => openSheet('patient')}>{a.sample ? t('Cancel demo booking') : t('Cancel booking')}</Button>}
      {toAnswer && (
        <>
          {!asking && <FormError>{error}</FormError>}
          <Button disabled={busy} onClick={() => answer('confirm', 'Visit accepted')}>{busy && !asking ? t('Please wait…') : t('Accept')}</Button>
          <div className="sp12" />
          <Button variant="secondary" disabled={busy} aria-haspopup="dialog" onClick={() => openSheet('decline')}>{t('Decline')}</Button>
        </>
      )}
      {toClose && (
        <>
          {started && <Button variant="secondary" aria-haspopup="dialog" onClick={() => openSheet('complete')}>{t('Mark as completed')}</Button>}
          {canCancel(a) && <Button variant="plainlink" aria-haspopup="dialog" onClick={() => openSheet('cancel')}>{t('Cancel visit')}</Button>}
        </>
      )}

      {asking === 'patient' && (
        <Sheet title={t('Cancel this booking?')} onClose={() => setAsking('')}>
          <FormError>{error}</FormError>
          <Button disabled={busy} onClick={cancel}>{t('Cancel booking')}</Button>
        </Sheet>
      )}
      {step && (
        <Sheet title={t(step.title)} onClose={() => setAsking('')}>
          <p className="smallnote lead">{t(step.note)}</p>
          <FormError>{error}</FormError>
          <Button disabled={busy} onClick={() => answer(step.answer, step.done)}>{busy ? t('Please wait…') : t(step.button)}</Button>
        </Sheet>
      )}
    </>
  );
}

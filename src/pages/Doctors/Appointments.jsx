/* The person's appointments, and one appointment's details. */
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useCare } from '../../care/CareContext';
import { cancelBooking } from '../../care/careStore.js';
import { useAuth } from '../../context/AuthContext';
import { canCancel } from '../../features/doctors/booking.js';
import { useBookingAlerts } from '../../features/doctors/useBookingAlerts.js';
import { useAppointments } from '../../features/doctors/useDoctors';
import { useLang } from '../../i18n/LanguageContext';
import { publicAPI } from '../../services/api';
import { Button, Detail, Empty, FormError, Loading, Row, Section, Title, Toggle } from '../../ui/kit';
import Sheet from '../../ui/Sheet';
import { useToast } from '../../ui/ToastContext';
import useGoBack from '../../ui/useGoBack.js';

const STATUS = {
  pending: 'Pending', confirmed: 'Confirmed', in_progress: 'In progress', completed: 'Completed', cancelled: 'Cancelled', declined: 'Declined',
};

const FULL_DAY = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };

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
  const { t, day, time } = useLang();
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
            sub={`${day(a.date, { day: 'numeric', month: 'short' })} · ${time(a.time)} · ${t(STATUS[a.status] || a.status)}`}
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

export function AppointmentDetail() {
  const { id } = useParams();
  const { t, day, time } = useLang();
  const { change } = useCare();
  const { appointments, status } = useAppointments();
  const showToast = useToast();
  const goBack = useGoBack('/appointments');
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const a = appointments.find((x) => x.id === id);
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
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <>
      <Title>{t('Appointment details')}</Title>
      <div className="sp12" />
      {a.asDoctor
        ? <Detail label={t('Patient')}>{a.patient || '—'}</Detail>
        : <Detail label={t('Doctor')}>{a.doctor || '—'}</Detail>}
      <Detail label={t('Date')}>{day(a.date, FULL_DAY)}</Detail>
      <Detail label={t('Time')}>{time(a.time)}</Detail>
      <Detail label={t('Status')}>{t(STATUS[a.status] || a.status)}</Detail>
      <Detail label={t('Type')}>{t('Video consultation')}</Detail>
      {a.notes && <Section title={a.asDoctor ? t('Patient’s note') : t('Your note')}><p>{a.notes}</p></Section>}
      <div className="sp24" />
      {a.link ? (
        <>
          <Button icon="video" href={a.link} target="_blank" rel="noopener noreferrer">{t('Join video visit')}</Button>
          <p className="smallnote centertext">
            {a.asDoctor ? t('To start the call, tap Log-in there and use Google.') : t('The call starts when the doctor joins.')}
          </p>
        </>
      ) : a.status === 'pending' && <Detail label={t('Join')}>{t('Link pending')}</Detail>}
      <div className="sp12" />
      {canCancel(a) && !a.asDoctor && <Button variant="secondary" onClick={() => setAsking(true)}>{a.sample ? t('Cancel demo booking') : t('Cancel booking')}</Button>}

      {asking && (
        <Sheet title={t('Cancel this booking?')} onClose={() => setAsking(false)}>
          <FormError>{error}</FormError>
          <Button disabled={busy} onClick={cancel}>{t('Cancel booking')}</Button>
        </Sheet>
      )}
    </>
  );
}

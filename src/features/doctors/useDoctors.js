import { useCallback, useEffect, useState } from 'react';
import { SAMPLE_DATA, useCare } from '../../care/CareContext';
import { isoDay, rememberAppointments } from '../../care/careStore.js';
import { useAuth } from '../../context/AuthContext';
import { publicAPI } from '../../services/api';
import useRefresh from '../../ui/useRefresh.js';
import { parseServerDate } from '../../utils/format';
import { isUpcoming, joinLink, sortAppointments } from './booking.js';

/** Shown only with sample data on, and only while the clinic has added no doctors. Bookings stay on this device. */
const SAMPLE_DOCTORS = [
  { id: 'sample-a', name: 'Sample doctor A', specialization: 'General medicine', consultation_fee: 150, sample: true },
  { id: 'sample-b', name: 'Sample doctor B', specialization: 'General medicine', consultation_fee: 150, sample: true },
  { id: 'sample-c', name: 'Sample doctor C', specialization: 'Family medicine', consultation_fee: 150, sample: true },
];

let known = null; // the last list, so moving between a doctor's screens does not flash a loader

/** { doctors, status: 'loading' | 'ready' | 'error', retry } */
export function useDoctors() {
  const [state, setState] = useState(() => (known ? { doctors: known, status: 'ready' } : { doctors: [], status: 'loading' }));

  const load = useCallback(() => {
    const ready = (doctors) => { known = doctors; setState({ doctors, status: 'ready' }); };
    return publicAPI.getDoctors()
      .then((data) => ready(data.doctors?.length || !SAMPLE_DATA ? data.doctors || [] : SAMPLE_DOCTORS))
      .catch(() => {
        if (SAMPLE_DATA) ready(SAMPLE_DOCTORS);
        else if (!known) setState({ doctors: [], status: 'error' });
      });
  }, []);
  useEffect(() => { load(); }, [load]);

  const retry = () => { setState({ doctors: [], status: 'loading' }); load(); };
  return { ...state, retry };
}

const clock = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
/** `when` for comparing, `date` and `time` for showing. */
const at = (when) => ({ when, date: when ? isoDay(when) : '', time: when ? clock(when) : '' });

/** `asDoctor`: a patient booked it with the signed-in doctor. */
const fromServer = (c) => ({
  id: c.id, doctor: c.doctor_name || '', asDoctor: Boolean(c.as_doctor), patient: c.patient_name || '',
  status: c.status, notes: c.notes || '', link: joinLink(c.meeting_link), sample: false,
  ...at(parseServerDate(c.scheduled_at)),
});
const fromBooking = (b) => ({
  id: b.id, doctor: b.doctor_name, status: b.status, notes: b.notes, link: '', sample: true, ...at(new Date(`${b.date}T${b.time}:00`)),
});

const REFRESH_MS = 30_000; // so a confirmation shows up while someone waits for it

/** Appointments from the account plus any sample bookings on this device. `refreshMs`: how often the account is asked again. */
export function useAppointments(refreshMs = REFRESH_MS) {
  const { user } = useAuth();
  const { care, change } = useCare();
  const userId = user?.id;
  const [server, setServer] = useState({ userId: null, items: [], status: 'loading' });

  const load = useCallback(() => {
    if (!userId) return Promise.resolve();
    return publicAPI.getMyConsultations()
      .then((data) => {
        const items = (data.consultations || []).map(fromServer);
        setServer({ userId, items, status: 'ready' });
        change(rememberAppointments, items.filter((a) => a.when && isUpcoming(a))
          .map((a) => ({ id: a.id, date: a.date, time: a.time, name: a.asDoctor ? a.patient : a.doctor })));
      })
      .catch(() => setServer((s) => (s.userId === userId && s.status === 'ready' ? s : { userId, items: [], status: 'error' })));
  }, [userId, change]);
  useEffect(() => { load(); }, [load]);
  useRefresh(load, refreshMs);

  // Never show one account's appointments to another.
  const mine = server.userId === userId ? server : { items: [], status: 'loading' };
  const status = userId ? mine.status : 'ready';
  return { appointments: sortAppointments([...care.bookings.map(fromBooking), ...(userId ? mine.items : [])]), status, reload: load };
}

const WAITING_MS = 60_000;

/** For a doctor: how many bookings wait for their own answer. Always 0 for anyone else, who is not asked about either. */
export function useWaitingVisits() {
  const { user } = useAuth();
  const userId = ['doctor', 'admin'].includes(user?.role) ? user.id : null;
  const [waiting, setWaiting] = useState({ userId: null, count: 0 });

  const load = useCallback(() => {
    if (!userId) return;
    publicAPI.getMyConsultations()
      .then((data) => {
        const mine = (data.consultations || []).map(fromServer).filter((a) => a.asDoctor && a.status === 'pending' && isUpcoming(a));
        setWaiting({ userId, count: mine.length });
      })
      .catch(() => { /* the last number stays until the next try */ });
  }, [userId]);
  useEffect(() => { load(); }, [load]);
  useRefresh(load, WAITING_MS);

  return userId && waiting.userId === userId ? waiting.count : 0;
}

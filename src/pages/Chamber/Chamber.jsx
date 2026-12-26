/* =============================================
   VEDA - Chamber workspace (demo)
   A doctor's follow-up register. It has no server yet: everything here lives
   on this device, and the texts say so.
   ============================================= */
import { useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useCare } from '../../care/CareContext';
import * as store from '../../care/careStore.js';
import { useLang } from '../../i18n/LanguageContext';
import { downloadText } from '../../utils/download.js';
import {
  Button, Detail, Empty, Field, FollowRow, FormError, IconButton, PersonTop, Row, SearchBar, Title,
} from '../../ui/kit';
import { useToast } from '../../ui/ToastContext';
import useGoBack from '../../ui/useGoBack.js';

const followPath = (id) => `/chamber/follow-ups/${id}`;
const newFollowPath = (patient) => `/chamber/follow-ups/new${patient ? `?patient=${patient}` : ''}`;
const duePath = (filter) => `/chamber/follow-ups?show=${encodeURIComponent(filter)}`;

function StaffFollows({ follows, empty }) {
  const { t } = useLang();
  const { care } = useCare();
  return (
    <div className="list">
      {follows.map((f) => <FollowRow key={f.id} staff follow={f} title={store.patientName(care, f.patient) || t('Sample patient')} to={followPath(f.id)} />)}
      {!follows.length && <Empty>{empty}</Empty>}
    </div>
  );
}

const AddFollow = ({ patient }) => {
  const { t } = useLang();
  return <IconButton name="plus" className="green" label={t('Schedule follow-up')} to={newFollowPath(patient)} />;
};

/* ---------- today ---------- */
export function ChamberToday() {
  const { t, num, day } = useLang();
  const { care } = useCare();
  const s = store.chamberSummary(care);
  const metric = (count, label, to) => <Button variant="" to={to}><strong>{num(count)}</strong><span>{t(label)}</span></Button>;
  return (
    <>
      <div className="inlinebar chamber-title">
        <Title>{t('Today')}</Title>
        <span className="mini">{day(store.isoDay(), { day: 'numeric', month: 'short' })}</span>
      </div>
      <div className="metric-grid">
        {metric(s.dueToday.length, 'Due today', duePath('Due today'))}
        {metric(s.overdue.length, 'Overdue', duePath('Overdue'))}
        {metric(s.pending.length, 'Requests', '/chamber/requests')}
      </div>
      <div className="inlinebar section-top"><h2 className="minor-title">{t('Follow-up schedule')}</h2><AddFollow /></div>
      <StaffFollows follows={[...s.dueToday, ...s.overdue]} empty={t('No follow-ups due')} />
      <Row lead="calendar" label={t('View all follow-ups')} to={duePath('All')} />
      <Row lead="inbox" label={t('Appointment requests')} sub={t('{n} pending', { n: s.pending.length })} to="/chamber/requests" />
      <Row lead="file" label={t('Reports')} to="/chamber/reports" />
    </>
  );
}

export function ChamberRequests() {
  const { t, day, time } = useLang();
  const { care, change } = useCare();
  return (
    <>
      <Title>{t('Appointment requests')}</Title>
      <div className="list">
        {care.inbox.map((r) => (
          <section className="request-row" key={r.id}>
            <div className="inlinebar"><strong>{r.name}</strong><span className="plain-status">{t(r.status)}</span></div>
            <p className="sub">{day(r.date)} · {time(r.time)}</p>
            {r.status === 'Pending' && (
              <div className="inline-actions">
                <Button variant="secondary" onClick={() => change(store.answerRequest, { id: r.id, status: 'Confirmed' })}>{t('Accept')}</Button>
                <Button variant="text-button" onClick={() => change(store.answerRequest, { id: r.id, status: 'Declined' })}>{t('Decline')}</Button>
              </div>
            )}
          </section>
        ))}
        {!care.inbox.length && <Empty>{t('No requests')}</Empty>}
      </div>
    </>
  );
}

export function ChamberReports() {
  const { t, num } = useLang();
  const { care } = useCare();
  const showToast = useToast();
  const s = store.chamberSummary(care);
  const metric = (count, label) => <div><strong>{num(count)}</strong><span>{t(label)}</span></div>;
  const exportCsv = () => {
    downloadText('veda-follow-ups.csv', store.chamberCsv(care), 'text/csv');
    showToast(t('Sample report exported'));
  };
  return (
    <>
      <Title>{t('Reports')}</Title>
      <div className="metric-grid report-metrics">
        {metric(care.patients.length, 'Patients')}
        {metric(s.completed, 'Completed')}
        {metric(s.dueToday.length + s.overdue.length, 'Due / overdue')}
      </div>
      <div className="sp12" />
      <Detail label={t('Follow-up records')}>{num(care.follows.length)}</Detail>
      <Detail label={t('Confirmed requests')}>{num(s.confirmed)}</Detail>
      <div className="sp18" />
      <Button icon="download" onClick={exportCsv}>{t('Export CSV')}</Button>
      <p className="smallnote">{t('Sample administrative report.')}</p>
    </>
  );
}

/* ---------- patients ---------- */
export function ChamberPatients() {
  const { t } = useLang();
  const { care } = useCare();
  const [query, setQuery] = useState('');
  const typed = query.trim().toLowerCase();
  const visible = care.patients.filter((p) => !typed || `${p.name} ${p.id}`.toLowerCase().includes(typed));
  return (
    <>
      <h1 className="sr-only">{t('Patients')}</h1>
      <div className="searchrow">
        <SearchBar label={t('Search patients')} value={query} onChange={setQuery} />
        <IconButton name="plus" className="green" label={t('Add patient')} to="/chamber/patients/new" />
      </div>
      <div className="list">
        {visible.map((p) => <Row key={p.id} bold lead="user" label={p.name} sub={`${p.id} · ${p.consent ? t('Linked') : t('Not linked')}`} to={`/chamber/patients/${p.id}`} />)}
        {!visible.length && <Empty>{care.patients.length ? t('No matching patients') : t('No patients yet')}</Empty>}
      </div>
    </>
  );
}

export function ChamberPatient() {
  const { id } = useParams();
  const { t } = useLang();
  const { care } = useCare();
  const p = care.patients.find((x) => x.id === id);
  if (!p) return <Navigate to="/chamber/patients" replace />;
  const follows = store.followsFor(care).filter((f) => f.patient === p.id);
  return (
    <>
      <PersonTop heading large name={p.name} sub={p.id} />
      <Row lead="users" label={t('Patient access')} sub={p.consent ? t('Consent recorded') : t('Consent pending')} to={`/chamber/patients/${p.id}/consent`} />
      <Button to={newFollowPath(p.id)}>{t('Schedule follow-up')}</Button>
      <h2 className="minor-title section-top">{t('Follow-ups')}</h2>
      <StaffFollows follows={follows} empty={t('No follow-ups recorded')} />
    </>
  );
}

export function ChamberAddPatient() {
  const { t } = useLang();
  const { care, change } = useCare();
  const navigate = useNavigate();
  const showToast = useToast();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const save = (e) => {
    e.preventDefault();
    if (!name.trim()) { setError(t('Enter a sample name')); return; }
    const id = store.nextPatientId(care);
    change(store.addPatient, { id, name: name.trim() });
    navigate(`/chamber/patients/${id}`, { replace: true });
    showToast(t('Sample patient added'));
  };
  return (
    <form onSubmit={save}>
      <Title>{t('Add patient')}</Title>
      <Field label={t('Sample name')} value={name} maxLength={80} placeholder={t('Patient D')} onChange={(e) => setName(e.target.value)} />
      <p className="smallnote">{t('A new profile starts without patient access. Use fictional names only.')}</p>
      <FormError>{error}</FormError>
      <Button type="submit">{t('Add patient')}</Button>
    </form>
  );
}

export function ChamberConsent() {
  const { id } = useParams();
  const { t } = useLang();
  const { care, change } = useCare();
  const p = care.patients.find((x) => x.id === id);
  if (!p) return <Navigate to="/chamber/patients" replace />;
  const ask = () => change(store.changeConsent, p.id);
  return (
    <>
      <Title>{t('Patient consent')}</Title>
      <Detail label={t('Patient')}>{p.name}</Detail>
      <Detail label={t('Access')}>{p.consent ? t('Recorded') : t('Pending')}</Detail>
      <Detail label={t('Scope')}>{t('Appointment and follow-up dates')}</Detail>
      <p className="section-copy">{t('Patient approval is required before a schedule is shared in their app.')}</p>
      <div className="sp18" />
      {p.consent && <Button variant="secondary" onClick={ask}>{t('Stop sharing')}</Button>}
      {!p.consent && p.requested && <p className="mini">{t('Consent request pending')}</p>}
      {!p.consent && !p.requested && <Button onClick={ask}>{t('Request consent')}</Button>}
      <p className="smallnote">{t('Demo only. Access requires patient approval.')}</p>
    </>
  );
}

/* ---------- schedule ---------- */
export function ChamberSchedule() {
  const { t } = useLang();
  const { care } = useCare();
  return (
    <>
      <div className="inlinebar"><Title>{t('Schedule')}</Title><AddFollow /></div>
      <StaffFollows follows={store.chamberSummary(care).upcoming} empty={t('No scheduled visits')} />
      <Row lead="calendar" label={t('Follow-up register')} to={duePath('All')} />
      <Row lead="inbox" label={t('Appointment requests')} to="/chamber/requests" />
    </>
  );
}

export function ChamberDue() {
  const { t } = useLang();
  const { care } = useCare();
  const [params, setParams] = useSearchParams();
  const show = store.DUE_FILTERS.includes(params.get('show')) ? params.get('show') : 'All';
  return (
    <>
      <div className="inlinebar"><Title>{t('Follow-ups')}</Title><AddFollow /></div>
      <div className="filter-tabs all-in-sight" role="group" aria-label={t('Follow-up filter')}>
        {store.DUE_FILTERS.map((f) => (
          <button key={f} type="button" className={f === show ? 'active' : undefined} aria-pressed={f === show} onClick={() => setParams({ show: f }, { replace: true })}>{t(f)}</button>
        ))}
      </div>
      <StaffFollows follows={store.followsFor(care, show)} empty={t('No matching follow-ups')} />
    </>
  );
}

function FollowForm({ follow, patient }) {
  const { t } = useLang();
  const { care, change } = useCare();
  const showToast = useToast();
  const goBack = useGoBack('/chamber/follow-ups');
  const [form, setForm] = useState({
    patient: follow?.patient || patient || care.patients[0]?.id || '',
    date: follow?.date || store.addDays(store.isoDay(), 2),
    time: follow?.time || '10:00',
    note: follow ? follow.note : t('Bring the previous visit summary.'),
    status: follow?.status || 'Scheduled',
  });
  const [error, setError] = useState('');
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = (e) => {
    e.preventDefault();
    if (!form.patient || !form.date || !form.time) { setError(t('Choose a patient, date and time')); return; }
    change(store.saveFollow, { ...form, note: form.note.trim(), id: follow?.id || store.newId('F') });
    goBack();
    showToast(t('Follow-up saved'));
  };

  return (
    <form onSubmit={save}>
      <Title>{follow ? t('Follow-up details') : t('Schedule follow-up')}</Title>
      <Field as="select" className="plain-label" label={t('Patient')} value={form.patient} onChange={set('patient')}>
        {care.patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </Field>
      <Field label={t('Date')} type="date" value={form.date} onChange={set('date')} />
      <Field label={t('Time')} type="time" value={form.time} onChange={set('time')} />
      <Field as="textarea" label={t('Visit note (optional)')} value={form.note} maxLength={500} onChange={set('note')} />
      {follow && (
        <Field as="select" className="plain-label" label={t('Status')} value={form.status} onChange={set('status')}>
          {store.FOLLOW_STATUSES.map((s) => <option key={s} value={s}>{t(s)}</option>)}
        </Field>
      )}
      <FormError>{error}</FormError>
      <Button type="submit">{t('Save')}</Button>
      <p className="smallnote">{t('Schedule set by the treating clinician.')}</p>
    </form>
  );
}

/** /chamber/follow-ups/new?patient=… or /chamber/follow-ups/:id */
export function ChamberEditFollow() {
  const { id } = useParams();
  const { t } = useLang();
  const { care } = useCare();
  const [params] = useSearchParams();
  const follow = care.follows.find((f) => f.id === id);
  if (!follow && id !== 'new') return <Navigate to="/chamber/follow-ups" replace />;
  if (!care.patients.length) {
    return <><Title>{t('Schedule follow-up')}</Title><Empty>{t('Add a patient first')}</Empty><Button to="/chamber/patients/new">{t('Add patient')}</Button></>;
  }
  return <FollowForm key={id} follow={follow} patient={params.get('patient')} />;
}

/* ---------- settings ---------- */
export function ChamberSettings() {
  const { t } = useLang();
  const { care, change } = useCare();
  const showToast = useToast();
  // A chamber nobody has named yet is called "My chamber", in the person's language; it only becomes a name of its
  // own when something else is typed.
  const unnamed = care.sample ? store.SAMPLE_CLINIC_NAME : store.DEFAULT_CLINIC_NAME;
  const [name, setName] = useState(t(care.clinic.name));
  const [hours, setHours] = useState(care.clinic.hours);
  const save = (e) => {
    e.preventDefault();
    const typed = name.trim();
    const next = !typed || typed === t(unnamed) ? unnamed : typed;
    setName(t(next));
    change(store.saveClinic, { name: next, hours: hours.trim() });
    showToast(t('Chamber saved'));
  };
  return (
    <form onSubmit={save}>
      <PersonTop heading large icon="doctor" name={t(care.clinic.name)} sub={t(care.clinic.role)} />
      <Field label={t('Chamber name')} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
      <Field label={t('Visiting hours')} value={hours} maxLength={80} placeholder="Sat–Thu · 9 AM–5 PM" onChange={(e) => setHours(e.target.value)} />
      <Button type="submit">{t('Save')}</Button>
      <div className="list">
        <Row lead="file" label={t('Subscription')} sub={t(care.clinic.plan)} to="/chamber/plans" />
        <Row lead="home" label={t('Patient app')} to="/" />
      </div>
    </form>
  );
}

export function ChamberPlans() {
  const { t, num } = useLang();
  const { care, change } = useCare();
  const showToast = useToast();
  return (
    <>
      <Title>{t('Subscription')}</Title>
      {store.PLANS.map((p) => {
        const selected = care.clinic.plan === p.id;
        return (
          <div className="plan-choice" key={p.id}>
            <div className="inlinebar"><h2>{t(p.id)}</h2><span className="plain-status">{selected && t('Selected')}</span></div>
            <div className="plan-price">৳{num(p.price)} <small>{t('/ month')}</small></div>
            <p>{t(p.desc)}</p>
            <Button variant={selected ? 'secondary' : 'primary'} onClick={() => { change(store.saveClinic, { plan: p.id }); showToast(t('Demo plan selected')); }}>
              {selected ? t('Selected') : p.id === 'Solo' ? t('Select Solo') : t('Select Clinic')}
            </Button>
          </div>
        );
      })}
      <p className="smallnote">{t('Proposed pilot pricing. No payment is collected.')}</p>
    </>
  );
}

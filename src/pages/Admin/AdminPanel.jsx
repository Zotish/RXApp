import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { LayoutDashboard, Stethoscope, UserCog, ShieldPlus, Users, Calendar, Plus, X, Edit, Eye, EyeOff, FileText, KeyRound, Video, Copy, Check } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { firstAidGuides } from '../../data/firstAidGuides.js';
import { conditionDatabase } from '../../data/medicalData';
import { ownDoctors } from '../../features/conditions/doctorFor.js';
import { joinLink } from '../../features/doctors/booking.js';
import { DOCTOR_TYPES, doctorTypeName, isDoctorType, kindOfDoctor } from '../../features/doctors/doctorTypes.js';
import { WEEK, parseDays, parseHours } from '../../features/doctors/schedule.js';
import { useBookingAlerts } from '../../features/doctors/useBookingAlerts.js';
import usePendingBookings from '../../features/doctors/usePendingBookings.js';
import { adminAPI } from '../../services/api';
import { formatDate, formatDateTime } from '../../utils/format';
import './Admin.css';

/* `one` names a single entry, for "Add doctor" and "Edit doctor". */
const SECTIONS = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18}/> },
  { id: 'conditions', label: 'Conditions', one: 'condition', icon: <Stethoscope size={18}/> },
  { id: 'doctors', label: 'Doctors', one: 'doctor', icon: <UserCog size={18}/> },
  { id: 'users', label: 'Users', icon: <Users size={18}/> },
  { id: 'consultations', label: 'Consultations', icon: <Calendar size={18}/> },
  { id: 'firstaid', label: 'First Aid', one: 'first-aid guide', icon: <ShieldPlus size={18}/> },
  { id: 'analytics', label: 'Analytics', icon: <FileText size={18}/> },
];

const DAY_NAMES = { sat: 'Sat', sun: 'Sun', mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri' };
const CLOSED = ['completed', 'cancelled']; // a booking in one of these states cannot be changed any more
/* Who or what called a booking off (features/doctors/booking.js CLOSED_BY), as the admin reads it under "cancelled". */
const CALLED_OFF = {
  patient: 'by the patient', doctor_declined: 'declined by the doctor', doctor: 'by the doctor', clinic: 'by the clinic',
  unanswered: 'not answered in time', doctor_left: 'the doctor is no longer on Veda',
};
const OWN_GUIDES = firstAidGuides.map((g) => g.title).join(', ');
/** Why a hidden doctor cannot be shown again as they are: nobody could sign in to answer a booking. Empty when they can. */
const noAccount = (doctor) => (!doctor.user_id || !doctor.account_role ? 'Their account was deleted. Add them again as a new doctor.'
  : doctor.account_role === 'user' ? 'Their account is an ordinary user’s again. Make them a doctor under Users to list them.' : '');
const lines = (text) => String(text || '').split('\n').map((line) => line.trim()).filter(Boolean);
/* Veda's own conditions, for the table of which doctor each one points to. */
const OWN_CONDITIONS = conditionDatabase.filter((c) => c.familyPrimary).map((c) => ({ name: c.name, ...ownDoctors(c.family) }));
const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
const kindNames = (ids) => ids.map((id) => doctorTypeName(id, 'en')).join(', or ');
/** A doctor's own request to join that no admin has accepted: it waits, or it was turned down and may be sent again. */
const isRequest = (doctor) => doctor.approval === 'pending' || doctor.approval === 'rejected';
const hour = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(2026, 0, 1, h, m).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};

/** "Sat–Thu · 6:00 PM – 9:00 PM", or what patients are offered while nothing is set. */
function sits(doctor) {
  const days = parseDays(doctor.available_days);
  const hours = parseHours(doctor.available_hours);
  const inARow = days && days.length > 2 && WEEK.indexOf(days.at(-1)) - WEEK.indexOf(days[0]) === days.length - 1;
  const when = !days || days.length === WEEK.length ? 'Every day'
    : inARow ? `${DAY_NAMES[days[0]]}–${DAY_NAMES[days.at(-1)]}` : days.map((d) => DAY_NAMES[d]).join(', ');
  return `${when} · ${hours ? `${hour(hours.from)} – ${hour(hours.to)}` : 'usual times'}`;
}

/** A notice on this phone or computer for each new booking, even while Veda is closed. */
function AlertSwitch({ onProblem }) {
  const { supported, on, busy, change } = useBookingAlerts();
  const onChange = async (e) => {
    const problem = await change(e.target.checked);
    onProblem(problem === 'blocked' ? 'Notifications are blocked. Allow them for this site in your browser settings, then try again.'
      : problem ? 'Alerts could not be changed. Please try again.' : '');
  };
  return (
    <label className="admin-alerts">
      <input type="checkbox" checked={on} disabled={busy || !supported} onChange={onChange} />
      {!supported ? 'This browser cannot show booking alerts' : busy ? 'Please wait…' : 'Alert me about new bookings'}
    </label>
  );
}

/** The video link: to open, or to send to someone. */
function VideoLink({ link }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { window.prompt('Copy this link:', link); }
  };
  return (
    <div className="admin-actions admin-video">
      <a className="admin-btn-sm" href={link} target="_blank" rel="noopener noreferrer"><Video size={13}/>Open video</a>
      <button className="admin-btn-sm" onClick={copy}>{copied ? <Check size={13}/> : <Copy size={13}/>}{copied ? 'Copied' : 'Copy link'}</button>
    </div>
  );
}

/** Shown to patients, or hidden from them. Hiding keeps the entry and everything booked with it. */
function ShownSwitch({ shown, onChange }) {
  return (
    <button className="admin-btn-sm" onClick={onChange} title={shown ? 'Hide from the app' : 'Show in the app'}>
      {shown ? <EyeOff size={13}/> : <Eye size={13}/>}{shown ? 'Hide' : 'Show'}
    </button>
  );
}

/* The column whose buttons speak for themselves: on a phone it gets no name above it. */
const BUTTON_COLUMNS = ['Actions', 'Answer'];

/**
 * On a phone a table is shown as one card for each row (Admin.css), and a cell then needs the name of its column
 * above it. The names are copied from the table's own head after each drawing, so a table is still written once,
 * as a table.
 */
function useColumnNames(ref) {
  useEffect(() => {
    ref.current?.querySelectorAll('.admin-table').forEach((table) => {
      const names = [...table.querySelectorAll('thead th')].map((th) => th.textContent.trim());
      table.querySelectorAll('tbody tr').forEach((row) => [...row.children].forEach((cell, i) => {
        const name = BUTTON_COLUMNS.includes(names[i]) ? '' : names[i] || '';
        if (cell.dataset.label !== name) cell.dataset.label = name;
      }));
    });
  });
}

export default function AdminPanel() {
  const { user, loading: authLoading } = useAuth();
  const main = useRef(null);
  useColumnNames(main);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [section, setSection] = useState(() => SECTIONS.find(s => s.id === params.get('section'))?.id || 'dashboard');
  const [stats, setStats] = useState(null);
  const [data, setData] = useState([]);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [error, setError] = useState('');
  const [pageError, setPageError] = useState('');
  const [pageNote, setPageNote] = useState('');
  const [saving, setSaving] = useState(false);
  const { count: waiting, doctorRequests, refresh: countWaiting } = usePendingBookings();
  const newBookings = section === 'consultations' ? waiting : 0;

  const loadSection = useCallback(async () => {
    setPageError('');
    try {
      if (section === 'dashboard') {
        const d = await adminAPI.getDashboard(); setStats(d);
      } else if (section === 'conditions') {
        const d = await adminAPI.getConditions(); setData(d.conditions || []);
      } else if (section === 'doctors') {
        const d = await adminAPI.getDoctors(); setData(d.doctors || []);
      } else if (section === 'users') {
        const d = await adminAPI.getUsers(); setData(d.users || []);
      } else if (section === 'consultations') {
        const d = await adminAPI.getConsultations(); setData(d.consultations || []);
      } else if (section === 'firstaid') {
        const d = await adminAPI.getFirstAid(); setData(d.guides || []);
      } else if (section === 'analytics') {
        const d = await adminAPI.getAnalytics(30); setData(d);
      }
    } catch (err) { setPageError(err.message); }
  }, [section]);

  useEffect(() => {
    if (authLoading) return;
    if (!user || user.role !== 'admin') { navigate('/login'); return; }
    const timer = setTimeout(() => loadSection(), 0);
    return () => clearTimeout(timer);
  }, [user, authLoading, navigate, loadSection, newBookings]); // a new booking also refreshes the open list

  const openSection = (id) => { setSection(id); setData([]); setPageNote(''); };
  // On a phone the menu is one line that scrolls sideways: the section that is open is kept in sight.
  useEffect(() => { document.getElementById(`admin-nav-${section}`)?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, [section]);
  const openAdd = () => { setForm({}); setModal('form'); setError(''); };
  const closeModal = () => setModal(null);
  const fail = (err) => setPageError(err.message);

  const handleSave = async () => {
    setSaving(true);
    try {
      setError('');
      if (section === 'conditions') {
        const payload = {
          name: form.name, name_bn: form.name_bn || '', description: form.description || '', description_bn: form.description_bn || '',
          primary_care: lines(form.primary_care_text), primary_care_bn: lines(form.primary_care_bn_text),
          when_to_see_doctor: lines(form.when_to_see_doctor_text), when_to_see_doctor_bn: lines(form.when_to_see_doctor_bn_text),
          match_symptoms: String(form.match_symptoms_text || '').split(',').map(s => s.trim()).filter(Boolean),
          doctor_type: form.doctor_type || '', doctor_type_child: form.doctor_type_child || '',
        };
        if (form._editing) await adminAPI.updateCondition(form.id, payload);
        else await adminAPI.createCondition(payload);
      } else if (section === 'doctors') {
        const { hours_from: from, hours_to: to } = form;
        const payload = {
          name: form.name, email: form.email, specialization: form.specialization || '', qualification: form.qualification || '',
          experience_years: form.experience_years ?? '', consultation_fee: form.consultation_fee ?? '', bio: form.bio || '',
          available_days: form.available_days || '', available_hours: from || to ? `${from || ''}-${to || ''}` : '',
          doctor_type: form.doctor_type || '', bmdc_number: form.bmdc_number || '',
        };
        if (form._editing) await adminAPI.updateDoctor(form.id, payload);
        else await adminAPI.createDoctor({ ...payload, password: form.password });
      } else if (section === 'firstaid') {
        const payload = { title: form.title, title_bn: form.title_bn || '', urgency: form.urgency || 'moderate', steps: lines(form.steps_text), steps_bn: lines(form.steps_bn_text) };
        if (form._editing) await adminAPI.updateFirstAid(form.id, payload);
        else await adminAPI.createFirstAid(payload);
      }
      closeModal(); setForm({}); loadSection();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  };

  const openEdit = (item) => {
    const f = { ...item, _editing: true };
    if (section === 'conditions') {
      f.primary_care_text = (item.primary_care||[]).join('\n');
      f.primary_care_bn_text = (item.primary_care_bn||[]).join('\n');
      f.when_to_see_doctor_text = (item.when_to_see_doctor||[]).join('\n');
      f.when_to_see_doctor_bn_text = (item.when_to_see_doctor_bn||[]).join('\n');
      f.match_symptoms_text = (item.match_symptoms||[]).join(', ');
    }
    if (section === 'doctors') {
      const hours = parseHours(item.available_hours);
      f.available_days = (parseDays(item.available_days) || []).join(',');
      f.hours_from = hours?.from || '';
      f.hours_to = hours?.to || '';
    }
    if (section === 'firstaid') { f.steps_text = (item.steps||[]).join('\n'); f.steps_bn_text = (item.steps_bn||[]).join('\n'); }
    setForm(f); setModal('form'); setError('');
  };

  /** Hides an entry from the app or brings it back. Nothing is deleted. */
  const toggleShown = async (item, what) => {
    if (item.is_active && !window.confirm(`Hide this ${what} from the app? Nothing is deleted, and you can show it again.`)) return;
    const update = { conditions: adminAPI.updateCondition, doctors: adminAPI.updateDoctor, firstaid: adminAPI.updateFirstAid }[section];
    try { await update(item.id, { is_active: !item.is_active }); loadSection(); } catch (err) { fail(err); }
  };

  /** Answers a doctor's request to join. A "no" goes through the small form that asks for the reason. */
  const decide = async (doctor, decision, note = '') => {
    if (decision === 'approve' && !window.confirm(`List ${doctor.name} as a doctor? Check the BMDC registration number first.`)) return false;
    try {
      await adminAPI.decideDoctor(doctor.id, decision, note);
      setPageNote(decision === 'approve'
        ? `${doctor.name} is now listed as a doctor and signs in with the same account as before.`
        : `${doctor.name} sees that the request was not approved${note ? ', with your reason' : ''}, and can send it again.`);
      loadSection(); countWaiting();
      return true;
    } catch (err) { fail(err); return false; }
  };
  const saveRejection = async () => {
    setSaving(true);
    if (await decide(form, 'reject', form.note || '')) { closeModal(); setForm({}); }
    setSaving(false);
  };

  const changeStatus = async (c, status) => {
    const sure = { cancelled: 'Cancel this booking? The patient is told, and it cannot be reopened.', completed: 'Mark this visit as completed? It cannot be reopened.' }[status];
    if (sure && !window.confirm(sure)) return;
    try { await adminAPI.updateConsultationStatus(c.id, status); loadSection(); countWaiting(); } catch (err) { fail(err); }
  };

  const savePassword = async () => {
    setSaving(true);
    try {
      setError('');
      await adminAPI.resetUserPassword(form.id, form.password || '');
      setPageNote(`New password saved for ${form.name || form.email}. Tell them yourself; Veda does not send it.`);
      closeModal(); setForm({});
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  };

  const set = (key) => (e) => setForm(p => ({ ...p, [key]: e.target.value }));
  const F = (key, label, type='text', full=false) => (
    <div className={`admin-field ${full?'admin-form-full':''}`} key={key}>
      <label htmlFor={`admin-${key}`}>{label}</label>
      {type === 'textarea' ? (
        <textarea id={`admin-${key}`} value={form[key]||''} onChange={set(key)} rows={4}/>
      ) : type === 'select-kind' ? (
        <select id={`admin-${key}`} value={form[key]||''} onChange={set(key)}>
          <option value="">Not chosen</option>
          {DOCTOR_TYPES.map((k) => <option key={k.id} value={k.id}>{k.en}</option>)}
        </select>
      ) : type === 'select-urgency' ? (
        <select id={`admin-${key}`} value={form[key]||'moderate'} onChange={set(key)}>
          <option value="low">Low</option><option value="moderate">Moderate</option><option value="high">High</option><option value="critical">Critical</option>
        </select>
      ) : (
        <input id={`admin-${key}`} type={type} value={form[key]??''} onChange={set(key)} step={type === 'time' ? 1800 : undefined}/>
      )}
    </div>
  );
  const chosenDays = parseDays(form.available_days) || [];
  const toggleDay = (day) => setForm(p => ({ ...p, available_days: WEEK.filter(d => (d === day ? !chosenDays.includes(d) : chosenDays.includes(d))).join(',') }));

  if (authLoading) {
    return <div className="admin-page"><div className="loader-spinner" aria-label="Loading admin panel" /></div>;
  }
  if (!user || user.role !== 'admin') return null;

  const modalTitle = `${form._editing ? 'Edit' : 'Add'} ${SECTIONS.find(x => x.id === section)?.one || ''}`;

  return (
    <div className="admin-page" id="admin-page">
      <header className="admin-top">
        <Link className="admin-brand" to="/">Veda</Link>
        <Link className="btn btn-secondary" to="/profile">Back to app</Link>
      </header>
      <aside className="admin-sidebar">
        <div className="admin-sidebar-title">Admin Panel</div>
        {SECTIONS.map(s => (
          <button key={s.id} className={`admin-nav-item ${section===s.id?'active':''}`} onClick={()=>openSection(s.id)} id={`admin-nav-${s.id}`}>
            {s.icon} {s.label}
            {s.id === 'consultations' && waiting > 0 && <span className="admin-count" aria-label={`${waiting} waiting`}>{waiting}</span>}
            {s.id === 'doctors' && doctorRequests > 0 && <span className="admin-count" aria-label={`${doctorRequests} asking to join`}>{doctorRequests}</span>}
          </button>
        ))}
      </aside>

      <main className="admin-main" ref={main}>
        {pageError && <div className="notice notice-error admin-page-error" role="alert"><p>{pageError}</p></div>}
        {pageNote && !pageError && <div className="notice admin-page-note" role="status"><p>{pageNote}</p></div>}
        {/* DASHBOARD */}
        {section === 'dashboard' && stats && (
          <>
            <div className="admin-page-header"><h1 className="admin-page-title">Dashboard</h1></div>
            <div className="stats-grid">
              {[
                { label:'Users', value:stats.stats.totalUsers },
                { label:'Doctors', value:stats.stats.totalDoctors },
                { label:'Consultations', value:stats.stats.totalConsultations },
                { label:'Pending', value:stats.stats.pendingConsultations },
                { label:'Symptom checks', value:stats.stats.totalChecks },
                { label:'Conditions added here', value:stats.stats.totalConditions },
              ].map((item) => (
                <div key={item.label} className="stat-card">
                  <div className="stat-value">{item.value}</div>
                  <div className="stat-label">{item.label}</div>
                </div>
              ))}
            </div>
            {stats.recentUsers?.length > 0 && (
              <div className="admin-table-wrapper">
                <table className="admin-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th></tr></thead>
                <tbody>{stats.recentUsers.map(u=>(
                  <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td>{u.role}</td><td>{formatDate(u.created_at)}</td></tr>
                ))}</tbody></table>
              </div>
            )}
          </>
        )}

        {/* CONDITIONS */}
        {section === 'conditions' && (
          <>
            <div className="admin-page-header">
              <h1 className="admin-page-title">Conditions</h1>
              <button className="admin-btn-add" onClick={openAdd}><Plus size={16}/>Add Condition</button>
            </div>
            <p className="admin-hint">
              Veda&rsquo;s 29 built-in conditions and their medicines come with the app and are not listed here.
              A condition you add appears in the app&rsquo;s symptom search, with your guidance and no medicines.
              To add warning signs to a built-in condition, add one here with exactly the same name (for example &ldquo;Dengue Fever&rdquo;)
              and fill in &ldquo;When to see a doctor&rdquo;: those lines then show on its page under &ldquo;When to seek care&rdquo;.
              The same entry can change the doctor that condition points to (table below).
            </p>
            {data.length === 0 ? <div className="empty-state"><p>Nothing added yet.</p></div> :
            <div className="admin-table-wrapper"><table className="admin-table"><thead><tr><th>Name</th><th>Name (BN)</th><th>Guidance</th><th>Warning signs</th><th>In the app</th><th>Actions</th></tr></thead>
            <tbody>{data.map(c=>(
              <tr key={c.id}><td><strong>{c.name}</strong></td><td>{c.name_bn||'—'}</td><td>{(c.primary_care||[]).length}</td><td>{(c.when_to_see_doctor||[]).length}</td>
              <td><span className={`admin-badge ${c.is_active?'badge-active':'badge-inactive'}`}>{c.is_active?'Shown':'Hidden'}</span></td>
              <td><div className="admin-actions"><button className="admin-btn-sm" onClick={()=>openEdit(c)} aria-label={`Edit ${c.name}`}><Edit size={12}/></button><ShownSwitch shown={Boolean(c.is_active)} onChange={()=>toggleShown(c, 'condition')}/></div></td></tr>
            ))}</tbody></table></div>}

            <h2 className="admin-subtitle">Doctor to see</h2>
            <p className="admin-hint">
              Each condition&rsquo;s page names the kind of doctor to see, and &ldquo;Find a doctor&rdquo; then shows the doctors of that kind.
              These are Veda&rsquo;s suggestions; a doctor should check them. To change one, add a condition above with exactly the same
              name and choose the doctor there. Children are those under 14.
            </p>
            <div className="admin-table-wrapper"><table className="admin-table"><thead><tr><th>Condition</th><th>Adults</th><th>Children under 14</th></tr></thead>
            <tbody>{OWN_CONDITIONS.map(own=>{
              const set = data.find((c) => c.is_active && sameName(c.name, own.name));
              const cell = (chosen, suggested) => (isDoctorType(chosen)
                ? <><strong>{doctorTypeName(chosen, 'en')}</strong><p className="admin-note">Changed here. Veda suggests: {kindNames(suggested)}</p></>
                : kindNames(suggested));
              return <tr key={own.name}><td><strong>{own.name}</strong></td><td>{cell(set?.doctor_type, own.adult)}</td><td>{cell(set?.doctor_type_child, own.child)}</td></tr>;
            })}</tbody></table></div>
          </>
        )}

        {/* DOCTORS */}
        {section === 'doctors' && (
          <>
            <div className="admin-page-header"><h1 className="admin-page-title">Doctors</h1>
              <button className="admin-btn-add" onClick={openAdd}><Plus size={16}/>Add Doctor</button></div>
            {data.some(isRequest) && (
              <>
                <h2 className="admin-subtitle admin-subtitle-first">Asking to join</h2>
                <p className="admin-hint">
                  These people have an ordinary account and asked to be listed as doctors. Look up the BMDC registration number
                  on BMDC&rsquo;s own site (<a href="https://verify.bmdc.org.bd/" target="_blank" rel="noopener noreferrer">verify.bmdc.org.bd</a>) and
                  compare the name before you approve. Approve lists the doctor at once. Reject shows them your reason in the app, and they can send the request again.
                </p>
                <div className="admin-table-wrapper"><table className="admin-table"><thead><tr><th>Doctor</th><th>Kind and qualification</th><th>BMDC reg. no.</th><th>Sees patients</th><th>Answer</th></tr></thead>
                <tbody>{data.filter(isRequest).map(d=>(
                  <tr key={d.id}><td><strong>{d.name}</strong><p className="admin-note">{d.email}</p>{d.applied_at && <p className="admin-note">Asked on {formatDate(d.applied_at)}</p>}</td>
                  <td>{doctorTypeName(d.doctor_type, 'en') || '—'}<p className="admin-note">{[d.qualification, d.experience_years > 0 && `${d.experience_years} y`].filter(Boolean).join(' · ')}</p></td>
                  <td><strong>{d.bmdc_number || '—'}</strong></td>
                  <td>{sits(d)}<p className="admin-note">{d.consultation_fee > 0 ? `Fee ৳${d.consultation_fee}` : 'No fee given'}</p></td>
                  <td>{d.approval === 'rejected' && <p className="admin-note admin-note-first">Rejected{d.approval_note ? `: ${d.approval_note}` : ''}</p>}
                    <div className="admin-actions admin-actions-wrap">
                      <button className="admin-btn-sm" onClick={()=>decide(d, 'approve')}><Check size={13}/>Approve</button>
                      {d.approval === 'pending' && <button className="admin-btn-sm danger" onClick={()=>{setForm({ id:d.id, name:d.name, note:'' });setModal('reject');setError('');setPageNote('');}}><X size={13}/>Reject</button>}
                      <button className="admin-btn-sm" onClick={()=>openEdit(d)} aria-label={`Edit ${d.name}`}><Edit size={12}/></button>
                    </div></td></tr>
                ))}</tbody></table></div>
                <h2 className="admin-subtitle">Listed doctors</h2>
              </>
            )}
            <div className="admin-table-wrapper"><table className="admin-table"><thead><tr><th>Name</th><th>Specialization</th><th>Experience</th><th>Fee</th><th>Sees patients</th><th>In the app</th><th>Actions</th></tr></thead>
            <tbody>{data.filter(d=>!isRequest(d)).map(d=>(
              <tr key={d.id}><td><strong>{d.name}</strong><p className="admin-note">{d.email}</p></td><td>{d.specialization||'—'}<p className="admin-note">{kindOfDoctor(d) ? `${doctorTypeName(kindOfDoctor(d), 'en')}${isDoctorType(d.doctor_type) ? '' : ' (read from the specialization)'}` : 'Kind not chosen'}</p></td><td>{d.experience_years > 0 ? `${d.experience_years} y` : '—'}</td><td>{d.consultation_fee > 0 ? `৳${d.consultation_fee}` : '—'}</td><td>{sits(d)}</td>
              <td><span className={`admin-badge ${d.is_active?'badge-active':'badge-inactive'}`}>{d.is_active?'Shown':'Hidden'}</span>{!d.is_active && noAccount(d) && <p className="admin-note">{noAccount(d)}</p>}</td>
              <td><div className="admin-actions"><button className="admin-btn-sm" onClick={()=>openEdit(d)} aria-label={`Edit ${d.name}`}><Edit size={12}/></button>{(d.is_active || !noAccount(d)) && <ShownSwitch shown={Boolean(d.is_active)} onChange={()=>toggleShown(d, 'doctor')}/>}</div></td></tr>
            ))}</tbody></table></div>
          </>
        )}

        {/* USERS */}
        {section === 'users' && (
          <>
            <div className="admin-page-header"><h1 className="admin-page-title">Users</h1></div>
            <p className="admin-hint">Someone who forgot their password asks you. Set a new one here and tell them yourself.</p>
            <div className="admin-table-wrapper"><table className="admin-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th><th>Actions</th></tr></thead>
            <tbody>{data.map(u=>(
              <tr key={u.id}><td>{u.name}</td><td>{u.email}</td>
              <td><select className="admin-inline-select" value={u.role} aria-label={`Role for ${u.email}`} onChange={e=>adminAPI.updateUserRole(u.id,e.target.value).then(loadSection).catch(fail)}>
                <option value="user">User</option><option value="doctor">Doctor</option><option value="admin">Admin</option>
              </select></td>
              <td>{formatDate(u.created_at)}</td>
              <td>{u.id !== user.id && <button className="admin-btn-sm" onClick={()=>{setForm({ id:u.id, name:u.name, email:u.email, password:'' });setModal('password');setError('');setPageNote('');}}><KeyRound size={13}/>New password</button>}</td></tr>
            ))}</tbody></table></div>
          </>
        )}

        {/* CONSULTATIONS */}
        {section === 'consultations' && (
          <>
            <div className="admin-page-header"><h1 className="admin-page-title">Consultations</h1><AlertSwitch onProblem={setPageError}/></div>
            {data.length === 0 ? <div className="empty-state"><p>No consultations yet.</p></div> :
            <div className="admin-table-wrapper"><table className="admin-table"><thead><tr><th>Patient</th><th>Doctor</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{data.map(c=>(
              <tr key={c.id}><td>{c.for_name||c.user_name||c.user_email}{c.for_name && <p className="admin-note">Booked by {c.user_name||c.user_email}</p>}{c.notes && <p className="admin-note">{c.notes}</p>}</td><td>{c.doctor_name}</td><td>{formatDateTime(c.scheduled_at)}</td>
              <td><span className={`status-pill status-${c.status}`}>{c.status.replace('_',' ')}</span>{c.status === 'cancelled' && CALLED_OFF[c.closed_by] && <p className="admin-note">{CALLED_OFF[c.closed_by]}</p>}</td>
              <td><select className="admin-inline-select" value={c.status} disabled={CLOSED.includes(c.status)} aria-label="Change status" onChange={e=>changeStatus(c, e.target.value)}>
                <option value="pending">Pending</option><option value="confirmed">Confirmed</option><option value="in_progress">In progress</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option>
              </select>
              {c.meeting_link && !CLOSED.includes(c.status) && <VideoLink link={joinLink(c.meeting_link)}/>}</td></tr>
            ))}</tbody></table></div>}
          </>
        )}

        {/* FIRST AID */}
        {section === 'firstaid' && (
          <>
            <div className="admin-page-header"><h1 className="admin-page-title">First Aid Guides</h1>
              <button className="admin-btn-add" onClick={openAdd}><Plus size={16}/>Add Guide</button></div>
            <p className="admin-hint">
              Veda&rsquo;s ten built-in guides come with the app and are not listed here: {OWN_GUIDES}.
              A guide you add appears in the app&rsquo;s First aid list after them, so it needs a title of its own.
            </p>
            {data.length === 0 ? <div className="empty-state"><p>Nothing added yet.</p></div> :
            <div className="admin-table-wrapper"><table className="admin-table"><thead><tr><th>Title</th><th>Title (BN)</th><th>Urgency</th><th>Steps</th><th>In the app</th><th>Actions</th></tr></thead>
            <tbody>{data.map(g=>(
              <tr key={g.id}><td><strong>{g.title}</strong></td><td>{g.title_bn||'—'}</td><td><span className={`firstaid-card-urgency urgency-${g.urgency}`}>{g.urgency}</span></td><td>{(g.steps||[]).length}</td>
              <td><span className={`admin-badge ${g.is_active?'badge-active':'badge-inactive'}`}>{g.is_active?'Shown':'Hidden'}</span></td>
              <td><div className="admin-actions"><button className="admin-btn-sm" onClick={()=>openEdit(g)} aria-label={`Edit ${g.title}`}><Edit size={12}/></button><ShownSwitch shown={Boolean(g.is_active)} onChange={()=>toggleShown(g, 'guide')}/></div></td></tr>
            ))}</tbody></table></div>}
          </>
        )}

        {/* ANALYTICS */}
        {section === 'analytics' && (
          <>
            <div className="admin-page-header"><h1 className="admin-page-title">Analytics (Last 30 Days)</h1></div>
            {data.dailyUsers && (
              <div className="stats-grid">
                <div className="stat-card"><div className="stat-value">{data.dailyUsers?.reduce((a,b)=>a+b.count,0)||0}</div><div className="stat-label">New Users (30d)</div></div>
                <div className="stat-card"><div className="stat-value">{data.eventCounts?.filter(e=>e.event_type==='symptom_check').reduce((a,b)=>a+b.count,0)||0}</div><div className="stat-label">Symptom Checks</div></div>
                <div className="stat-card"><div className="stat-value">{data.eventCounts?.filter(e=>e.event_type==='consultation_booked').reduce((a,b)=>a+b.count,0)||0}</div><div className="stat-label">Consultations</div></div>
              </div>
            )}
          </>
        )}
      </main>

      {/* FORM MODAL */}
      {modal === 'form' && (
        <div className="admin-modal-overlay" onClick={closeModal}>
          <div className="admin-modal" onClick={e=>e.stopPropagation()}>
            <div className="modal-head">
              <h3>{modalTitle}</h3>
              <button type="button" className="modal-close" onClick={closeModal} aria-label="Close"><X size={18}/></button>
            </div>
            {error && <div className="notice notice-error" role="alert"><p>{error}</p></div>}
            <div className="admin-form-grid">
              {section === 'conditions' && (<>
                {F('name','Name (EN)')}{F('name_bn','Name (BN)')}
                {F('description','Description (EN)','textarea',true)}{F('description_bn','Description (BN)','textarea',true)}
                {F('primary_care_text','General guidance (EN, one per line)','textarea',true)}{F('primary_care_bn_text','General guidance (BN, one per line)','textarea',true)}
                {F('when_to_see_doctor_text','When to see a doctor (EN, one per line)','textarea',true)}{F('when_to_see_doctor_bn_text','When to see a doctor (BN, one per line)','textarea',true)}
                {F('match_symptoms_text','Search words (comma-separated)','text',true)}
                {F('doctor_type','Doctor to see: adults','select-kind')}{F('doctor_type_child','Doctor to see: children under 14','select-kind')}
                <p className="admin-hint admin-form-full">Bangla readers see the Bangla lines you type here; where you leave them empty, they see the English ones. For one of Veda&rsquo;s own conditions, &ldquo;Not chosen&rdquo; keeps Veda&rsquo;s suggested doctor.</p>
              </>)}
              {section === 'doctors' && (<>
                {F('name','Full Name')}{F('email','Email (they sign in with it)','email')}{!form._editing&&F('password','Password','password')}{F('specialization','Specialization')}{F('doctor_type','Kind of doctor (for “Doctor to see”)','select-kind')}{F('qualification','Qualification')}{F('bmdc_number','BMDC reg. no. (shown on the doctor’s page)')}{F('experience_years','Experience (years)','number')}{F('consultation_fee','Fee (৳)','number')}
                <div className="admin-field admin-form-full" role="group" aria-labelledby="admin-days-label">
                  <span className="admin-label" id="admin-days-label">Days the doctor sees patients</span>
                  <div className="admin-days">
                    {WEEK.map((d) => <label key={d}><input type="checkbox" checked={chosenDays.includes(d)} onChange={()=>toggleDay(d)}/>{DAY_NAMES[d]}</label>)}
                  </div>
                </div>
                {F('hours_from','From','time')}{F('hours_to','Until','time')}
                <p className="admin-hint admin-form-full">Patients can book a 30-minute visit on these days between these hours (Bangladesh time). Leave the days and hours empty to offer every day at 10:00, 10:30, 11:00, 3:00, 3:30 and 4:00.</p>
                {F('bio','Bio','textarea',true)}
              </>)}
              {section === 'firstaid' && (<>{F('title','Title (EN)')}{F('title_bn','Title (BN)')}{F('urgency','Urgency','select-urgency')}{F('steps_text','Steps (EN, one per line)','textarea',true)}{F('steps_bn_text','Steps (BN, one per line)','textarea',true)}</>)}
            </div>
            <div className="modal-actions admin-modal-actions">
              <button type="button" className="btn btn-secondary" onClick={closeModal}>Cancel</button>
              <button type="button" className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}

      {/* A "NO" TO A DOCTOR'S REQUEST */}
      {modal === 'reject' && (
        <div className="admin-modal-overlay" onClick={closeModal}>
          <div className="admin-modal admin-modal-small" onClick={e=>e.stopPropagation()}>
            <div className="modal-head">
              <h3>Reject {form.name}&rsquo;s request</h3>
              <button type="button" className="modal-close" onClick={closeModal} aria-label="Close"><X size={18}/></button>
            </div>
            <div className="admin-field">
              <label htmlFor="admin-reject-note">Reason (they read it in the app)</label>
              <textarea id="admin-reject-note" rows={3} maxLength={300} value={form.note||''} onChange={set('note')}/>
            </div>
            <p className="admin-hint">They stay an ordinary user and can correct the request and send it again.</p>
            <div className="modal-actions admin-modal-actions">
              <button type="button" className="btn btn-secondary" onClick={closeModal}>Cancel</button>
              <button type="button" className="btn btn-primary" onClick={saveRejection} disabled={saving}>{saving ? 'Saving…' : 'Reject'}</button>
            </div>
          </div>
        </div>
      )}

      {/* NEW PASSWORD */}
      {modal === 'password' && (
        <div className="admin-modal-overlay" onClick={closeModal}>
          <div className="admin-modal admin-modal-small" onClick={e=>e.stopPropagation()}>
            <div className="modal-head">
              <h3>New password for {form.name || form.email}</h3>
              <button type="button" className="modal-close" onClick={closeModal} aria-label="Close"><X size={18}/></button>
            </div>
            {error && <div className="notice notice-error" role="alert"><p>{error}</p></div>}
            <div className="admin-field">
              <label htmlFor="admin-new-password">New password (at least 8 characters)</label>
              <input id="admin-new-password" type="text" autoComplete="off" autoCapitalize="none" spellCheck={false} value={form.password||''} onChange={set('password')}/>
            </div>
            <p className="admin-hint">They are signed out on every device and sign in with this password. They can change it under Privacy &amp; settings.</p>
            <div className="modal-actions admin-modal-actions">
              <button type="button" className="btn btn-secondary" onClick={closeModal}>Cancel</button>
              <button type="button" className="btn btn-primary" onClick={savePassword} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

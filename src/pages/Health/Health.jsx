/* My health: the hub, today's tasks, journal, visit preparation, saved checks and reminders. */
import { useEffect, useState } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useCare, useFollowUps } from '../../care/CareContext';
import * as store from '../../care/careStore.js';
import { askForNotifications } from '../../care/notifications.js';
import useDraft from '../../care/useDraft.js';
import { useAuth } from '../../context/AuthContext';
import { useClearHistory, useHistory } from '../../features/conditions/useHistory';
import { nextVisit } from '../../features/doctors/booking.js';
import { useAppointments } from '../../features/doctors/useDoctors';
import VisitRow from '../../features/doctors/VisitRow';
import { ageLabel, conditionById, conditionKey, conditionNamed } from '../../features/conditions/conditionSearch.js';
import { fillReminder } from '../../features/voice/reminders.js';
import { useLang } from '../../i18n/LanguageContext';
import { downloadText } from '../../utils/download.js';
import {
  Button, CheckRow, Detail, DraftLine, Empty, Field, FormError, IconButton, Loading, PersonContext, RecordRow, Row, Title, Toggle,
} from '../../ui/kit';
import Sheet from '../../ui/Sheet';
import { useToast } from '../../ui/ToastContext';
import useGoBack from '../../ui/useGoBack.js';

const VISITS_EVERY_MS = 5 * 60_000; // how often the account is asked while the page stays open
/** The next visit of the person in use, or undefined. */
function useNextVisit() {
  const { care } = useCare();
  const { appointments } = useAppointments(VISITS_EVERY_MS);
  return nextVisit(appointments, { person: care.activePerson === 'self' ? '' : store.personOf(care).name });
}

export function MyHealth() {
  const { t, day, time } = useLang();
  const { care } = useCare();
  const pending = store.todayItems(care).filter((x) => !x.done).length;
  const next = store.nextFollow(care);
  const followUps = useFollowUps();
  const visit = useNextVisit();
  return (
    <>
      <PersonContext />
      <Title>{t('My health')}</Title>
      <div className="list">
        <Row bold lead="calendar" label={t('Today')} sub={pending === 1 ? t('1 pending task') : t('{n} pending tasks', { n: pending })} to="/my-health/today" />
        {visit && <VisitRow visit={visit} />}
        {followUps && <Row lead="calendar" label={t('Follow-ups')} sub={next ? `${day(next.date)} · ${time(next.time)}` : t('No upcoming follow-up')} to="/follow-ups" />}
        <Row lead="notebook" label={t('Health journal')} to="/my-health/journal" />
        <Row lead="folder" label={t('Health documents')} to="/documents" />
        <Row lead="clipboard" label={t('Prepare for a visit')} to="/my-health/visit" />
        <Row lead="clock" label={t('Health history')} to="/history" />
        <Row lead="bell" label={t('Reminders')} to="/reminders" />
        <Row lead="file" label={t('Health report')} to="/report" />
        <Row lead="body" label={t('Search by body area')} to="/body-map" />
      </div>
    </>
  );
}

export function Today() {
  const { t, time, language } = useLang();
  const { care, change } = useCare();
  const items = store.todayItems(care);
  const visit = useNextVisit();
  return (
    <>
      <PersonContext />
      <Title>{t('Today')}</Title>
      {items.length > 0 && <p className="mutedline">{t('{done} of {total} tasks completed', { done: items.filter((x) => x.done).length, total: items.length })}</p>}
      <div className="list">
        {items.map((x) => (
          <CheckRow
            key={`${x.id}-${x.time}`} label={t(x.name)} sub={[time(x.time), conditionNamed(x.detail, language)].filter(Boolean).join(' · ')}
            checked={x.done} onClick={() => change(store.toggleDone, { id: x.id, time: x.time })}
          />
        ))}
        {!items.length && <Empty>{t('No tasks yet')}</Empty>}
      </div>
      <Button to="/reminders/new">{t('Add task')}</Button>
      <div className="sp12" />
      {visit ? <VisitRow visit={visit} /> : <Row lead="clipboard" label={t('Prepare for a visit')} to="/my-health/visit" />}
      <Row lead="bell" label={t('Reminders')} to="/reminders" />
    </>
  );
}

export function Journal() {
  const { t, day } = useLang();
  const { care } = useCare();
  const notes = store.owned(care.notes, care);
  return (
    <>
      <PersonContext />
      <Title>{t('Health journal')}</Title>
      <div className="list">
        {notes.map((n) => <RecordRow key={n.id} title={t(store.noteTitle(n))} sub={day(n.date)} to={`/my-health/journal/${n.id}`} />)}
        {!notes.length && <Empty>{t('No notes yet')}</Empty>}
      </div>
      <Button to="/my-health/journal/new">{t('New note')}</Button>
    </>
  );
}

/** /my-health/journal/new or /my-health/journal/:id */
export function NoteEditor() {
  const { id } = useParams();
  const { t } = useLang();
  const { care, change } = useCare();
  const showToast = useToast();
  const goBack = useGoBack('/my-health/journal');
  const note = store.owned(care.notes, care).find((n) => n.id === id);
  const [missing] = useState(id !== 'new' && !note); // an old link, not a note that was just deleted
  // Half a note is still there after Back, a call, or a day.
  const { draft, keep, drop } = useDraft(`note|${id}`);
  const saved = { title: note?.title || '', body: note?.body || '' };
  const [form, setForm] = useState(draft || saved);
  const [fromDraft, setFromDraft] = useState(Boolean(draft));
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState(false);
  const set = (next) => {
    setForm(next);
    setFromDraft(false);
    setError('');
    keep(next.title === saved.title && next.body === saved.body ? null : next);
  };

  const save = (e) => {
    e.preventDefault();
    // A title is not asked for: without one the note is listed by its first words (noteTitle).
    if (!form.title.trim() && !form.body.trim()) { setError(t('Write something first')); return; }
    change(store.saveNote, { id: note?.id || store.newId('note'), title: form.title.trim(), body: form.body.trim() });
    drop();
    goBack();
    showToast(t('Note saved'));
  };
  const remove = () => {
    change(store.removeNote, note.id);
    drop();
    goBack();
    showToast(t('Note deleted'));
  };

  if (missing) return <Navigate to="/my-health/journal" replace />;
  return (
    <form onSubmit={save}>
      <PersonContext />
      <Title>{note ? t('Edit note') : t('New note')}</Title>
      <Field label={t('Title (optional)')} value={form.title} maxLength={120} placeholder={t('Questions for next visit')} onChange={(e) => set({ ...form, title: e.target.value })} />
      <Field as="textarea" label={t('Note')} value={form.body} maxLength={4000} placeholder={t('Bring the previous report.')} onChange={(e) => set({ ...form, body: e.target.value })} />
      {fromDraft && <DraftLine onClear={() => set(saved)} />}
      <FormError>{error}</FormError>
      <Button type="submit">{t('Save note')}</Button>
      {note && <><div className="sp12" /><Button variant="secondary" aria-haspopup="dialog" onClick={() => setRemoving(true)}>{t('Delete note')}</Button></>}
      <p className="mutedline">{t('Saved on this device only.')}</p>
      {removing && (
        <Sheet title={t('Delete note?')} onClose={() => setRemoving(false)}>
          <p className="smallnote lead">{t('It cannot be undone.')}</p>
          <Button onClick={remove}>{t('Delete')}</Button>
        </Sheet>
      )}
    </form>
  );
}

export function VisitPrep() {
  const { t } = useLang();
  const { care, change } = useCare();
  const [question, setQuestion] = useState(store.visitQuestion(care));
  return (
    <>
      <PersonContext />
      <Title>{t('Prepare for a visit')}</Title>
      <Field
        as="textarea" label={t('Questions for the doctor')} value={question} maxLength={2000}
        placeholder={t('What should I bring to my next appointment?')}
        onChange={(e) => { setQuestion(e.target.value); change(store.saveVisitQuestion, e.target.value); }}
      />
      <p className="section-caption">{t('Include in summary')}</p>
      <CheckRow label={t('Health journal')} checked={care.visitIncluded.includes('notes')} onClick={() => change(store.toggleVisitPart, 'notes')} />
      <CheckRow label={t('Document titles')} checked={care.visitIncluded.includes('records')} onClick={() => change(store.toggleVisitPart, 'records')} />
      <div className="sp12" />
      <Button to="/my-health/visit/summary">{t('Review summary')}</Button>
    </>
  );
}

export function VisitSummary() {
  const { t, day } = useLang();
  const { care } = useCare();
  const showToast = useToast();
  const question = store.visitQuestion(care);
  const notes = care.visitIncluded.includes('notes') ? store.owned(care.notes, care) : null;
  const records = care.visitIncluded.includes('records') ? store.owned(care.records, care) : null;

  const exportSummary = () => {
    const lines = [
      `Veda — ${t('Visit summary')}`, t('Entered by you. Not a clinical record.'), t(store.personOf(care).name), '',
      `${t('Questions')}:`, question || t('No questions added'),
    ];
    if (notes) lines.push('', `${t('Notes')}:`, ...(notes.length ? notes.map((n) => `${day(n.date)} · ${[n.title, n.body].filter(Boolean).join(': ')}`) : [t('No notes')]));
    if (records) lines.push('', `${t('Documents')}:`, ...(records.length ? records.map((r) => `${r.name} (${r.date})`) : [t('No documents')]));
    downloadText('veda-visit-summary.txt', lines.join('\n'));
    showToast(t('Summary exported'));
  };

  return (
    <>
      <PersonContext />
      <Title>{t('Visit summary')}</Title>
      <div className="doc-paper">
        <div className="mini">{t('Entered by you. Not a clinical record.')}</div>
        <h2>{t('Questions')}</h2>
        <p>{question ? t(question) : t('No questions added')}</p>
        {notes && <><h2>{t('Notes')}</h2>{notes.map((n) => <p key={n.id}>{day(n.date)} · {[n.title, n.body].filter(Boolean).map((part) => t(part)).join(': ')}</p>)}{!notes.length && <p>{t('No notes')}</p>}</>}
        {records && <><h2>{t('Documents')}</h2>{records.map((r) => <p key={r.id}>{t(r.name)}</p>)}{!records.length && <p>{t('No documents')}</p>}</>}
      </div>
      <Button icon="download" onClick={exportSummary}>{t('Export summary')}</Button>
      <div className="sp12" />
      <Button variant="secondary" to="/my-health/visit">{t('Edit')}</Button>
    </>
  );
}

/** A saved check names the entry of one age ("fever_photo34_18_"); the address names the condition ("fever"). */
const checkLink = (h) => (h.condition
  ? `/symptom-checker?id=${encodeURIComponent(conditionKey(conditionById(h.condition)) || h.condition)}${h.age ? `&age=${h.age}` : ''}`
  : `/symptom-checker?q=${encodeURIComponent(h.title)}`);

export function History() {
  const { t, serverText, language, day } = useLang();
  const { history, loading, unreachable, reload } = useHistory();
  const clearHistory = useClearHistory();
  const showToast = useToast();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');

  const clear = async () => {
    setError('');
    try {
      await clearHistory();
      reload();
      setAsking(false);
      showToast(t('History cleared'));
    } catch (err) { setError(serverText(err.message)); }
  };

  return (
    <>
      <PersonContext />
      <Title>{t('Health history')}</Title>
      <div className="list">
        {history.map((h) => (
          <Row
            key={h.id} bold label={h.title} to={checkLink(h)}
            sub={[h.age && ageLabel(h.age, language), h.date && day(h.date)].filter(Boolean).join(' · ')}
          />
        ))}
        {loading && !history.length && <Loading>{t('Loading…')}</Loading>}
        {!loading && !history.length && <Empty>{unreachable ? t('Could not load your saved checks') : t('No saved checks yet')}</Empty>}
      </div>
      {unreachable && <><Button variant="secondary" icon="refresh" onClick={reload}>{t('Try again')}</Button><div className="sp12" /></>}
      <Button variant="secondary" icon="file" to="/report">{t('Health report')}</Button>
      {history.length > 0 && <Button variant="plainlink" aria-haspopup="dialog" onClick={() => setAsking(true)}>{t('Clear history')}</Button>}
      {asking && (
        <Sheet title={t('Clear history?')} onClose={() => setAsking(false)}>
          <p className="smallnote lead">{t('This deletes the saved checks shown here. It cannot be undone.')}</p>
          <FormError>{error}</FormError>
          <Button onClick={clear}>{t('Clear')}</Button>
        </Sheet>
      )}
    </>
  );
}

export function Report() {
  const { t, language, day } = useLang();
  const { user } = useAuth();
  const { care } = useCare();
  const { history, loading } = useHistory();
  const showToast = useToast();
  const [busy, setBusy] = useState(false);
  // The report is of the profile in use: a family member's carries their name, not the account's.
  const person = store.personOf(care);
  const own = person.id === 'self';
  const name = own ? user?.name : t(person.name);

  const exportReport = async () => {
    setBusy(true);
    try {
      const { downloadHealthReport } = await import('../../features/conditions/healthReport');
      await downloadHealthReport(user, history, { name, familyProfile: !own });
      showToast(t('Report exported'));
    } catch (err) {
      console.error(err);
      showToast(t('Could not create the PDF.'));
    } finally { setBusy(false); }
  };

  return (
    <>
      <PersonContext />
      <Title>{t('Health report')}</Title>
      <div className="sp12" />
      <div className="report-preview">
        <p>{t('Saved checks')} · {name || t('Guest')} · {day(store.isoDay())}</p>
        <div className="sp12" />
        {history.map((h) => <Detail key={h.id} label={h.title}>{[h.age && ageLabel(h.age, language), h.date && day(h.date)].filter(Boolean).join(' · ') || '—'}</Detail>)}
        {!history.length && <p>{loading ? t('Loading…') : t('No saved checks.')}</p>}
      </div>
      <div className="sp18" />
      <Button variant="secondary" icon="file" disabled={busy || loading} onClick={exportReport}>{busy ? t('Preparing…') : t('Export PDF')}</Button>
      <p className="smallnote">{t('Lists the conditions you looked up. It is not a diagnosis or a prescription.')}</p>
    </>
  );
}

export function Reminders() {
  const { t, time, language } = useLang();
  const { care } = useCare();
  const reminders = store.owned(care.reminders, care);
  return (
    <>
      <div className="inlinebar"><Title>{t('Reminders')}</Title></div>
      <div className="list">
        {reminders.map((r) => (
          <Row
            key={r.id} bold lead="bell" label={t(r.name)} to={`/reminders/new?id=${encodeURIComponent(r.id)}`}
            sub={[r.paused && t('Paused'), r.times.map((x) => time(x)).join(', '), conditionNamed(r.detail, language)].filter(Boolean).join(' · ')}
          />
        ))}
        {!reminders.length && <Empty>{t('No reminders yet')}</Empty>}
      </div>
      <Button to="/reminders/new">{t('Add reminder')}</Button>
      <div className="list">
        <Row lead="volume" label={t('Voice alerts')} sub={care.voiceAlerts.enabled ? t('Enabled') : t('Off')} to="/settings/voice-alerts" />
      </div>
      <p className="mutedline">{t('Saved on this device only.')}</p>
    </>
  );
}

const OFFERED_TIME = '09:00';

/** Adds a reminder, or with ?id=… changes, pauses or removes one that exists. */
export function ReminderNew() {
  const { t } = useLang();
  const { care, change } = useCare();
  const showToast = useToast();
  const goBack = useGoBack('/reminders');
  const [params] = useSearchParams();
  const asked = params.get('id') || '';
  const own = store.owned(care.reminders, care);
  const { draft, keep, drop } = useDraft(`reminder|${asked || 'new'}`);
  // `given`: the times are the person's, and not the one the form offers. The voice asks for a time until they are.
  const saved = own.find((r) => r.id === asked);
  const blank = saved ? { id: saved.id, name: saved.name, times: saved.times, paused: Boolean(saved.paused), given: true } : { id: '', name: '', times: [OFFERED_TIME], paused: false, given: false };
  const [form, setForm] = useState(() => draft || blank);
  const [fromDraft, setFromDraft] = useState(Boolean(draft));
  const editing = own.find((r) => r.id === form.id);
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState(false);
  const set = (next) => {
    const asSaved = saved && next.name === saved.name && String(next.times) === String(saved.times) && next.paused === Boolean(saved.paused);
    setForm(next);
    keep(asSaved || !(next.name.trim() || next.given) ? null : next);
    setError('');
  };
  const setTime = (i, at) => set({ ...form, given: true, times: form.times.map((x, n) => (n === i ? at : x)) });

  const put = ({ id, name, times, paused = false }) => (own.some((r) => r.id === id)
    ? change(store.updateReminder, id, { name, times, paused })
    : change(store.addReminder, { id: store.newId('rem'), name, times }));

  // The voice assistant fills the form as things are said, over as many sentences as it takes, and is told what the form holds then.
  useEffect(() => {
    const onVoice = (e) => {
      const { form: next, kept } = fillReminder({ id: form.id, name: form.name.trim(), times: form.given ? form.times.filter(Boolean) : [] }, e.detail, own);
      if (kept) put(kept);
      const paused = next.id === form.id && form.paused;
      set({ id: next.id, name: next.name, times: next.times.length ? next.times : [OFFERED_TIME], paused, given: next.times.length > 0 });
      Object.assign(e.detail, { now: next, kept });
    };
    window.addEventListener('voice-reminder', onVoice);
    return () => window.removeEventListener('voice-reminder', onVoice);
  });

  const save = async (e) => {
    e.preventDefault();
    const name = form.name.trim();
    const times = [...new Set(form.times.filter(Boolean))].sort(); // a second time that was added and left empty is no time
    if (!name || !times.length) { setError(t('Enter a name and a time.')); return; }
    put({ ...form, name, times });
    drop();
    goBack();
    if (editing) { showToast(t('Reminder updated')); return; }
    const allowed = await askForNotifications();
    showToast(allowed ? t('Reminder saved') : t('Reminder saved. Allow notifications in your browser to be alerted.'));
  };
  const remove = () => {
    change(store.removeReminder, editing.id);
    drop();
    goBack();
    showToast(t('Reminder removed'));
  };

  return (
    <form onSubmit={save}>
      <Title>{editing ? t('Edit reminder') : t('Add reminder')}</Title>
      {fromDraft && <DraftLine onClear={() => { drop(); setForm(blank); setFromDraft(false); }} />}
      <Field label={t('Reminder')} value={form.name} maxLength={120} placeholder={t('For example: a medicine')} onChange={(e) => set({ ...form, name: e.target.value })} />
      {form.times.map((at, i) => (
        // The times of one reminder have no name of their own: they are told apart by their place.
        <Field
          key={i} label={t('Time')} type="time" value={at} onChange={(e) => setTime(i, e.target.value)}
          action={form.times.length > 1 && <IconButton name="close" size={18} label={t('Remove this time')} onClick={() => set({ ...form, given: true, times: form.times.filter((x, n) => n !== i) })} />}
        />
      ))}
      <Button variant="plainlink" icon="plus" onClick={() => set({ ...form, given: true, times: [...form.times, ''] })}>{t('Add another time')}</Button>
      {editing && <Toggle label={t('Ring every day')} on={!form.paused} onChange={(on) => set({ ...form, paused: !on })} />}
      <FormError>{error}</FormError>
      <div className="sp18" />
      <Button type="submit">{t('Save')}</Button>
      <p className="smallnote">{t('Repeats every day. Alerts work while Veda is open.')}</p>
      {editing && <Button variant="plainlink" aria-haspopup="dialog" onClick={() => setRemoving(true)}>{t('Remove reminder')}</Button>}
      {removing && editing && ( // once removed it is gone, a moment before this screen closes
        <Sheet title={t('Remove reminder?')} onClose={() => setRemoving(false)}>
          <p className="smallnote lead">{t(editing.name)}</p>
          <Button onClick={remove}>{t('Remove')}</Button>
        </Sheet>
      )}
    </form>
  );
}

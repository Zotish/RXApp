/* My health: the hub, today's tasks, journal, visit preparation, saved checks and reminders. */
import { useState } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useCare, useFollowUps } from '../../care/CareContext';
import * as store from '../../care/careStore.js';
import { askForNotifications } from '../../care/notifications.js';
import { useAuth } from '../../context/AuthContext';
import { useClearHistory, useHistory } from '../../features/conditions/useHistory';
import { ageLabel, conditionById, conditionKey } from '../../features/conditions/conditionSearch.js';
import { useLang } from '../../i18n/LanguageContext';
import { downloadText } from '../../utils/download.js';
import {
  Button, CheckRow, Detail, Empty, Field, FormError, Loading, PersonContext, RecordRow, Row, Title,
} from '../../ui/kit';
import Sheet from '../../ui/Sheet';
import { useToast } from '../../ui/ToastContext';
import useGoBack from '../../ui/useGoBack.js';

export function MyHealth() {
  const { t, day, time } = useLang();
  const { care } = useCare();
  const pending = store.todayItems(care).filter((x) => !x.done).length;
  const next = store.nextFollow(care);
  const followUps = useFollowUps();
  return (
    <>
      <PersonContext />
      <Title>{t('My health')}</Title>
      <div className="list">
        <Row bold lead="calendar" label={t('Today')} sub={pending === 1 ? t('1 pending task') : t('{n} pending tasks', { n: pending })} to="/my-health/today" />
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
  const { t, time } = useLang();
  const { care, change } = useCare();
  const items = store.todayItems(care);
  return (
    <>
      <PersonContext />
      <Title>{t('Today')}</Title>
      {items.length > 0 && <p className="mutedline">{t('{done} of {total} tasks completed', { done: items.filter((x) => x.done).length, total: items.length })}</p>}
      <div className="list">
        {items.map((x) => (
          <CheckRow
            key={`${x.id}-${x.time}`} label={t(x.name)} sub={[time(x.time), x.detail].filter(Boolean).join(' · ')}
            checked={x.done} onClick={() => change(store.toggleDone, { id: x.id, time: x.time })}
          />
        ))}
        {!items.length && <Empty>{t('No tasks yet')}</Empty>}
      </div>
      <Button to="/reminders/new">{t('Add task')}</Button>
      <div className="sp12" />
      <Row lead="clipboard" label={t('Next visit')} to="/my-health/visit" />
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
        {notes.map((n) => <RecordRow key={n.id} title={t(n.title)} sub={day(n.date)} to={`/my-health/journal/${n.id}`} />)}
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
  const [title, setTitle] = useState(note?.title || '');
  const [body, setBody] = useState(note?.body || '');
  const [error, setError] = useState('');

  const save = (e) => {
    e.preventDefault();
    if (!title.trim()) { setError(t('Enter a title')); return; }
    change(store.saveNote, { id: note?.id || store.newId('note'), title: title.trim(), body: body.trim() });
    goBack();
    showToast(t('Note saved'));
  };
  const remove = () => {
    change(store.removeNote, note.id);
    goBack();
    showToast(t('Note deleted'));
  };

  if (missing) return <Navigate to="/my-health/journal" replace />;
  return (
    <form onSubmit={save}>
      <PersonContext />
      <Title>{note ? t('Edit note') : t('New note')}</Title>
      <Field label={t('Title')} value={title} maxLength={120} placeholder={t('Questions for next visit')} onChange={(e) => setTitle(e.target.value)} />
      <Field as="textarea" label={t('Note')} value={body} maxLength={4000} placeholder={t('Bring the previous report.')} onChange={(e) => setBody(e.target.value)} />
      <FormError>{error}</FormError>
      <Button type="submit">{t('Save note')}</Button>
      {note && <><div className="sp12" /><Button variant="secondary" onClick={remove}>{t('Delete note')}</Button></>}
      <p className="mutedline">{t('Saved on this device only.')}</p>
    </form>
  );
}

export function VisitPrep() {
  const { t } = useLang();
  const { care, change } = useCare();
  const [question, setQuestion] = useState(care.visitQuestion);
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
  const { t } = useLang();
  const { care } = useCare();
  const showToast = useToast();
  const notes = care.visitIncluded.includes('notes') ? store.owned(care.notes, care) : null;
  const records = care.visitIncluded.includes('records') ? store.owned(care.records, care) : null;

  const exportSummary = () => {
    const lines = [
      `Veda — ${t('Visit summary')}`, t('Entered by you. Not a clinical record.'), t(store.personOf(care).name), '',
      `${t('Questions')}:`, care.visitQuestion || t('No questions added'),
    ];
    if (notes) lines.push('', `${t('Notes')}:`, ...(notes.length ? notes.map((n) => [n.title, n.body].filter(Boolean).join(': ')) : [t('No notes')]));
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
        <p>{care.visitQuestion ? t(care.visitQuestion) : t('No questions added')}</p>
        {notes && <><h2>{t('Notes')}</h2>{notes.map((n) => <p key={n.id}>{t(n.title)}</p>)}{!notes.length && <p>{t('No notes')}</p>}</>}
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
      {history.length > 0 && <Button variant="plainlink" onClick={() => setAsking(true)}>{t('Clear history')}</Button>}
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
  const { t, language } = useLang();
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
        <p>{t('Saved checks')} · {name || t('Guest')}</p>
        <div className="sp12" />
        {history.map((h) => <Detail key={h.id} label={h.title}>{h.age ? ageLabel(h.age, language) : '—'}</Detail>)}
        {!history.length && <p>{loading ? t('Loading…') : t('No saved checks.')}</p>}
      </div>
      <div className="sp18" />
      <Button variant="secondary" icon="file" disabled={busy || loading} onClick={exportReport}>{busy ? t('Preparing…') : t('Export PDF')}</Button>
      <p className="smallnote">{t('Lists the conditions you looked up. It is not a diagnosis or a prescription.')}</p>
    </>
  );
}

export function Reminders() {
  const { t, time } = useLang();
  const { care } = useCare();
  const reminders = store.owned(care.reminders, care);
  return (
    <>
      <div className="inlinebar"><Title>{t('Reminders')}</Title></div>
      <div className="list">
        {reminders.map((r) => (
          <Row
            key={r.id} bold lead="bell" label={t(r.name)} to={`/reminders/new?id=${encodeURIComponent(r.id)}`}
            sub={[r.times.map((x) => time(x)).join(', '), r.detail].filter(Boolean).join(' · ')}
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

/** Adds a reminder, or with ?id=… changes or removes one that exists. */
export function ReminderNew() {
  const { t } = useLang();
  const { care, change } = useCare();
  const showToast = useToast();
  const goBack = useGoBack('/reminders');
  const [params] = useSearchParams();
  const editing = store.owned(care.reminders, care).find((r) => r.id === params.get('id'));
  const [name, setName] = useState(() => editing?.name || t('Follow up with doctor'));
  const [times, setTimes] = useState(() => editing?.times || ['09:00']);
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    if (!name.trim() || times.some((at) => !at)) { setError(t('Enter a name and a time.')); return; }
    const sorted = [...times].sort();
    if (editing) change(store.updateReminder, editing.id, { name: name.trim(), times: sorted });
    else change(store.addReminder, { id: store.newId('rem'), name: name.trim(), times: sorted });
    goBack();
    if (editing) { showToast(t('Reminder updated')); return; }
    const allowed = await askForNotifications();
    showToast(allowed ? t('Reminder saved') : t('Reminder saved. Allow notifications in your browser to be alerted.'));
  };
  const remove = () => {
    change(store.removeReminder, editing.id);
    goBack();
    showToast(t('Reminder removed'));
  };

  return (
    <form onSubmit={save}>
      <Title>{editing ? t('Edit reminder') : t('Add reminder')}</Title>
      <Field label={t('Reminder')} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
      {times.map((at, i) => (
        // The times of one reminder have no name of their own, and their number never changes on this screen.
        <Field key={i} label={t('Time')} type="time" value={at} onChange={(e) => setTimes((all) => all.map((x, n) => (n === i ? e.target.value : x)))} />
      ))}
      <FormError>{error}</FormError>
      <div className="sp18" />
      <Button type="submit">{t('Save')}</Button>
      <p className="smallnote">{t('Repeats every day. Alerts work while Veda is open.')}</p>
      {editing && <Button variant="plainlink" onClick={() => setRemoving(true)}>{t('Remove reminder')}</Button>}
      {removing && editing && ( // once removed it is gone, a moment before this screen closes
        <Sheet title={t('Remove reminder?')} onClose={() => setRemoving(false)}>
          <p className="smallnote lead">{t(editing.name)}</p>
          <Button onClick={remove}>{t('Remove')}</Button>
        </Sheet>
      )}
    </form>
  );
}

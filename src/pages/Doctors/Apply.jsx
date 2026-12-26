/* Joining as a doctor. Someone with an ordinary account gives their details in two short steps, reads them once
   more and sends them; after that this page shows how the request stands, until an admin has answered it
   (the rules are in src/features/doctors/application.js). */
import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { addDays } from '../../care/careStore.js';
import { STEPS, bmdcNumber, requestProblems, stepProblems } from '../../features/doctors/application.js';
import { DOCTOR_TYPES, doctorTypeName } from '../../features/doctors/doctorTypes.js';
import { WEEK, parseDays, parseHours } from '../../features/doctors/schedule.js';
import useAvailability from '../../features/doctors/useAvailability.js';
import useDoctorRequest from '../../features/doctors/useDoctorRequest.js';
import { useLang } from '../../i18n/LanguageContext';
import { publicAPI } from '../../services/api';
import { Button, Detail, Empty, Field, FormError, Info, Loading, Section, Title } from '../../ui/kit';
import { SignedIn } from '../Profile/Profile';

const PATH = '/teleconsultation/apply';
const DRAFT = 'veda_doctor_request'; // what was typed so far, kept for this visit so a reload loses nothing
const A_SATURDAY = '2026-12-26'; // to name the days of the week in the person's language
const FIELDS = STEPS.flat();

const readDraft = () => {
  try { return JSON.parse(sessionStorage.getItem(DRAFT) || 'null') || {}; } catch { return {}; }
};
const keepDraft = (form) => { try { sessionStorage.setItem(DRAFT, JSON.stringify(form)); } catch { /* private mode: the form still works */ } };
const dropDraft = () => { try { sessionStorage.removeItem(DRAFT); } catch { /* nothing was kept */ } };
/** Only the form's own fields, as text. */
const answersOf = (source = {}) => Object.fromEntries(FIELDS.map((field) => [field, source[field] === null || source[field] === undefined ? '' : String(source[field])]));

export function DoctorApply() {
  return <SignedIn path={PATH}>{(user) => <Joining user={user} />}</SignedIn>;
}

function Joining({ user }) {
  const { t } = useLang();
  const { request, status, reload } = useDoctorRequest();
  const [again, setAgain] = useState(false); // asked to fill the form in once more after a "no"

  if (status === 'loading') return <Loading>{t('Loading…')}</Loading>;
  if (status === 'error') {
    return <><Title>{t('Join as a doctor')}</Title><Empty>{t('Could not load your request')}</Empty><Button variant="secondary" icon="refresh" onClick={reload}>{t('Try again')}</Button></>;
  }
  if (request && !(request.status === 'rejected' && again)) return <Standing request={request} onAgain={() => setAgain(true)} />;
  if (user.role !== 'user') {
    return <><Title>{t('Join as a doctor')}</Title><Empty>{t('This account is already a doctor or an admin')}</Empty><Button variant="secondary" to="/teleconsultation">{t('Back to doctors')}</Button></>;
  }
  return <RequestForm start={request || { name: user.name }} onSent={() => { setAgain(false); return reload(); }} />;
}

/** What the person sent, as rows. */
function Answers({ answers }) {
  const { t, language, num } = useLang();
  const availability = useAvailability();
  return (
    <>
      <Detail label={t('Name')}>{answers.name}</Detail>
      <Detail label={t('Kind of doctor')}>{doctorTypeName(answers.doctor_type, language)}</Detail>
      <Detail label={t('BMDC registration')}>{bmdcNumber(answers.bmdc_number) || answers.bmdc_number}</Detail>
      <Detail label={t('Qualification')}>{answers.qualification}</Detail>
      {Number(answers.experience_years) > 0 && <Detail label={t('Experience')}>{t('{n} years', { n: num(Number(answers.experience_years)) })}</Detail>}
      <Detail label={t('Available')}>{availability(answers)}</Detail>
      <Detail label={t('Fee')}>{Number(answers.consultation_fee) > 0 ? `৳${num(Number(answers.consultation_fee))}` : t('On request')}</Detail>
      {answers.bio && <Section title={t('About')}><p>{answers.bio}</p></Section>}
    </>
  );
}

/** How a sent request stands: waiting, turned down (with the admin's reason) or accepted. */
function Standing({ request, onAgain }) {
  const { t } = useLang();
  if (request.status === 'approved') {
    return (
      <>
        <Title>{t('Join as a doctor')}</Title>
        <Info title={t('You are listed as a doctor')}><p>{t('Patients can now book a visit with you. Their bookings are under Appointments.')}</p></Info>
        <div className="sp18" />
        <Button to="/appointments">{t('Appointments')}</Button>
      </>
    );
  }
  const waiting = request.status === 'pending';
  return (
    <>
      <Title>{t('Your request')}</Title>
      <Info title={waiting ? t('Waiting for approval') : t('Not approved')}>
        <p>{waiting ? t('Veda checks your registration before you are listed. The answer will show here.') : request.note || t('Your request was not approved. You can correct it and send it again.')}</p>
      </Info>
      <div className="sp12" />
      <Answers answers={request} />
      <div className="sp18" />
      {waiting ? <Button variant="secondary" to="/teleconsultation">{t('Back to doctors')}</Button> : <Button onClick={onAgain}>{t('Apply again')}</Button>}
    </>
  );
}

function RequestForm({ start, onSent }) {
  const { t, serverText, language, day } = useLang();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState(() => ({ ...answersOf(start), ...answersOf({ ...start, ...readDraft() }) }));
  const [pressed, setPressed] = useState(-1); // the step whose Continue was pressed: its problems are shown from then on
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  useEffect(() => { keepDraft(form); }, [form]);

  const asked = params.get('step') === 'review' ? STEPS.length : params.get('step') === '2' ? 1 : 0;
  // A later step opened by its address goes back to the first one that is not finished.
  const unfinished = STEPS.findIndex((_, i) => Object.keys(stepProblems(form, i)).length > 0);
  const step = unfinished >= 0 && unfinished < asked ? unfinished : asked;
  const pathOf = (i) => (i >= STEPS.length ? `${PATH}?step=review` : i === 1 ? `${PATH}?step=2` : PATH);
  if (step !== asked) return <Navigate to={pathOf(step)} replace />;

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const days = parseDays(form.available_days) || [];
  const hours = parseHours(form.available_hours) || { from: form.available_hours.split('-')[0] || '', to: form.available_hours.split('-')[1] || '' };
  const toggleDay = (code) => setForm((f) => ({ ...f, available_days: WEEK.filter((d) => (d === code ? !days.includes(d) : days.includes(d))).join(',') }));
  const setHour = (end) => (e) => setForm((f) => ({ ...f, available_hours: end === 'from' ? `${e.target.value}-${hours.to}` : `${hours.from}-${e.target.value}` }));

  const problem = step < STEPS.length && pressed >= step ? Object.values(stepProblems(form, step))[0] : '';
  const next = () => {
    setPressed(step);
    if (Object.keys(stepProblems(form, step)).length === 0) navigate(pathOf(step + 1));
  };
  const send = async () => {
    if (Object.keys(requestProblems(form)).length) { navigate(PATH); return; }
    setError('');
    setSending(true);
    try {
      await publicAPI.sendDoctorRequest(form);
      dropDraft();
      navigate(PATH, { replace: true });
      await onSent();
    } catch (err) {
      setError(serverText(err.message));
      setSending(false);
    }
  };

  if (step === STEPS.length) {
    return (
      <>
        <Title>{t('Check and send')}</Title>
        <Answers answers={form} />
        <p className="smallnote">{t('Veda checks your registration before you are listed. The answer will show here.')}</p>
        <FormError>{error}</FormError>
        <Button disabled={sending} onClick={send}>{sending ? t('Sending…') : t('Send request')}</Button>
        <div className="sp12" />
        <Button variant="secondary" to={pathOf(0)}>{t('Change something')}</Button>
      </>
    );
  }
  return (
    <>
      <div className="steps" aria-hidden="true">{STEPS.map((_, i) => <i key={i} className={i <= step ? 'on' : undefined} />)}</div>
      <span className="label">{t('Step {n} of {total}', { n: step + 1, total: STEPS.length })}</span>
      {step === 0 ? (
        <>
          <Title>{t('About your practice')}</Title>
          <Field label={t('Name patients will see')} value={form.name} maxLength={120} autoComplete="name" onChange={set('name')} />
          <Field as="select" label={t('Kind of doctor')} value={form.doctor_type} onChange={set('doctor_type')}>
            <option value="">{t('Choose')}</option>
            {DOCTOR_TYPES.map((kind) => <option key={kind.id} value={kind.id}>{doctorTypeName(kind.id, language)}</option>)}
          </Field>
          <Field
            label={t('BMDC registration number')} value={form.bmdc_number} maxLength={12} autoCapitalize="characters" autoComplete="off"
            placeholder="A-12345" hint={t('As printed on your BMDC certificate.')} onChange={set('bmdc_number')}
          />
          <Field label={t('Qualification')} value={form.qualification} maxLength={200} placeholder="MBBS, FCPS (Medicine)" onChange={set('qualification')} />
          <Field label={t('Experience in years (optional)')} type="number" inputMode="numeric" min="0" max="70" value={form.experience_years} onChange={set('experience_years')} />
        </>
      ) : (
        <>
          <Title>{t('When you see patients')}</Title>
          <span className="label" id="apply-days">{t('Days')}</span>
          <div className="slotgrid days" role="group" aria-labelledby="apply-days">
            {WEEK.map((code, i) => (
              <button key={code} type="button" className={days.includes(code) ? 'active' : undefined} aria-pressed={days.includes(code)} onClick={() => toggleDay(code)}>
                {day(addDays(A_SATURDAY, i), { weekday: 'short' })}
              </button>
            ))}
          </div>
          <div className="alert-timegrid">
            <Field label={t('From')} type="time" step={1800} value={hours.from} onChange={setHour('from')} />
            <Field label={t('Until')} type="time" step={1800} value={hours.to} onChange={setHour('to')} />
          </div>
          <Field label={t('Fee in taka (optional)')} type="number" inputMode="numeric" min="0" value={form.consultation_fee} onChange={set('consultation_fee')} />
          <Field as="textarea" label={t('About you (optional)')} value={form.bio} maxLength={2000} onChange={set('bio')} />
        </>
      )}
      <FormError>{t(problem)}</FormError>
      <Button onClick={next}>{t('Continue')}</Button>
    </>
  );
}

/* Follow-ups, the patient's side: dates set by a linked clinic, clinic access, and when to be reminded.
   The clinic is the chamber workspace on this same device; nothing is sent anywhere yet. So clinic access is a demo
   screen like the workspace itself (CareContext useDemoScreens), and is offered only where that is. Home, My health
   and Profile link here only for someone who can have a follow-up (CareContext useFollowUps). */
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useCare, useDemoScreens } from '../../care/CareContext';
import * as store from '../../care/careStore.js';
import { useAuth } from '../../context/AuthContext';
import { useLang } from '../../i18n/LanguageContext';
import {
  Button, Detail, Empty, Field, FollowRow, PersonTop, Row, Section, Title, Toggle,
} from '../../ui/kit';
import { useToast } from '../../ui/ToastContext';
import useGoBack from '../../ui/useGoBack.js';

export function FollowUps() {
  const { t } = useLang();
  const { care } = useCare();
  const demo = useDemoScreens();
  const all = store.ownFollows(care);
  const next = all.filter(store.isScheduled);
  const past = all.filter((f) => !store.isScheduled(f));
  const row = (f) => <FollowRow key={f.id} follow={f} title={t(care.clinic.name)} to={`/follow-ups/${f.id}`} />;
  return (
    <>
      <Title>{t('Follow-ups')}</Title>
      {next.length ? <div className="list">{next.map(row)}</div> : <Empty>{care.linked || !demo ? t('No upcoming follow-ups') : t('No clinic linked')}</Empty>}
      {past.length > 0 && <><h2 className="minor-title">{t('Past visits')}</h2><div className="list">{past.map(row)}</div></>}
      <div className="sp12" />
      {demo && <Row lead="building" label={t('Clinic access')} sub={care.linked ? t(care.clinic.name) : t('Not linked')} to="/follow-ups/clinic" />}
      <Row lead="bell" label={t('Reminder preferences')} to="/follow-ups/reminders" />
    </>
  );
}

export function FollowUpDetail() {
  const { id } = useParams();
  const { t, day, time } = useLang();
  const { care } = useCare();
  const f = store.ownFollows(care).find((x) => x.id === id);
  if (!f) {
    return <><Title>{t('Follow-up details')}</Title><Empty>{t('No linked follow-up')}</Empty><Button to="/follow-ups">{t('Back to follow-ups')}</Button></>;
  }
  return (
    <>
      <Title>{t('Follow-up details')}</Title>
      <PersonTop icon="doctor" name={t(care.clinic.name)} sub={t('In-person follow-up')} />
      <Detail label={t('Date')}>{day(f.date)}</Detail>
      <Detail label={t('Time')}>{time(f.time)}</Detail>
      <Detail label={t('Status')}>{t(store.followStatus(f))}</Detail>
      {f.note && <Section title={t('Visit note')}><p>{t(f.note)}</p></Section>}
      <div className="sp18" />
      <Button to="/my-health/visit">{t('Prepare for a visit')}</Button>
      <Row lead="bell" label={t('Reminder preferences')} to="/follow-ups/reminders" />
    </>
  );
}

export function ClinicAccess() {
  const { t } = useLang();
  const { user } = useAuth();
  const { care, change } = useCare();
  const showToast = useToast();
  const toggle = () => {
    change(store.setClinicLink, { linked: !care.linked, name: user?.name });
    showToast(care.linked ? t('Access revoked') : t('Sample access allowed'));
  };
  return (
    <>
      <Title>{t('Clinic access')}</Title>
      <PersonTop icon="building" name={t(care.clinic.name)} sub={care.linked ? t('Connected') : t('Not connected')} />
      <p className="section-copy">{t('Share your appointment and follow-up schedule with this sample chamber. Access can be revoked at any time.')}</p>
      <div className="sp18" />
      <Button onClick={toggle}>{care.linked ? t('Revoke access') : t('Allow sample access')}</Button>
      <p className="smallnote">{t('Demo consent only. No personal records are sent.')}</p>
    </>
  );
}

export function FollowReminder() {
  const { t } = useLang();
  const { care, change } = useCare();
  const showToast = useToast();
  const goBack = useGoBack('/follow-ups');
  const [lead, setLead] = useState(care.followLead);
  const save = () => {
    change(store.setFollowNotices, { followLead: lead });
    goBack();
    showToast(t('Preferences saved'));
  };
  return (
    <>
      <Title>{t('Reminder preferences')}</Title>
      <Toggle label={t('Follow-up reminders')} on={care.followNotices} onChange={(followNotices) => change(store.setFollowNotices, { followNotices })} />
      <Field as="select" className="plain-label" label={t('When to remind')} value={lead} disabled={!care.followNotices} onChange={(e) => setLead(e.target.value)}>
        {store.FOLLOW_LEADS.map((x) => <option key={x} value={x}>{t(x)}</option>)}
      </Field>
      <Button onClick={save}>{t('Save')}</Button>
      <div className="list">
        <Row lead="volume" label={t('Voice alerts')} sub={care.voiceAlerts.enabled ? t('Enabled') : t('Off')} to="/settings/voice-alerts" />
      </div>
      <p className="smallnote">{t('Reminders come at 9 AM while Veda is open on this device.')}</p>
    </>
  );
}

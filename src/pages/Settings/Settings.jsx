/* Privacy & settings, password, account deletion, and spoken alerts. */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SAMPLE_DATA, forgetCare, useCare } from '../../care/CareContext';
import { setNotifications, setQuietHours, setVoiceAlerts, toggleAlertKind } from '../../care/careStore.js';
import { askForNotifications, speakAlert, stopSpeaking } from '../../care/notifications.js';
import { ALERT_KINDS, alertLanguage, sampleAlertText } from '../../care/voiceAlerts.js';
import { useAuth } from '../../context/AuthContext';
import { MIN_PASSWORD_LENGTH, isEasyPassword } from '../../features/account/passwordRules.js';
import { useClearHistory } from '../../features/conditions/useHistory';
import { useLang } from '../../i18n/LanguageContext';
import Icon from '../../ui/Icon';
import { Button, Field, FormError, PasswordField, Row, Title, Toggle } from '../../ui/kit';
import Sheet from '../../ui/Sheet';
import { useToast } from '../../ui/ToastContext';
import useGoBack from '../../ui/useGoBack.js';
import { SignedIn } from '../Profile/Profile';

export default function Settings() {
  const { t, serverText } = useLang();
  const { user } = useAuth();
  const { care, change, reset } = useCare();
  const clearHistory = useClearHistory({ everyone: true }); // from here it is every profile's checks, as the sheet says
  const showToast = useToast();
  const [sheet, setSheet] = useState('');
  const [error, setError] = useState('');
  const close = () => { setSheet(''); setError(''); };

  const toggleNotifications = async (on) => {
    change(setNotifications, on);
    if (!on) { stopSpeaking(); return; }
    if (!(await askForNotifications())) showToast(t('Allow notifications in your browser to be alerted.'));
  };
  const clear = async () => {
    try {
      await clearHistory();
      close();
      showToast(t('History cleared'));
    } catch (err) { setError(serverText(err.message)); }
  };
  const resetData = () => {
    stopSpeaking();
    reset();
    close();
    showToast(SAMPLE_DATA ? t('Demo data reset') : t('Data on this device deleted'));
  };

  return (
    <>
      <Title>{t('Privacy & settings')}</Title>
      <Toggle label={t('Notification preferences')} on={care.notifications} onChange={toggleNotifications} />
      <div className="list">
        <Row lead="volume" label={t('Voice alerts')} sub={care.voiceAlerts.enabled ? t('Enabled') : t('Off')} to="/settings/voice-alerts" />
        <Row lead="globe" label={t('Language')} to="/profile/language" />
        <Row lead="shield" label={t('Privacy information')} onClick={() => setSheet('privacy')} />
        <Row lead="clock" label={t('Clear history')} aria-haspopup="dialog" onClick={() => setSheet('history')} />
        <Row lead="settings" label={SAMPLE_DATA ? t('Reset demo data') : t('Delete data on this device')} aria-haspopup="dialog" onClick={() => setSheet('reset')} />
        <Row lead="download" label={t('Install app')} onClick={() => window.dispatchEvent(new CustomEvent('veda-trigger-install'))} />
        {user && <Row lead="lock" label={t('Change password')} to="/settings/password" />}
        {user && <Row lead="trash" label={t('Delete account')} to="/settings/delete-account" />}
        {user && <Row lead="logout" label={t('Sign out')} onClick={() => window.dispatchEvent(new CustomEvent('veda-logout'))} />}
      </div>

      {sheet === 'privacy' && (
        <Sheet title={t('Privacy')} onClose={close}>
          <p className="smallnote lead">{t('Your notes, documents, reminders, family profiles and follow-ups stay on this device.')}</p>
          <p className="smallnote lead">{t('When you sign in, your profile, appointments and saved checks are kept in your Veda account. Delete the account to remove them.')}</p>
          <p className="smallnote lead">{t('To find hospitals, your location is sent to OpenStreetMap. Veda does not save it.')}</p>
          <Button onClick={close}>{t('Done')}</Button>
        </Sheet>
      )}
      {sheet === 'history' && (
        <Sheet title={t('Clear history?')} onClose={close}>
          <p className="smallnote lead">{t('This deletes every saved check. It cannot be undone.')}</p>
          <FormError>{error}</FormError>
          <Button onClick={clear}>{t('Clear')}</Button>
        </Sheet>
      )}
      {sheet === 'reset' && (
        <Sheet title={SAMPLE_DATA ? t('Reset sample data?') : t('Delete data on this device?')} onClose={close}>
          <p className="smallnote lead">{t('Notes, documents, reminders, saved checks, family profiles, follow-ups and the chamber workspace go back to the start. It cannot be undone.')}</p>
          <Button onClick={resetData}>{SAMPLE_DATA ? t('Reset demo') : t('Delete')}</Button>
        </Sheet>
      )}
    </>
  );
}

export function ChangePassword() {
  const { t, serverText } = useLang();
  const { changePassword } = useAuth();
  const showToast = useToast();
  const goBack = useGoBack('/settings');
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.current) { setError(t('Enter your current password.')); return; }
    if (form.next.length < MIN_PASSWORD_LENGTH) { setError(t('The password must be at least 8 characters.')); return; }
    if (form.next !== form.confirm) { setError(t('The new passwords do not match.')); return; }
    if (form.next === form.current) { setError(t('The new password must be different from the current one')); return; }
    if (isEasyPassword(form.next)) { setError(t('This password is too easy to guess. Choose another one.')); return; }
    setBusy(true);
    try {
      await changePassword(form.current, form.next);
      goBack();
      showToast(t('Password changed. Other devices are signed out.'));
    } catch (err) {
      setError(serverText(err.message));
      setBusy(false);
    }
  };

  return (
    <SignedIn path="/settings/password">
      {() => (
        <form onSubmit={save}>
          <Title>{t('Change password')}</Title>
          <PasswordField label={t('Current password')} autoComplete="current-password" value={form.current} onChange={set('current')} />
          <PasswordField label={t('New password')} autoComplete="new-password" value={form.next} onChange={set('next')} hint={t('At least 8 characters')} />
          <PasswordField label={t('Confirm new password')} autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
          <FormError>{error}</FormError>
          <div className="sp18" />
          <Button type="submit" disabled={busy}>{busy ? t('Please wait…') : t('Save')}</Button>
        </form>
      )}
    </SignedIn>
  );
}

export function DeleteAccount() {
  const { t, serverText } = useLang();
  const { user, deleteAccount } = useAuth();
  const navigate = useNavigate();
  const showToast = useToast();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const remove = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { id } = user;
      await deleteAccount(password);
      navigate('/', { replace: true });
      forgetCare(id);
      showToast(t('Account deleted'));
    } catch (err) {
      setError(serverText(err.message));
      setBusy(false);
    }
  };

  // The account has just been deleted and Home is opening: no sign-in page that would lead back here.
  if (busy && !user) return null;
  return (
    <SignedIn path="/settings/delete-account">
      {() => (
        <form onSubmit={remove}>
          <Title>{t('Delete account')}</Title>
          <p className="section-copy">{t('This permanently deletes your account, saved checks and appointments, and your data on this device.')}</p>
          <PasswordField label={t('Enter your password to confirm')} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <FormError>{error}</FormError>
          <div className="sp18" />
          <Button type="submit" disabled={!password || busy}>{busy ? t('Please wait…') : t('Delete permanently')}</Button>
        </form>
      )}
    </SignedIn>
  );
}

export function VoiceAlerts() {
  const { t } = useLang();
  const { care, change } = useCare();
  const a = care.voiceAlerts;
  const locked = !care.notifications || !a.enabled;
  const set = (patch) => change(setVoiceAlerts, patch);

  // The voice assistant: "রাত ১১টা থেকে সকাল ৭টা পর্যন্ত চুপ থাকবেন". It is told what the hours are then, and whether alerts are spoken at all.
  useEffect(() => {
    const onVoice = (e) => {
      const now = { from: e.detail.from || a.quietStart, to: e.detail.to || a.quietEnd };
      change(setQuietHours, now.from, now.to);
      e.detail.now = { ...now, spoken: !locked };
    };
    window.addEventListener('voice-quiet-hours', onVoice);
    return () => window.removeEventListener('voice-quiet-hours', onVoice);
  }, [a.quietStart, a.quietEnd, locked, change]);

  return (
    <>
      <Title>{t('Voice alerts')}</Title>
      <Toggle
        alert label={t('Spoken alerts')} on={a.enabled} disabled={!care.notifications}
        onChange={(enabled) => { if (!enabled) stopSpeaking(); set({ enabled }); }}
      />
      {!care.notifications && <Button variant="secondary" to="/settings">{t('Enable notifications first')}</Button>}
      <div className={`alert-preferences${locked ? ' is-disabled' : ''}`}>
        <div className="detailrow alert-device"><span>{t('Device voice')}</span><strong>{t('System default')}</strong></div>
        <Field as="select" className="alert-language" label={t('Language')} value={a.language} disabled={locked} onChange={(e) => set({ language: e.target.value })}>
          <option value="app">{t('App language')}</option>
          <option value="bn">বাংলা</option>
          <option value="en">English</option>
        </Field>
        {ALERT_KINDS.map((k) => (
          <Toggle alert key={k.id} label={t(k.label)} on={a.types[k.id]} disabled={locked} onChange={() => change(toggleAlertKind, k.id)} />
        ))}
        <Toggle alert label={t('Private announcements')} on={a.private} disabled={locked} onChange={(on) => set({ private: on })} />
        <Toggle alert label={t('Quiet hours')} on={a.quiet} disabled={locked} onChange={(quiet) => set({ quiet })} />
        {a.quiet && (
          <div className="alert-timegrid">
            <Field label={t('From')} type="time" value={a.quietStart} disabled={locked} onChange={(e) => e.target.value && set({ quietStart: e.target.value })} />
            <Field label={t('Until')} type="time" value={a.quietEnd} disabled={locked} onChange={(e) => e.target.value && set({ quietEnd: e.target.value })} />
          </div>
        )}
      </div>
      <div className="sp12" />
      <Button icon="volume" to="/settings/voice-alerts/preview">{t('Preview alert')}</Button>
      <p className="smallnote alert-note">{t('Alerts are spoken while Veda is open on this device.')}</p>
    </>
  );
}

export function AlertPreview() {
  const { t, language } = useLang();
  const { care, change } = useCare();
  const showToast = useToast();
  const a = care.voiceAlerts;
  const spoken = alertLanguage(a, language);
  const text = sampleAlertText(a, spoken);
  const ready = care.notifications && a.enabled && a.types[a.sample];

  const play = () => {
    const result = speakAlert(text, spoken, () => showToast(t('Voice playback could not start.')));
    if (result === 'unsupported') showToast(t('Voice playback is unavailable in this browser.'));
    if (result === 'no-voice') showToast(t('This device has no voice for this language.'));
  };

  return (
    <>
      <Title>{t('Alert preview')}</Title>
      <Field as="select" className="plain-label" label={t('Alert type')} value={a.sample} onChange={(e) => { stopSpeaking(); change(setVoiceAlerts, { sample: e.target.value }); }}>
        {ALERT_KINDS.map((k) => <option key={k.id} value={k.id}>{t(k.label)}</option>)}
      </Field>
      <div className="spoken-preview">
        <div className="inlinebar"><strong>Veda</strong><Icon name="bell" size={20} /></div>
        <p lang={spoken}>{text}</p>
      </div>
      <div className="sp12" />
      <Button icon="volume" iconSize={19} disabled={!ready} onClick={play}>{t('Play sample')}</Button>
      <Button variant="plainlink" onClick={stopSpeaking}>{t('Stop')}</Button>
      {!ready && <p className="smallnote">{t('Enable this alert in settings to hear the sample.')}</p>}
      <Row lead="settings" label={t('Voice alert settings')} to="/settings/voice-alerts" />
      <p className="smallnote alert-note">{t('Alerts are spoken while Veda is open on this device.')}</p>
    </>
  );
}

/* Profile: the account, and the way into everything that belongs to it. */
import { useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { SAMPLE_DATA, useDemoScreens, useFollowUps } from '../../care/CareContext';
import { isEmail, phoneNumber } from '../../features/account/contactRules.js';
import { MIN_NAME_LENGTH } from '../../features/account/passwordRules.js';
import useChooseLanguage from '../../features/account/useChooseLanguage.js';
import { useAuth } from '../../context/AuthContext';
import { useWaitingVisits } from '../../features/doctors/useDoctors';
import usePendingBookings from '../../features/doctors/usePendingBookings.js';
import { useLang } from '../../i18n/LanguageContext';
import { authAPI } from '../../services/api';
import { squarePhoto } from '../../utils/photo.js';
import Icon from '../../ui/Icon';
import { Button, Field, FormError, Loading, PasswordField, PersonTop, Row, Section, Title } from '../../ui/kit';
import { useToast } from '../../ui/ToastContext';
import useGoBack from '../../ui/useGoBack.js';

export function Profile() {
  const { t } = useLang();
  const { user } = useAuth();
  const { count: waiting } = usePendingBookings();
  const waitingText = waiting === 1 ? t('1 new booking') : t('{n} new bookings', { n: waiting });
  const demo = useDemoScreens();
  const followUps = useFollowUps();
  // A doctor's own bookings that wait for their yes or no.
  const mine = useWaitingVisits();
  const mineText = mine === 1 ? t('1 booking waits for your answer') : mine ? t('{n} bookings wait for your answer', { n: mine }) : '';
  return (
    <>
      <h1 className="sr-only">{t('Profile')}</h1>
      <PersonTop large name={user?.name || t('Guest')} sub={user ? user.email : t('Not signed in')} photo={user?.avatar} />
      <Button variant="secondary" to={user ? '/profile/edit' : '/login?redirect=%2Fprofile'}>{user ? t('Edit profile') : t('Sign in')}</Button>
      <div className="list">
        <Row lead="heart" label={t('My health')} to="/my-health" />
        {followUps && <Row lead="calendar" label={t('Follow-ups')} to="/follow-ups" />}
        <Row lead="users" label={t('Family')} to="/family" />
        <Row lead="folder" label={t('Health documents')} to="/documents" />
        <Row lead="calendar" label={t('Appointments')} sub={mineText} to="/appointments" />
        <Row lead="bookmark" label={t('Saved care')} to="/saved" />
        <Row lead="volume" label={t('Voice alerts')} to="/settings/voice-alerts" />
        <Row lead="globe" label={t('Language')} to="/profile/language" />
        <Row lead="settings" label={t('Privacy & settings')} to="/settings" />
        {demo && <Row lead="doctor" label={t('Chamber workspace')} sub={SAMPLE_DATA ? '' : t('Demo')} to="/chamber" />}
        <Row lead="info" label={t('About Veda')} to="/about" />
        {user?.role === 'admin' && (
          <Row lead="shield" label={t('Admin')} sub={waiting ? waitingText : ''} to={waiting ? '/admin?section=consultations' : '/admin'} />
        )}
        {user && <Row lead="logout" label={t('Sign out')} onClick={() => window.dispatchEvent(new CustomEvent('veda-logout'))} />}
      </div>
    </>
  );
}

/** Sends guests to sign in, then back to the page they wanted. */
export function SignedIn({ path, children }) {
  const { user, loading } = useAuth();
  const { t } = useLang();
  if (user) return children(user);
  if (loading) return <Loading>{t('Loading…')}</Loading>;
  return <Navigate to={`/login?redirect=${encodeURIComponent(path)}`} replace />;
}

function EditForm({ user }) {
  const { t, serverText } = useLang();
  const { updateUser } = useAuth();
  const showToast = useToast();
  const goBack = useGoBack('/profile');
  const fileRef = useRef(null);
  const [form, setForm] = useState({ name: user.name || '', email: user.email || '', phone: user.phone || '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState('');
  const set = (key) => (e) => { setForm((f) => ({ ...f, [key]: e.target.value })); setError(''); };
  const email = form.email.trim();
  const newEmail = email.toLowerCase() !== (user.email || '').toLowerCase();

  const savePhoto = async (avatar) => {
    setError('');
    setBusy(true);
    try {
      updateUser((await authAPI.updateProfile({ avatar: await avatar() })).user);
      showToast(t('Profile updated'));
    } catch (err) {
      setError(serverText(err.message) || t('The photo could not be saved.'));
    } finally { setBusy(false); }
  };
  const onFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError(t('Choose an image file.')); return; }
    if (file.size > 10 * 1024 * 1024) { setError(t('The image must be under 10 MB.')); return; }
    savePhoto(() => squarePhoto(file));
  };

  const save = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim()) { setError(t('Enter your name.')); return; }
    if (form.name.trim().length < MIN_NAME_LENGTH) { setError(t('Enter your full name.')); return; }
    if (!isEmail(email)) { setError(serverText('Please enter a valid email address')); return; }
    const newPhone = form.phone.trim() !== (user.phone || '');
    if (newPhone && form.phone.trim() && !phoneNumber(form.phone)) { setError(serverText('Please enter a valid phone number')); return; }
    if (newEmail && !password) { setError(serverText('Enter your current password to change your email')); return; }
    setBusy(true);
    try {
      const res = await authAPI.updateProfile({ name: form.name.trim(), ...(newPhone && { phone: form.phone.trim() }), ...(newEmail && { email, currentPassword: password }) });
      updateUser(res.user);
      goBack();
      showToast(t('Profile updated'));
    } catch (err) {
      setError(serverText(err.message));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} noValidate>
      <Title>{t('Edit profile')}</Title>
      <Field label={t('Name')} value={form.name} maxLength={80} autoComplete="name" onChange={set('name')} />
      <Field label={t('Email')} type="email" value={form.email} autoComplete="email" onChange={set('email')} />
      {newEmail && isEmail(email) && (
        <>
          <p className="smallnote">{t('From now on you sign in with {email}.', { email })}</p>
          <PasswordField label={t('Current password')} value={password} autoComplete="current-password" onChange={(e) => { setPassword(e.target.value); setError(''); }} />
        </>
      )}
      <Field label={t('Mobile number')} type="tel" value={form.phone} autoComplete="tel" placeholder="+880 1XXX XXXXXX" onChange={set('phone')} />
      <div className="person photo-line">
        <div className="avatar">{user.avatar ? <img src={user.avatar} alt="" /> : <Icon name="user" size={24} />}</div>
        <input ref={fileRef} type="file" accept="image/*" onChange={onFile} hidden />
        <Button variant="text-button" disabled={busy} onClick={() => fileRef.current?.click()}>{user.avatar ? t('Change photo') : t('Add photo')}</Button>
        {user.avatar && <Button variant="text-button" disabled={busy} onClick={() => savePhoto(async () => '__REMOVE__')}>{t('Remove')}</Button>}
      </div>
      <FormError>{error}</FormError>
      <div className="sp18" />
      <Button type="submit" disabled={busy}>{busy ? t('Saving…') : t('Save')}</Button>
    </form>
  );
}

export const EditProfile = () => <SignedIn path="/profile/edit">{(user) => <EditForm key={user.id} user={user} />}</SignedIn>;

export function LanguagePage() {
  const { t, language } = useLang();
  const goBack = useGoBack('/profile');
  const choose = useChooseLanguage();
  return (
    <>
      <Title>{t('Language')}</Title>
      <div className="field">
        <select aria-label={t('Language')} value={language} onChange={(e) => choose(e.target.value)}>
          <option value="en">English</option>
          <option value="bn">বাংলা</option>
        </select>
      </div>
      <div className="sp12" />
      <Button onClick={goBack}>{t('Done')}</Button>
    </>
  );
}

const VALUES = [
  ['Plain language', 'Practical guidance in plain language.'],
  ['Private', 'You stay in control of your health information.'],
  ['Bilingual', 'Works naturally in Bangla and English.'],
  ['Responsible', 'Guidance only. It never replaces a doctor.'],
];

export function About() {
  const { t } = useLang();
  return (
    <>
      <Title>{t('About Veda')}</Title>
      <Section><p>{t('Veda is a bilingual health information and care navigation app.')} {t('It helps people understand common health concerns and choose a safe next step.')}</p></Section>
      {VALUES.map(([title, text]) => <Section key={title} title={t(title)}><p>{t(text)}</p></Section>)}
      <p className="mutedline">{t('For anything urgent or serious, see a registered doctor.')}</p>
      <Button to="/symptom-checker">{t('Check symptoms')}</Button>
    </>
  );
}

/* Sign in and create account. /login, or /login?mode=register */
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useVoice } from '../../context/VoiceContext';
import { isEmail, phoneNumber } from '../../features/account/contactRules.js';
import { MIN_NAME_LENGTH, MIN_PASSWORD_LENGTH, isEasyPassword } from '../../features/account/passwordRules.js';
import { useLang } from '../../i18n/LanguageContext';
import { safeRedirect } from '../../utils/format';
import { Button, Field, FormError, PasswordField, Title } from '../../ui/kit';
import Sheet from '../../ui/Sheet';
import { useToast } from '../../ui/ToastContext';

/** Shown under "Forgot password?" when set, for example a phone or WhatsApp number. */
const SUPPORT_CONTACT = (import.meta.env.VITE_SUPPORT_CONTACT || '').trim();

export default function AuthPage() {
  const { t, serverText, language } = useLang();
  const { user, lapsed, login, register } = useAuth();
  const { voiceEnabled, voiceLanguage, speak, listenForResponse, stopAsking } = useVoice();
  const showToast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const registering = params.get('mode') === 'register';
  const redirectTo = safeRedirect(params.get('redirect'), '/profile');

  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const set = (key) => (e) => { setForm((f) => ({ ...f, [key]: e.target.value })); setError(''); };

  // Signed in (just now, or already): continue to where they were going.
  useEffect(() => { if (user) navigate(redirectTo, { replace: true }); }, [user, navigate, redirectTo]);

  /* ---------- voice: takes the name on the sign-up form; the rest is typed ----------
     An email address or a phone number is easy to mishear, and one that is wrong but looks right is worse than none:
     in the voice test "rahima" was written "rohima", and a number lost four of its digits. A password is never said aloud. */
  const says = voiceLanguage === 'bn'; // the lines are in the language the voice speaks, which need not be the screens'
  const which = registering ? 'register' : 'login';
  const [askedOn, setAskedOn] = useState(''); // the form voice has already spoken on, so each is spoken on once
  useEffect(() => {
    if (!voiceEnabled || askedOn === which) return undefined;
    const typeTheRest = says ? 'ইমেইল ও পাসওয়ার্ড লিখে দিন।' : 'Please type your email and password.';
    const timer = setTimeout(() => {
      setAskedOn(which);
      if (!registering) { speak(typeTheRest); return; }
      listenForResponse(says ? 'আপনার পুরো নাম বলুন।' : 'Please say your full name.', (name) => {
        setForm((f) => ({ ...f, name: name.trim() }));
        speak(says ? `এবার ${typeTheRest}` : `Now type your email and password.`);
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [voiceEnabled, askedOn, which, registering, says, speak, listenForResponse]);

  useEffect(() => stopAsking, [stopAsking]);

  /* ---------- submit ---------- */
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    // The same rules as the server's, said here without waiting for it, and in the person's language: the browser's own
    // messages are in the phone's (noValidate on the form turns them off).
    if (registering && form.name.trim().length < MIN_NAME_LENGTH) { setError(t('Enter your full name.')); return; }
    if (!isEmail(form.email)) { setError(serverText('Please enter a valid email address')); return; }
    if (registering && form.phone.trim() && !phoneNumber(form.phone)) { setError(serverText('Please enter a valid phone number')); return; }
    if (!form.password) { setError(t('Enter your password.')); return; }
    if (registering) {
      if (form.password.length < MIN_PASSWORD_LENGTH) { setError(t('The password must be at least 8 characters.')); return; }
      if (isEasyPassword(form.password)) { setError(t('This password is too easy to guess. Choose another one.')); return; }
    }
    setBusy(true);
    try {
      if (registering) {
        await register({ email: form.email.trim(), password: form.password, name: form.name.trim(), phone: form.phone.trim(), language });
      } else {
        await login(form.email.trim(), form.password);
      }
      showToast(registering ? t('Account created') : t('Signed in'));
    } catch (err) {
      setError(serverText(err.message));
      setBusy(false);
    }
  };

  const otherMode = () => {
    const next = new URLSearchParams(params);
    if (registering) next.delete('mode');
    else next.set('mode', 'register');
    return `/login?${next}`;
  };

  return (
    <form onSubmit={submit} key={registering ? 'register' : 'login'} noValidate>
      <Title>{registering ? t('Create account') : t('Sign in')}</Title>
      {/* Sent here from "Apply to join": the page says why, or it looks like a wrong turn. */}
      {redirectTo.startsWith('/teleconsultation/apply') && <p className="section-copy">{t('To join as a doctor, first sign in or create an account.')}</p>}
      {/* The sign-in ended by itself: the app looks empty until they are back in. */}
      {lapsed && !registering && <p className="section-copy">{t('You were signed out. Sign in to get your reminders and notes back.')}</p>}
      {registering && <Field label={t('Name')} value={form.name} autoComplete="name" maxLength={80} required onChange={set('name')} />}
      <Field label={t('Email')} type="email" inputMode="email" value={form.email} autoComplete="email" placeholder="you@example.com" required onChange={set('email')} />
      {registering && (
        <Field label={t('Mobile number (optional)')} type="tel" inputMode="tel" value={form.phone} autoComplete="tel" placeholder="+880 1XXX XXXXXX" onChange={set('phone')} />
      )}
      <PasswordField
        label={t('Password')} value={form.password} required minLength={registering ? MIN_PASSWORD_LENGTH : undefined}
        autoComplete={registering ? 'new-password' : 'current-password'} onChange={set('password')}
        hint={registering ? t('At least 8 characters') : undefined}
      />
      {!registering && <Button variant="plainlink" onClick={() => setForgot(true)}>{t('Forgot password?')}</Button>}
      <FormError>{error}</FormError>
      <div className="sp12" />
      <Button type="submit" disabled={busy}>{busy ? t('Please wait…') : registering ? t('Create account') : t('Sign in')}</Button>
      <div className="sp12" />
      {/* A message about one form says nothing about the other. */}
      <Button variant="secondary" to={otherMode()} replace onClick={() => setError('')}>{registering ? t('I already have an account') : t('Create account')}</Button>

      {forgot && (
        <Sheet title={t('Forgot password?')} onClose={() => setForgot(false)}>
          <p className="smallnote lead">{t('Ask the Veda team to set a new password for you.')}</p>
          {SUPPORT_CONTACT && <p className="smallnote lead">{t('Contact: {contact}', { contact: SUPPORT_CONTACT })}</p>}
          <p className="smallnote lead">{t('Sign in with it, then change it under Privacy & settings.')}</p>
          <Button onClick={() => setForgot(false)}>{t('Done')}</Button>
        </Sheet>
      )}
    </form>
  );
}

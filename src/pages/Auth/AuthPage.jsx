/* Sign in and create account. /login, or /login?mode=register */
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useVoice } from '../../context/VoiceContext';
import { MIN_NAME_LENGTH, MIN_PASSWORD_LENGTH, isEasyPassword } from '../../features/account/passwordRules.js';
import { useLang } from '../../i18n/LanguageContext';
import { safeRedirect } from '../../utils/format';
import { Button, Field, FormError, PasswordField, Title } from '../../ui/kit';
import Sheet from '../../ui/Sheet';
import { useToast } from '../../ui/ToastContext';

/** Shown under "Forgot password?" when set, for example a phone or WhatsApp number. */
const SUPPORT_CONTACT = (import.meta.env.VITE_SUPPORT_CONTACT || '').trim();

export default function AuthPage() {
  const { t, serverText, bn, language } = useLang();
  const { user, lapsed, login, register } = useAuth();
  const { voiceEnabled, speak, listenForResponse, setPageBusy } = useVoice();
  const showToast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const registering = params.get('mode') === 'register';
  const redirectTo = safeRedirect(params.get('redirect'), '/profile');

  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [voiceField, setVoiceField] = useState(null); // the field the voice assistant is asking for
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  // Signed in (just now, or already): continue to where they were going.
  useEffect(() => { if (user) navigate(redirectTo, { replace: true }); }, [user, navigate, redirectTo]);

  /* ---------- voice: fills in name, email and phone; never the password ---------- */
  const finishVoice = useCallback((message) => {
    setVoiceField(null);
    setPageBusy(false);
    speak(message);
  }, [setPageBusy, speak]);

  const onVoice = useCallback((text) => {
    const said = text?.trim();
    if (!said) return;
    const typePassword = bn ? 'নিরাপত্তার জন্য পাসওয়ার্ডটি টাইপ করুন।' : 'For security, please type your password.';
    if (voiceField === 'name') {
      setForm((f) => ({ ...f, name: said }));
      setVoiceField('email');
    } else if (voiceField === 'email') {
      const email = said.toLowerCase().replace(/\s+(at|অ্যাট)\s+/g, '@').replace(/\s+(dot|ডট)\s+/g, '.').replace(/\s+/g, '');
      setForm((f) => ({ ...f, email }));
      if (!email.includes('@')) {
        setError(t('The email was not heard correctly. Please edit it.'));
        setVoiceField(null);
        setPageBusy(false);
      } else if (registering) setVoiceField('phone');
      else finishVoice(typePassword);
    } else if (voiceField === 'phone') {
      setForm((f) => ({ ...f, phone: said.replace(/[^\d+]/g, '') }));
      finishVoice(typePassword);
    }
  }, [voiceField, registering, bn, t, setPageBusy, finishVoice]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPageBusy(voiceEnabled);
      setVoiceField(voiceEnabled ? (registering ? 'name' : 'email') : null);
    }, 0);
    return () => clearTimeout(timer);
  }, [voiceEnabled, registering, setPageBusy]);

  useEffect(() => {
    if (!voiceField) return undefined;
    const prompts = bn
      ? { name: 'আপনার পুরো নাম বলুন।', email: 'আপনার ইমেইল বলুন। যেমন, নাম অ্যাট জিমেইল ডট কম।', phone: 'আপনার ফোন নম্বর বলুন।' }
      : { name: 'Please say your full name.', email: 'Please say your email address, including at and dot.', phone: 'Please say your phone number.' };
    const timer = setTimeout(() => listenForResponse(prompts[voiceField], onVoice), 250);
    return () => clearTimeout(timer);
  }, [voiceField, bn, listenForResponse, onVoice]);

  useEffect(() => () => setPageBusy(false), [setPageBusy]);

  /* ---------- submit ---------- */
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (registering) {
      // The same rules as the server's, said here without waiting for it.
      if (form.name.trim().length < MIN_NAME_LENGTH) { setError(t('Enter your full name.')); return; }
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
    <form onSubmit={submit} key={registering ? 'register' : 'login'}>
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

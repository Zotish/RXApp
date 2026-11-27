import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useVoice } from '../../context/VoiceContext';
import { safeRedirect } from '../../utils/format';
import './AuthPage.css';

export default function AuthPage({ language, setLanguage }) {
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState(searchParams.get('mode') === 'register' ? 'register' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [voiceStep, setVoiceStep] = useState(null);

  const { user, login, register } = useAuth();
  const bn = language === 'bn';
  const redirectTo = safeRedirect(searchParams.get('redirect'), '/dashboard');

  const navigate = useNavigate();
  const { voiceEnabled, speak, listenForResponse, setPageBusy, voiceLang } = useVoice();
  // Already signed in: nothing to do here.
  useEffect(() => {
    if (user) navigate(redirectTo, { replace: true });
  }, [user, navigate, redirectTo]);
  const isBangla = voiceLang.startsWith('bn');

  const handleVoiceResult = useCallback((text) => {
    if (!text || !text.trim()) return;
    const field = voiceStep;
    const clean = text.toLowerCase().trim();
    
    if (field === 'name') {
      setName(text.trim());
      setVoiceStep('email');
      return;
    }
    if (field === 'email') {
      const normalized = clean
        .replace(/\s+(at|অ্যাট)\s+/g, '@')
        .replace(/\s+(dot|ডট)\s+/g, '.')
        .replace(/\s+/g, '');
      setEmail(normalized);
      if (!normalized.includes('@')) {
        setError(isBangla ? 'ইমেইলটি ঠিকভাবে ধরা যায়নি। লিখে সংশোধন করুন।' : 'The email was not captured correctly. Please edit it.');
        setVoiceStep(null);
        setPageBusy(false);
        return;
      }
      setVoiceStep(mode === 'register' ? 'phone' : null);
      if (mode === 'login') {
        setPageBusy(false);
        speak(isBangla ? 'ইমেইল নেওয়া হয়েছে। নিরাপত্তার জন্য পাসওয়ার্ডটি টাইপ করুন।' : 'Email captured. For security, please type your password.');
      }
      return;
    }
    if (field === 'phone') {
      setPhone(clean.replace(/[^\d+]/g, ''));
      setVoiceStep(null);
      setPageBusy(false);
      speak(isBangla ? 'ফোন নম্বর নেওয়া হয়েছে। নিরাপত্তার জন্য পাসওয়ার্ডটি টাইপ করুন।' : 'Phone number captured. For security, please type your password.');
    }
  }, [voiceStep, mode, isBangla, setPageBusy, speak]);

  const askForField = useCallback((field) => {
    if (!voiceEnabled || !field) return;
    const prompts = isBangla
      ? { name: 'আপনার পুরো নাম বলুন।', email: 'আপনার ইমেইল বলুন। যেমন, নাম অ্যাট জিমেইল ডট কম।', phone: 'আপনার ফোন নম্বর বলুন।' }
      : { name: 'Please say your full name.', email: 'Please say your email address, including at and dot.', phone: 'Please say your phone number.' };
    listenForResponse(prompts[field], handleVoiceResult);
  }, [voiceEnabled, isBangla, listenForResponse, handleVoiceResult]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!voiceEnabled) {
        setVoiceStep(null);
        setPageBusy(false);
        return;
      }
      setPageBusy(true);
      setVoiceStep(mode === 'register' ? 'name' : 'email');
    }, 0);
    return () => clearTimeout(timer);
  }, [voiceEnabled, mode, setPageBusy]);

  useEffect(() => {
    if (!voiceStep) return;
    const timer = setTimeout(() => askForField(voiceStep), 250);
    return () => clearTimeout(timer);
  }, [voiceStep, askForField]);

  useEffect(() => {
    return () => setPageBusy(false);
  }, [setPageBusy]);

  const switchMode = (next) => {
    setMode(next);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (mode === 'register' && password.length < 8) {
      setError(bn ? 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।' : 'Password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await register({ email: email.trim(), password, name: name.trim(), phone: phone.trim(), language });
        if (setLanguage) setLanguage(language);
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const isLogin = mode === 'login';

  return (
    <main className="auth-page" id="auth-page">
      <div className="auth-card">
        <h1 className="auth-title">
          {isLogin ? (bn ? 'লগ ইন করুন' : 'Sign in to Veda') : (bn ? 'অ্যাকাউন্ট তৈরি করুন' : 'Create your account')}
        </h1>
        <p className="auth-subtitle">
          {isLogin
            ? (bn ? 'আপনার ইতিহাস ও অ্যাপয়েন্টমেন্ট দেখতে লগ ইন করুন।' : 'See your check history and appointments.')
            : (bn ? 'ফ্রি অ্যাকাউন্ট — ডাক্তারের অ্যাপয়েন্টমেন্ট নিতে প্রয়োজন।' : 'Free account — needed to book doctor appointments.')}
        </p>

        {error && <div className="notice notice-error auth-error" role="alert"><p>{error}</p></div>}

        <form onSubmit={handleSubmit} noValidate={false}>
          {!isLogin && (
            <div className="field">
              <label htmlFor="auth-name">{bn ? 'পূর্ণ নাম' : 'Full name'}</label>
              <input
                id="auth-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                maxLength={80}
                required
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="auth-email">{bn ? 'ইমেইল' : 'Email'}</label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
              required
            />
          </div>

          {!isLogin && (
            <div className="field">
              <label htmlFor="auth-phone">{bn ? 'মোবাইল নম্বর (ঐচ্ছিক)' : 'Mobile number (optional)'}</label>
              <input
                id="auth-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoComplete="tel"
                inputMode="tel"
                placeholder="+880 1XXX XXXXXX"
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="auth-password">{bn ? 'পাসওয়ার্ড' : 'Password'}</label>
            <div className="password-input">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                minLength={isLogin ? undefined : 8}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? (bn ? 'পাসওয়ার্ড লুকান' : 'Hide password') : (bn ? 'পাসওয়ার্ড দেখুন' : 'Show password')}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {!isLogin && <span className="field-hint">{bn ? 'কমপক্ষে ৮ অক্ষর' : 'At least 8 characters'}</span>}
          </div>

          <button type="submit" className="btn btn-primary btn-block auth-submit" disabled={loading} id="auth-submit-btn">
            {loading
              ? (bn ? 'অপেক্ষা করুন…' : 'Please wait…')
              : isLogin ? (bn ? 'লগ ইন' : 'Sign in') : (bn ? 'অ্যাকাউন্ট তৈরি করুন' : 'Create account')}
          </button>
        </form>

        <p className="auth-switch">
          {isLogin ? (bn ? 'অ্যাকাউন্ট নেই?' : 'New to Veda?') : (bn ? 'অ্যাকাউন্ট আছে?' : 'Already have an account?')}{' '}
          <button type="button" onClick={() => switchMode(isLogin ? 'register' : 'login')}>
            {isLogin ? (bn ? 'নিবন্ধন করুন' : 'Create an account') : (bn ? 'লগ ইন করুন' : 'Sign in')}
          </button>
        </p>
      </div>
    </main>
  );
}

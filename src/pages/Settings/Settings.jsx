/* =============================================
   VEDA - Settings
   Profile · Language · Password · Health summary · App · Delete account
   ============================================= */
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Camera, Download, Eye, EyeOff, Trash2, UserRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { authAPI, publicAPI } from '../../services/api';
import { downloadHealthReport } from './healthReport';
import './Settings.css';

const AVATAR_SIZE = 320;

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new window.Image();
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const canvas = document.createElement('canvas');
        canvas.width = Math.min(side, AVATAR_SIZE);
        canvas.height = canvas.width;
        canvas.getContext('2d').drawImage(
          img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height,
        );
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function Status({ state }) {
  if (!state) return null;
  return (
    <div className={`notice ${state.type === 'error' ? 'notice-error' : 'notice-success'}`} role={state.type === 'error' ? 'alert' : 'status'}>
      <p>{state.message}</p>
    </div>
  );
}

function PasswordField({ id, label, value, onChange, autoComplete, bn }) {
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="password-input">
        <input id={id} type={show ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={autoComplete} />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? (bn ? 'লুকান' : 'Hide password') : (bn ? 'দেখুন' : 'Show password')}>
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
}

export default function Settings({ language, setLanguage }) {
  const bn = language === 'bn';
  const { user, loading: authLoading, updateUser, changePassword, deleteAccount } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const requestedSection = params.get('section');
  const section = ['profile', 'data'].includes(requestedSection) ? requestedSection : null;
  const fileRef = useRef(null);

  const [profile, setProfile] = useState({ name: '', email: '', phone: '' });
  const [profileState, setProfileState] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarState, setAvatarState] = useState(null);

  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwState, setPwState] = useState(null);
  const [savingPw, setSavingPw] = useState(false);

  const [reportBusy, setReportBusy] = useState(false);
  const [reportState, setReportState] = useState(null);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePw, setDeletePw] = useState('');
  const [deleteState, setDeleteState] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) navigate(`/login?redirect=${encodeURIComponent(section ? `/settings?section=${section}` : '/settings')}`, { replace: true });
  }, [authLoading, user, navigate, section]);

  // Fill the form once the profile is known (and when another tab changes it).
  useEffect(() => {
    if (user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setProfile({ name: user.name || '', email: user.email || '', phone: user.phone || '' });
    }
  }, [user?.id, user?.name, user?.email, user?.phone]); // eslint-disable-line react-hooks/exhaustive-deps

  if (authLoading || !user) {
    return <div className="page-loading" role="status"><span className="page-loading-spinner" /></div>;
  }

  const dirty = profile.name.trim() !== (user.name || '')
    || profile.email.trim().toLowerCase() !== (user.email || '')
    || profile.phone.trim() !== (user.phone || '');

  const saveProfile = async (e) => {
    e.preventDefault();
    setProfileState(null);
    if (!profile.name.trim()) {
      setProfileState({ type: 'error', message: bn ? 'নাম খালি রাখা যাবে না।' : 'Name cannot be empty.' });
      return;
    }
    setSavingProfile(true);
    try {
      const res = await authAPI.updateProfile({
        name: profile.name.trim(),
        email: profile.email.trim(),
        phone: profile.phone.trim(),
      });
      updateUser(res.user);
      setProfileState({ type: 'success', message: bn ? 'প্রোফাইল সেভ হয়েছে।' : 'Profile saved.' });
    } catch (err) {
      setProfileState({ type: 'error', message: err.message });
    } finally {
      setSavingProfile(false);
    }
  };

  const onAvatarFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarState(null);
    if (!file.type.startsWith('image/')) {
      setAvatarState({ type: 'error', message: bn ? 'একটি ছবি ফাইল বেছে নিন।' : 'Please choose an image file.' });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setAvatarState({ type: 'error', message: bn ? 'ছবি ১০ MB-এর কম হতে হবে।' : 'The image must be under 10 MB.' });
      return;
    }
    setAvatarBusy(true);
    try {
      const res = await authAPI.updateProfile({ avatar: await compressImage(file) });
      updateUser(res.user);
    } catch (err) {
      setAvatarState({ type: 'error', message: err.message || (bn ? 'ছবি আপলোড হয়নি।' : 'Upload failed.') });
    } finally {
      setAvatarBusy(false);
    }
  };

  const removeAvatar = async () => {
    setAvatarBusy(true);
    setAvatarState(null);
    try {
      const res = await authAPI.updateProfile({ avatar: '__REMOVE__' });
      updateUser(res.user);
    } catch (err) {
      setAvatarState({ type: 'error', message: err.message });
    } finally {
      setAvatarBusy(false);
    }
  };

  const switchLanguage = (lang) => {
    if (lang === language) return;
    setLanguage(lang);
    updateUser({ language: lang });
    authAPI.updateProfile({ language: lang }).catch(() => { /* saved locally; synced next time */ });
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setPwState(null);
    if (!pw.current) {
      setPwState({ type: 'error', message: bn ? 'বর্তমান পাসওয়ার্ড দিন।' : 'Enter your current password.' });
      return;
    }
    if (pw.next.length < 8) {
      setPwState({ type: 'error', message: bn ? 'নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।' : 'The new password must be at least 8 characters.' });
      return;
    }
    if (pw.next !== pw.confirm) {
      setPwState({ type: 'error', message: bn ? 'নতুন পাসওয়ার্ড দুটি মিলছে না।' : 'The new passwords do not match.' });
      return;
    }
    setSavingPw(true);
    try {
      await changePassword(pw.current, pw.next);
      setPw({ current: '', next: '', confirm: '' });
      setPwState({ type: 'success', message: bn ? 'পাসওয়ার্ড পরিবর্তন হয়েছে। অন্য ডিভাইস থেকে লগ আউট করা হয়েছে।' : 'Password changed. You have been signed out on other devices.' });
    } catch (err) {
      setPwState({ type: 'error', message: err.message });
    } finally {
      setSavingPw(false);
    }
  };

  const downloadReport = async () => {
    setReportBusy(true);
    setReportState(null);
    try {
      let history = [];
      try {
        history = (await publicAPI.getMyHistory()).history || [];
      } catch {
        try { history = JSON.parse(localStorage.getItem('veda_local_history') || '[]'); } catch { history = []; }
      }
      await downloadHealthReport(user, history);
    } catch (err) {
      console.error(err);
      setReportState({ type: 'error', message: bn ? 'PDF তৈরি করা যায়নি।' : 'Could not create the PDF.' });
    } finally {
      setReportBusy(false);
    }
  };

  const confirmDelete = async (e) => {
    e.preventDefault();
    setDeleteState(null);
    setDeleting(true);
    try {
      await deleteAccount(deletePw);
      navigate('/', { replace: true });
    } catch (err) {
      setDeleteState({ type: 'error', message: err.message });
      setDeleting(false);
    }
  };

  return (
    <main className="settings-page" id="settings-page">
      <div className="settings-container stagger">
        <header className="page-head">
          <h1 className={section ? 'sr-only' : undefined}>{bn ? 'সেটিংস' : 'Settings'}</h1>
        </header>

        {/* Profile */}
        <section className="settings-card" aria-labelledby="s-profile" hidden={Boolean(section) && section !== 'profile'}>
          <h2 id="s-profile">{bn ? 'প্রোফাইল' : 'Profile'}</h2>

          <div className="avatar-row">
            {user.avatar
              ? <img src={user.avatar} alt="" className="avatar-img" />
              : <span className="avatar-img avatar-fallback" aria-hidden="true"><UserRound size={26} /></span>}
            <div className="avatar-actions">
              <input ref={fileRef} type="file" accept="image/*" onChange={onAvatarFile} hidden />
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()} disabled={avatarBusy}>
                <Camera size={15} /> {user.avatar ? (bn ? 'ছবি বদলান' : 'Change photo') : (bn ? 'ছবি যোগ করুন' : 'Add photo')}
              </button>
              {user.avatar && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={removeAvatar} disabled={avatarBusy}>
                  {bn ? 'সরান' : 'Remove'}
                </button>
              )}
            </div>
          </div>
          <Status state={avatarState} />

          <form onSubmit={saveProfile} className="settings-form">
            <div className="field">
              <label htmlFor="s-name">{bn ? 'নাম' : 'Name'}</label>
              <input id="s-name" value={profile.name} maxLength={80} autoComplete="name"
                onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))} />
            </div>
            <div className="field">
              <label htmlFor="s-email">{bn ? 'ইমেইল' : 'Email'}</label>
              <input id="s-email" type="email" value={profile.email} autoComplete="email"
                onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))} />
            </div>
            <div className="field">
              <label htmlFor="s-phone">{bn ? 'মোবাইল নম্বর' : 'Mobile number'}</label>
              <input id="s-phone" type="tel" value={profile.phone} autoComplete="tel" placeholder="+880 1XXX XXXXXX"
                onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))} />
            </div>
            <Status state={profileState} />
            <div className="settings-actions">
              <button type="submit" className="btn btn-primary" disabled={!dirty || savingProfile}>
                {savingProfile ? (bn ? 'সেভ হচ্ছে…' : 'Saving…') : (bn ? 'সেভ করুন' : 'Save changes')}
              </button>
            </div>
          </form>
        </section>

        {/* Language */}
        <section className="settings-card" aria-labelledby="s-lang" hidden={Boolean(section)}>
          <h2 id="s-lang">{bn ? 'ভাষা' : 'Language'}</h2>
          <div className="segmented" role="radiogroup" aria-labelledby="s-lang">
            {[['en', 'English'], ['bn', 'বাংলা']].map(([code, label]) => (
              <button
                key={code}
                type="button"
                role="radio"
                aria-checked={language === code}
                className={language === code ? 'active' : ''}
                onClick={() => switchLanguage(code)}
                lang={code}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        {/* Password */}
        <section className="settings-card" aria-labelledby="s-pw" hidden={Boolean(section)}>
          <h2 id="s-pw">{bn ? 'পাসওয়ার্ড পরিবর্তন' : 'Change password'}</h2>
          <form onSubmit={savePassword} className="settings-form">
            <PasswordField id="pw-current" bn={bn} label={bn ? 'বর্তমান পাসওয়ার্ড' : 'Current password'} autoComplete="current-password"
              value={pw.current} onChange={(e) => setPw((p) => ({ ...p, current: e.target.value }))} />
            <PasswordField id="pw-new" bn={bn} label={bn ? 'নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)' : 'New password (at least 8 characters)'} autoComplete="new-password"
              value={pw.next} onChange={(e) => setPw((p) => ({ ...p, next: e.target.value }))} />
            <PasswordField id="pw-confirm" bn={bn} label={bn ? 'নতুন পাসওয়ার্ড আবার লিখুন' : 'Confirm new password'} autoComplete="new-password"
              value={pw.confirm} onChange={(e) => setPw((p) => ({ ...p, confirm: e.target.value }))} />
            <Status state={pwState} />
            <div className="settings-actions">
              <button type="submit" className="btn btn-primary" disabled={savingPw}>
                {savingPw ? (bn ? 'অপেক্ষা করুন…' : 'Updating…') : (bn ? 'পাসওয়ার্ড বদলান' : 'Update password')}
              </button>
            </div>
          </form>
        </section>

        {/* Health summary + app */}
        <section className="settings-card" aria-labelledby="s-data" hidden={Boolean(section) && section !== 'data'}>
          <h2 id="s-data">{bn ? 'আপনার তথ্য' : 'Your data'}</h2>
          <div className="settings-row">
            <div>
              <strong>{bn ? 'স্বাস্থ্য সারাংশ (PDF)' : 'Health summary (PDF)'}</strong>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={downloadReport} disabled={reportBusy} id="btn-download-health-report">
              <Download size={15} /> {reportBusy ? (bn ? 'তৈরি হচ্ছে…' : 'Preparing…') : (bn ? 'ডাউনলোড' : 'Download')}
            </button>
          </div>
          <Status state={reportState} />
          <div className="settings-row">
            <div>
              <strong>{bn ? 'Veda অ্যাপ' : 'Veda app'}</strong>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.dispatchEvent(new CustomEvent('veda-trigger-install'))}>
              {bn ? 'ইনস্টল' : 'Install'}
            </button>
          </div>
        </section>

        {/* Danger zone */}
        <section className="settings-card settings-danger" aria-labelledby="s-delete" hidden={Boolean(section)}>
          <h2 id="s-delete">{bn ? 'অ্যাকাউন্ট মুছে ফেলুন' : 'Delete account'}</h2>
          <p className="settings-note">
            {bn
              ? 'আপনার অ্যাকাউন্ট, লক্ষণ পরীক্ষার ইতিহাস ও অ্যাপয়েন্টমেন্ট স্থায়ীভাবে মুছে যাবে।'
              : 'Permanently removes your account, symptom check history and appointments.'}
          </p>
          {!deleteOpen ? (
            <button type="button" className="btn btn-secondary btn-sm danger-outline" onClick={() => setDeleteOpen(true)}>
              <Trash2 size={15} /> {bn ? 'অ্যাকাউন্ট মুছুন' : 'Delete my account'}
            </button>
          ) : (
            <form onSubmit={confirmDelete} className="settings-form">
              <PasswordField id="delete-pw" bn={bn} label={bn ? 'নিশ্চিত করতে পাসওয়ার্ড দিন' : 'Enter your password to confirm'} autoComplete="current-password"
                value={deletePw} onChange={(e) => setDeletePw(e.target.value)} />
              <Status state={deleteState} />
              <div className="settings-actions">
                <button type="button" className="btn btn-secondary" onClick={() => { setDeleteOpen(false); setDeletePw(''); setDeleteState(null); }}>
                  {bn ? 'বাতিল' : 'Cancel'}
                </button>
                <button type="submit" className="btn btn-danger" disabled={!deletePw || deleting}>
                  {deleting ? (bn ? 'মুছে ফেলা হচ্ছে…' : 'Deleting…') : (bn ? 'স্থায়ীভাবে মুছুন' : 'Delete permanently')}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}

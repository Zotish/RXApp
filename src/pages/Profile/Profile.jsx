import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserRound, Languages, ChevronRight, Calendar, History, FileText, Settings, Info, Download, LogOut, ShieldCheck, PersonStanding } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useVoice } from '../../context/VoiceContext';
import { authAPI } from '../../services/api';

export default function Profile({ language = 'en', setLanguage }) {
  const { user, loading, updateUser, logout } = useAuth();
  const { setVoiceEnabled, resetDialog } = useVoice();
  const navigate = useNavigate();
  const bn = language === 'bn';
  const [showLanguage, setShowLanguage] = useState(false);
  const [languageError, setLanguageError] = useState(false);
  const [savingLanguage, setSavingLanguage] = useState(false);
  const chooseLanguage = async (next) => {
    setLanguageError(false);
    if (!user) { setLanguage(next); return; }
    if (next === language) return;
    setSavingLanguage(true);
    try {
      const response = await authAPI.updateProfile({ language: next });
      updateUser(response?.user || { language: next });
      setLanguage(next);
    } catch {
      setLanguageError(true);
    } finally { setSavingLanguage(false); }
  };
  const signOut = () => {
    setVoiceEnabled(false);
    resetDialog();
    logout();
    navigate('/');
  };
  const rows = [
    { icon: Languages, label: bn ? 'ভাষা' : 'Language', onClick: () => setShowLanguage(true) },
    { icon: PersonStanding, label: bn ? 'শরীরের অংশ দিয়ে খুঁজুন' : 'Search by body area', onClick: () => navigate('/body-map') },
    ...(user ? [{ icon: UserRound, label: bn ? 'ড্যাশবোর্ড' : 'Dashboard', onClick: () => navigate('/dashboard') }] : []),
    { icon: History, label: bn ? 'স্বাস্থ্য ইতিহাস' : 'Health history', onClick: () => navigate('/dashboard?view=history') },
    { icon: Calendar, label: bn ? 'অ্যাপয়েন্টমেন্ট' : 'Appointments', onClick: () => navigate('/teleconsultation?view=appointments') },
    { icon: FileText, label: bn ? 'স্বাস্থ্য রিপোর্ট' : 'Health report', onClick: () => navigate('/settings?section=data') },
    { icon: Settings, label: bn ? 'গোপনীয়তা ও সেটিংস' : 'Privacy & settings', onClick: () => navigate('/settings') },
    ...(user?.role === 'admin' ? [{ icon: ShieldCheck, label: bn ? 'অ্যাডমিন' : 'Admin', onClick: () => navigate('/admin') }] : []),
    { icon: Download, label: bn ? 'অ্যাপ ইনস্টল করুন' : 'Install app', onClick: () => window.dispatchEvent(new CustomEvent('veda-trigger-install')) },
    { icon: Info, label: bn ? 'Veda সম্পর্কে' : 'About Veda', onClick: () => navigate('/about') },
  ];
  if (loading) return <div className="page-loading" role="status"><span className="page-loading-spinner" aria-hidden="true" /><span className="sr-only">{bn ? 'লোড হচ্ছে' : 'Loading'}</span></div>;
  return (
    <main className="veda-profile-page" id="profile-page">
      {showLanguage ? (
        <section className="veda-profile-language" aria-labelledby="profile-language-title">
          <h1 id="profile-language-title">{bn ? 'ভাষা' : 'Language'}</h1>
          <div className="veda-language-options" role="group" aria-label={bn ? 'ভাষা' : 'Language'}>
            {[['en', 'English'], ['bn', 'বাংলা']].map(([code, label]) => (
              <button type="button" key={code} lang={code} className={language === code ? 'selected' : ''} aria-pressed={language === code} onClick={() => chooseLanguage(code)} disabled={savingLanguage}>{label}</button>
            ))}
          </div>
          {languageError && <div className="notice notice-error" role="alert"><p>{bn ? 'ভাষা সেভ হয়নি। আবার চেষ্টা করুন।' : 'Language could not be saved. Try again.'}</p></div>}
          <button type="button" className="btn btn-primary btn-block" disabled={savingLanguage} onClick={() => setShowLanguage(false)}>{bn ? 'সম্পন্ন' : 'Done'}</button>
        </section>
      ) : (
        <>
          <h1 className="sr-only">{bn ? 'প্রোফাইল' : 'Profile'}</h1>
          <div className="veda-profile-identity">
            <span className="veda-profile-avatar">{user?.avatar ? <img src={user.avatar} alt="" /> : <UserRound size={25} strokeWidth={1.8} aria-hidden="true" />}</span>
            <div><strong>{user?.name || (bn ? 'অতিথি' : 'Guest')}</strong>{user?.email && <span>{user.email}</span>}</div>
          </div>
          <button type="button" className={`btn btn-block ${user ? 'btn-secondary' : 'btn-primary'}`} onClick={() => navigate(user ? '/settings?section=profile' : '/login?redirect=%2Fprofile')}>
            {user ? (bn ? 'প্রোফাইল সম্পাদনা' : 'Edit profile') : (bn ? 'লগ ইন / নিবন্ধন' : 'Sign in / Create account')}
          </button>
          <div className="veda-profile-links">
            {rows.map(({ icon: Icon, label, onClick }) => <button type="button" className="veda-profile-row" key={label} onClick={onClick}><Icon size={20} strokeWidth={1.8} aria-hidden="true" /><span>{label}</span><ChevronRight size={17} aria-hidden="true" /></button>)}
            {user && <button type="button" className="veda-profile-row" onClick={signOut}><LogOut size={20} strokeWidth={1.8} aria-hidden="true" /><span>{bn ? 'লগ আউট' : 'Sign out'}</span><ChevronRight size={17} aria-hidden="true" /></button>}
          </div>
        </>
      )}
    </main>
  );
}

import { useCallback, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, UserRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useVoice } from '../../context/VoiceContext';
import VoiceButton from '../VoiceAssistant/VoiceButton';
import './Navbar.css';

const VOICE_PAGES = new Set(['/', '/symptom-checker', '/first-aid', '/nearby', '/teleconsultation', '/body-map']);
const PRIMARY_PAGES = new Set(['/', '/first-aid', '/nearby', '/teleconsultation', '/profile']);

export default function Navbar({ language }) {
  const { user, logout } = useAuth();
  const { voiceEnabled, setVoiceEnabled, resetDialog } = useVoice();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const bn = language === 'bn';
  const showVoice = VOICE_PAGES.has(pathname) || voiceEnabled;
  const signOut = useCallback(() => {
    setVoiceEnabled(false);
    resetDialog();
    logout();
    navigate('/');
  }, [setVoiceEnabled, resetDialog, logout, navigate]);

  // Preserve the voice assistant's existing menu and sign-out event contract.
  useEffect(() => {
    const open = () => navigate('/profile');
    window.addEventListener('veda-open-menu', open);
    window.addEventListener('veda-logout', signOut);
    return () => {
      window.removeEventListener('veda-open-menu', open);
      window.removeEventListener('veda-logout', signOut);
    };
  }, [navigate, signOut]);

  const goBack = () => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else navigate('/');
  };

  return (
    <header className="navbar veda-header" id="main-navbar">
      <div className="navbar-inner veda-header-inner">
        <div className="veda-header-left">
          {!PRIMARY_PAGES.has(pathname) && (
            <button type="button" className="veda-icon-button" onClick={goBack} aria-label={bn ? 'ফিরে যান' : 'Go back'}>
              <ChevronLeft size={22} aria-hidden="true" />
            </button>
          )}
          <button type="button" className="navbar-logo" onClick={() => navigate('/')} id="navbar-logo" aria-label={bn ? 'Veda হোম' : 'Veda home'}>
            <span className="navbar-logo-text">Veda</span>
          </button>
        </div>
        <div className="navbar-actions veda-header-actions">
          {showVoice && <VoiceButton />}
          <button type="button" className="veda-icon-button veda-profile-button" onClick={() => navigate('/profile')} aria-label={bn ? 'প্রোফাইল' : 'Profile'} aria-current={pathname === '/profile' ? 'page' : undefined}>
            {user?.avatar ? <img src={user.avatar} alt="" /> : <UserRound size={22} strokeWidth={1.8} aria-hidden="true" />}
          </button>
        </div>
      </div>
    </header>
  );
}

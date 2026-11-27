import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, LayoutDashboard, LogOut, Menu, Settings, ShieldCheck, UserRound, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useVoice } from '../../context/VoiceContext';
import { authAPI } from '../../services/api';
import './Navbar.css';

export default function Navbar({ language, setLanguage }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef(null);
  const { user, logout, updateUser } = useAuth();
  const { setVoiceEnabled, resetDialog } = useVoice();
  const navigate = useNavigate();
  const location = useLocation();
  const bn = language === 'bn';

  const links = [
    { path: '/symptom-checker', label: bn ? 'লক্ষণ যাচাই' : 'Check symptoms' },
    { path: '/first-aid', label: bn ? 'প্রাথমিক চিকিৎসা' : 'First aid' },
    { path: '/nearby', label: bn ? 'হাসপাতাল' : 'Hospitals' },
    { path: '/teleconsultation', label: bn ? 'ডাক্তার' : 'Doctors' },
  ];
  const secondaryLinks = [
    { path: '/body-map', label: bn ? 'বডি ম্যাপ' : 'Body map' },
    { path: '/about', label: bn ? 'Veda সম্পর্কে' : 'About Veda' },
  ];

  const toggleLanguage = () => {
    const next = bn ? 'en' : 'bn';
    setLanguage(next);
    if (user) {
      updateUser({ language: next });
      authAPI.updateProfile({ language: next }).catch(() => {});
    }
  };

  const signOut = useCallback(() => {
    setVoiceEnabled(false);
    resetDialog();
    logout();
    setAccountOpen(false);
    setMenuOpen(false);
    navigate('/');
  }, [setVoiceEnabled, resetDialog, logout, navigate]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Route changes close any open menu.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMenuOpen(false);
    setAccountOpen(false);
  }, [location.pathname]);

  // Voice commands can open the menu or sign out.
  useEffect(() => {
    const open = () => setMenuOpen(true);
    window.addEventListener('veda-open-menu', open);
    window.addEventListener('veda-logout', signOut);
    return () => {
      window.removeEventListener('veda-open-menu', open);
      window.removeEventListener('veda-logout', signOut);
    };
  }, [signOut]);

  // Close the account menu on outside click / Escape.
  useEffect(() => {
    if (!accountOpen && !menuOpen) return undefined;
    const onClick = (e) => {
      if (accountRef.current && !accountRef.current.contains(e.target)) setAccountOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { setAccountOpen(false); setMenuOpen(false); }
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [accountOpen, menuOpen]);

  const isActive = (path) => location.pathname.startsWith(path);
  const firstName = (user?.name || '').split(' ')[0] || (bn ? 'প্রোফাইল' : 'Account');

  const accountItems = user ? [
    { path: '/dashboard', icon: LayoutDashboard, label: bn ? 'ড্যাশবোর্ড' : 'Dashboard' },
    { path: '/settings', icon: Settings, label: bn ? 'সেটিংস' : 'Settings' },
    ...(user.role === 'admin' ? [{ path: '/admin', icon: ShieldCheck, label: bn ? 'অ্যাডমিন' : 'Admin' }] : []),
  ] : [];

  const avatar = () => (
    user?.avatar
      ? <img src={user.avatar} alt="" className="nav-avatar" />
      : <span className="nav-avatar nav-avatar-fallback" aria-hidden="true"><UserRound size={15} /></span>
  );

  return (
    <header className={`navbar ${scrolled ? 'scrolled' : ''}`} id="main-navbar">
      <div className="navbar-inner">
        <button className="navbar-logo" onClick={() => navigate('/')} id="navbar-logo" aria-label={bn ? 'Veda হোম' : 'Veda home'}>
          <span className="navbar-logo-icon" aria-hidden="true">✚</span>
          <span className="navbar-logo-text">Veda</span>
        </button>

        <nav className="navbar-links" aria-label={bn ? 'প্রধান মেনু' : 'Primary'}>
          {links.map((item) => (
            <button
              key={item.path}
              className={`nav-link ${isActive(item.path) ? 'active' : ''}`}
              aria-current={isActive(item.path) ? 'page' : undefined}
              onClick={() => navigate(item.path)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="navbar-actions">
          <button
            type="button"
            className="nav-language"
            onClick={toggleLanguage}
            aria-label={bn ? 'Switch to English' : 'বাংলায় দেখুন'}
            id="language-selector"
            lang={bn ? 'en' : 'bn'}
          >
            {bn ? 'EN' : 'বাং'}
          </button>

          {user ? (
            <div className="nav-account-wrap" ref={accountRef}>
              <button
                type="button"
                className={`nav-account ${accountOpen ? 'open' : ''}`}
                onClick={() => setAccountOpen((o) => !o)}
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                id="nav-dashboard"
              >
                {avatar()}
                <span className="nav-account-name">{firstName}</span>
                <ChevronDown size={15} aria-hidden="true" />
              </button>
              {accountOpen && (
                <div className="nav-menu" role="menu">
                  <div className="nav-menu-head">
                    <strong>{user.name}</strong>
                    <span>{user.email}</span>
                  </div>
                  {accountItems.map(({ path, icon: Icon, label }) => (
                    <button key={path} role="menuitem" className="nav-menu-item" onClick={() => navigate(path)}>
                      <Icon size={16} aria-hidden="true" /> {label}
                    </button>
                  ))}
                  <button role="menuitem" className="nav-menu-item danger" onClick={signOut} id="nav-logout">
                    <LogOut size={16} aria-hidden="true" /> {bn ? 'লগ আউট' : 'Sign out'}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button type="button" className="nav-signin" onClick={() => navigate('/login')} id="nav-login">
              {bn ? 'লগ ইন' : 'Sign in'}
            </button>
          )}

          <button
            className="mobile-menu-btn"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={menuOpen ? (bn ? 'মেনু বন্ধ করুন' : 'Close menu') : (bn ? 'মেনু খুলুন' : 'Open menu')}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            id="mobile-menu-toggle"
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <>
          <div className="mobile-menu-backdrop" onClick={() => setMenuOpen(false)} aria-hidden="true" />
          <nav className="mobile-menu" id="mobile-menu" aria-label={bn ? 'মেনু' : 'Menu'}>
            {user && (
              <div className="mobile-menu-user">
                {avatar()}
                <div>
                  <strong>{user.name}</strong>
                  <span>{user.email}</span>
                </div>
              </div>
            )}
            {[...links, ...secondaryLinks].map((item) => (
              <button key={item.path} className={`mobile-menu-item ${isActive(item.path) ? 'active' : ''}`} onClick={() => navigate(item.path)}>
                {item.label}
              </button>
            ))}
            <div className="mobile-menu-divider" />
            {user ? (
              <>
                {accountItems.map(({ path, icon: Icon, label }) => (
                  <button key={path} className={`mobile-menu-item ${isActive(path) ? 'active' : ''}`} onClick={() => navigate(path)}>
                    <Icon size={17} aria-hidden="true" /> {label}
                  </button>
                ))}
                <button className="mobile-menu-item danger" onClick={signOut}>
                  <LogOut size={17} aria-hidden="true" /> {bn ? 'লগ আউট' : 'Sign out'}
                </button>
              </>
            ) : (
              <button className="btn btn-primary btn-block" onClick={() => navigate('/login')}>
                {bn ? 'লগ ইন / নিবন্ধন' : 'Sign in / Create account'}
              </button>
            )}
          </nav>
        </>
      )}
    </header>
  );
}

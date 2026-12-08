import { useLocation, useNavigate } from 'react-router-dom';
import { Home, ShieldPlus, MapPin, Stethoscope, UserRound } from 'lucide-react';
import './BottomNav.css';

const PROFILE_ROUTES = ['/profile', '/dashboard', '/settings', '/login', '/about', '/admin'];
export default function BottomNav({ language = 'en' }) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const appointmentsView = pathname === '/teleconsultation' && new URLSearchParams(search).get('view') === 'appointments';
  const bn = language === 'bn';
  const items = [
    { path: '/', icon: Home, label: bn ? 'হোম' : 'Home', matches: ['/', '/symptom-checker', '/body-map'] },
    { path: '/first-aid', icon: ShieldPlus, label: bn ? 'প্রাথমিক চিকিৎসা' : 'First aid', matches: ['/first-aid'] },
    { path: '/nearby', icon: MapPin, label: bn ? 'কাছাকাছি' : 'Nearby', matches: ['/nearby'] },
    { path: '/teleconsultation', icon: Stethoscope, label: bn ? 'ডাক্তার' : 'Doctors', matches: ['/teleconsultation'] },
    { path: '/profile', icon: UserRound, label: bn ? 'প্রোফাইল' : 'Profile', matches: PROFILE_ROUTES },
  ];
  return (
    <nav className="bottom-nav veda-bottom-nav" aria-label={bn ? 'মূল মেনু' : 'Main menu'}>
      {items.map(({ path, icon: Icon, label, matches }) => {
        const active = appointmentsView ? path === '/profile' : matches.some((route) => pathname === route || (route !== '/' && pathname.startsWith(`${route}/`)));
        return (
          <button key={path} type="button" className={`bottom-nav-item ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => navigate(path)}>
            <Icon size={23} strokeWidth={active ? 2.3 : 1.8} aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}

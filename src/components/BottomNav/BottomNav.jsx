import { useLocation, useNavigate } from 'react-router-dom';
import { Home, Search, ShieldPlus, MapPin, Stethoscope } from 'lucide-react';
import './BottomNav.css';

export default function BottomNav({ language = 'en' }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const bn = language === 'bn';

  const items = [
    { path: '/', icon: Home, label: bn ? 'হোম' : 'Home' },
    { path: '/symptom-checker', icon: Search, label: bn ? 'লক্ষণ' : 'Check' },
    { path: '/first-aid', icon: ShieldPlus, label: bn ? 'ফার্স্ট এইড' : 'First aid' },
    { path: '/nearby', icon: MapPin, label: bn ? 'হাসপাতাল' : 'Hospitals' },
    { path: '/teleconsultation', icon: Stethoscope, label: bn ? 'ডাক্তার' : 'Doctors' },
  ];

  return (
    <nav className="bottom-nav" aria-label={bn ? 'মূল মেনু' : 'Main menu'}>
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.path === '/' ? pathname === '/' : pathname.startsWith(item.path);
        return (
          <button
            key={item.path}
            type="button"
            className={`bottom-nav-item ${active ? 'active' : ''}`}
            aria-current={active ? 'page' : undefined}
            onClick={() => navigate(item.path)}
          >
            <Icon size={20} strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

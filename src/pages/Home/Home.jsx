import { useNavigate } from 'react-router-dom';
import { ChevronRight, MapPin, Phone, ShieldPlus, Stethoscope } from 'lucide-react';
import ConditionFinder from '../../features/conditions/ConditionFinder';
import './Home.css';

export default function Home({ language = 'en' }) {
  const navigate = useNavigate();
  const bn = language === 'bn';

  const shortcuts = [
    {
      path: '/first-aid',
      icon: ShieldPlus,
      title: bn ? 'প্রাথমিক চিকিৎসা' : 'First aid',
      desc: bn ? 'জরুরি অবস্থায় ধাপে ধাপে করণীয়' : 'Step-by-step help for emergencies',
    },
    {
      path: '/nearby',
      icon: MapPin,
      title: bn ? 'কাছের হাসপাতাল' : 'Nearby hospitals',
      desc: bn ? 'আপনার কাছের চিকিৎসাকেন্দ্র খুঁজুন' : 'Find care close to you',
    },
    {
      path: '/teleconsultation',
      icon: Stethoscope,
      title: bn ? 'ডাক্তারের পরামর্শ' : 'Talk to a doctor',
      desc: bn ? 'অনলাইনে অ্যাপয়েন্টমেন্ট নিন' : 'Book an online consultation',
    },
  ];

  return (
    <main className="home-page" id="home-page">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-shell home-hero-inner">
          <h1 id="home-title">{bn ? 'আজ কেমন বোধ করছেন?' : 'How are you feeling today?'}</h1>
          <p className="home-lead">
            {bn
              ? 'রোগ বা লক্ষণের নাম লিখুন, বয়স বেছে নিন — সহজ ভাষায় করণীয় দেখুন।'
              : 'Type a condition or symptom, choose the age, and see clear next steps.'}
          </p>
          <ConditionFinder language={language} variant="hero" />
          <button type="button" className="home-bodymap-link" onClick={() => navigate('/body-map')}>
            {bn ? 'নাম জানেন না? শরীরের অংশ থেকে খুঁজুন' : 'Not sure what it is? Use the body map'}
            <ChevronRight size={15} aria-hidden="true" />
          </button>
        </div>
      </section>

      <section className="home-section" aria-label={bn ? 'অন্যান্য সেবা' : 'More help'}>
        <div className="home-shell">
          <div className="home-emergency" role="note">
            <div>
              <strong>{bn ? 'জরুরি অবস্থা?' : 'Emergency?'}</strong>
              <span>
                {bn
                  ? 'বুকে ব্যথা, শ্বাসকষ্ট, অজ্ঞান হওয়া বা অতিরিক্ত রক্তপাত হলে এখনই কল করুন।'
                  : 'For chest pain, trouble breathing, fainting or heavy bleeding, call now.'}
              </span>
            </div>
            <a href="tel:999" className="btn btn-danger">
              <Phone size={16} aria-hidden="true" /> {bn ? '৯৯৯-এ কল করুন' : 'Call 999'}
            </a>
          </div>

          <div className="home-shortcuts">
            {shortcuts.map(({ path, icon: Icon, title, desc }) => (
              <button key={path} type="button" className="home-shortcut" onClick={() => navigate(path)}>
                <span className="home-shortcut-icon" aria-hidden="true"><Icon size={20} /></span>
                <span className="home-shortcut-copy">
                  <strong>{title}</strong>
                  <small>{desc}</small>
                </span>
                <ChevronRight size={18} className="home-shortcut-arrow" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      </section>

      <footer className="home-footer">
        <div className="home-shell home-footer-row">
          <p>
            {bn
              ? 'Veda প্রাথমিক স্বাস্থ্য তথ্য দেয়; এটি চিকিৎসকের বিকল্প নয়।'
              : 'Veda offers general health information and does not replace a doctor.'}
          </p>
          <button type="button" onClick={() => navigate('/about')}>{bn ? 'Veda সম্পর্কে' : 'About Veda'}</button>
        </div>
      </footer>
    </main>
  );
}

import { useNavigate } from 'react-router-dom';
import { ArrowRight, Languages, LockKeyhole, ShieldCheck, MessageSquareText, Info } from 'lucide-react';
import './About.css';

const COPY = {
  en: {
    title: 'About Veda',
    intro: 'Veda helps people understand common health concerns and choose a safe next step, in Bangla or English.',
    values: [
      { icon: MessageSquareText, title: 'Clear', desc: 'Practical guidance in plain language.' },
      { icon: LockKeyhole, title: 'Private', desc: 'You stay in control of your health information.' },
      { icon: Languages, title: 'Bilingual', desc: 'Works naturally in Bangla and English.' },
      { icon: ShieldCheck, title: 'Responsible', desc: 'Guidance only. It never replaces a doctor.' },
    ],
    safety: 'For anything urgent or serious, see a registered doctor.',
    cta: 'Check symptoms',
  },
  bn: {
    title: 'Veda সম্পর্কে',
    intro: 'Veda সাধারণ স্বাস্থ্য সমস্যা বুঝতে এবং নিরাপদ পরবর্তী পদক্ষেপ বেছে নিতে সাহায্য করে, বাংলা ও ইংরেজিতে।',
    values: [
      { icon: MessageSquareText, title: 'সহজ', desc: 'জটিল শব্দ ছাড়া পরিষ্কার নির্দেশনা।' },
      { icon: LockKeyhole, title: 'ব্যক্তিগত', desc: 'আপনার স্বাস্থ্যতথ্যের নিয়ন্ত্রণ আপনার কাছেই।' },
      { icon: Languages, title: 'দ্বিভাষিক', desc: 'বাংলা ও ইংরেজি দুই ভাষাতেই ব্যবহার করা যায়।' },
      { icon: ShieldCheck, title: 'দায়িত্বশীল', desc: 'শুধু নির্দেশনা দেয়, চিকিৎসকের বিকল্প নয়।' },
    ],
    safety: 'জরুরি বা গুরুতর সমস্যায় নিবন্ধিত চিকিৎসকের পরামর্শ নিন।',
    cta: 'লক্ষণ যাচাই করুন',
  },
};

export default function About({ language = 'en' }) {
  const navigate = useNavigate();
  const copy = language === 'bn' ? COPY.bn : COPY.en;

  return (
    <main className="about-page" id="about-page">
      <div className="about-container">
        <header className="page-head">
          <h1>{copy.title}</h1>
          <p>{copy.intro}</p>
        </header>

        <ul className="about-values stagger">
          {copy.values.map(({ icon: Icon, title, desc }) => (
            <li key={title} className="lift">
              <span className="about-value-icon"><Icon size={20} aria-hidden="true" /></span>
              <div>
                <h2>{title}</h2>
                <p>{desc}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="notice notice-warning" role="note">
          <Info size={18} aria-hidden="true" />
          <p>{copy.safety}</p>
        </div>

        <button type="button" className="btn btn-primary about-cta" onClick={() => navigate('/symptom-checker')} id="about-try-now">
          {copy.cta} <ArrowRight size={17} aria-hidden="true" />
        </button>
      </div>
    </main>
  );
}

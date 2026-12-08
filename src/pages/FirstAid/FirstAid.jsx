import { useState, useEffect } from 'react';
import {
  ArrowLeft, Phone, Search, Wind, Droplet, Flame, Zap, Bone, ThermometerSun, PersonStanding, HeartPulse, Waves, Brain,
} from 'lucide-react';
import { getLocalized } from '../../data/medicalData';
import { firstAidGuides } from '../../data/firstAidGuides';
import { t } from '../../i18n/translations';
import { useVoice } from '../../context/VoiceContext';
import './FirstAid.css';

const ICONS = {
  choking: Wind,
  bleeding: Droplet,
  burns: Flame,
  burn: Flame,
  electric_shock: Zap,
  fracture: Bone,
  heatstroke: ThermometerSun,
  fainting: PersonStanding,
  drowning: Waves,
  seizure: Brain,
};

function GuideIcon({ id, size = 22 }) {
  const Icon = ICONS[id] || HeartPulse;
  return <Icon size={size} aria-hidden="true" />;
}

export default function FirstAid({ language = 'en' }) {
  const [selectedAction, setSelectedAction] = useState(null);
  const [guideQuery, setGuideQuery] = useState('');
  const [voiceStepIndex, setVoiceStepIndex] = useState(-1);
  const bn = language === 'bn';
  const L = (key) => t(key, language);
  const g = (action, field) => getLocalized(action, field, language);
  const urgencyLabel = (urgency) => L(`urgency_${urgency}`) || urgency;
  const { setPageBusy, speak } = useVoice();
  const visibleGuides = firstAidGuides.filter((action) => {
    const q = guideQuery.trim().toLowerCase();
    return !q || `${action.title} ${g(action, 'title') || ''}`.toLowerCase().includes(q);
  });

  const open = (action) => {
    setSelectedAction(action);
    setVoiceStepIndex(-1);
    window.scrollTo(0, 0);
  };
  const close = () => {
    setSelectedAction(null);
    setVoiceStepIndex(-1);
  };

  // Voice: pick a guide, step through it, or call 999.
  useEffect(() => {
    const handleFirstAidSelect = (e) => {
      const { type } = e.detail;
      if (!type) return;
      const match = firstAidGuides.find((a) => a.id === type);
      if (match) {
        setSelectedAction(match);
        setVoiceStepIndex(-1);
        setPageBusy(false);
      }
    };

    const handleFirstAidStep = (e) => {
      const { action } = e.detail;
      if (action === 'emergency') {
        window.location.href = 'tel:999';
      } else if ((action === 'next' || action === 'prev') && selectedAction) {
        const steps = getLocalized(selectedAction, 'steps', language) || selectedAction.steps || [];
        setVoiceStepIndex((previous) => {
          const next = action === 'next'
            ? Math.min(previous + 1, steps.length - 1)
            : Math.max(previous - 1, 0);
          const step = steps[next];
          if (step) {
            speak(language === 'bn' ? `ধাপ ${next + 1}: ${step}` : `Step ${next + 1}: ${step}`);
            requestAnimationFrame(() => document.getElementById(`firstaid-step-${next}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
          }
          return next;
        });
      }
    };

    const handlePageCommand = (e) => {
      const { lower } = e.detail;
      if (!lower) return;
      if (lower.includes('ফিরে') || lower.includes('back') || lower.includes('বন্ধ')) {
        setSelectedAction(null);
        setVoiceStepIndex(-1);
      } else if (lower.includes('৯৯৯') || lower.includes('999') || lower.includes('জরুরী')) {
        window.location.href = 'tel:999';
      } else {
        const match = firstAidGuides.find((a) => {
          const title = (getLocalized(a, 'title', language) || a.title).toLowerCase();
          return title.includes(lower) || lower.includes(title.substring(0, 4));
        });
        if (match) setSelectedAction(match);
      }
    };

    window.addEventListener('voice-first-aid-select', handleFirstAidSelect);
    window.addEventListener('voice-first-aid-step', handleFirstAidStep);
    window.addEventListener('voice-page-command', handlePageCommand);
    return () => {
      window.removeEventListener('voice-first-aid-select', handleFirstAidSelect);
      window.removeEventListener('voice-first-aid-step', handleFirstAidStep);
      window.removeEventListener('voice-page-command', handlePageCommand);
      setPageBusy(false);
    };
  }, [language, selectedAction, setPageBusy, speak]);

  const callButton = (
    <a href="tel:999" className="btn btn-danger">
      <Phone size={17} aria-hidden="true" /> {bn ? '৯৯৯-এ কল করুন' : 'Call 999'}
    </a>
  );

  if (selectedAction) {
    const steps = g(selectedAction, 'steps') || selectedAction.steps || [];
    return (
      <main className="firstaid-page" id="first-aid-page">
        <div className="firstaid-container">
          <button type="button" className="btn btn-ghost btn-sm firstaid-back" onClick={close} id="firstaid-back-btn">
            <ArrowLeft size={16} aria-hidden="true" /> {bn ? 'সব নির্দেশনা' : 'All guides'}
          </button>

          <header className="firstaid-detail-head">
            <span className="firstaid-icon firstaid-icon-lg"><GuideIcon id={selectedAction.id} size={26} /></span>
            <div>
              <h1>{g(selectedAction, 'title') || selectedAction.title}</h1>
              <span className={`firstaid-urgency urgency-${selectedAction.urgency}`}>{urgencyLabel(selectedAction.urgency)}</span>
            </div>
          </header>

          <ol className="firstaid-steps stagger" id="firstaid-steps">
            {steps.map((step, i) => (
              <li key={i} id={`firstaid-step-${i}`} className={voiceStepIndex === i ? 'active' : undefined}>
                <span className="firstaid-step-num" aria-hidden="true">{bn ? (i + 1).toLocaleString('bn-BD') : i + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          <div className="firstaid-detail-call">{callButton}</div>
        </div>
      </main>
    );
  }

  return (
    <main className="firstaid-page" id="first-aid-page">
      <div className="firstaid-container">
        {/* Same layout as Check symptoms: small label on the left, the main action on the right. */}
        <h1 className="sr-only">{bn ? 'প্রাথমিক চিকিৎসা' : 'First aid'}</h1>
        <div className="list-head firstaid-bar">
          <label className="veda-guide-search">
            <Search size={19} aria-hidden="true" />
            <span className="sr-only">{bn ? 'নির্দেশনা খুঁজুন' : 'Search guides'}</span>
            <input type="search" value={guideQuery} onChange={(e) => setGuideQuery(e.target.value)} placeholder={bn ? 'নির্দেশনা খুঁজুন' : 'Search guides'} />
          </label>
          <a
            href="tel:999"
            className="firstaid-call-icon"
            aria-label={bn ? '৯৯৯-এ কল করুন' : 'Call 999'}
            title={bn ? '৯৯৯-এ কল করুন' : 'Call 999'}
          >
            <Phone size={19} aria-hidden="true" />
          </a>
        </div>

        {!visibleGuides.length && <p className="empty-state" role="status">{bn ? 'কোনো নির্দেশনা পাওয়া যায়নি' : 'No guides found'}</p>}
        <ul className="firstaid-list stagger" id="firstaid-grid">
          {visibleGuides.map((action) => (
            <li key={action.id}>
              <button type="button" className="firstaid-row lift" onClick={() => open(action)} id={`firstaid-${action.id}`}>
                <span className="firstaid-row-title">{g(action, 'title') || action.title}</span>
                <span className={`firstaid-urgency urgency-${action.urgency}`}>{urgencyLabel(action.urgency)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

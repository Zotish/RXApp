import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Search } from 'lucide-react';
import { symptomsByRegion, conditionDatabase, getLocalized } from '../../data/medicalData';
import { useVoice } from '../../context/VoiceContext';
import './BodyMap.css';

const REGIONS = [
  { id: 'head', en: 'Head & face', bn: 'মাথা ও মুখ' },
  { id: 'neck', en: 'Neck & throat', bn: 'গলা ও ঘাড়' },
  { id: 'chest', en: 'Chest & heart', bn: 'বুক' },
  { id: 'stomach', en: 'Stomach', bn: 'পেট' },
  { id: 'back', en: 'Back & spine', bn: 'পিঠ ও কোমর' },
  { id: 'arm', en: 'Arms & hands', bn: 'হাত ও বাহু' },
  { id: 'leg', en: 'Legs & feet', bn: 'পা ও হাঁটু' },
];

const toId = (symptom) => symptom.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

function conditionsFor(symptoms) {
  const ids = symptoms.map(toId);
  return conditionDatabase.filter((condition) =>
    (!condition.family || condition.familyPrimary) &&
    (condition.matchSymptoms || []).some((s) => ids.includes(s)),
  ).slice(0, 6);
}

export default function BodyMap({ language = 'en' }) {
  const bn = language === 'bn';
  const navigate = useNavigate();
  const [selectedRegion, setSelectedRegion] = useState('head');
  const { voiceEnabled, speak } = useVoice();

  const region = REGIONS.find((r) => r.id === selectedRegion) || REGIONS[0];
  const regionName = (r) => (bn ? r.bn : r.en);
  const symptoms = symptomsByRegion[selectedRegion === 'leg' ? 'legs' : selectedRegion] || [];
  const conditions = conditionsFor(symptoms);

  const choose = (id) => {
    setSelectedRegion(id);
    const r = REGIONS.find((x) => x.id === id);
    if (voiceEnabled && r) speak(bn ? `${r.bn} নির্বাচন করা হয়েছে` : `${r.en} selected`);
  };

  // Voice: "head", "পেট", etc. select an area.
  useEffect(() => {
    const handleBodyArea = (e) => {
      const { area } = e.detail;
      if (area && REGIONS.some((r) => r.id === area)) setSelectedRegion(area);
    };
    const handlePageCommand = (e) => {
      const { lower } = e.detail;
      if (!lower) return;
      if (lower.includes('মাথা') || lower.includes('head')) setSelectedRegion('head');
      else if (lower.includes('বুক') || lower.includes('chest')) setSelectedRegion('chest');
      else if (lower.includes('পেট') || lower.includes('stomach')) setSelectedRegion('stomach');
      else if (lower.includes('হাত') || lower.includes('arm')) setSelectedRegion('arm');
      else if (lower.includes('পা') || lower.includes('leg')) setSelectedRegion('leg');
      else if (lower.includes('পিঠ') || lower.includes('back')) setSelectedRegion('back');
      else if (lower.includes('গলা') || lower.includes('neck')) setSelectedRegion('neck');
    };
    window.addEventListener('voice-body-area', handleBodyArea);
    window.addEventListener('voice-page-command', handlePageCommand);
    return () => {
      window.removeEventListener('voice-body-area', handleBodyArea);
      window.removeEventListener('voice-page-command', handlePageCommand);
    };
  }, []);

  return (
    <main className="bodymap-page" id="bodymap-page">
      <div className="bodymap-container">
        <header className="page-head">
          <h1>{bn ? 'কোথায় সমস্যা হচ্ছে?' : 'Where does it hurt?'}</h1>
        </header>

        <div className="bodymap-layout">
          <nav className="bodymap-areas" aria-label={bn ? 'শরীরের অংশ' : 'Body areas'}>
            {REGIONS.map((r) => (
              <button
                key={r.id}
                type="button"
                className={`bodymap-area${selectedRegion === r.id ? ' active' : ''}`}
                aria-pressed={selectedRegion === r.id}
                onClick={() => choose(r.id)}
              >
                {regionName(r)}
              </button>
            ))}
          </nav>

          <section className="bodymap-panel" aria-live="polite">
            {/* Keyed by area so the content animates in each time the area changes. */}
            <div className="stagger" key={region.id}>
            <h2>{regionName(region)}</h2>

            <h3 className="bodymap-subtitle">{bn ? 'সাধারণ অবস্থা' : 'Common conditions'}</h3>
            {conditions.length > 0 ? (
              <ul className="bodymap-conditions">
                {conditions.map((condition) => (
                  <li key={condition.id}>
                    <button
                      type="button"
                      className="bodymap-condition"
                      onClick={() => navigate(`/symptom-checker?id=${encodeURIComponent(condition.id)}`)}
                    >
                      <span className="bodymap-condition-name">{getLocalized(condition, 'name', language) || condition.name}</span>
                      <ChevronRight size={18} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="bodymap-empty">
                {bn ? 'কিছু পাওয়া যায়নি' : 'Nothing listed yet'}
              </p>
            )}

            {symptoms.length > 0 && (
              <>
                <h3 className="bodymap-subtitle">{bn ? 'এই অংশের লক্ষণ' : 'Symptoms in this area'}</h3>
                <div className="bodymap-symptoms">
                  {symptoms.map((symptom) => (
                    <button
                      key={symptom}
                      type="button"
                      className="bodymap-symptom"
                      onClick={() => navigate(`/symptom-checker?q=${encodeURIComponent(symptom)}`)}
                    >
                      {symptom}
                    </button>
                  ))}
                </div>
              </>
            )}

            <button type="button" className="btn btn-secondary bodymap-search" onClick={() => navigate('/symptom-checker')}>
              <Search size={16} aria-hidden="true" /> {bn ? 'সব অবস্থা খুঁজুন' : 'Search all conditions'}
            </button>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

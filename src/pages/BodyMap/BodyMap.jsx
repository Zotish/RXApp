/* Search by body area: pick an area on the left figure's list, then see its conditions. */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useVoice } from '../../context/VoiceContext';
import { BODY_AREAS, bodyArea } from '../../features/conditions/bodyAreas.js';
import { useLang } from '../../i18n/LanguageContext';
import { Button, Choice, Title } from '../../ui/kit';

const REST = '#e5ece6';
const CHOSEN = '#b7d7c5';

function Figure({ area }) {
  const fill = (...ids) => (ids.includes(area) || area === 'skin' ? CHOSEN : REST);
  return (
    <svg viewBox="0 0 150 260" fill="none" aria-hidden="true">
      <circle cx="75" cy="34" r="21" fill={fill('head')} />
      <path d="M55 65 42 72 18 136q-3 10 5 13 7 3 11-6l15-36 2 47-7 86q-1 9 8 9h9q7 0 8-8l6-63 6 63q1 8 8 8h9q9 0 8-9l-7-86 2-47 15 36q4 9 11 6 8-3 5-13l-24-64-13-7z" fill={fill()} stroke="#b9cbbb" strokeWidth="1.5" />
      {area === 'neck' && <path d="M66 54h18v11H66z" fill={CHOSEN} />}
      <path d="M54 72h42v40H54z" fill={fill('chest', 'back')} />
      <path d="M52 113h46v41H52z" fill={fill('stomach', 'back')} />
      <path d="M49 154h52l-7 87h-9l-10-63-10 63h-9z" fill={fill('limbs')} />
    </svg>
  );
}

export default function BodyMap() {
  const { t } = useLang();
  const { voiceEnabled, speak } = useVoice();
  const navigate = useNavigate();
  const [area, setArea] = useState('head');

  const choose = (id) => {
    setArea(id);
    if (voiceEnabled) speak(t('{area} selected', { area: t(bodyArea(id).label) }));
  };

  // Voice: "মাথা", "stomach" choose an area; "দেখাও" goes on to its conditions.
  useEffect(() => {
    const onArea = (e) => { if (bodyArea(e.detail?.area)) setArea(e.detail.area); };
    const onContinue = () => navigate(`/symptom-checker?area=${area}`);
    window.addEventListener('voice-body-area', onArea);
    window.addEventListener('voice-body-continue', onContinue);
    return () => {
      window.removeEventListener('voice-body-area', onArea);
      window.removeEventListener('voice-body-continue', onContinue);
    };
  }, [area, navigate]);

  return (
    <>
      <Title>{t('Choose an area')}</Title>
      <div className="body-layout">
        <Figure area={area} />
        <div role="group" aria-label={t('Body areas')}>
          {BODY_AREAS.map((a) => <Choice key={a.id} label={t(a.label)} active={a.id === area} onClick={() => choose(a.id)} />)}
        </div>
      </div>
      <div className="sp24" />
      <Button to={`/symptom-checker?area=${area}`}>{t('Continue')}</Button>
    </>
  );
}

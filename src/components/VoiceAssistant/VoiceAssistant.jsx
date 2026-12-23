/* While voice is on, a small bar above the tabs shows what is being heard or
   said, with things to tap or say on this screen. The Voice control screen
   shows the same itself, so the bar is hidden there. */
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useVoice } from '../../context/VoiceContext';
import { agesAvailableFor } from '../../data/medicalData';
import { ageLabel, conditionById, conditionName } from '../../features/conditions/conditionSearch.js';
import { conditionNamed } from '../../features/voice/commands.js';
import { useLang } from '../../i18n/LanguageContext';
import Icon from '../../ui/Icon';
import { IconButton } from '../../ui/kit';

/** Opening one of these screens starts its conversation, unless one of `skip` is already going. */
const DIALOGS = {
  '/symptom-checker': { start: 'symptom-checker', skip: ['asking_symptom', 'asking_age', 'showing_results'] },
  '/first-aid': { start: 'first-aid', skip: ['asking_first_aid', 'showing_first_aid'] },
  '/body-map': { start: 'body-map', skip: ['asking_body_area'] },
  '/nearby': { start: 'hospital', skip: ['asking_hospital', 'showing_hospitals'] },
  '/teleconsultation': { start: 'teleconsultation', skip: ['asking_consult'] },
};

const SUGGESTIONS = {
  '/first-aid': ['Choking', 'Heavy bleeding', 'Fainting', 'Call 999'],
  '/body-map': ['Head', 'Chest', 'Stomach', 'Back & spine'],
  '/nearby': ['Dhaka', 'My location', 'Call'],
  '/teleconsultation': ['Medicine', 'Cardiology', 'Book now'],
};
const EVERYWHERE = ['Check symptoms', 'First aid', 'Hospital', 'Doctor'];
const ON_A_GUIDE = ['Next', 'Previous', 'Call 999'];
const ON_GUIDANCE = ['Set reminder', 'Doctor', 'Hospital'];

/** What to tap or say here, in the app's language. */
function suggestionsFor({ pathname, search }, t, language) {
  if (pathname === '/symptom-checker') {
    const params = new URLSearchParams(search);
    const condition = conditionById(params.get('id'));
    if (!condition) return ['fever', 'cough', 'headache'].map((name) => conditionName(conditionNamed(name), language));
    if (!params.get('age')) return agesAvailableFor(condition).map((age) => ageLabel(age, language));
    return ON_GUIDANCE.map((s) => t(s));
  }
  return (SUGGESTIONS[pathname] || (pathname.startsWith('/first-aid/') ? ON_A_GUIDE : EVERYWHERE)).map((s) => t(s));
}

export default function VoiceAssistant() {
  const {
    voiceEnabled, speaking, listening, transcript, commandResult, lastPrompt, dialogState,
    setLanguage, startDialog, executeCommand, startListening, stopListening, stopSpeaking, setVoiceEnabled, resetDialog,
  } = useVoice();
  const { t, language } = useLang();
  const location = useLocation();
  const { pathname } = location;
  const lastPath = useRef(pathname);

  useEffect(() => { setLanguage(language); }, [language, setLanguage]);

  useEffect(() => {
    if (!voiceEnabled || lastPath.current === pathname) return;
    lastPath.current = pathname;
    const dialog = DIALOGS[pathname];
    if (dialog && !dialog.skip.includes(dialogState)) startDialog(dialog.start);
  }, [pathname, voiceEnabled, startDialog, dialogState]);

  if (!voiceEnabled || pathname === '/voice') return null;

  const turnOff = () => {
    setVoiceEnabled(false);
    stopSpeaking();
    stopListening();
    resetDialog();
  };
  const suggestions = suggestionsFor(location, t, language);

  return (
    <section className="voice-bar" aria-label={t('Voice control')}>
      <div className="inlinebar">
        <button type="button" className="quietselect" onClick={() => { if (speaking) stopSpeaking(); if (!listening) startListening(); }}>
          <Icon name={speaking ? 'volume' : 'mic'} size={18} />
          <span role="status">{speaking ? t('Speaking…') : listening ? t('Listening…') : t('Tap to speak')}</span>
        </button>
        <IconButton name="close" label={t('Turn off voice')} onClick={turnOff} />
      </div>
      {(transcript || lastPrompt) && <p>{transcript ? `${t('You said:')} “${transcript}”` : lastPrompt}</p>}
      {commandResult && <p>{commandResult}</p>}
      <div className="filter-tabs" role="group" aria-label={t('Tap or say:')}>
        {suggestions.map((s) => <button key={s} type="button" onClick={() => executeCommand(s)}>{s}</button>)}
      </div>
    </section>
  );
}

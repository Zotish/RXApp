/* While voice is on, a small bar above the tabs shows what was heard and what the app answered, with things to tap
   or say on this screen. The Voice control screen shows the same itself, so the bar is hidden there.
   This is also where what voice opens from any screen lives: the "Call 999" sheet, and the note that says why voice
   turned itself off. */
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useVoice } from '../../context/VoiceContext';
import { suggestionsFor } from '../../features/voice/suggestions.js';
import { translate } from '../../i18n/translate.js';
import EmergencySheet from '../../ui/EmergencySheet';
import Icon from '../../ui/Icon';
import { IconButton } from '../../ui/kit';
import { useToast } from '../../ui/ToastContext';

export default function VoiceAssistant() {
  const {
    voiceEnabled, speaking, listening, heard, said, notice, voiceLanguage, calling,
    setCalling, executeCommand, startListening, stopSpeaking, setVoiceEnabled,
  } = useVoice();
  const showToast = useToast();
  const location = useLocation();
  const onVoiceScreen = location.pathname === '/voice';
  // The bar is the voice's own, so it is in the language the voice speaks, whatever language the screens are in.
  const t = (text) => translate(text, voiceLanguage);

  // Voice turned itself off (no internet, no microphone, a long silence): the bar is gone with it, so the reason is a toast.
  const told = useRef('');
  useEffect(() => {
    if (notice && notice !== told.current && !onVoiceScreen) showToast(notice);
    told.current = notice;
  }, [notice, onVoiceScreen, showToast]);

  const sheet = calling ? <EmergencySheet onClose={() => setCalling(false)} /> : null;
  if (!voiceEnabled || onVoiceScreen) return sheet;

  return (
    <section className="voice-bar" aria-label={t('Voice control')}>
      <div className="inlinebar">
        <button type="button" className="quietselect" onClick={() => { if (speaking) stopSpeaking(); if (!listening) startListening(); }}>
          <Icon name={speaking ? 'volume' : 'mic'} size={18} />
          <span role="status">{speaking ? t('Speaking…') : listening ? t('Listening…') : t('Tap to speak')}</span>
        </button>
        <IconButton name="close" label={t('Turn off voice')} onClick={() => setVoiceEnabled(false)} />
      </div>
      {heard && <p className="heard">“{heard}”</p>}
      {said && <p aria-live="polite">{said}</p>}
      <div className="filter-tabs" role="group" aria-label={t('Tap or say:')}>
        {suggestionsFor(location, voiceLanguage).map((s) => <button key={s} type="button" onClick={() => executeCommand(s)}>{s}</button>)}
      </div>
      {sheet}
    </section>
  );
}

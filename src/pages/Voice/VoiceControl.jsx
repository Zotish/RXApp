/* Voice control: talk to the assistant, type a command, or tap one. */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useVoice } from '../../context/VoiceContext';
import { useClinicContent } from '../../features/content/useClinicContent.js';
import { destinationFor, isEmergency } from '../../features/voice/commands.js';
import { useLang } from '../../i18n/LanguageContext';
import EmergencySheet from '../../ui/EmergencySheet';
import Icon from '../../ui/Icon';
import { Button, Row } from '../../ui/kit';
import { useToast } from '../../ui/ToastContext';

const speechSupported = () => 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;

export default function VoiceControl() {
  const { t } = useLang();
  const { voiceEnabled, speaking, listening, transcript, lastPrompt, commandResult, toggleVoice, startListening, stopSpeaking } = useVoice();
  const navigate = useNavigate();
  const showToast = useToast();
  const [command, setCommand] = useState('');
  const [supported] = useState(speechSupported);
  const [calling, setCalling] = useState(false);
  const { conditions: added } = useClinicContent(); // what the clinic added is named in a command like Veda's own

  const onMic = () => {
    if (!voiceEnabled) toggleVoice();
    else if (speaking) { stopSpeaking(); setTimeout(() => startListening(), 120); } // interrupt and listen
    else if (listening) toggleVoice();
    else startListening();
  };

  const status = !supported
    ? t('Voice is not available in this browser. Type a command instead.')
    : speaking ? t('Speaking…')
      : listening ? t('Listening…')
        : t('Tap the microphone and speak');

  const go = (e) => {
    e.preventDefault();
    if (!command.trim()) { showToast(t('Type a command')); return; }
    if (isEmergency(command)) { setCalling(true); return; } // "ambulance", "999": the call sheet, at once
    const to = destinationFor(command, { added });
    if (to) navigate(to);
    else showToast(t('Command not recognized'));
  };

  return (
    <>
      <div className="voice-top">
        <button
          type="button" className={`success voice-mic${voiceEnabled ? ' is-on' : ''}`} disabled={!supported} onClick={onMic}
          aria-pressed={voiceEnabled} aria-label={listening ? t('Turn off voice') : t('Start listening')}
        >
          <Icon name={speaking ? 'volume' : 'mic'} size={30} />
        </button>
        <h1 className="voice-demo-title">{t('Voice control')}</h1>
        <p className="smallnote" role="status">{status}</p>
        {voiceEnabled && (transcript || lastPrompt) && (
          <p className="smallnote">{transcript ? `${t('You said:')} “${transcript}”` : lastPrompt}</p>
        )}
        {commandResult && <p className="smallnote">{commandResult}</p>}
      </div>
      <form className="voice-command" onSubmit={go}>
        <input autoComplete="off" enterKeyHint="go" aria-label={t('Voice command')} placeholder={t('Type a command')} value={command} onChange={(e) => setCommand(e.target.value)} />
        <Button type="submit">{t('Go')}</Button>
      </form>
      <div className="list">
        <Row label={t('Home')} to="/" />
        <Row label={t('First aid')} to="/first-aid" />
        <Row label={t('Nearby')} to="/nearby" />
        <Row label={t('Doctors')} to="/teleconsultation" />
        <Row label={t('Profile')} to="/profile" />
        <Row label={t('Today')} to="/my-health/today" />
        <Row label={t('Family')} to="/family" />
        <Row label={t('Fever')} to={destinationFor('fever')} />
      </div>
      {calling && <EmergencySheet onClose={() => setCalling(false)} />}
    </>
  );
}

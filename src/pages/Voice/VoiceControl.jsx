/* Voice control: talk to the assistant, type a command, or tap one. A typed command is understood by the same rules
   as a spoken one (understand.js). */
import { useState } from 'react';
import { useVoice } from '../../context/VoiceContext';
import useChooseLanguage from '../../features/account/useChooseLanguage.js';
import { destinationFor } from '../../features/voice/understand.js';
import { useLang } from '../../i18n/LanguageContext';
import Icon from '../../ui/Icon';
import { Button, Row } from '../../ui/kit';
import { useToast } from '../../ui/ToastContext';

const speechSupported = () => 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;
/* Each in its own letters: a person who cannot read the other one still finds theirs. */
const LANGUAGES = [['bn', 'বাংলা'], ['en', 'English']];

export default function VoiceControl() {
  const { t } = useLang();
  const {
    starting,
    voiceEnabled, speaking, listening, heard, said, notice, voiceLanguage,
    toggleVoice, setVoiceLanguage, startListening, stopSpeaking, executeCommand,
  } = useVoice();
  const chooseLanguage = useChooseLanguage();
  const showToast = useToast();
  const [command, setCommand] = useState('');
  const [supported] = useState(speechSupported);

  const onMic = () => {
    if (!voiceEnabled) toggleVoice();
    else if (speaking) { stopSpeaking(); setTimeout(() => startListening(), 120); } // interrupt and listen
    else if (listening) toggleVoice();
    else startListening();
  };

  const status = !supported
    ? t('Voice is not available in this browser. Type a command instead.')
    : speaking ? t('Speaking… tap the microphone to talk')
      : listening ? t('Listening…')
        : voiceEnabled && starting ? t('Connecting…')
          : t('Tap the microphone and speak');

  const go = (e) => {
    e.preventDefault();
    if (!command.trim()) { showToast(t('Type a command')); return; }
    // What was not understood is answered in writing below the microphone, and stays in the box to be changed.
    if (executeCommand(command, { typed: true }) !== 'nothing') setCommand('');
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
        {/* The language voice hears and speaks: Bangla until English is chosen, whatever language the screens are in. Choosing one here
            changes the screens as well, so that nobody who taps "বাংলা" is left with English to read. */}
        <div className="segment voice-language" role="group" aria-label={t('Voice language')}>
          {LANGUAGES.map(([id, name]) => (
            <button key={id} type="button" lang={id} className={voiceLanguage === id ? 'active' : undefined} aria-pressed={voiceLanguage === id} onClick={() => { setVoiceLanguage(id); chooseLanguage(id); }}>{name}</button>
          ))}
        </div>
        {heard && <p className="smallnote">{t('You said:')} “{heard}”</p>}
        {said && <p className="smallnote voice-said" aria-live="polite">{said}</p>}
        {notice && notice !== said && !voiceEnabled && <p className="smallnote" role="alert">{notice}</p>}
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
    </>
  );
}

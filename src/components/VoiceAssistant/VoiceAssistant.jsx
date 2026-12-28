/* While voice is on, a small bar above the tabs shows what was heard and what the app answered, with things to tap
   or say on this screen. The Voice control screen shows the same itself, so the bar is hidden there.
   This is also where what voice opens from any screen lives: the "Call 999" sheet, and the note that says why voice
   turned itself off. */
import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useVoice } from '../../context/VoiceContext';
import { suggestionsFor } from '../../features/voice/suggestions.js';
import { translate } from '../../i18n/translate.js';
import EmergencySheet from '../../ui/EmergencySheet';
import Icon from '../../ui/Icon';
import { Button, IconButton } from '../../ui/kit';

export default function VoiceAssistant() {
  const {
    voiceEnabled, speaking, listening, starting, heard, said, notice, voiceLanguage, calling,
    setCalling, executeCommand, startListening, stopSpeaking, setVoiceEnabled, toggleVoice, clearNotice,
  } = useVoice();
  const location = useLocation();
  const onVoiceScreen = location.pathname === '/voice';
  // The bar is the voice's own, so it is in the language the voice speaks, whatever language the screens are in.
  const t = (text) => translate(text, voiceLanguage);
  // A line can be typed instead of said, on any screen: in a noisy place, or when the connection is too slow to listen.
  const [typing, setTyping] = useState(false);
  const [line, setLine] = useState('');

  const sheet = calling ? <EmergencySheet onClose={() => setCalling(false)} /> : null;
  if (onVoiceScreen) return sheet;

  // Voice turned itself off (the network, the microphone, a long silence). The reason stays on the screen with the way
  // back, until the person closes it: as a message that was gone in seconds, people kept talking to a microphone that was off.
  const off = !voiceEnabled;
  if (off && !notice) return sheet;
  // A line typed while voice is off is answered in place of the reason.
  const answered = Boolean(said) && said !== notice;

  const send = (event) => {
    event.preventDefault();
    if (!line.trim()) return;
    executeCommand(line, { typed: true });
    setLine('');
  };

  const status = off ? t('Turn voice on again') : speaking ? t('Speaking…') : listening ? t('Listening…') : starting ? t('Connecting…') : t('Tap to speak');
  const onMic = () => { if (off) { toggleVoice(); return; } if (speaking) stopSpeaking(); if (!listening) startListening(); };

  return (
    <section className="voice-bar" aria-label={t('Voice control')}>
      <div className="inlinebar">
        <button type="button" className="quietselect" onClick={onMic}>
          <Icon name={speaking && !off ? 'volume' : 'mic'} size={18} />
          <span role="status">{status}</span>
        </button>
        <span className="voice-bar-tools">
          <button type="button" className="quietselect" aria-pressed={typing} onClick={() => setTyping((on) => !on)}>{t('Type it')}</button>
          <IconButton name="close" label={off ? t('Close') : t('Turn off voice')} onClick={() => (off ? clearNotice() : setVoiceEnabled(false))} />
        </span>
      </div>
      {heard && (!off || answered) && <p className="heard">“{heard}”</p>}
      {off && !answered ? <p role="alert">{notice}</p> : said && <p aria-live="polite">{said}</p>}
      {typing && (
        <form className="voice-command" onSubmit={send}>
          <input autoComplete="off" enterKeyHint="go" aria-label={t('Voice command')} placeholder={t('Type what you want')} value={line} onChange={(event) => setLine(event.target.value)} />
          <Button type="submit">{t('Go')}</Button>
        </form>
      )}
      {!typing && !off && (
        <div className="filter-tabs" role="group" aria-label={t('Tap or say:')}>
          {suggestionsFor(location, voiceLanguage).map((s) => <button key={s} type="button" onClick={() => executeCommand(s)}>{s}</button>)}
        </div>
      )}
      {sheet}
    </section>
  );
}

import { Mic, Volume2 } from 'lucide-react';
import { useVoice } from '../../context/VoiceContext';

/* Mic button that lives in the top bar and controls the voice assistant.
   First tap turns voice on; later taps start listening, interrupt speech,
   or (while listening) turn voice off. */
export default function VoiceButton() {
  const { voiceEnabled, speaking, listening, voiceLang, toggleVoice, startListening, stopSpeaking } = useVoice();
  const bn = voiceLang.startsWith('bn');

  const onClick = () => {
    if (!voiceEnabled) { toggleVoice(); return; }
    if (speaking) { stopSpeaking(); setTimeout(() => startListening(), 120); return; }
    if (listening) { toggleVoice(); return; }
    startListening();
  };

  const label = !voiceEnabled
    ? (bn ? 'ভয়েস সহকারী চালু করুন' : 'Turn on voice assistant')
    : listening
      ? (bn ? 'ভয়েস বন্ধ করুন' : 'Turn off voice assistant')
      : (bn ? 'কথা বলুন' : 'Start listening');

  const state = speaking ? 'speaking' : listening ? 'listening' : voiceEnabled ? 'active' : '';

  return (
    <button
      type="button"
      className={`nav-voice ${state}`}
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={voiceEnabled}
      id="voice-toggle-btn"
    >
      {speaking ? <Volume2 size={18} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
    </button>
  );
}

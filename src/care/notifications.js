/* Browser notifications and spoken alerts. Everything here is best effort:
   each function reports what happened instead of throwing. */

const supported = () => typeof window !== 'undefined' && 'Notification' in window;

export const canNotify = () => supported() && Notification.permission === 'granted';

/** Asks once for permission. Returns whether notifications can be shown. */
export async function askForNotifications() {
  if (!supported()) return false;
  if (Notification.permission !== 'default') return Notification.permission === 'granted';
  try { return (await Notification.requestPermission()) === 'granted'; } catch { return false; }
}

/** Mobile Chrome only allows notifications through the service worker. */
export async function notify(title, body, tag) {
  if (!canNotify()) return false;
  const options = { body, tag, icon: '/pwa-192x192.png' };
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration?.active) await registration.showNotification(title, options);
    else new Notification(title, options);
    return true;
  } catch { return false; }
}

export function stopSpeaking() {
  try { window.speechSynthesis?.cancel(); } catch { /* speech may be unavailable */ }
}

/** Says one sentence with a voice installed on this device. Returns 'ok', 'unsupported' or 'no-voice'. */
export function speakAlert(text, language, onError) {
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return 'unsupported';
  // Only voices that run on the device: a cloud voice would send the text to a server.
  const voices = window.speechSynthesis.getVoices().filter((v) => v.localService && v.lang.toLowerCase().startsWith(language));
  const voice = voices.find((v) => v.default) || voices[0];
  if (!voice) return 'no-voice';
  stopSpeaking();
  try {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.95;
    utterance.onerror = (e) => { if (!['canceled', 'interrupted'].includes(e.error)) onError?.(); };
    window.speechSynthesis.speak(utterance);
  } catch { return 'unsupported'; } // a reminder must still be shown when it cannot be spoken
  return 'ok';
}

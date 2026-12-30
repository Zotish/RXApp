/* The installed app's own copy of Veda (the service worker) and how it changes to a new version. The change reloads the page, so it
   must not come while somebody is writing, listening or following a first-aid guide. A new version waits until
     - the person taps "Reload" in the line at the top (UpdateBar), or
     - Veda is put away from Home or Profile, with nothing typed, no window open and no voice on, or
     - Veda is opened the next time: the browser then takes it by itself. */
import { registerSW } from 'virtual:pwa-register';

export const NEW_VERSION = 'veda-new-version';
let update = null;
let waiting = false;

export const newVersionWaits = () => waiting;
export const takeNewVersion = () => update?.(true);

const nothingToLose = () => ['/', '/profile'].includes(window.location.pathname)
  && !document.querySelector('.sheetback, .voice-bar')
  && ![...document.querySelectorAll('#main-content input, #main-content textarea')].some((box) => box.value);

export function startPwa() {
  if (!('serviceWorker' in navigator)) return;
  update = registerSW({
    immediate: true,
    onNeedRefresh() {
      waiting = true;
      window.dispatchEvent(new CustomEvent(NEW_VERSION));
    },
  });
  document.addEventListener('visibilitychange', () => {
    if (waiting && document.visibilityState === 'hidden' && nothingToLose()) takeNewVersion();
  });
}

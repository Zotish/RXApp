/* Fetches the clinic's own content when Veda opens, whenever the connection comes back, and when Veda comes back
   to the front after a while: on a phone it can stay open for days, and a line the clinic took out must not stay. */
import { useEffect } from 'react';
import { refreshClinicContent } from './useClinicContent.js';

const AGAIN_AFTER_MS = 10 * 60 * 1000;

export default function ClinicContentSync() {
  useEffect(() => {
    let asked = Date.now();
    const refresh = () => { asked = Date.now(); refreshClinicContent(); };
    const onReturn = () => { if (document.visibilityState === 'visible' && Date.now() - asked > AGAIN_AFTER_MS) refresh(); };
    refresh();
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', onReturn);
    };
  }, []);
  return null;
}

import { useEffect } from 'react';

/** Runs `fn` again every `ms` while Veda is on screen, and as soon as the person comes back to it. */
export default function useRefresh(fn, ms) {
  useEffect(() => {
    const run = () => { if (!document.hidden) fn(); };
    const timer = setInterval(run, ms);
    document.addEventListener('visibilitychange', run);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', run);
    };
  }, [fn, ms]);
}

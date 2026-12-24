/* Fetches the clinic's own content when Veda opens, and again whenever the connection comes back. */
import { useEffect } from 'react';
import { refreshClinicContent } from './useClinicContent.js';

export default function ClinicContentSync() {
  useEffect(() => {
    refreshClinicContent();
    window.addEventListener('online', refreshClinicContent);
    return () => window.removeEventListener('online', refreshClinicContent);
  }, []);
  return null;
}

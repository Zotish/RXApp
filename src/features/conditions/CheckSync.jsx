/* Puts checks into the account: those just saved, and those saved as a guest or while offline. */
import { useEffect } from 'react';
import { useCare } from '../../care/CareContext';
import { markCheckSent } from '../../care/careStore.js';
import { useAuth } from '../../context/AuthContext';
import { publicAPI } from '../../services/api';
import { checkEntry } from './conditionSearch.js';

const sending = new Set(); // ids on their way, so none is sent twice

export default function CheckSync() {
  const { user } = useAuth();
  const { care, change } = useCare();
  const next = user ? care.checks.filter((c) => !c.sent).pop() : undefined; // oldest first, one at a time

  useEffect(() => {
    if (!next) return undefined;
    const send = () => {
      if (sending.has(next.id)) return;
      sending.add(next.id);
      publicAPI.saveCheck(checkEntry(next))
        .then(() => change(markCheckSent, next.id))
        .catch(() => { /* tried again when back online, or next time Veda opens */ })
        .finally(() => sending.delete(next.id));
    };
    send();
    window.addEventListener('online', send);
    return () => window.removeEventListener('online', send);
  }, [next, change]);
  return null;
}

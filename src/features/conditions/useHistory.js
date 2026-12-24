/* Saved symptom checks: from the account when signed in, otherwise from this device. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useCare } from '../../care/CareContext';
import { clearChecks, isoDay } from '../../care/careStore.js';
import { useAuth } from '../../context/AuthContext';
import { conditionDatabase } from '../../data/medicalData';
import { useLang } from '../../i18n/LanguageContext';
import { publicAPI } from '../../services/api';
import { parseServerDate } from '../../utils/format';
import { conditionName } from './conditionSearch.js';

const fromServer = (h) => ({
  id: h.id,
  condition: h.follow_up_answers?.condition_id || '',
  name: h.matched_conditions?.[0] || h.symptoms?.[0] || '',
  age: h.follow_up_answers?.age_group || '',
  at: h.created_at,
});

/** The name is looked up again so it follows the app language. */
function toRow(check, language) {
  const known = conditionDatabase.find((c) => c.id === check.condition);
  const when = parseServerDate(check.at);
  return {
    ...check,
    condition: known ? check.condition : '',
    title: known ? conditionName(known, language) : check.name || '—',
    date: when ? isoDay(when) : '',
  };
}

/** { history, loading, unreachable, reload } */
export function useHistory() {
  const { user } = useAuth();
  const { language } = useLang();
  const { care } = useCare();
  const userId = user?.id;
  const [server, setServer] = useState({ userId: null, checks: [], status: 'loading' });
  const waiting = care.checks.filter((c) => !c.sent).length; // CheckSync is still sending these

  const reload = useCallback(() => {
    if (!userId) return;
    publicAPI.getMyHistory()
      .then((data) => setServer({ userId, checks: (data.history || []).map(fromServer), status: 'ready' }))
      .catch(() => setServer({ userId, checks: [], status: 'offline' }));
  }, [userId]);
  useEffect(() => { reload(); }, [reload, waiting]);

  const status = !userId ? 'offline' : server.userId === userId ? server.status : 'loading';
  const history = useMemo(() => {
    // Until the account answers, and when it cannot: what this device has.
    const checks = status === 'ready' ? [...care.checks.filter((c) => !c.sent), ...server.checks] : care.checks;
    return checks.map((c) => toRow(c, language));
  }, [status, care.checks, server.checks, language]);
  // Signed in, but the account could not be asked: its checks are not on this device, so the list is not simply empty.
  return { history, loading: status === 'loading', unreachable: Boolean(userId) && status === 'offline', reload };
}

/** clear(): deletes every saved check, in the account and on this device. */
export function useClearHistory() {
  const { user } = useAuth();
  const { change } = useCare();
  const signedIn = Boolean(user);
  return useCallback(async () => {
    if (signedIn) await publicAPI.clearMyHistory();
    change(clearChecks);
  }, [signedIn, change]);
}

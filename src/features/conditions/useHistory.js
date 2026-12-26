/* Saved symptom checks of the profile in use. The person's own: from the account when signed in, otherwise from
   this device. A family member's: from this device, where everything kept for them stays. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useCare } from '../../care/CareContext';
import { checksOf, clearChecks, isoDay } from '../../care/careStore.js';
import { useAuth } from '../../context/AuthContext';
import { conditionDatabase } from '../../data/medicalData';
import { useLang } from '../../i18n/LanguageContext';
import { publicAPI } from '../../services/api';
import { parseServerDate } from '../../utils/format';
import { useClinicContent } from '../content/useClinicContent.js';
import { conditionName } from './conditionSearch.js';

const fromServer = (h) => ({
  id: h.id,
  condition: h.follow_up_answers?.condition_id || '',
  name: h.matched_conditions?.[0] || h.symptoms?.[0] || '',
  age: h.follow_up_answers?.age_group || '',
  at: h.created_at,
});

/** The name is looked up again so it follows the app language. `added`: the conditions the clinic put in. */
function toRow(check, language, added) {
  const known = conditionDatabase.find((c) => c.id === check.condition) || added.find((c) => c.id === check.condition);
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
  const { conditions: added } = useClinicContent();
  const own = care.activePerson === 'self';
  const userId = own ? user?.id : undefined; // the account holds the person's own checks only
  const kept = useMemo(() => checksOf(care), [care]);
  const [server, setServer] = useState({ userId: null, checks: [], status: 'loading' });
  const waiting = kept.filter((c) => !c.sent).length; // CheckSync is still sending these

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
    const checks = status === 'ready' ? [...kept.filter((c) => !c.sent), ...server.checks] : kept;
    return checks.map((c) => toRow(c, language, added));
  }, [status, kept, server.checks, language, added]);
  // Signed in, but the account could not be asked: its checks are not on this device, so the list is not simply empty.
  return { history, loading: status === 'loading', unreachable: Boolean(userId) && status === 'offline', reload };
}

/**
 * clear(): deletes the saved checks of the profile in use; the person's own also in the account.
 * With `everyone` it deletes all of them: the account's and every profile's on this device.
 */
export function useClearHistory({ everyone = false } = {}) {
  const { user } = useAuth();
  const { care, change } = useCare();
  const signedIn = Boolean(user);
  const person = care.activePerson;
  return useCallback(async () => {
    if (signedIn && (everyone || person === 'self')) await publicAPI.clearMyHistory();
    change(clearChecks, everyone ? null : person);
  }, [signedIn, everyone, person, change]);
}

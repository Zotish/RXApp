/* =============================================
   VEDA - Auth Context Provider
   ============================================= */
/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authAPI, tokenStore } from '../services/api';

const AGE_GROUP_KEY = 'veda_age_group';
const USER_CACHE_KEY = 'veda_user_cache';
// Set while a sign-in that ended by itself (it ran out, or the password was changed elsewhere) has not been told.
const LAPSED_KEY = 'veda_signed_out';
const RECHECK_MS = 6 * 60 * 60 * 1000; // an app left open is asked again now and then, which also renews the sign-in

const AuthContext = createContext(null);

const storage = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* ignore */ } },
  remove(key) { try { localStorage.removeItem(key); } catch { /* ignore */ } },
};

// Keep a small copy of the profile so the app still knows who is signed in while offline.
function readCachedUser() {
  try {
    const raw = storage.get(USER_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function cacheUser(user) {
  if (!user) { storage.remove(USER_CACHE_KEY); return; }
  // eslint-disable-next-line no-unused-vars
  const { avatar, ...rest } = user; // avatars can be large; skip them
  storage.set(USER_CACHE_KEY, JSON.stringify(rest));
}

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(() => (tokenStore.get() ? readCachedUser() : null));
  const [loading, setLoading] = useState(() => Boolean(tokenStore.get()));
  const [lapsed, setLapsedState] = useState(() => storage.get(LAPSED_KEY) === '1');
  const setLapsed = useCallback((on) => {
    if (on) storage.set(LAPSED_KEY, '1'); else storage.remove(LAPSED_KEY);
    setLapsedState(on);
  }, []);

  const setUser = useCallback((next) => {
    setUserState((prev) => {
      const value = typeof next === 'function' ? next(prev) : next;
      cacheUser(value);
      if (value?.age_group) storage.set(AGE_GROUP_KEY, value.age_group);
      return value;
    });
  }, []);

  const clearSession = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, [setUser]);

  /** Asks the account who is signed in. The answer carries a new token once the sign-in is a day old, so one in use does not run out. */
  const refresh = useCallback(() => authAPI.getProfile().then((data) => {
    if (data.token && tokenStore.get()) tokenStore.set(data.token);
    setUser(data.user);
  }), [setUser]);

  useEffect(() => {
    if (!tokenStore.get()) return undefined;
    let cancelled = false;
    let asked = Date.now();
    refresh()
      .catch((err) => {
        // Only a rejected token ends the session; network errors keep the cached profile.
        if (!cancelled && err?.status === 401) clearSession();
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    // Veda can stay open for days on a phone without ever being started again.
    const onReturn = () => {
      if (document.visibilityState !== 'visible' || !tokenStore.get() || Date.now() - asked < RECHECK_MS) return;
      asked = Date.now();
      refresh().catch(() => { /* a rejected token is handled below; no connection changes nothing */ });
    };
    document.addEventListener('visibilitychange', onReturn);
    return () => { cancelled = true; document.removeEventListener('visibilitychange', onReturn); };
  }, [refresh, clearSession]);

  // Any API call that gets a 401 signs the user out app-wide. The person did not ask for it, so they are told (SignedOutBar).
  useEffect(() => {
    const onExpired = () => { setUser(null); setLapsed(true); };
    window.addEventListener('veda-auth-expired', onExpired);
    return () => window.removeEventListener('veda-auth-expired', onExpired);
  }, [setUser, setLapsed]);

  const login = useCallback(async (email, password) => {
    const data = await authAPI.login(email, password);
    tokenStore.set(data.token);
    setLapsed(false);
    setUser(data.user);
    return data;
  }, [setUser, setLapsed]);

  const register = useCallback(async (userData) => {
    const data = await authAPI.register(userData);
    tokenStore.set(data.token);
    setLapsed(false);
    setUser(data.user);
    return data;
  }, [setUser, setLapsed]);

  const logout = useCallback(() => clearSession(), [clearSession]);

  const updateUser = useCallback((updated) => {
    setUser((prev) => (prev ? { ...prev, ...updated } : prev));
  }, [setUser]);

  const changePassword = useCallback(async (currentPassword, newPassword) => {
    const data = await authAPI.changePassword(currentPassword, newPassword);
    if (data.token) tokenStore.set(data.token);
    return data;
  }, []);

  const deleteAccount = useCallback(async (password) => {
    await authAPI.deleteAccount(password);
    clearSession();
  }, [clearSession]);

  const setAgeGroup = useCallback(async (group) => {
    storage.set(AGE_GROUP_KEY, group);
    if (!user) return;
    try {
      const data = await authAPI.setAgeGroup(group);
      setUser((prev) => (prev ? { ...prev, age_group: data.user.age_group } : prev));
    } catch { /* keep the local choice when offline */ }
  }, [user, setUser]);

  const getAgeGroup = useCallback(
    () => user?.age_group || storage.get(AGE_GROUP_KEY) || null,
    [user],
  );

  const dismissLapsed = useCallback(() => setLapsed(false), [setLapsed]);

  const value = useMemo(() => ({
    user, loading, lapsed: lapsed && !user, dismissLapsed, login, register, logout, updateUser, changePassword, deleteAccount, setAgeGroup, getAgeGroup,
  }), [user, loading, lapsed, dismissLapsed, login, register, logout, updateUser, changePassword, deleteAccount, setAgeGroup, getAgeGroup]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

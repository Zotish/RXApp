/* =============================================
   VEDA - Auth Context Provider
   ============================================= */
/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authAPI, tokenStore } from '../services/api';

const AGE_GROUP_KEY = 'veda_age_group';
const USER_CACHE_KEY = 'veda_user_cache';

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

  useEffect(() => {
    if (!tokenStore.get()) return;
    let cancelled = false;
    authAPI.getProfile()
      .then((data) => { if (!cancelled) setUser(data.user); })
      .catch((err) => {
        // Only a rejected token ends the session; network errors keep the cached profile.
        if (!cancelled && err?.status === 401) clearSession();
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [setUser, clearSession]);

  // Any API call that gets a 401 signs the user out app-wide.
  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener('veda-auth-expired', onExpired);
    return () => window.removeEventListener('veda-auth-expired', onExpired);
  }, [setUser]);

  const login = useCallback(async (email, password) => {
    const data = await authAPI.login(email, password);
    tokenStore.set(data.token);
    setUser(data.user);
    return data;
  }, [setUser]);

  const register = useCallback(async (userData) => {
    const data = await authAPI.register(userData);
    tokenStore.set(data.token);
    setUser(data.user);
    return data;
  }, [setUser]);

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
    storage.remove('veda_local_history');
    storage.remove('veda_reminders');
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

  const value = useMemo(() => ({
    user, loading, login, register, logout, updateUser, changePassword, deleteAccount, setAgeGroup, getAgeGroup,
  }), [user, loading, login, register, logout, updateUser, changePassword, deleteAccount, setAgeGroup, getAgeGroup]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

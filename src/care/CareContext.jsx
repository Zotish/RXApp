/* =============================================
   VEDA - Care data provider
   Keeps careStore's state in React and in localStorage. Each account on this
   device has its own copy, so signing out never shows one person's notes to
   the next. What a guest saved moves into the account they sign in to: the
   first time and every time after, so nothing saved while signed out is left behind.
   ============================================= */
/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { emptyCare, importMedicineReminders, mergeCare, ownFollows, parseCare, sampleCare } from './careStore.js';
import { removeFiles } from './documentFiles.js';

/** Example data (patients, follow-ups, doctors) for development and demos; never on by default in production. */
export const SAMPLE_DATA = import.meta.env.DEV || import.meta.env.VITE_SAMPLE_DATA === 'true';

/**
 * The chamber workspace and a patient's clinic access are a model of what is planned: they keep everything on this
 * device and are tied to no real booking. They are shown where sample data is on, and to the admin, who knows what
 * they are; nobody else is offered them, so no doctor takes the workspace for the place their bookings arrive.
 */
export function useDemoScreens() {
  const { user } = useAuth();
  return SAMPLE_DATA || user?.role === 'admin';
}

/** Whether to offer the person their follow-ups. A follow-up is set in the chamber workspace, so they are offered
    where that is, and to anyone who has one. Everybody else would be sent to a page that can never fill. */
export function useFollowUps() {
  const { care } = useCare();
  return useDemoScreens() || ownFollows(care).length > 0;
}

const GUEST_KEY = 'veda_care_v1:guest';
const LEGACY_REMINDERS_KEY = 'veda_reminders';
// Earlier versions kept a second copy of the account's checks here, readable by whoever used the device next.
const LEGACY_HISTORY_KEY = 'veda_local_history';
const keyFor = (user) => (user?.id ? `veda_care_v1:${user.id}` : GUEST_KEY);

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage full or blocked */ } };
const drop = (key) => { try { localStorage.removeItem(key); } catch { /* ignore */ } };

const startingCare = () => (SAMPLE_DATA ? sampleCare() : emptyCare());

/** A guest's store nobody has saved anything in: there is nothing to move. */
const isUntouched = (guest) => JSON.stringify(guest) === JSON.stringify(parseCare(JSON.stringify(startingCare())));

function open(key) {
  const own = parseCare(read(key));
  const guest = key === GUEST_KEY ? null : parseCare(read(GUEST_KEY));
  if (own) {
    // Someone whose sign-in had ended kept using Veda as a guest: what they saved meanwhile joins their account.
    return guest && !isUntouched(guest) ? { key, state: mergeCare(own, guest), adoptedGuest: true } : { key, state: own, adoptedGuest: false };
  }
  if (guest) return { key, state: guest, adoptedGuest: true };
  let legacy = null;
  try { legacy = JSON.parse(read(LEGACY_REMINDERS_KEY)); } catch { /* ignore malformed data */ }
  return { key, state: importMedicineReminders(startingCare(), legacy), adoptedGuest: false };
}

/** The documents that have a photo or file kept for them (see documentFiles.js). */
const withFiles = (state) => (state?.records || []).filter((r) => r.file).map((r) => r.id);

/** Forgets everything saved on this device for an account (used when it is deleted). */
export function forgetCare(userId) {
  const key = `veda_care_v1:${userId}`;
  removeFiles(withFiles(parseCare(read(key))));
  drop(key);
}

const CareContext = createContext(null);

export function CareProvider({ children }) {
  const { user } = useAuth();
  const key = keyFor(user);
  const [box, setBox] = useState(() => open(key));
  // Switching account swaps the whole store before anything renders with the old one.
  if (box.key !== key) setBox(open(key));

  useEffect(() => {
    write(box.key, JSON.stringify(box.state));
    if (box.adoptedGuest) drop(GUEST_KEY);
    drop(LEGACY_REMINDERS_KEY); // brought in by open(); a later guest must not inherit them
    drop(LEGACY_HISTORY_KEY);
  }, [box]);

  // A document that is gone (removed, or its family profile, or everything on this device) takes its photo or file along.
  const fileIds = useMemo(() => withFiles(box.state).join('|'), [box.state]);
  const lastFiles = useRef({ key: box.key, ids: fileIds });
  useEffect(() => {
    const before = lastFiles.current;
    lastFiles.current = { key: box.key, ids: fileIds };
    if (before.key !== box.key) return; // another account's data came in: nothing was removed
    const kept = new Set(fileIds.split('|'));
    removeFiles(before.ids.split('|').filter((id) => id && !kept.has(id)));
  }, [box.key, fileIds]);

  // Another tab changed the same data.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== key || !e.newValue) return;
      const next = parseCare(e.newValue);
      if (next) setBox((b) => (JSON.stringify(b.state) === e.newValue ? b : { ...b, state: next }));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key]);

  /** change(fn, input) runs one of careStore's functions on the current state. */
  const change = useCallback((fn, ...input) => {
    setBox((b) => {
      const state = fn(b.state, ...input);
      return state === b.state ? b : { ...b, state };
    });
  }, []);
  const reset = useCallback(() => setBox((b) => ({ ...b, state: startingCare() })), []);

  const value = useMemo(() => ({ care: box.state, change, reset }), [box.state, change, reset]);
  return <CareContext.Provider value={value}>{children}</CareContext.Provider>;
}

export function useCare() {
  const ctx = useContext(CareContext);
  if (!ctx) throw new Error('useCare must be used within CareProvider');
  return ctx;
}

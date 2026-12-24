/* The clinic's own content (see clinicShape.js): fetched when Veda opens and whenever the connection
   comes back, and kept on the device so it is still there offline. Kept outside React, like the hospital search. */
import { useSyncExternalStore } from 'react';
import { conditionDatabase } from '../../data/medicalData';
import { publicAPI } from '../../services/api';
import { shapeClinicContent } from './clinicShape.js';

const KEY = 'veda_clinic_content';
const EMPTY = { conditions: [], warnings: {}, doctors: {}, guides: [] };
const OWN_NAMES = conditionDatabase.map((c) => c.name);

const read = () => {
  try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return EMPTY; }
};
let state = read();
const listeners = new Set();
const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export async function refreshClinicContent() {
  try {
    const [{ conditions }, { guides }] = await Promise.all([publicAPI.getConditions(), publicAPI.getFirstAid()]);
    state = shapeClinicContent({ conditions, guides }, OWN_NAMES);
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked: it is fetched again next time */ }
    listeners.forEach((fn) => fn());
  } catch { /* offline, or the server is busy: the copy on the device stays */ }
}

/** { conditions, warnings, doctors, guides } */
export const useClinicContent = () => useSyncExternalStore(subscribe, () => state);

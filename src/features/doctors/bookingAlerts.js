/* Booking alerts on this device (Web Push, no React). They arrive even while Veda is closed.
   The server only sends an empty ping; public/booking-alerts.js then shows the notice saved here. */
import { askForNotifications, canNotify } from '../../care/notifications.js';
import { publicAPI } from '../../services/api';

const CACHE = 'veda-alerts'; // also read by public/booking-alerts.js
const NOTICE = '/booking-notice';
const WORKER_TIMEOUT_MS = 60_000; // on a first visit it is still storing the app for offline use

export const alertsSupported = () => typeof window !== 'undefined'
  && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && 'caches' in window;

const toBytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const sameKey = (subscription, key) => {
  const used = new Uint8Array(subscription.options?.applicationServerKey || []);
  return used.length === key.length && used.every((byte, i) => byte === key[i]);
};

const currentSubscription = async () => {
  if (!alertsSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) || null;
};
const workerReady = () => Promise.race([
  navigator.serviceWorker.ready,
  new Promise((_, reject) => { setTimeout(() => reject(new Error('The service worker did not start')), WORKER_TIMEOUT_MS); }),
]);

async function signUp(notice) {
  const [{ pushManager }, { key }] = await Promise.all([workerReady(), publicAPI.getAlertKey()]);
  const applicationServerKey = toBytes(key);
  const old = await pushManager.getSubscription();
  if (old && !sameKey(old, applicationServerKey)) await old.unsubscribe();
  const { endpoint } = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
  const cache = await caches.open(CACHE);
  await cache.put(NOTICE, new Response(JSON.stringify(notice)));
  await publicAPI.addAlertDevice(endpoint);
}

export const alertsAreOn = async () => canNotify() && Boolean(await currentSubscription());

/** Asks for permission first. Returns false when the browser does not allow notifications. */
export async function switchAlertsOn(notice) {
  if (!(await askForNotifications())) return false;
  await signUp(notice);
  return true;
}

/** Once the device has unsubscribed, the push service refuses its address and the server forgets it. */
export async function switchAlertsOff() {
  await (await currentSubscription())?.unsubscribe();
  if (alertsSupported()) await caches.delete(CACHE);
}

/** Run each time Veda opens: the server or the browser may have lost the sign-up, and the language may be new. */
export async function renewAlerts(notice) {
  if (await alertsAreOn()) await signUp(notice);
}

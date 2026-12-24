/* =============================================
   VEDA - Booking alerts (Web Push)
   They reach a phone or computer even while Veda is closed. What is sent is an
   empty ping: the device shows its own "New booking" notice (public/booking-alerts.js),
   so no names, notes or times pass through Google, Apple or Mozilla.
   ============================================= */
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import config from '../config.js';
import db from '../db.js';
import { badRequest } from './validate.js';

const PING_TIMEOUT_MS = 4000;
const KEEP_FOR_SECONDS = 24 * 60 * 60; // a phone that is switched off still gets it within a day

// Only the browsers' own push services, so nobody can point the server at another address.
const PUSH_SERVICE = /^https:\/\/(fcm\.googleapis\.com|web\.push\.apple\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)\//;
const isPushService = (url) => PUSH_SERVICE.test(url) || (config.isTest && url.startsWith('http://127.0.0.1:'));

/* Push services accept pings signed with one lasting key. It is worked out from JWT_SECRET, so there is
   nothing else to set up. If that secret changes, each device signs up again the next time Veda opens on it. */
let keys = null;
function signingKeys() {
  if (keys) return keys;
  const secret = Buffer.from(crypto.hkdfSync('sha256', config.jwtSecret, '', 'veda booking alerts', 32));
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.setPrivateKey(secret);
  const point = ecdh.getPublicKey(); // one byte, then x and y
  const text = (from, to) => point.subarray(from, to).toString('base64url');
  const jwk = { kty: 'EC', crv: 'P-256', d: secret.toString('base64url'), x: text(1, 33), y: text(33, 65) };
  keys = { publicKey: text(0, 65), privateKey: crypto.createPrivateKey({ key: jwk, format: 'jwk' }) };
  return keys;
}

/** The public half, which a browser needs to sign up. */
export const alertKey = () => signingKeys().publicKey;

const MAX_DEVICES = 8;

export async function addDevice(userId, endpoint) {
  if (!isPushService(endpoint)) throw badRequest('This browser is not supported');
  // One line per device: it follows whoever signed in on it last.
  await db.prepare(`
    INSERT INTO alert_devices (endpoint, user_id) VALUES (?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, created_at = datetime('now')
  `).run(endpoint, userId);
  // Anyone with an account can sign a device up, so each person keeps only their newest few.
  await db.prepare(`
    DELETE FROM alert_devices WHERE user_id = ? AND endpoint NOT IN (
      SELECT endpoint FROM alert_devices WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ${MAX_DEVICES}
    )
  `).run(userId, userId);
}

async function ping(endpoint) {
  const { publicKey, privateKey } = signingKeys();
  const token = jwt.sign({}, privateKey, {
    algorithm: 'ES256', audience: new URL(endpoint).origin, subject: config.siteUrl, expiresIn: '12h',
  });
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: `vapid t=${token}, k=${publicKey}`, TTL: String(KEEP_FOR_SECONDS), Urgency: 'high' },
    signal: AbortSignal.timeout(PING_TIMEOUT_MS),
  });
  // Alerts were switched off on that device, or the person signed out there.
  if (res.status === 404 || res.status === 410) await db.prepare('DELETE FROM alert_devices WHERE endpoint = ?').run(endpoint);
  else if (!res.ok) throw new Error(`the push service answered ${res.status}`);
}

/** A booking or a confirmation is already saved by now, so a failed alert is only written to the log. */
async function pingAll(sql, ...values) {
  try {
    const devices = await db.prepare(sql).all(...values);
    const results = await Promise.allSettled(devices.map((d) => ping(d.endpoint)));
    results.filter((r) => r.status === 'rejected').forEach((r) => console.warn('[veda] An alert was not delivered:', r.reason.message));
  } catch (err) {
    console.error('[veda] Alerts could not be sent:', err);
  }
}

/** A new booking waits for confirmation. */
export const alertAdmins = () => pingAll(`
  SELECT a.endpoint FROM alert_devices a JOIN users u ON u.id = a.user_id WHERE u.role = 'admin'
`);

/** A visit with this doctor was confirmed or called off. */
export const alertDoctor = (doctorId) => pingAll(`
  SELECT a.endpoint FROM alert_devices a
  JOIN doctors d ON d.user_id = a.user_id
  JOIN users u ON u.id = a.user_id
  WHERE d.id = ? AND u.role IN ('doctor', 'admin')
`, doctorId);

/** Their booking was confirmed or called off by the clinic. */
export const alertPatient = (userId) => pingAll('SELECT endpoint FROM alert_devices WHERE user_id = ?', userId);

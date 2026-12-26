/* =============================================
   VEDA - Input validation helpers
   Each helper returns the cleaned value or throws an HttpError(400).
   ============================================= */
// Shared with the web app, so its forms refuse the same passwords and names as the API.
import { MIN_NAME_LENGTH, MIN_PASSWORD_LENGTH, isEasyPassword } from '../../src/features/account/passwordRules.js';

export { MIN_PASSWORD_LENGTH };

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.expose = true;
  }
}

export const badRequest = (message) => new HttpError(400, message);
export const notFound = (message = 'Not found') => new HttpError(404, message);
export const conflict = (message) => new HttpError(409, message);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9\s-]{6,20}$/;
const AVATAR_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export const LANGUAGES = ['en', 'bn'];
export const AGE_GROUPS = ['infant', 'child_s', 'child', 'teen', 'adult'];
export const ROLES = ['user', 'admin', 'doctor'];
export const PLANS = ['free', 'basic', 'premium'];
export const CONSULTATION_STATUSES = ['pending', 'confirmed', 'in_progress', 'completed', 'cancelled'];
export const SEVERITIES = ['mild', 'moderate', 'severe', 'critical'];

export const MAX_AVATAR_BYTES = 300 * 1024;

const isBlank = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

export function requiredString(value, field, { max = 200, min = 1 } = {}) {
  if (typeof value !== 'string' || !value.trim()) throw badRequest(`${field} is required`);
  const trimmed = value.trim();
  if (trimmed.length < min) throw badRequest(`${field} must be at least ${min} characters`);
  if (trimmed.length > max) throw badRequest(`${field} must be at most ${max} characters`);
  return trimmed;
}

/** A person's name as they are called: a single letter is a slip of the finger. */
export const personName = (value, { max = 80 } = {}) => requiredString(value, 'Name', { max, min: MIN_NAME_LENGTH });

/** Returns undefined when the value was not supplied, so it can be skipped in partial updates. */
export function optionalString(value, field, { max = 2000 } = {}) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== 'string') throw badRequest(`${field} must be text`);
  const trimmed = value.trim();
  if (trimmed.length > max) throw badRequest(`${field} must be at most ${max} characters`);
  return trimmed;
}

export function email(value, field = 'Email') {
  const v = requiredString(value, field, { max: 254 }).toLowerCase();
  if (!EMAIL_RE.test(v)) throw badRequest('Please enter a valid email address');
  return v;
}

export function password(value, field = 'Password') {
  if (typeof value !== 'string' || value.length === 0) throw badRequest(`${field} is required`);
  if (value.length < MIN_PASSWORD_LENGTH) throw badRequest(`${field} must be at least ${MIN_PASSWORD_LENGTH} characters`);
  if (value.length > 128) throw badRequest(`${field} must be at most 128 characters`);
  if (isEasyPassword(value)) throw badRequest('This password is too easy to guess. Choose another one.');
  return value;
}

export function phone(value) {
  if (value === undefined) return undefined;
  if (isBlank(value)) return null;
  if (typeof value !== 'string' || !PHONE_RE.test(value.trim())) {
    throw badRequest('Please enter a valid phone number');
  }
  return value.trim();
}

export function oneOf(value, allowed, field) {
  if (!allowed.includes(value)) throw badRequest(`${field} must be one of: ${allowed.join(', ')}`);
  return value;
}

export function optionalOneOf(value, allowed, field) {
  if (value === undefined || value === null) return undefined;
  return oneOf(value, allowed, field);
}

export function avatar(value) {
  if (value === undefined) return undefined;
  if (value === null || value === '__REMOVE__') return null;
  if (typeof value !== 'string' || !AVATAR_RE.test(value)) {
    throw badRequest('Profile photo must be a JPEG, PNG or WebP image');
  }
  const bytes = Math.floor((value.length - value.indexOf(',') - 1) * 0.75);
  if (bytes > MAX_AVATAR_BYTES) throw badRequest('Profile photo is too large');
  return value;
}

export function optionalNumber(value, field, { min = -Infinity, max = Infinity, integer = false } = {}) {
  if (value === undefined || value === null || value === '') return undefined;
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) {
    throw badRequest(`${field} must be a ${integer ? 'whole ' : ''}number between ${min} and ${max}`);
  }
  return n;
}

export function optionalBoolean(value, field) {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (value === 0 || value === 1) return value;
  throw badRequest(`${field} must be true or false`);
}

/** A list of short strings (symptoms, steps, tips…). */
export function stringList(value, field, { maxItems = 50, maxLength = 500, required = false } = {}) {
  if (value === undefined || value === null) {
    if (required) throw badRequest(`${field} is required`);
    return undefined;
  }
  if (!Array.isArray(value)) throw badRequest(`${field} must be a list`);
  if (value.length > maxItems) throw badRequest(`${field} can have at most ${maxItems} items`);
  return value.map((item) => {
    if (typeof item !== 'string' && typeof item !== 'number') throw badRequest(`${field} must contain text`);
    const s = String(item).trim();
    if (s.length > maxLength) throw badRequest(`Each ${field} entry must be at most ${maxLength} characters`);
    return s;
  }).filter(Boolean);
}

/** Arbitrary JSON payload with a size cap (stored as-is). */
export function jsonBlob(value, field, { maxBytes = 4096 } = {}) {
  if (value === undefined || value === null) return null;
  const serialized = JSON.stringify(value);
  if (Buffer.byteLength(serialized) > maxBytes) throw badRequest(`${field} is too large`);
  return serialized;
}

export function slugify(value) {
  return String(value).toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80);
}

/** Parse a date-time and make sure it is within a sensible booking window. */
export function futureDate(value, field, { maxDaysAhead = 120 } = {}) {
  if (typeof value !== 'string' || !value.trim()) throw badRequest(`${field} is required`);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw badRequest(`${field} is not a valid date`);
  const now = Date.now();
  // Allow a few minutes of clock skew between browser and server.
  if (date.getTime() < now - 5 * 60 * 1000) throw badRequest(`${field} must be in the future`);
  if (date.getTime() > now + maxDaysAhead * 24 * 60 * 60 * 1000) {
    throw badRequest(`${field} must be within the next ${maxDaysAhead} days`);
  }
  return date.toISOString();
}

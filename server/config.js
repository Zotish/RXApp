/* =============================================
   VEDA - Runtime configuration
   All environment access goes through here so the rest of the
   server never has to guess about defaults.
   ============================================= */
import 'dotenv/config';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const env = process.env;
const isTest = env.NODE_ENV === 'test';
const isServerless = Boolean(env.VERCEL);
const isProduction = env.NODE_ENV === 'production' || isServerless;

function resolveJwtSecret() {
  const secret = env.JWT_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (isProduction) {
    throw new Error('JWT_SECRET must be set to a random string of at least 32 characters in production.');
  }
  // Never fall back to a publicly known value: anyone could forge tokens with it.
  // A per-process random secret is safe; sessions simply reset when the server restarts.
  if (!isTest) {
    console.warn('[veda] JWT_SECRET is missing or shorter than 32 characters; using a temporary random secret (sessions reset on restart).');
  }
  return crypto.randomBytes(48).toString('hex');
}

function resolveDatabasePath() {
  if (env.DATABASE_PATH) return path.resolve(env.DATABASE_PATH);
  // Vercel's filesystem is read-only apart from /tmp (and /tmp is not persistent).
  if (isServerless) return path.join('/tmp', 'veda.db');
  return path.join(__dirname, 'veda.db');
}

function parseOrigins(value) {
  return (value || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

const config = {
  isTest,
  isProduction,
  isServerless,
  port: Number(env.PORT) || 3001,
  jwtSecret: resolveJwtSecret(),
  jwtExpiresIn: env.JWT_EXPIRES_IN || '7d',
  databasePath: resolveDatabasePath(),
  // Seed database shipped with the repo (copied to /tmp on serverless cold starts).
  seedDatabasePath: path.join(__dirname, 'veda.db'),
  allowedOrigins: parseOrigins(env.ALLOWED_ORIGINS),
  // No default admin credentials: a guessable admin password is an open door on any server.
  admin: {
    email: (env.ADMIN_EMAIL || '').trim().toLowerCase(),
    password: env.ADMIN_PASSWORD || '',
  },
  translationEnabled: env.TRANSLATION_ENABLED !== 'false' && !isTest,
};

export default config;

/* =============================================
   VEDA - SQLite database (node:sqlite)
   ============================================= */
import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import config from './config.js';

function prepareDatabaseFile() {
  const target = config.databasePath;
  fs.mkdirSync(path.dirname(target), { recursive: true });

  // On serverless cold starts, start from the bundled seed database when available.
  if (
    config.isServerless &&
    !fs.existsSync(target) &&
    target !== config.seedDatabasePath &&
    fs.existsSync(config.seedDatabasePath)
  ) {
    try {
      fs.copyFileSync(config.seedDatabasePath, target);
    } catch (err) {
      console.warn('[veda] Could not copy seed database:', err.message);
    }
  }
  return target;
}

const db = new DatabaseSync(prepareDatabaseFile());

try { db.exec('PRAGMA journal_mode = WAL;'); } catch { /* not supported on every filesystem */ }
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA busy_timeout = 5000;');

// --- Schema ---
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE,
    password TEXT,
    name TEXT,
    phone TEXT,
    avatar TEXT,
    role TEXT DEFAULT 'user' CHECK(role IN ('user', 'admin', 'doctor')),
    language TEXT DEFAULT 'en',
    age_group TEXT,
    subscription_plan TEXT DEFAULT 'free' CHECK(subscription_plan IN ('free', 'basic', 'premium')),
    subscription_expiry TEXT,
    token_version INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS conditions (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    name_bn TEXT,
    name_hi TEXT,
    severity TEXT DEFAULT 'mild' CHECK(severity IN ('mild', 'moderate', 'severe', 'critical')),
    category TEXT,
    description TEXT,
    description_bn TEXT,
    description_hi TEXT,
    primary_care TEXT,
    primary_care_bn TEXT,
    primary_care_hi TEXT,
    when_to_see_doctor TEXT,
    when_to_see_doctor_bn TEXT,
    when_to_see_doctor_hi TEXT,
    prevention_tips TEXT,
    prevention_tips_bn TEXT,
    prevention_tips_hi TEXT,
    match_symptoms TEXT,
    min_match INTEGER DEFAULT 2,
    translations TEXT,
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS symptoms (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    label_bn TEXT,
    label_hi TEXT,
    category TEXT,
    icon TEXT,
    body_region TEXT,
    is_emergency INTEGER DEFAULT 0,
    translations TEXT,
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS medicines (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    generic_name TEXT,
    category TEXT,
    dosage_adults TEXT,
    dosage_children TEXT,
    side_effects TEXT,
    contraindications TEXT,
    description TEXT,
    description_bn TEXT,
    description_hi TEXT,
    translations TEXT,
    is_otc INTEGER DEFAULT 1,
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS condition_medicines (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    condition_id TEXT REFERENCES conditions(id),
    medicine_id TEXT REFERENCES medicines(id),
    usage_notes TEXT,
    UNIQUE(condition_id, medicine_id)
  );

  CREATE TABLE IF NOT EXISTS doctors (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id),
    name TEXT NOT NULL,
    specialization TEXT,
    qualification TEXT,
    experience_years INTEGER,
    bio TEXT,
    consultation_fee REAL DEFAULT 0,
    available_days TEXT,
    available_hours TEXT,
    rating REAL DEFAULT 0,
    total_consultations INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS consultations (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id),
    doctor_id TEXT REFERENCES doctors(id),
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'confirmed', 'in_progress', 'completed', 'cancelled')),
    scheduled_at TEXT,
    duration_minutes INTEGER DEFAULT 15,
    notes TEXT,
    prescription TEXT,
    meeting_link TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS symptom_history (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    session_id TEXT,
    symptoms TEXT,
    matched_conditions TEXT,
    follow_up_answers TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS analytics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT NOT NULL,
    event_data TEXT,
    user_id TEXT,
    session_id TEXT,
    ip_address TEXT,
    user_agent TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS subscription_plans (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    price REAL NOT NULL,
    currency TEXT DEFAULT 'USD',
    duration_days INTEGER,
    features TEXT,
    is_active INTEGER DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS first_aid_guides (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    title_bn TEXT,
    title_hi TEXT,
    icon TEXT,
    urgency TEXT DEFAULT 'moderate',
    steps TEXT,
    steps_bn TEXT,
    steps_hi TEXT,
    translations TEXT,
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS treatment_protocols (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    photo_num INTEGER NOT NULL,
    photo_name TEXT NOT NULL,
    condition_bn TEXT NOT NULL,
    condition_en TEXT NOT NULL,
    age_group TEXT NOT NULL,
    protocol_variant TEXT,
    medicines_json TEXT NOT NULL,
    general_instructions TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS protocol_medicines (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    protocol_id INTEGER REFERENCES treatment_protocols(id) ON DELETE CASCADE,
    photo_num INTEGER NOT NULL,
    photo_name TEXT NOT NULL,
    condition_bn TEXT NOT NULL,
    condition_en TEXT NOT NULL,
    age_group TEXT NOT NULL,
    form TEXT NOT NULL,
    name TEXT NOT NULL,
    strength TEXT,
    dosage TEXT NOT NULL,
    duration TEXT,
    instructions TEXT,
    is_sos INTEGER DEFAULT 0
  );
`);

// --- Migrations for databases created by older versions ---
// These must run AFTER the CREATE TABLE statements, otherwise a fresh database
// ends up without the columns (and every auth query fails).
function columnExists(table, column) {
  return db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column);
}

const userColumns = [
  ['age_group', 'TEXT'],
  ['avatar', 'TEXT'],
  ['token_version', 'INTEGER DEFAULT 0'],
];
for (const [column, type] of userColumns) {
  if (!columnExists('users', column)) db.exec(`ALTER TABLE users ADD COLUMN ${column} ${type}`);
}

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_symptom_history_user ON symptom_history(user_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_consultations_user ON consultations(user_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_consultations_doctor ON consultations(doctor_id, scheduled_at);
  CREATE INDEX IF NOT EXISTS idx_analytics_created ON analytics(created_at);
  CREATE INDEX IF NOT EXISTS idx_protocols_age ON treatment_protocols(age_group);
`);

// Emails used to be stored as typed. Normalise them one row at a time so a clash between two
// accounts that differ only by case leaves just those rows untouched (lookups are case-insensitive anyway).
{
  const mixedCase = db.prepare(
    'SELECT id, email FROM users WHERE email IS NOT NULL AND email != lower(trim(email))',
  ).all();
  const normalise = db.prepare('UPDATE users SET email = ? WHERE id = ?');
  for (const row of mixedCase) {
    try {
      normalise.run(row.email.trim().toLowerCase(), row.id);
    } catch {
      console.warn(`[veda] Left email for user ${row.id} as-is: another account uses the same address in different case.`);
    }
  }
}

/** Case-insensitive user lookup by email (older rows may still contain capitals). */
export function findUserIdByEmail(email, excludeId = null) {
  const normalized = String(email || '').trim().toLowerCase();
  const row = excludeId
    ? db.prepare('SELECT id FROM users WHERE lower(email) = ? AND id != ? LIMIT 1').get(normalized, excludeId)
    : db.prepare('SELECT id FROM users WHERE lower(email) = ? ORDER BY email = ? DESC LIMIT 1').get(normalized, normalized);
  return row ? row.id : null;
}

// --- Seed data ---
function seedAdmin() {
  const { email, password } = config.admin;
  if (!email || !password) {
    if (!config.isTest) {
      console.warn('[veda] ADMIN_EMAIL / ADMIN_PASSWORD not set; no admin account was seeded.');
    }
    return;
  }
  if (findUserIdByEmail(email)) return;

  const adminId = db.prepare("SELECT id FROM users WHERE id = 'admin-001'").get() ? `admin-${Date.now()}` : 'admin-001';
  db.prepare(`
    INSERT INTO users (id, email, password, name, role)
    VALUES (?, ?, ?, ?, 'admin')
  `).run(adminId, email, bcrypt.hashSync(password, 10), 'Veda Admin');
  if (!config.isTest) console.log('[veda] Admin account created:', email);
}

function seedPlans() {
  const plans = [
    { id: 'free', name: 'Free', price: 0, duration_days: 36500, features: ['planFeat_symptomChecker', 'planFeat_firstAid', 'planFeat_bodyMap', 'planFeat_3langs'] },
    { id: 'basic', name: 'Basic', price: 4.99, duration_days: 30, features: ['planFeat_everythingFree', 'planFeat_5consults', 'planFeat_medicineDB', 'planFeat_allLangs', 'planFeat_history'] },
    { id: 'premium', name: 'Premium', price: 14.99, duration_days: 30, features: ['planFeat_everythingBasic', 'planFeat_unlimited', 'planFeat_priority', 'planFeat_family', 'planFeat_offline', 'planFeat_aiReports'] },
  ];
  const upsert = db.prepare(`
    INSERT INTO subscription_plans (id, name, price, duration_days, features)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET features = excluded.features
  `);
  for (const p of plans) upsert.run(p.id, p.name, p.price, p.duration_days, JSON.stringify(p.features));
}

seedAdmin();
seedPlans();

/** Run `fn` inside a transaction; rolls back on any thrown error. */
export function transaction(fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

/** Parse a JSON column without letting one corrupt row take down a whole response. */
export function parseJson(value, fallback) {
  if (value === null || value === undefined || value === '') return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export default db;

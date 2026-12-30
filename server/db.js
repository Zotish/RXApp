/* =============================================
   VEDA - Database
   Online it is a Turso database (TURSO_DATABASE_URL, TURSO_AUTH_TOKEN);
   on your own computer it is a SQLite file. Both take the same SQL.
   ============================================= */
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import bcrypt from 'bcryptjs';
import config from './config.js';

const QUERY_TIMEOUT_MS = 10_000;

async function openClient() {
  const { url, authToken, file } = config.database;
  if (url) {
    // This client only needs fetch. The one below also loads a native module, which only files need.
    const { createClient } = await import('@libsql/client/web');
    const fetchInTime = (request) => fetch(request, { signal: AbortSignal.timeout(QUERY_TIMEOUT_MS) });
    return createClient({ url, authToken, fetch: fetchInTime });
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const { createClient } = await import('@libsql/client');
  return createClient({ url: pathToFileURL(file).href, timeout: 5000 });
}

const client = await openClient();

const db = {
  /** `await db.prepare(sql).get(...values)` gives one row or undefined, `all` every row, `run` { changes }. */
  prepare(sql) {
    const execute = (args) => client.execute({ sql, args });
    return {
      get: async (...args) => (await execute(args)).rows[0],
      all: async (...args) => (await execute(args)).rows,
      run: async (...args) => ({ changes: (await execute(args)).rowsAffected }),
    };
  },

  /** Runs `[sql, ...values]` statements as one step: either all of them are saved or none. */
  async batch(statements) {
    await client.batch(statements.map(([sql, ...args]) => ({ sql, args })), 'write');
  },

  close() {
    client.close();
  },
};

// --- Schema ---
const SCHEMA = `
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
    doctor_type TEXT,
    doctor_type_child TEXT,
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
    doctor_type TEXT,
    bmdc_number TEXT,
    approval TEXT,
    approval_note TEXT,
    applied_at TEXT,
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
    closed_by TEXT,
    for_name TEXT,
    fee REAL,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS alert_devices (
    endpoint TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now'))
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

  CREATE INDEX IF NOT EXISTS idx_symptom_history_user ON symptom_history(user_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_consultations_user ON consultations(user_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_consultations_doctor ON consultations(doctor_id, scheduled_at);
  CREATE INDEX IF NOT EXISTS idx_analytics_created ON analytics(created_at);
  CREATE INDEX IF NOT EXISTS idx_protocols_age ON treatment_protocols(age_group);
  -- Sign-in looks people up by this, so it never has to read the whole table.
  CREATE INDEX IF NOT EXISTS idx_users_email ON users(lower(email));
`;

// --- Databases created by older versions ---
const ADDED_COLUMNS = {
  users: [
    ['age_group', 'TEXT'],
    ['avatar', 'TEXT'],
    ['token_version', 'INTEGER DEFAULT 0'],
  ],
  // The kind of doctor to see (src/features/doctors/doctorTypes.js): for adults and for children under 14.
  conditions: [
    ['doctor_type', 'TEXT'],
    ['doctor_type_child', 'TEXT'],
  ],
  // approval: 'pending' or 'rejected' for a doctor's own request to join (never listed), 'approved' once accepted.
  // Empty for a doctor the admin added, who is accepted from the start.
  doctors: [
    ['doctor_type', 'TEXT'],
    ['bmdc_number', 'TEXT'],
    ['approval', 'TEXT'],
    ['approval_note', 'TEXT'],
    ['applied_at', 'TEXT'],
  ],
  // closed_by: who or what called a booking off (src/features/doctors/booking.js CLOSED_BY); empty for one that is open or took place.
  // for_name: the member of the family the visit is for; empty when it is for the person whose account it is.
  // fee: what the visit cost when it was booked, so a new fee does not change a booking already made.
  consultations: [
    ['closed_by', 'TEXT'],
    ['for_name', 'TEXT'],
    ['fee', 'REAL'],
  ],
};
async function addMissingColumns() {
  for (const [table, columns] of Object.entries(ADDED_COLUMNS)) {
    const present = (await db.prepare(`SELECT name FROM pragma_table_info('${table}')`).all()).map((c) => c.name);
    for (const [column, type] of columns) {
      if (!present.includes(column)) await db.prepare(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`).run();
    }
  }
}

// Emails used to be stored as typed. Normalise them one row at a time so a clash between two
// accounts that differ only by case leaves just those rows untouched (lookups are case-insensitive anyway).
async function normaliseEmails() {
  const mixedCase = await db.prepare(
    'SELECT id, email FROM users WHERE email IS NOT NULL AND email != lower(trim(email))',
  ).all();
  for (const row of mixedCase) {
    try {
      await db.prepare('UPDATE users SET email = ? WHERE id = ?').run(row.email.trim().toLowerCase(), row.id);
    } catch {
      console.warn(`[veda] Left email for user ${row.id} as-is: another account uses the same address in different case.`);
    }
  }
}

/** Case-insensitive user lookup by email (older rows may still contain capitals). */
export async function findUserIdByEmail(email, excludeId = null) {
  const normalized = String(email || '').trim().toLowerCase();
  const row = excludeId
    ? await db.prepare('SELECT id FROM users WHERE lower(email) = ? AND id != ? LIMIT 1').get(normalized, excludeId)
    : await db.prepare('SELECT id FROM users WHERE lower(email) = ? ORDER BY email = ? DESC LIMIT 1').get(normalized, normalized);
  return row ? row.id : null;
}

// --- Seed data ---
async function seedAdmin() {
  const { email, password } = config.admin;
  if (!email || !password) {
    if (!config.isTest) {
      console.warn('[veda] ADMIN_EMAIL / ADMIN_PASSWORD not set; no admin account was seeded.');
    }
    return;
  }
  if (await findUserIdByEmail(email)) return;

  const taken = await db.prepare("SELECT id FROM users WHERE id = 'admin-001'").get();
  // Two servers can start at the same moment; the second one finds the account already there.
  const { changes } = await db.prepare(`
    INSERT INTO users (id, email, password, name, role)
    VALUES (?, ?, ?, ?, 'admin') ON CONFLICT DO NOTHING
  `).run(taken ? `admin-${Date.now()}` : 'admin-001', email, await bcrypt.hash(password, 10), 'Veda Admin');
  if (changes && !config.isTest) console.log('[veda] Admin account created.');
}

async function seedPlans() {
  const plans = [
    { id: 'free', name: 'Free', price: 0, duration_days: 36500, features: ['planFeat_symptomChecker', 'planFeat_firstAid', 'planFeat_bodyMap', 'planFeat_3langs'] },
    { id: 'basic', name: 'Basic', price: 4.99, duration_days: 30, features: ['planFeat_everythingFree', 'planFeat_5consults', 'planFeat_medicineDB', 'planFeat_allLangs', 'planFeat_history'] },
    { id: 'premium', name: 'Premium', price: 14.99, duration_days: 30, features: ['planFeat_everythingBasic', 'planFeat_unlimited', 'planFeat_priority', 'planFeat_family', 'planFeat_offline', 'planFeat_aiReports'] },
  ];
  await db.batch(plans.map((p) => [`
    INSERT INTO subscription_plans (id, name, price, duration_days, features)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET features = excluded.features WHERE features IS NOT excluded.features
  `, p.id, p.name, p.price, p.duration_days, JSON.stringify(p.features)]));
}

async function setUp() {
  if (config.database.file) await client.execute('PRAGMA journal_mode = WAL');
  await client.executeMultiple(SCHEMA);
  await addMissingColumns();
  await normaliseEmails();
  await Promise.all([seedAdmin(), seedPlans()]);
}

let setup = null;
/** Creates missing tables and the admin account, once per process. After a failure the next call tries again. */
export function ready() {
  setup ??= setUp().catch((err) => { setup = null; throw err; });
  return setup;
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

# Veda — The Ultimate Care

A bilingual (English / বাংলা) health companion: look up a condition, choose the patient's age, and see the clinic's
medicines and advice — plus first aid, nearby hospitals and online doctor appointments. Installable as a PWA.

- **Frontend:** React 19 + Vite, React Router, PWA (vite-plugin-pwa)
- **API:** Express 5 on Node's built-in SQLite (`node:sqlite`), JWT auth
- **Hosting:** Vercel (static frontend + `/api` serverless function)

## Getting started

Requires **Node 22.13+** (for `node:sqlite`).

```bash
npm install
cp .env.example .env        # then fill in the values
npm run server              # API on http://localhost:3001 (restarts on change)
npm run dev                 # app on http://localhost:5173
```

The first API start creates the admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
Sign in with it and open **Admin** from the account menu to add doctors and manage appointments.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run server` / `npm start` | API server (watch mode / plain) |
| `npm test` | API integration tests + frontend logic tests (`node --test`) |
| `npm run lint` | ESLint |
| `npm run build` | Production build to `dist/` |

Tests run the real API against a throwaway SQLite file, so they never touch `server/veda.db`.

## Environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `JWT_SECRET` | **Yes in production** | Random string, 32+ characters. The API refuses to start in production without it. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | **Yes in production** | Admin account created on first start (no default admin in production). |
| `DATABASE_PATH` | Recommended | Where the SQLite file lives. Point it at a persistent disk. |
| `ALLOWED_ORIGINS` | Only for cross-domain setups | Comma-separated browser origins allowed to call the API. Not needed when the app and API share a domain (the Vercel setup). |
| `JWT_EXPIRES_IN` | No | Session length, default `7d`. |
| `TRANSLATION_ENABLED` | No | `false` skips machine translation when admins add content. |
| `VITE_API_BASE` | No (frontend) | API base URL if the API is on another domain. Defaults to `/api`. |

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## Deploying

### Important: data storage on Vercel
Vercel functions have no persistent disk. The API copies the bundled database into `/tmp`, which is **wiped on
every cold start** — new accounts, history and appointments will disappear. For real users, either:

1. run the API on a host with a persistent volume (Render, Railway, Fly.io, a VPS) and set `DATABASE_PATH`
   to a file on that volume, then point the frontend at it with `VITE_API_BASE`; or
2. move the data layer to a hosted database (e.g. Turso/libSQL, which is SQLite-compatible, or Postgres).

### Checklist
- Set `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` in the hosting provider's environment settings.
- Use HTTPS (Vercel does this automatically).
- Rate limiting is in-memory per instance; put a shared store or an edge rate limiter in front if abuse appears.

## Security notes
- Passwords are hashed with bcrypt; sessions are signed JWTs. Changing a password signs out other devices.
- Roles are read from the database on every request, so role changes take effect immediately.
- Login/registration are rate limited; inputs are validated server-side; errors never leak internals.
- Users can delete their account and symptom history from **Settings**.

## Medical content
Condition protocols come from a doctor's clinic notebook (`src/data/medicalData.js`). The app always shows a
notice that this is general guidance, not a personal prescription.

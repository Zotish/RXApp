/* =============================================
   VEDA - Express application (no listen; see index.js)
   ============================================= */
import express from 'express';
import cors from 'cors';

import config from './config.js';
import db, { ready } from './db.js';
import authRoutes from './routes/auth.js';
import adminRoutes from './routes/admin.js';
import publicRoutes from './routes/public.js';
import { corsOptions, securityHeaders } from './middleware/security.js';

const app = express();

app.disable('x-powered-by');
// Behind Vercel / a reverse proxy: trust the first hop so req.ip is the real client.
app.set('trust proxy', 1);

app.use(securityHeaders);
app.use(cors(corsOptions));
// Profile photos are compressed client-side to ~30–60 KB; 512 KB leaves headroom.
app.use(express.json({ limit: '512kb' }));

app.get(['/api/health', '/health'], async (req, res) => {
  let database = 'ok';
  try {
    await ready();
    await db.prepare('SELECT 1').get();
  } catch (err) {
    console.error('[veda] Database check failed:', err);
    database = 'error';
  }
  res.status(database === 'ok' ? 200 : 503).json({
    status: database === 'ok' ? 'ok' : 'degraded',
    database,
    timestamp: new Date().toISOString(),
  });
});

// The first request creates any missing tables, so a new Turso database needs no setup by hand.
app.use(async (req, res, next) => {
  await ready();
  next();
});

// Routes are mounted with and without the /api prefix because Vercel rewrites
// /api/(.*) to the function and some runtimes strip the prefix.
app.use(['/api/auth', '/auth'], authRoutes);
app.use(['/api/admin', '/admin'], adminRoutes);
app.use(['/api/public', '/public'], publicRoutes);

// Unknown API route
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Central error handler: never leak internals to clients.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body is not valid JSON' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request is too large' });
  }
  const status = Number(err.status || err.statusCode) || 500;
  if (status >= 500) {
    console.error(`[veda] ${req.method} ${req.originalUrl} failed:`, err);
    return res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
  }
  res.status(status).json({ error: err.expose ? err.message : 'Request could not be completed' });
});

export { config };
export default app;

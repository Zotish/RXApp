/* =============================================
   VEDA - API server entry point
   ============================================= */
import app, { config } from './app.js';
import db, { ready } from './db.js';

// On Vercel the app is exported as a serverless handler (see api/index.js).
if (!config.isServerless) {
  await ready();
  const server = app.listen(config.port, () => {
    console.log(`[veda] API listening on http://localhost:${config.port} (db: ${config.database.file || 'Turso'})`);
  });

  const shutdown = (signal) => {
    console.log(`[veda] ${signal} received, shutting down…`);
    server.close(() => {
      try { db.close(); } catch { /* already closed */ }
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

export default app;

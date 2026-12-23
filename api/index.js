// Vercel serverless entry: every /api/* request is handled by the Express app.
// When a setting is missing the app cannot start. /api/health then says which one; visitors get a plain message.
const handler = await import('../server/app.js').then(
  (module) => module.default,
  (err) => {
    console.error('[veda] The API could not start:', err);
    const reason = err.name === 'SetupError' ? err.message : 'The API could not start. The function logs in Vercel say why.';
    return (req, res) => {
      const error = req.url.startsWith('/api/health') ? reason : 'This service is not ready yet. Please try again later.';
      res.statusCode = 503;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error }));
    };
  },
);

export default handler;

// Vercel serverless entry: every /api/* request is handled by the Express app.
// When a setting is missing the app cannot start. Say which one, instead of Vercel's blank "function crashed" page.
const handler = await import('../server/app.js').then(
  (module) => module.default,
  (err) => {
    console.error('[veda] The API could not start:', err);
    const error = err.name === 'SetupError' ? err.message : 'The API could not start. The function logs in Vercel say why.';
    return (req, res) => {
      res.statusCode = 503;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error }));
    };
  },
);

export default handler;

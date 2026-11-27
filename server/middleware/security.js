/* =============================================
   VEDA - Security middleware (headers, CORS, rate limiting)
   ============================================= */
import config from '../config.js';

/** Conservative security headers for a JSON API. */
export function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (config.isProduction) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
}

/** Responses carrying personal data must never be cached by browsers or proxies. */
export function noStore(req, res, next) {
  res.setHeader('Cache-Control', 'no-store');
  next();
}

const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

export function isAllowedOrigin(origin) {
  if (!origin) return true; // same-origin requests, curl, server-to-server
  const normalized = origin.replace(/\/+$/, '');
  if (config.allowedOrigins.includes(normalized)) return true;
  return !config.isProduction && LOCAL_ORIGIN.test(normalized);
}

/** Options for the `cors` package. Unknown origins get no CORS headers (browser blocks them). */
export const corsOptions = {
  origin(origin, callback) {
    callback(null, isAllowedOrigin(origin));
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600,
};

/**
 * Small fixed-window, in-memory rate limiter.
 * Good enough for a single Node process; on serverless each instance keeps its own window,
 * so put a shared store (e.g. Redis) in front if abuse becomes a problem.
 */
export function rateLimit({ windowMs, max, keyGenerator, message }) {
  const hits = new Map();

  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (entry.reset <= now) hits.delete(key);
  }, windowMs);
  sweep.unref?.();

  const limiter = (req, res, next) => {
    const now = Date.now();
    const key = keyGenerator ? keyGenerator(req) : req.ip;
    let entry = hits.get(key);
    if (!entry || entry.reset <= now) {
      entry = { count: 0, reset: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;

    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, max - entry.count)));
    if (entry.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((entry.reset - now) / 1000)));
      return res.status(429).json({ error: message || 'Too many requests. Please try again shortly.' });
    }
    next();
  };
  limiter.reset = () => hits.clear();
  return limiter;
}

import crypto from 'node:crypto';
import rateLimit from 'express-rate-limit';

const handler = (_req, res) =>
  res.status(429).json({ success: false, message: 'Too many requests, please try again later', errors: [] });

export const createApiLimiter = ({ limit = 1000, windowMs = 15 * 60 * 1000 } = {}) =>
  rateLimit({ windowMs, limit, standardHeaders: 'draft-8', legacyHeaders: false, handler });

// Only failed attempts count, so legitimate users are not locked out after logging in successfully.
export const createLoginLimiter = () =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) =>
      res.status(429).json({ success: false, message: 'Too many failed login attempts. Try again in 15 minutes.', errors: [] }),
  });

// Normalised exactly like the login validator, so "A@x.com " and "a@x.com" share one counter.
const accountKey = (req) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  return email ? `account:${crypto.createHash('sha256').update(email).digest('hex')}` : '';
};

/**
 * Failed-login limit per account, on top of the per-IP limit, so one account cannot be
 * brute-forced from many IPs. The key is the submitted email (hashed), whether or not the
 * account exists, and the response is identical either way: it never reveals if an email is
 * registered. Counters live in the limiter's memory store and expire on their own.
 */
export const createAccountLoginLimiter = ({ limit = 5, windowMs = 15 * 60 * 1000 } = {}) =>
  rateLimit({
    windowMs,
    limit,
    skipSuccessfulRequests: true,
    keyGenerator: accountKey,
    skip: (req) => !accountKey(req),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) =>
      res.status(429).json({ success: false, message: 'Too many failed login attempts. Try again in 15 minutes.', errors: [] }),
  });

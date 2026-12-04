import rateLimit from 'express-rate-limit';

const handler = (_req, res) =>
  res.status(429).json({ success: false, message: 'Too many requests, please try again later', errors: [] });

export const createApiLimiter = () =>
  rateLimit({ windowMs: 15 * 60 * 1000, limit: 1000, standardHeaders: 'draft-8', legacyHeaders: false, handler });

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

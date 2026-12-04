import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * CSRF defence for the cookie-authenticated endpoints (refresh/logout).
 * - A custom header is required: browsers can only send it cross-site after a CORS
 *   preflight, which our CORS policy only allows for trusted origins.
 * - If the browser sends an Origin header it must be on the allow-list.
 * All other endpoints authenticate with a Bearer token, which is not sent automatically.
 */
export function csrfGuard(req, _res, next) {
  if (req.get('X-Requested-With') !== 'XMLHttpRequest') {
    return next(ApiError.forbidden('Missing CSRF header'));
  }
  const origin = req.get('Origin');
  if (origin && !env.clientOrigins.includes(origin.replace(/\/$/, ''))) {
    return next(ApiError.forbidden('Origin not allowed'));
  }
  next();
}

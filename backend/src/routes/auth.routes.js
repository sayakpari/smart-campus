import { Router } from 'express';
import * as c from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { csrfGuard } from '../middleware/csrf.js';
import { loginSchema, changePasswordSchema } from '../validators/auth.validators.js';

export function authRoutes(loginLimiter, accountLoginLimiter) {
  const r = Router();
  r.post('/login', loginLimiter, accountLoginLimiter, validate({ body: loginSchema }), c.login);
  r.post('/refresh', csrfGuard, c.refresh);
  r.post('/logout', csrfGuard, c.logout);
  r.get('/me', authenticate, c.me);
  r.patch('/change-password', authenticate, validate({ body: changePasswordSchema }), c.changePassword);
  return r;
}

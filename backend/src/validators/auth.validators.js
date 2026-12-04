import { z } from 'zod';
import { email, password } from './common.js';

export const loginSchema = z.object({ email, password: z.string().min(1, 'Password is required').max(72) }).strict();

export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1).max(72), newPassword: password })
  .strict()
  .refine((d) => d.currentPassword !== d.newPassword, { message: 'New password must differ from current password', path: ['newPassword'] });

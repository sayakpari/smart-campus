import { z } from 'zod';
import mongoose from 'mongoose';

export const objectId = z
  .string()
  .trim()
  .refine((v) => mongoose.Types.ObjectId.isValid(v) && /^[a-f\d]{24}$/i.test(v), { message: 'Invalid id' });

export const idParam = z.object({ id: objectId });

export const optionalObjectId = z.preprocess((v) => (v === '' ? undefined : v), objectId.optional());

export const paginationQuery = {
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  sort: z.string().max(40).optional(),
  search: z.string().trim().max(100).optional(),
};

export const boolString = z.enum(['true', 'false']).transform((v) => v === 'true');

export const dateString = z.coerce.date({ message: 'Invalid date' });

export const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/\d/, 'Password must contain a number');

export const email = z.string().trim().toLowerCase().pipe(z.email('Invalid email address')).pipe(z.string().max(254));
export const phone = z.string().trim().regex(/^[+\d][\d\s-]{6,19}$/, 'Invalid phone number').or(z.literal(''));

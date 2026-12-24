import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().positive().default(7),
  CLIENT_URL: z.string().min(1).default('http://localhost:5173'),
  COOKIE_SECRET: z.string().min(16, 'COOKIE_SECRET must be at least 16 characters'),
  // 'none' when the frontend calls the API cross-site (Vercel -> Render); 'lax' when proxied same-origin.
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).optional(),
  // Number of reverse proxies in front of the app (Render = 1; Vercel rewrite -> Render = 2).
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),
  // General API limit per client IP per 15 minutes. Raise it if many users share one public IP (campus NAT).
  API_RATE_LIMIT: z.coerce.number().int().min(100).max(1000000).default(1000),
});

function loadEnv() {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    // Fail fast with a clear message instead of starting a misconfigured server.
    console.error(`\n[config] Invalid or missing environment variables:\n${details}\n`);
    console.error('[config] Copy backend/.env.example to backend/.env and fill in the values.\n');
    process.exit(1);
  }
  const env = parsed.data;
  if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
    console.error('[config] JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different.');
    process.exit(1);
  }
  const clientOrigins = env.CLIENT_URL.split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
  if (env.NODE_ENV === 'production' && clientOrigins.some((o) => o.includes('localhost'))) {
    console.warn('[config] CLIENT_URL contains localhost in production. Set it to the deployed frontend URL.');
  }
  return {
    ...env,
    cookieSameSite: env.COOKIE_SAMESITE || (env.NODE_ENV === 'production' ? 'none' : 'lax'),
    isProduction: env.NODE_ENV === 'production',
    isTest: env.NODE_ENV === 'test',
    clientOrigins,
  };
}

export const env = loadEnv();

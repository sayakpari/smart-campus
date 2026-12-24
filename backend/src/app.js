import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { apiRouter } from './routes/index.js';
import { sanitizeRequest } from './middleware/sanitize.js';
import { notFound, errorHandler } from './middleware/error.js';
import { createApiLimiter, createLoginLimiter, createAccountLoginLimiter } from './middleware/rateLimiters.js';
import { openApiSpec } from './docs/openapi.js';

/**
 * options.apiLimiter: override the general API limiter ({ limit, windowMs }). It is off in tests by
 * default (so the suite is not throttled) and is always on otherwise; passing it enables it in tests too.
 * options.accountLoginLimiter: override the per-account failed-login limiter ({ limit, windowMs }).
 */
export function createApp(options = {}) {
  const app = express();

  // Render (and optionally a Vercel rewrite) sit in front of the app; needed for correct client IPs in rate limiting.
  app.set('trust proxy', env.TRUST_PROXY);
  app.disable('x-powered-by');

  app.use(helmet());
  app.use(
    cors({
      origin(origin, cb) {
        // Allow non-browser clients (no Origin) and configured frontends only.
        if (!origin || env.clientOrigins.includes(origin.replace(/\/$/, ''))) return cb(null, true);
        return cb(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
      exposedHeaders: ['Content-Disposition'],
      maxAge: 600,
    }),
  );
  app.use(express.json({ limit: '200kb' }));
  app.use(express.urlencoded({ extended: false, limit: '200kb' }));
  app.use(cookieParser(env.COOKIE_SECRET));
  app.use(sanitizeRequest);
  if (!env.isTest) app.use(morgan(env.isProduction ? 'combined' : 'dev'));

  const apiLimiter = createApiLimiter({ limit: env.API_RATE_LIMIT, ...options.apiLimiter });
  const apiLimiterOn = !env.isTest || Boolean(options.apiLimiter);
  app.use('/api', (req, res, next) => (apiLimiterOn ? apiLimiter(req, res, next) : next()));

  // API docs (Swagger UI needs inline scripts, so relax CSP for this path only).
  app.get('/api/v1/docs.json', (_req, res) => res.json(openApiSpec));
  app.use(
    '/api/v1/docs',
    helmet({ contentSecurityPolicy: false }),
    swaggerUi.serve,
    swaggerUi.setup(openApiSpec, { customSiteTitle: 'Smart Campus API' }),
  );

  app.use('/api/v1', apiRouter({ loginLimiter: createLoginLimiter(), accountLoginLimiter: createAccountLoginLimiter(options.accountLoginLimiter) }));
  app.get('/', (_req, res) => res.json({ success: true, message: 'Smart Campus API', data: { docs: '/api/v1/docs', health: '/api/v1/health' } }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

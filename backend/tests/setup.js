import { inject, beforeAll, afterAll } from 'vitest';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-that-is-at-least-32-characters';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-that-is-at-least-32-characters';
process.env.COOKIE_SECRET = 'test-cookie-secret-123456';
process.env.CLIENT_URL = 'http://localhost:5173';

// Each test file gets its own database on the shared in-memory replica set.
const dbName = `test_${Math.random().toString(36).slice(2, 10)}`;
const uri = inject('mongoUri').replace(/\/\?/, `/${dbName}?`).replace(/\/$/, `/${dbName}`);
process.env.MONGODB_URI = uri.includes(dbName) ? uri : `${inject('mongoUri')}${dbName}`;

beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  // Build indexes up-front so unique constraints are enforced and collections exist for transactions.
  const { default: models } = await import('./models.js');
  await Promise.all(models.map((m) => m.init()));
  await Promise.all(models.map((m) => m.createCollection().catch(() => {})));
});

afterAll(async () => {
  await mongoose.connection.dropDatabase().catch(() => {});
  await mongoose.disconnect();
});

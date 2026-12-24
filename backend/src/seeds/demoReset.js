/**
 * Resets a public demo database to fresh fictional data.
 *
 *   npm run demo:reset
 *
 * Only runs on a database marked as a demo by `npm run seed` (no override). Needs SEED_DEMO_PASSWORD and
 * SEED_ADMIN_PASSWORD for any database that is not on localhost. Rules: src/seeds/demoGuards.js
 */
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { runDemoSeed, printSummary } from './runDemoSeed.js';
import { isLocalMongoUri, resolveSeedPasswords } from './demoGuards.js';

async function main() {
  resolveSeedPasswords(process.env, { local: isLocalMongoUri(env.MONGODB_URI) });
  await connectDB(env.MONGODB_URI);
  const summary = await runDemoSeed({ mode: 'reset', uri: env.MONGODB_URI, isProduction: env.isProduction });
  printSummary(summary, 'reset');
  await disconnectDB();
}

main().catch(async (err) => {
  console.error(`[demo:reset] ${err.name === 'SeedRefusedError' ? err.message : err.stack || err.message}`);
  await disconnectDB().catch(() => {});
  process.exit(1);
});

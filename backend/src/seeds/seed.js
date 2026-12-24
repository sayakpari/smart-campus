/**
 * First-time demo seed. WIPES the target database and fills it with fictional demo data.
 *
 *   npm run seed            (add -- --force to wipe a database that has unmarked data)
 *
 * Passwords: SEED_DEMO_PASSWORD (teachers and students) and SEED_ADMIN_PASSWORD (admin).
 * Built-in defaults only work for a database on localhost. Rules: src/seeds/demoGuards.js
 */
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { runDemoSeed, printSummary } from './runDemoSeed.js';
import { isLocalMongoUri, resolveSeedPasswords } from './demoGuards.js';

async function main() {
  // Check passwords before connecting, so a bad setup fails fast.
  resolveSeedPasswords(process.env, { local: isLocalMongoUri(env.MONGODB_URI) });
  await connectDB(env.MONGODB_URI);
  const summary = await runDemoSeed({ mode: 'seed', uri: env.MONGODB_URI, isProduction: env.isProduction, force: process.argv.includes('--force') });
  printSummary(summary, 'seed');
  await disconnectDB();
}

main().catch(async (err) => {
  console.error(`[seed] ${err.name === 'SeedRefusedError' ? err.message : err.stack || err.message}`);
  await disconnectDB().catch(() => {});
  process.exit(1);
});

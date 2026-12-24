import mongoose from 'mongoose';
import { seedDemoData } from './demoData.js';
import { isLocalMongoUri, resolveSeedPasswords, assertSeedAllowed, writeDemoMarker } from './demoGuards.js';

/**
 * Seeds (mode 'seed') or resets (mode 'reset') the demo data on the open mongoose connection,
 * after every safety check passes. Throws SeedRefusedError, and changes nothing, when a check fails.
 */
export async function runDemoSeed({ mode, uri, vars = process.env, isProduction = false, force = false }) {
  const passwords = resolveSeedPasswords(vars, { local: isLocalMongoUri(uri) });
  const { db } = mongoose.connection;
  await assertSeedAllowed({ db, mode, isProduction, force });
  const summary = await seedDemoData(passwords);
  await writeDemoMarker(db, mode);
  return summary;
}

/** Prints the result without any password. */
export function printSummary({ counts, logins }, mode) {
  console.log(`\n${mode === 'reset' ? 'Demo reset' : 'Seed'} complete:`);
  console.log(`  departments: ${counts.departments}, teachers: ${counts.teachers}, students: ${counts.students}, courses: ${counts.courses}`);
  console.log(`  enrollments: ${counts.enrollments}, attendance records: ${counts.attendance}`);
  console.log('\nLogins (passwords are not printed):');
  console.log(`  ADMIN    ${logins.admin}   password: SEED_ADMIN_PASSWORD (local default: see README)`);
  for (const t of logins.teachers) console.log(`  TEACHER  ${t}`);
  console.log(`  STUDENT  ${logins.student}`);
  console.log('  Teachers and students use SEED_DEMO_PASSWORD (local default: see README).\n');
}

/**
 * Secure initial admin provisioning.
 * Usage: set ADMIN_EMAIL, ADMIN_PASSWORD (and optionally ADMIN_NAME) then run `npm run seed:admin`.
 * Idempotent: refuses to overwrite an existing account.
 */
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/index.js';
import { password as passwordSchema, email as emailSchema } from '../validators/common.js';
import { ROLES } from '../config/constants.js';

async function main() {
  const email = emailSchema.safeParse(process.env.ADMIN_EMAIL || '');
  const pwd = passwordSchema.safeParse(process.env.ADMIN_PASSWORD || '');
  if (!email.success) throw new Error('ADMIN_EMAIL is missing or invalid');
  if (!pwd.success) throw new Error(`ADMIN_PASSWORD is invalid: ${pwd.error.issues.map((i) => i.message).join('; ')}`);

  await connectDB(env.MONGODB_URI);
  await User.init(); // ensure indexes exist
  const existing = await User.findOne({ email: email.data });
  if (existing) {
    console.log(`An account with ${email.data} already exists (role ${existing.role}). Nothing changed.`);
  } else {
    await User.create({ name: process.env.ADMIN_NAME || 'System Administrator', email: email.data, password: pwd.data, role: ROLES.ADMIN });
    console.log(`Admin account created for ${email.data}. Remove ADMIN_PASSWORD from the environment now.`);
  }
  await disconnectDB();
}

main().catch(async (err) => {
  console.error(`[seed:admin] ${err.message}`);
  await disconnectDB().catch(() => {});
  process.exit(1);
});

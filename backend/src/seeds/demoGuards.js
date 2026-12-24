/**
 * Safety rules for the demo seed and the demo reset.
 *
 * - Passwords come from SEED_DEMO_PASSWORD (demo teachers and students) and SEED_ADMIN_PASSWORD (admin, keep private).
 * - The built-in defaults are only allowed for a database on this machine (localhost).
 * - A seeded database carries a demo marker. `demo:reset` only runs on a marked database;
 *   `seed` refuses to wipe a database that has users but no marker (unless --force).
 */
import { password as passwordSchema } from '../validators/common.js';

// Local-only defaults. Never accepted for a remote database.
export const DEFAULT_DEMO_PASSWORD = 'Password@123';
export const DEFAULT_ADMIN_PASSWORD = 'Admin@Local123';

// RFC 2606 reserved domain: these addresses can never belong to a real person.
export const DEMO_EMAIL_DOMAIN = 'smartcampus.example';

export const DEMO_MARKER_COLLECTION = 'demo_marker';
export const DEMO_MARKER_ID = 'smart-campus-demo';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '0.0.0.0']);

/** True only when every host in a mongodb:// URI is this machine. SRV (Atlas) and unparseable URIs are remote. */
export function isLocalMongoUri(uri) {
  const m = /^mongodb:\/\/(?:[^@/]*@)?([^/?#]+)/i.exec(String(uri || '').trim());
  if (!m) return false;
  const hosts = m[1].split(',').map((h) => {
    const v6 = /^\[([^\]]+)\]/.exec(h);
    return (v6 ? v6[1] : h.split(':')[0]).toLowerCase();
  });
  return hosts.length > 0 && hosts.every((h) => LOCAL_HOSTS.has(h) || /^127(\.\d{1,3}){3}$/.test(h));
}

export class SeedRefusedError extends Error {
  constructor(message) {
    super(message);
    this.name = 'SeedRefusedError';
  }
}
const refuse = (msg) => { throw new SeedRefusedError(msg); };

/** Picks and checks the seed passwords. Never includes a password in an error message. */
export function resolveSeedPasswords(vars, { local }) {
  if (vars.SEED_PASSWORD) {
    refuse('SEED_PASSWORD is no longer used. Set SEED_DEMO_PASSWORD (teachers and students) and SEED_ADMIN_PASSWORD (admin) instead.');
  }
  const demoPassword = vars.SEED_DEMO_PASSWORD || (local ? DEFAULT_DEMO_PASSWORD : '');
  const adminPassword = vars.SEED_ADMIN_PASSWORD || (local ? DEFAULT_ADMIN_PASSWORD : '');
  if (!local) {
    if (!vars.SEED_DEMO_PASSWORD || !vars.SEED_ADMIN_PASSWORD) {
      refuse('This database is not on this machine. Set both SEED_DEMO_PASSWORD and SEED_ADMIN_PASSWORD.');
    }
    if ([DEFAULT_DEMO_PASSWORD, DEFAULT_ADMIN_PASSWORD].some((d) => d === demoPassword || d === adminPassword)) {
      refuse('Refusing to seed a non-local database with a default password. Choose new passwords.');
    }
  }
  for (const [name, value] of [['SEED_DEMO_PASSWORD', demoPassword], ['SEED_ADMIN_PASSWORD', adminPassword]]) {
    const r = passwordSchema.safeParse(value);
    if (!r.success) refuse(`${name} is too weak: ${r.error.issues.map((i) => i.message).join('; ')}`);
  }
  if (demoPassword === adminPassword) refuse('SEED_ADMIN_PASSWORD must be different from SEED_DEMO_PASSWORD.');
  return { demoPassword, adminPassword };
}

export const getDemoMarker = (db) => db.collection(DEMO_MARKER_COLLECTION).findOne({ _id: DEMO_MARKER_ID });

export async function writeDemoMarker(db, mode) {
  const now = new Date();
  await db.collection(DEMO_MARKER_COLLECTION).updateOne(
    { _id: DEMO_MARKER_ID },
    { $set: { isDemo: true, lastRun: mode, updatedAt: now }, $setOnInsert: { createdAt: now } },
    { upsert: true },
  );
}

/**
 * mode 'seed'  : first-time seed. Refused in production (unless --force) and on a database that already
 *                has users but no demo marker (unless --force).
 * mode 'reset' : demo reset. Only on a database with the demo marker; --force does not override this.
 */
export async function assertSeedAllowed({ db, mode, isProduction, force }) {
  const marker = await getDemoMarker(db);
  if (mode === 'reset') {
    if (!marker) refuse('Refusing to reset: this database is not marked as a demo database. Nothing was changed.');
    return;
  }
  if (isProduction && !force) {
    refuse('Refusing to wipe and seed with NODE_ENV=production. Use `npm run demo:reset` for a marked demo database, or `npm run seed:admin` to provision an admin.');
  }
  if (!marker && !force && (await db.collection('users').estimatedDocumentCount()) > 0) {
    refuse('Refusing to seed: this database already has users and is not marked as a demo database. Use an empty database (or --force if you really want to wipe it).');
  }
}

/**
 * Helper for start-local.cmd. Local use only: it refuses any database that is not on this computer.
 *
 *   node scripts/local-check.mjs port db|api|web   0 = our part is running, 1 = port is free, 2 = another program uses it
 *   node scripts/local-check.mjs wait db|api|web   0 = ready, 1 = did not start in time
 *   node scripts/local-check.mjs data              0 = has data, 1 = empty, 2 = error
 *   node scripts/local-check.mjs logins            prints the local demo logins
 */
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { MONGODB_URI: DB_URI, CLIENT_URL: WEB_URL, VITE_API_URL: API_URL } = process.env;
const LOCAL_DB = 'mongodb://127.0.0.1:27018/smart_campus?replicaSet=rs0';
if (DB_URI !== LOCAL_DB) {
  console.error('  ERROR: this script only works with the local database. Start it with start-local.cmd.');
  process.exit(2);
}
const backendRequire = createRequire(path.join(ROOT, 'backend', 'package.json'));
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const get = (url, headers) => fetch(url, { headers, signal: AbortSignal.timeout(4000) });

async function withDb(fn) {
  const mongoose = backendRequire('mongoose');
  const conn = await mongoose.createConnection(DB_URI, { serverSelectionTimeoutMS: 4000, autoIndex: false }).asPromise();
  try { return await fn(conn.db); } finally { await conn.close(); }
}

const PARTS = {
  db: {
    name: 'database',
    port: 27018,
    hosts: ['127.0.0.1'],
    // Ours only when it stores its files in this project's folder and accepts writes.
    isOurs: () => withDb(async (db) => {
      const options = await db.admin().command({ getCmdLineOpts: 1 });
      const same = path.resolve(options.parsed.storage.dbPath).toLowerCase() === path.join(ROOT, 'backend', '.local-db').toLowerCase();
      return same && (await db.admin().command({ hello: 1 })).isWritablePrimary;
    }),
  },
  api: {
    name: 'backend',
    port: Number(new URL(API_URL).port),
    hosts: ['127.0.0.1', '::1'],
    // Ours only when it is the Smart Campus API, its database is connected and it accepts our web address.
    async isOurs(origin) {
      const root = await (await get(origin)).json();
      const health = await get(`${origin}/api/v1/health`, { Origin: WEB_URL });
      return root.message === 'Smart Campus API' && health.status === 200 && health.headers.get('access-control-allow-origin') === WEB_URL;
    },
  },
  web: {
    name: 'frontend',
    port: Number(new URL(WEB_URL).port),
    hosts: ['127.0.0.1', '::1'],
    // Ours only when the page is Smart Campus and it calls our local backend.
    async isOurs(origin) {
      const page = await (await get(origin)).text();
      const client = await (await get(`${origin}/src/services/api.js`)).text();
      return page.includes('<title>Smart Campus</title>') && client.includes(`"VITE_API_URL": "${API_URL}"`);
    },
  },
};

const answers = (host, port) => new Promise((resolve) => {
  const s = net.connect({ host, port, timeout: 1500 });
  const end = (v) => { s.destroy(); resolve(v); };
  s.once('connect', () => end(true)).once('error', () => end(false)).once('timeout', () => end(false));
});

/** 'free', 'ours' or 'other'. Every address that answers must be ours. */
async function state({ port, hosts, isOurs }) {
  const used = [];
  for (const h of hosts) if (await answers(h, port)) used.push(h);
  if (!used.length) return 'free';
  for (const h of used) {
    const ours = await isOurs(`http://${h.includes(':') ? `[${h}]` : h}:${port}`).catch(() => false);
    if (!ours) return 'other';
  }
  return 'ours';
}

function describeOwner(port) {
  try {
    const script = `$id=(Get-NetTCPConnection -State Listen -LocalPort ${port} | Select-Object -First 1).OwningProcess; $p=Get-CimInstance Win32_Process -Filter "ProcessId=$id"; "$($p.Name), process id $id"`;
    return execFileSync('powershell', ['-NoProfile', '-Command', script], { encoding: 'utf8' }).trim();
  } catch { return 'unknown program'; }
}

const commands = {
  async port(part) {
    let s = await state(part);
    // Our own part may still be starting up: look again before calling it another program.
    for (let i = 0; s === 'other' && i < 5; i += 1) { await sleep(1500); s = await state(part); }
    if (s === 'ours') console.log(`  Already running on port ${part.port}. Using it.`);
    if (s === 'other') {
      console.log(`\n  ERROR: port ${part.port} (Smart Campus ${part.name}) is used by another program:`);
      console.log(`         ${describeOwner(part.port)}`);
      console.log('         It may be another project, or a Smart Campus window started with other settings.');
      console.log('         Close that program yourself, then run start-local.cmd again. Nothing was stopped.');
    }
    return { ours: 0, free: 1, other: 2 }[s];
  },
  async wait(part) {
    const until = Date.now() + 120000;
    while (Date.now() < until) {
      if ((await state(part)) === 'ours') { console.log(`  Ready on port ${part.port}.`); return 0; }
      await sleep(1000);
    }
    console.log(`\n  ERROR: the ${part.name} did not start within 2 minutes. Read the error in its own window.`);
    return 1;
  },
  data: () => withDb(async (db) => {
    for (const { name } of await db.listCollections().toArray()) {
      if (await db.collection(name).findOne({}, { projection: { _id: 1 } })) { console.log('  Your local data is there. Leaving it unchanged.'); return 0; }
    }
    return 1;
  }),
  /** Only tries the public local-only passwords from the README; never prints any other password. */
  logins: () => withDb(async (db) => {
    const bcrypt = backendRequire('bcryptjs');
    for (const handle of ['admin', 'priya.raman', 'student']) {
      const users = await db.collection('users').find({ email: { $regex: `^${handle.replace('.', '\\.')}@smartcampus\\.` } }).toArray();
      for (const u of users) {
        let shown = '(password was changed)';
        for (const p of [process.env.SEED_DEMO_PASSWORD, process.env.SEED_ADMIN_PASSWORD]) if (await bcrypt.compare(p, u.password)) shown = p;
        console.log(`  ${u.role.padEnd(8)} ${u.email.padEnd(38)} ${shown}`);
      }
    }
    return 0;
  }),
};

const [command, part] = process.argv.slice(2);
try {
  process.exitCode = await commands[command](PARTS[part]);
} catch (err) {
  console.error(`  ERROR: ${err.message}`);
  process.exitCode = 2;
}

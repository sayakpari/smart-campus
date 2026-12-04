/**
 * Local development database without installing MongoDB:
 * starts a persistent single-node replica set (transactions supported) on port 27018.
 *
 *   npm run db:local
 *   MONGODB_URI=mongodb://127.0.0.1:27018/smart_campus?replicaSet=rs0
 */
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dbPath = fileURLToPath(new URL('../.local-db', import.meta.url));
mkdirSync(dbPath, { recursive: true });

const replSet = await MongoMemoryReplSet.create({
  replSet: { name: 'rs0', count: 1, storageEngine: 'wiredTiger' },
  instanceOpts: [{ port: 27018, dbPath }],
});
console.log(`Local MongoDB replica set ready: ${replSet.getUri('smart_campus')}`);
console.log('Press Ctrl+C to stop.');

const stop = async () => { await replSet.stop({ doCleanup: false }); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

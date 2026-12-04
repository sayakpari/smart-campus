import { MongoMemoryReplSet } from 'mongodb-memory-server';

let replSet;

// A single-node replica set is required for MongoDB transactions.
export async function setup(project) {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  project.provide('mongoUri', replSet.getUri());
}

export async function teardown() {
  await replSet?.stop();
}

// Minimal structured logger. Silent during tests to keep output readable.
const silent = process.env.NODE_ENV === 'test';
const ts = () => new Date().toISOString();

export const logger = {
  info: (msg) => !silent && console.log(`[${ts()}] INFO  ${msg}`),
  warn: (msg) => !silent && console.warn(`[${ts()}] WARN  ${msg}`),
  error: (msg) => !silent && console.error(`[${ts()}] ERROR ${msg}`),
};

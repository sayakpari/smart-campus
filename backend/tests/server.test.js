import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const BACKEND = path.resolve(import.meta.dirname, '..');
let child;
let blocker;

/** A program listening on a free port chosen by the system. */
const listen = () => new Promise((resolve, reject) => {
  const server = net.createServer().once('error', reject).listen(0, () => resolve(server));
});
const close = (server) => new Promise((resolve) => { server.close(resolve); });

/** Runs the real server.js against the in-memory test database, until it exits or prints `until`. */
function runServer(port, until) {
  return new Promise((resolve, reject) => {
    let output = '';
    // The logger is silent in test mode, so the server runs in development mode here.
    const env = { ...process.env, NODE_ENV: 'development', PORT: String(port) };
    child = spawn(process.execPath, ['src/server.js'], { cwd: BACKEND, env });
    const timer = setTimeout(() => { child.kill(); resolve({ code: 'still running', output }); }, 20000);
    const read = (chunk) => {
      output += chunk;
      if (until && output.includes(until)) { clearTimeout(timer); resolve({ code: null, output }); }
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.once('error', reject);
    child.once('close', (code) => { clearTimeout(timer); resolve({ code, output }); });
  });
}

afterEach(async () => {
  if (child && child.exitCode === null && child.signalCode === null) {
    const closed = new Promise((resolve) => { child.once('close', resolve); });
    child.kill();
    await closed;
  }
  if (blocker) await close(blocker);
  child = undefined;
  blocker = undefined;
});

describe('Server start', () => {
  it('stops with a clear error when the port is already used', async () => {
    blocker = await listen();
    const { port } = blocker.address();
    const { code, output } = await runServer(port);
    expect(output).toContain(`Port ${port} is already used by another program`);
    expect(output).not.toContain('listening on port');
    expect(code).toBe(1);
  });

  it('starts and answers when the port is free', async () => {
    const probe = await listen();
    const { port } = probe.address();
    await close(probe);
    const { output } = await runServer(port, 'listening on port');
    expect(output).toContain(`listening on port ${port}`);
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/health`);
    expect(res.status).toBe(200);
  });
});

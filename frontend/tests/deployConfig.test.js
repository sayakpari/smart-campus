import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

describe('Deployment configuration', () => {
  const vercel = JSON.parse(read('../vercel.json'));

  it('Vercel sends every page URL to index.html, so opening or refreshing a page never 404s', () => {
    const toRegex = (src) => new RegExp(`^${src}$`);
    const spa = vercel.rewrites.find((r) => r.destination === '/index.html');
    expect(spa).toBeDefined();
    for (const path of ['/', '/login', '/admin/students/123/edit', '/teacher/attendance/history', '/student/results']) {
      expect(toRegex(spa.source).test(path)).toBe(true);
    }
  });

  it('Vercel builds with Vite into dist and caches hashed assets', () => {
    expect(vercel).toMatchObject({ buildCommand: 'npm run build', outputDirectory: 'dist' });
    expect(JSON.stringify(vercel.headers)).toContain('immutable');
  });

  it('Render installs production dependencies only, checks health and uses cross-site cookies', () => {
    const render = read('../../render.yaml');
    expect(render).toMatch(/buildCommand: npm ci --omit=dev/);
    expect(render).toMatch(/healthCheckPath: \/api\/v1\/health/);
    expect(render).toMatch(/key: COOKIE_SAMESITE\s+value: none/);
    // Secrets are generated or entered in the dashboard, never committed.
    for (const key of ['MONGODB_URI', 'CLIENT_URL']) expect(render).toMatch(new RegExp(`key: ${key}\\s+sync: false`));
    for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'COOKIE_SECRET']) expect(render).toMatch(new RegExp(`key: ${key}\\s+generateValue: true`));
  });
});

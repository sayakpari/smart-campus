import { describe, it, expect } from 'vitest';
import { api } from './helpers.js';

describe('smoke', () => {
  it('health endpoint reports a connected database', async () => {
    const res = await api().get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.data.database).toBe('connected');
  });

  it('serves the OpenAPI document', async () => {
    const res = await api().get('/api/v1/docs.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
    expect(Object.keys(res.body.paths).length).toBeGreaterThan(50);
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const res = await api().get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ success: false });
  });
});

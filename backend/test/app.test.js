import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { frontendOrigins } from '../src/config/env.js';

test('API health and missing routes return JSON with allowlisted CORS', async (t) => {
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const api = `http://127.0.0.1:${server.address().port}/api`;

  const health = await fetch(`${api}/health`, { headers: { Origin: frontendOrigins[0] } });
  assert.equal(health.status, 200);
  assert.equal(health.headers.get('access-control-allow-origin'), frontendOrigins[0]);
  assert.deepEqual(await health.json(), { status: 'ok' });

  const missing = await fetch(`${api}/missing`, { headers: { Origin: 'https://outside.invalid' } });
  assert.equal(missing.status, 404);
  assert.equal(missing.headers.get('access-control-allow-origin'), null);
  assert.deepEqual(await missing.json(), { message: 'Route not found' });
});

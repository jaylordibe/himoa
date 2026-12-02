import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildServer } from '../src/server.js';

// Runs against the migrated test database CI provides in DATABASE_URL.
test('a member of another workspace answers 404', { skip: !process.env.DATABASE_URL }, async () => {
  const app = buildServer();
  const response = await app.inject({ method: 'GET', url: '/members/00000000-0000-0000-0000-000000000000', cookies: { session: 'other-workspace' } });
  assert.equal(response.statusCode, 404);
});

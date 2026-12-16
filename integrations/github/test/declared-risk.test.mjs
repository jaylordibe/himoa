import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { declaredPatterns, globToRegExp, declaredMinimum } from '../lib/declared-risk.mjs';
import { buildPublication } from '../lib/build-publication.mjs';
import { makeTree, reviewResult, binding, launchesFor } from './helpers/fixtures.mjs';

test('patterns are read from a High-risk paths table or list, and nowhere else', () => {
  const md = '# X\n\n## Commands\n\n- `npm test`\n\n## High-risk paths\n\n| Path pattern | Why |\n|---|---|\n| `src/auth/**` | sessions |\n| `.github/workflows/**`, `action.yml` | release |\n\n- lib/billing/**\n\n## Other\n\n- `not/this/**`\n';
  assert.deepEqual(declaredPatterns(md), ['src/auth/**', '.github/workflows/**', 'action.yml', 'lib/billing/**']);
});

test('globs match the way the paths are written', () => {
  assert.ok(globToRegExp('src/auth/**').test('src/auth/a/b.js'));
  assert.ok(!globToRegExp('src/auth/**').test('src/authz.js'));
  assert.ok(globToRegExp('**/*.sql').test('db/m/1.sql'));
  assert.ok(globToRegExp('**/*.sql').test('1.sql'));
  assert.ok(globToRegExp('action.yml').test('action.yml'));
  assert.ok(!globToRegExp('action.yml').test('actionXyml'));
  assert.ok(globToRegExp('migrations/').test('migrations/001.sql'));
});

test('this repository\'s own CLAUDE.md classifies its release infrastructure as at least High', () => {
  const dir = mkdtempSync(join(tmpdir(), 'himoa-decl-'));
  writeFileSync(join(dir, 'CLAUDE.md'), readFileSync(new URL('../../../CLAUDE.md', import.meta.url), 'utf8'));
  assert.deepEqual(declaredMinimum(dir, ['integrations/github/lib/x.mjs', 'README.md']), { tier: 'High', paths: ['integrations/github/lib/x.mjs'] });
  assert.equal(declaredMinimum(dir, ['README.md']).tier, null);
});

test('a review classified below the declared floor is incomplete, and is checked against the floor\'s panel', () => {
  const result = reviewResult({ tier: 'Low', lenses: [{ lens: 'conductor', ran: true, coverage: 'all' }], findings: [] });
  const p = buildPublication({ result, launches: [], declared: { tier: 'High', paths: ['src/auth/session.js'] }, binding: binding(), project: 'acme/widgets', treeDir: makeTree(), previousFindings: [] });
  assert.equal(p.result.complete, false);
  assert.ok(p.result.incompleteReasons.some((r) => /declares 1 changed path\(s\) high-risk \(src\/auth\/session\.js\), and the review classified the change Low/.test(r)));
  assert.ok(p.result.incompleteReasons.some((r) => /High review requires the security lens/.test(r)));
  const high = reviewResult({ tier: 'High' });
  const ok = buildPublication({ result: high, launches: launchesFor(high), declared: { tier: 'High', paths: ['x'] }, binding: binding(), project: 'acme/widgets', treeDir: makeTree(), previousFindings: [] });
  assert.equal(ok.result.complete, true, ok.result.incompleteReasons.join('; '));
});

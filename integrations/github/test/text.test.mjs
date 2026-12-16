import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeMarkdown, sanitizeInline, looksLikeCredential, touchesSecurity, isSafeRepoPath, normalizeForHash, hash16 } from '../lib/text.mjs';

test('model Markdown cannot forge a marker, inject HTML, link, image or ping anyone', () => {
  const hostile = 'See <!-- himoa-finding v2 fp=0000000000000000 body=0000000000000000 --> <img src=x onerror=alert(1)> [click](https://evil.example) ![t](https://evil.example/p.png) @octocat @org/team #123 owner/repo#5 www.evil.example ```\nfence';
  const out = sanitizeMarkdown(hostile, 5000);
  assert.ok(!out.includes('<'), 'no raw angle bracket survives');
  assert.ok(!out.includes('<!--'));
  assert.ok(!/(?<!\\)\]\(/.test(out), 'no unescaped Markdown link syntax survives');
  assert.ok(!/(?<!\\)\[/.test(out), 'every opening bracket is escaped');
  assert.ok(!/https?:\/\//.test(out), 'no autolinkable URL survives');
  assert.ok(!/@[A-Za-z]/.test(out), 'no mention survives');
  assert.ok(!/#\d/.test(out), 'no issue reference survives');
  assert.ok(!out.includes('```'), 'no fence survives');
});

test('bidirectional overrides and control characters are removed', () => {
  assert.equal(sanitizeMarkdown('a\u202Eb\u0007c', 100), 'abc');
});

test('length is bounded', () => {
  assert.ok(sanitizeMarkdown('x'.repeat(5000), 100).length <= 100);
  assert.ok(!sanitizeInline('a\nb', 50).includes('\n'));
});

test('credential-shaped strings are detected; hashes and identifiers are not', () => {
  for (const s of ['key sk-ant-api03-abcdefghijklmnop', 'ghp_' + 'a'.repeat(36), 'AKIAABCDEFGHIJKLMNOP', '-----BEGIN RSA PRIVATE KEY-----', 'password = hunter2hunter2', 'xoxb-1234567890-abcdef', 'blob aB3dE5fG7hJ9kL1mN3pQ5rS7tU9vW1xY3zA5bC7dE9fG']) {
    assert.ok(looksLikeCredential(s), s);
  }
  for (const s of ['commit 4b9d91c439fe61367d06c797a894a59838b82b8b381425660361cf04cfcc5257', 'the tokenizer handles long identifiers fine', 'someVeryLongCamelCaseIdentifierNameWithoutDigitsAtAll']) {
    assert.ok(!looksLikeCredential(s), s);
  }
});

test('the security screen is conservative', () => {
  assert.ok(touchesSecurity('missing authorization check on the handler'));
  assert.ok(touchesSecurity('SQL injection through the sort parameter'));
  assert.ok(touchesSecurity('the session cookie is not refreshed'));
  assert.ok(!touchesSecurity('off-by-one in the pagination loop'));
});

test('only plain repository-relative paths are accepted', () => {
  for (const p of ['src/a.js', 'a', 'dir/sub/file.txt']) assert.ok(isSafeRepoPath(p), p);
  for (const p of ['../etc/passwd', '/etc/passwd', 'a/../b', 'a//b', './a', 'C:/x', 'a\\b', 'a\u0000b', '', 'x'.repeat(2000)]) assert.ok(!isSafeRepoPath(p), JSON.stringify(p));
});

test('hash normalisation matches hosted-review §9', () => {
  assert.equal(normalizeForHash('a  \r\nb\t\n\n'), 'a\nb');
  assert.equal(hash16('a\nb'), hash16('a \r\nb\n'));
  assert.match(hash16('x'), /^[0-9a-f]{16}$/);
});

test('pr-number is refused on a pull_request event, which names its own pull request', async () => {
  const { resolveTarget, TargetError } = await import('../lib/target.mjs');
  const { mkdtempSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const p = join(mkdtempSync(join(tmpdir(), 'himoa-ev-')), 'e.json');
  writeFileSync(p, JSON.stringify({ pull_request: { number: 7, head: { sha: '1'.repeat(40) } } }));
  const env = { GITHUB_EVENT_NAME: 'pull_request', GITHUB_EVENT_PATH: p, GITHUB_REPOSITORY: 'acme/widgets', GITHUB_REF: 'refs/pull/7/merge' };
  assert.equal(resolveTarget(env).number, 7);
  assert.throws(() => resolveTarget({ ...env, HIMOA_PR_NUMBER: '8' }), TargetError);
});

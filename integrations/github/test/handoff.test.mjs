import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, writeFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readHandoff, readPublication } from '../lib/handoff.mjs';

const dir = mkdtempSync(join(tmpdir(), 'himoa-handoff-'));
const text = '{"schema":"himoa-publication/1"}\n';
const digest = createHash('sha256').update(text).digest('hex');
writeFileSync(join(dir, 'p.json'), text);
const sha = (c) => c.repeat(40);
const good = { pr: 7, head: sha('1'), base: sha('2'), mergeBase: sha('3'), digest, artifact: 'himoa-publication-100-1' };

test('the publication is used only as the exact bytes the review job hashed', () => {
  assert.deepEqual(readPublication(join(dir, 'p.json'), digest), { schema: 'himoa-publication/1' });
  writeFileSync(join(dir, 'q.json'), text.replace('1', '2'));
  assert.throws(() => readPublication(join(dir, 'q.json'), digest), (e) => e.outcome === 'rejected-artifact' && /digest/.test(e.message));
});

test('a link or an oversized file is refused before it is read', () => {
  symlinkSync(join(dir, 'p.json'), join(dir, 'link.json'));
  assert.throws(() => readPublication(join(dir, 'link.json'), digest), (e) => e.outcome === 'rejected-artifact' && /regular file/.test(e.message));
  writeFileSync(join(dir, 'big.json'), Buffer.alloc(2 * 1024 * 1024 + 1, 32));
  assert.throws(() => readPublication(join(dir, 'big.json'), digest), (e) => e.outcome === 'rejected-artifact' && /limit/.test(e.message));
});

test('a malformed handoff is refused', () => {
  assert.equal(readHandoff(JSON.stringify(good)).pr, 7);
  for (const bad of [{ digest: 'x' }, { artifact: 'other' }, { pr: 0 }, { head: '1234567' }, { mergeBase: undefined }]) {
    assert.throws(() => readHandoff(JSON.stringify({ ...good, ...bad })), JSON.stringify(bad));
  }
  assert.throws(() => readHandoff('not json'));
});

test('the publish entry point runs even through a symbolic path, and fails loudly on bad input', async () => {
  const { spawnSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const { readFileSync } = await import('node:fs');
  const real = join(fileURLToPath(new URL('..', import.meta.url)));
  const link = join(mkdtempSync(join(tmpdir(), 'himoa link ')), 'gh');
  symlinkSync(real, link);
  const out = join(dir, 'out.txt');
  writeFileSync(out, '');
  const r = spawnSync(process.execPath, [join(link, 'bin', 'publish.mjs')], { env: { PATH: process.env.PATH, GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: join(dir, 's.md'), HIMOA_HANDOFF: 'nope' } });
  assert.equal(r.status, 1);
  assert.match(readFileSync(out, 'utf8'), /^outcome<<\S+\nfailed\n/m);
});

test('publish entry: a moved target fails the job (no new run follows); a re-run attempt of the publish job is accepted', async () => {
  const { spawn } = await import('node:child_process');
  const { mkdtempSync, writeFileSync, readFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { startServer } = await import('./helpers/git-server.mjs');
  const { buildPublication } = await import('../lib/build-publication.mjs');
  const { emitPublication } = await import('../lib/handoff.mjs');
  const fx = await import('./helpers/fixtures.mjs');
  const result = fx.reviewResult({ findings: [fx.finding({ security: true })] });
  const publication = buildPublication({ result, launches: fx.launchesFor(result), binding: fx.binding(), project: fx.REPO, treeDir: fx.makeTree(), previousFindings: [] });
  const dir = mkdtempSync(join(tmpdir(), 'himoa-pub-'));
  const emitOut = join(dir, 'emit'); writeFileSync(emitOut, '');
  const saved = process.env.GITHUB_OUTPUT;
  process.env.GITHUB_OUTPUT = emitOut;
  try { emitPublication(publication, join(dir, 'out')); } finally { process.env.GITHUB_OUTPUT = saved; }
  const outputs = {};
  for (const m of readFileSync(emitOut, 'utf8').matchAll(/^([\w-]+)<<(\S+)\n([\s\S]*?)\n\2$/gm)) outputs[m[1]] = m[3];

  const run = async (baseSha, attempt) => {
    const pr = { number: 7, state: 'open', merged_at: null, head: { sha: fx.HEAD, repo: { full_name: fx.REPO } }, base: { sha: baseSha, repo: { full_name: fx.REPO } } };
    const server = await startServer({ served: dir, routes: (p) => ({ '/repos/acme/widgets/pulls/7': pr, '/user': { login: 'x' } })[p] });
    const out = join(dir, `o-${attempt}-${baseSha[0]}`); writeFileSync(out, '');
    const child = spawn(process.execPath, [new URL('../bin/publish.mjs', import.meta.url).pathname], {
      env: { PATH: process.env.PATH, GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: join(dir, 's.md'), HIMOA_HANDOFF: outputs.handoff, HIMOA_PUBLICATION_PATH: outputs['publication-path'], HIMOA_TOKEN: 't', GITHUB_API_URL: server.url, GITHUB_REPOSITORY: fx.REPO, HIMOA_REF: 'jaylordibe/himoa@abc', GITHUB_RUN_ID: '100', GITHUB_RUN_ATTEMPT: attempt },
      stdio: 'ignore',
    });
    const code = await new Promise((r) => child.on('close', r));
    await server.close();
    return { code, out: readFileSync(out, 'utf8') };
  };
  const moved = await run('9'.repeat(40), '1');
  assert.equal(moved.code, 1);
  assert.match(moved.out, /outcome[\s\S]*stale/);
  const rerun = await run('9'.repeat(40), '2');
  assert.match(rerun.out, /stale/, 'attempt 2 over attempt-1 outputs passes the binding and reaches the freshness check');
  const future = await run(fx.TARGET, '0');
  assert.match(future.out, /rejected-artifact/, 'an earlier attempt cannot consume a later attempt\'s publication');
});

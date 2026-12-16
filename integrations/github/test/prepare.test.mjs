import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, lstatSync, statSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeRepository, startServer } from './helpers/git-server.mjs';
import { readPublication } from '../lib/handoff.mjs';
import { validatePublication } from '../lib/schema.mjs';
import { findingBlock, reviewMarker } from '../lib/markers.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const script = join(here, '..', 'bin', 'prepare.mjs');
const repo = makeRepository();
const TARGET = repo.mergeBase; // the target branch has not moved since the merge base
const TOKEN = 'test-read-token-value';

function pr(overrides = {}) {
  return { number: 7, state: 'open', merged_at: null, draft: false, changed_files: 4, user: { login: 'dev' }, head: { sha: repo.head, repo: { full_name: 'acme/widgets' } }, base: { sha: TARGET, repo: { full_name: 'acme/widgets' } }, ...overrides };
}

async function prepare({ prData = pr(), event, env = {}, reviews = [], repository = repo } = {}) {
  const server = await startServer({
    served: repository.served,
    routes: (path) => ({
      '/repos/acme/widgets/pulls/7': prData,
      [`/repos/acme/widgets/compare/${TARGET}...${repository.head}`]: { merge_base_commit: { sha: repository.mergeBase }, behind_by: 0 },
      '/repos/acme/widgets/pulls/7/comments': [],
      '/repos/acme/widgets/pulls/7/reviews': reviews,
    })[path],
  });
  const dir = mkdtempSync(join(tmpdir(), 'himoa-prep-'));
  const eventPath = join(dir, 'event.json');
  writeFileSync(eventPath, JSON.stringify(event ?? { pull_request: { number: 7, head: { sha: repository.head } }, repository: { default_branch: 'main' } }));
  const output = join(dir, 'output'); writeFileSync(output, '');
  const child = spawn(process.execPath, [script], {
    env: {
      PATH: process.env.PATH, GITHUB_REPOSITORY: 'acme/widgets', GITHUB_EVENT_NAME: 'pull_request', GITHUB_EVENT_PATH: eventPath,
      GITHUB_REF: 'refs/pull/7/merge', GITHUB_API_URL: server.url, GITHUB_SERVER_URL: server.url, RUNNER_TEMP: dir,
      GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: join(dir, 'summary'), HIMOA_GITHUB_TOKEN: TOKEN, HIMOA_HAS_PROVIDER_KEY: 'true',
      HIMOA_REF: 'jaylordibe/himoa@abc', GITHUB_RUN_ID: '100', GITHUB_RUN_ATTEMPT: '1', ...env,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stderr = '';
  child.stderr.on('data', (d) => { stderr += d; });
  const code = await new Promise((r) => child.on('close', r));
  await server.close();
  const outputs = {};
  for (const m of readFileSync(output, 'utf8').matchAll(/^([\w-]+)<<(\S+)\n([\s\S]*?)\n\2$/gm)) outputs[m[1]] = m[3];
  return { code, outputs, seen: server.seen, stderr, runnerTemp: dir };
}

test('prepares a plain head tree, merge-base declarations, the merge-base diff and a manifest — with no token left behind', async () => {
  const { code, outputs, seen, stderr } = await prepare();
  assert.equal(code, 0, stderr);
  assert.equal(outputs.status, 'ready', outputs.reason);
  const input = outputs['input-dir'];
  const tree = join(input, 'tree');
  assert.ok(!existsSync(join(tree, '.git')), 'no version-control directory in the tree');
  assert.ok(lstatSync(join(tree, 'passwd-link')).isFile(), 'a symbolic link is checked out as a plain file');
  assert.equal(readFileSync(join(tree, 'passwd-link'), 'utf8'), '/etc/passwd');
  assert.equal(readFileSync(join(input, 'declarations', 'CLAUDE.md'), 'utf8'), 'Merge-base instructions.\n', 'declarations come from the merge base, not the head');
  assert.match(readFileSync(join(input, 'diff.patch'), 'utf8'), /-export const a = 1;\n\+export const a = 2;/);
  const manifest = JSON.parse(readFileSync(join(input, 'manifest.json'), 'utf8'));
  assert.equal(manifest.head, repo.head);
  assert.equal(manifest.mergeBase, repo.mergeBase);
  assert.equal(manifest.tree, '/himoa/input/tree');
  assert.equal(manifest.requirement, null);
  assert.equal(manifest.declarationFilesRead, 2, 'AGENTS.md and CLAUDE.md; the oversized .claude/CLAUDE.md is skipped');
  assert.ok(!existsSync(join(input, 'declarations', '.claude', 'CLAUDE.md')), 'an oversized declaration file is never copied');
  assert.deepEqual(JSON.parse(readFileSync(join(input, 'changed-paths.json'), 'utf8')).sort(), ['.claude/settings.json', '.gitattributes', 'CLAUDE.md', 'lib/a.js', 'lib/big.txt', 'passwd-link']);
  assert.ok(seen.gitAuth.some((h) => /^basic /i.test(h ?? '')), 'the fetch authenticated with the read token');
  assert.ok(seen.api.every((r) => r.auth === `Bearer ${TOKEN}`));
  const walk = (p) => (statSync(p).isDirectory() ? readdirSync(p).flatMap((e) => walk(join(p, e))) : [p]);
  for (const file of walk(input)) {
    assert.ok(!readFileSync(file).includes(TOKEN), `${file} must not contain the token`);
    assert.equal(statSync(file).mode & 0o222, 0, `${file} is read-only`);
  }
  assert.ok(!existsSync(join(outputs['work-dir'], 'git')), 'the fetched repository is removed before review');
});

test('a fork or Dependabot run without credentials is skipped, a same-repository run without them fails', async () => {
  const fork = await prepare({ prData: pr({ head: { sha: repo.head, repo: { full_name: 'someone/widgets' } } }), env: { HIMOA_HAS_PROVIDER_KEY: 'false' } });
  assert.equal(fork.outputs.status, 'skipped');
  assert.match(fork.outputs.reason, /manual review/);
  const dependabot = await prepare({ prData: pr({ user: { login: 'dependabot[bot]' } }), env: { HIMOA_HAS_PROVIDER_KEY: 'false' } });
  assert.equal(dependabot.outputs.status, 'skipped');
  const same = await prepare({ env: { HIMOA_HAS_PROVIDER_KEY: 'false' } });
  assert.equal(same.outputs.status, 'failed');
});

test('draft, closed, superseded, foreign and oversized pull requests are not reviewed, and say so', async () => {
  assert.equal((await prepare({ prData: pr({ draft: true }) })).outputs.status, 'skipped');
  assert.equal((await prepare({ prData: pr({ state: 'closed' }) })).outputs.status, 'skipped');
  assert.equal((await prepare({ event: { pull_request: { number: 7, head: { sha: 'f'.repeat(40) } } } })).outputs.status, 'superseded');
  assert.equal((await prepare({ prData: pr({ base: { sha: TARGET, repo: { full_name: 'other/repo' } } }) })).outputs.status, 'failed');
});

test('a pull request too large to review is published as incomplete, never left silent', async () => {
  for (const [env, reason] of [[{ HIMOA_MAX_CHANGED_FILES: '2' }, /max-changed-files/], [{ HIMOA_MAX_DIFF_KIB: '16' }, /max-diff-kib/]]) {
    const r = await prepare({ env });
    assert.equal(r.outputs.status, 'incomplete', String(reason));
    assert.match(r.outputs.reason, reason);
    const handoff = JSON.parse(r.outputs.handoff);
    const publication = readPublication(r.outputs['publication-path'], handoff.digest);
    assert.ok(validatePublication(publication).ok);
    assert.equal(publication.result.complete, false);
    assert.equal(publication.binding.head, repo.head);
    assert.equal(r.code, 0);
    const dirs = (p) => readdirSync(p, { withFileTypes: true }).filter((e) => e.isDirectory()).flatMap((e) => [join(p, e.name), ...dirs(join(p, e.name))]);
    assert.ok(!dirs(r.runnerTemp).some((d) => d.endsWith('objects')), 'the fetched repository is removed on this path too');
  }
});

test('a configuration failure fails the job', async () => {
  const r = await prepare({ env: { HIMOA_HAS_PROVIDER_KEY: 'false' } });
  assert.equal(r.outputs.status, 'failed');
  assert.equal(r.code, 1);
});

test('git ignores configuration in the runner\'s environment', async () => {
  const canary = join(mkdtempSync(join(tmpdir(), 'himoa-canary-')), 'smudged');
  const r = await prepare({ env: { GIT_CONFIG_PARAMETERS: `'filter.evil.smudge'='touch ${canary}' 'filter.evil.required'='true'`, GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.hooksPath', GIT_CONFIG_VALUE_0: '/nonexistent' } });
  assert.equal(r.outputs.status, 'ready', r.outputs.reason);
  assert.ok(!existsSync(canary), 'no filter from the environment ran');
});

test('a manual review runs only from the default branch, for a number given as digits', async () => {
  const dispatch = { repository: { default_branch: 'main' }, inputs: {} };
  const ok = await prepare({ event: dispatch, env: { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF: 'refs/heads/main', HIMOA_PR_NUMBER: '7' } });
  assert.equal(ok.outputs.status, 'ready', ok.outputs.reason);
  const branch = await prepare({ event: dispatch, env: { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF: 'refs/heads/feature', HIMOA_PR_NUMBER: '7' } });
  assert.equal(branch.outputs.status, 'failed');
  assert.match(branch.outputs.reason, /default branch/);
  const injected = await prepare({ event: dispatch, env: { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF: 'refs/heads/main', HIMOA_PR_NUMBER: '7; rm -rf /' } });
  assert.equal(injected.outputs.status, 'failed');
});

test('other events are refused', async () => {
  for (const name of ['pull_request_target', 'issue_comment', 'workflow_run', 'push']) {
    const r = await prepare({ env: { GITHUB_EVENT_NAME: name } });
    assert.equal(r.outputs.status, 'failed', name);
  }
});

test('earlier findings are taken only from reviews that carry a review marker', async () => {
  const himoa = { user: { login: 'github-actions[bot]' }, body: `${findingBlock('aaaaaaaaaaaaaaaa', 'one')}\n${reviewMarker({ head: 'f'.repeat(40), runId: '1', runAttempt: '1' })}` };
  const other = { user: { login: 'someone' }, body: findingBlock('bbbbbbbbbbbbbbbb', 'pasted') };
  const r = await prepare({ reviews: [himoa, other] });
  assert.equal(r.outputs.status, 'ready', r.outputs.reason);
  const previous = JSON.parse(readFileSync(join(r.outputs['input-dir'], 'previous-findings.json'), 'utf8'));
  assert.deepEqual(previous.map((p) => p.fingerprint), ['aaaaaaaaaaaaaaaa']);
});

test('a path name preparation cannot hand over safely makes the pull request incomplete, not silent', async () => {
  const odd = makeRepository({ extraHeadFile: 'tab\there.txt' });
  const r = await prepare({ repository: odd, prData: pr({ head: { sha: odd.head, repo: { full_name: 'acme/widgets' } } }), event: { pull_request: { number: 7, head: { sha: odd.head } }, repository: { default_branch: 'main' } } });
  assert.equal(r.outputs.status, 'incomplete', r.outputs.reason);
  assert.match(r.outputs.reason, /changed-path list/);
  assert.equal(r.code, 0);
  assert.ok(r.outputs['publication-path']);
});

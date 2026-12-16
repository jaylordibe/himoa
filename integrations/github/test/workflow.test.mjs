// Text-level invariants of the two public interfaces. There is no YAML parser
// here on purpose (no dependency for it); each assertion targets a line shape
// that only the safe configuration has, so loosening one fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { himoaRoot } from '../lib/schema.mjs';

const action = readFileSync(join(himoaRoot, 'action.yml'), 'utf8');
const workflow = readFileSync(join(himoaRoot, '.github', 'workflows', 'review.yml'), 'utf8');
const job = (name) => {
  const start = workflow.indexOf(`\n  ${name}:\n`);
  assert.ok(start > 0, `job ${name}`);
  const rest = workflow.slice(start + 1);
  const next = rest.slice(1).search(/\n {2}[a-z-]+:\n/);
  return next < 0 ? rest : rest.slice(0, next + 1);
};

test('every external action is pinned to a full commit SHA', () => {
  for (const text of [action, workflow]) {
    for (const m of text.matchAll(/uses:\s*(\S+)/g)) {
      if (m[1].startsWith('./')) continue;
      assert.match(m[1], /^[\w.-]+\/[\w.-]+@[0-9a-f]{40}$/, m[1]);
    }
  }
});

test('the workflow grants nothing at the top and each job only what it uses', () => {
  assert.match(workflow, /^permissions: \{\}$/m);
  const review = job('review');
  assert.match(review, /permissions:\n\s+contents: read\n\s+pull-requests: read\n/);
  assert.ok(!/: write/.test(review), 'the review job writes nothing');
  const publish = job('publish');
  assert.match(publish, /permissions:\n\s+contents: read\n\s+pull-requests: write\n/);
  assert.ok(!/anthropic/i.test(publish), 'the publish job never sees the inference credential');
});

test('Himoa runs from this workflow\'s own commit, with no persisted credential', () => {
  for (const name of ['review', 'publish']) {
    const j = job(name);
    assert.match(j, /repository: \$\{\{ job\.workflow_repository \}\}\n\s+ref: \$\{\{ job\.workflow_sha \}\}/);
    assert.match(j, /persist-credentials: false/);
    const guard = j.indexOf('Refuse to run without this workflow\'s own commit');
    assert.ok(guard > 0 && guard < j.indexOf('actions/checkout@'), `${name}: the empty-context guard runs before checkout`);
  }
});

test('only the triggers Himoa supports appear, and nothing runs privileged code on untrusted input', () => {
  assert.ok(!/pull_request_target|workflow_run|issue_comment/.test(workflow + action));
  assert.match(workflow, /^on:\n {2}workflow_call:/m);
});

test('the model step receives the inference credential and no GitHub token', () => {
  const step = action.slice(action.indexOf('- name: Review in an isolated container'), action.indexOf('- name: Hand the publication'));
  assert.match(step, /ANTHROPIC_API_KEY: \$\{\{ inputs\.anthropic-api-key \}\}/);
  assert.ok(!/token/i.test(step.replace(/No GitHub token is set here\./, '')), 'no token in the review step');
  const prepare = action.slice(action.indexOf('- name: Prepare the pull request'), action.indexOf('- name: Review in an isolated container'));
  assert.ok(!/ANTHROPIC_API_KEY:/.test(prepare), 'preparation never holds the inference credential');
});

test('the artifact is downloaded from this run only', () => {
  const step = action.slice(action.indexOf('- name: Download the publication'), action.indexOf('- name: Publish\n'));
  assert.ok(!/run-id|github-token|repository:/.test(step.replace(/#.*$/gm, '')));
});

test('the App token is scoped to this repository and to what publishing uses', () => {
  const step = action.slice(action.indexOf('- name: Mint a GitHub App installation token'), action.indexOf('- name: Download the publication'));
  assert.match(step, /repositories: \$\{\{ github\.event\.repository\.name \}\}/);
  assert.match(step, /permission-pull-requests: write/);
  assert.equal((step.match(/permission-[a-z-]+:/g) ?? []).length, 2);
});

test('untrusted inputs reach scripts through the environment, never interpolated into a run block', () => {
  for (const block of action.matchAll(/run: \|?\n?([\s\S]*?)(?=\n\s+- name:|\n\s*$)/g)) {
    assert.ok(!/\$\{\{/.test(block[1].split('\n').filter((l) => !/^\s+[A-Z_]+: \$\{\{/.test(l)).join('\n')), block[1].slice(0, 80));
  }
});

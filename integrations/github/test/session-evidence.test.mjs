import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sessionEvidence, evidenceReasons } from '../lib/session-evidence.mjs';
import { tierFloor } from '../lib/tier-floor.mjs';
import { buildPublication } from '../lib/build-publication.mjs';
import { makeTree, reviewResult, finding, binding } from './helpers/fixtures.mjs';

// Event shapes as Claude Code 2.1.348 writes them (captured from a live
// session: one background agent, one foreground agent, one unknown type).
const j = (o) => JSON.stringify(o);
const launch = (id, type, prompt = 'review the diff') => j({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Agent', id, input: { subagent_type: type, prompt } }] } });
const asyncAck = (id) => j({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: [{ type: 'text', text: 'Async agent launched successfully.' }] }] }, tool_use_result: { isAsync: true, status: 'async_launched' } });
const notify = (id, status) => j({ type: 'system', subtype: 'task_notification', tool_use_id: id, status });
const foregroundDone = (id) => j({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: [{ type: 'text', text: 'report' }] }] }, tool_use_result: { status: 'completed' } });
const failed = (id) => j({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, is_error: true, content: 'Agent type not found' }] } });

const floor = tierFloor();

test('the tier floor is read from gate-review\'s table and pinned here, so a reshaped table fails', () => {
  assert.deepEqual([...floor.Low], []);
  assert.deepEqual([...floor.Medium], ['reviewer']);
  assert.deepEqual([...floor.High].sort(), ['reviewer', 'security', 'tester']);
  assert.deepEqual([...floor.Critical].sort(), ['architect', 'reviewer', 'security', 'tester']);
  assert.throws(() => tierFloor('no table here'));
});

test('background and foreground completions, and a failed launch, are read from the record', () => {
  const stream = [launch('a', 'himoa:reviewer'), asyncAck('a'), launch('b', 'himoa:tester'), foregroundDone('b'), notify('a', 'completed'), launch('c', 'himoa:nope'), failed('c')].join('\n');
  assert.deepEqual(sessionEvidence(stream).map((l) => [l.lens, l.status]), [['reviewer', 'completed'], ['tester', 'completed'], ['nope', 'failed']]);
});

test('a background agent still running when the session ended, or stopped, is not complete', () => {
  const running = sessionEvidence([launch('a', 'himoa:reviewer'), asyncAck('a')].join('\n'));
  assert.equal(running[0].status, 'launched');
  const killed = sessionEvidence([launch('a', 'himoa:reviewer'), asyncAck('a'), notify('a', 'killed')].join('\n'));
  assert.equal(killed[0].status, 'killed');
  const r = evidenceReasons({ result: reviewResult(), launches: killed, floor });
  assert.ok(r.some((x) => /reviewer lens is reported as run/.test(x)));
  assert.ok(r.some((x) => /did not complete \(killed\)/.test(x)));
});

test('a lens claimed but never launched, and a tier lens missing, are both reasons', () => {
  const result = reviewResult({ tier: 'High', lenses: [{ lens: 'reviewer', ran: true, coverage: 'x' }, { lens: 'security', ran: true, coverage: 'x' }], findings: [] });
  const r = evidenceReasons({ result, launches: [{ lens: 'reviewer', prompt: '', status: 'completed' }], floor });
  assert.ok(r.some((x) => /security lens is reported as run/.test(x)));
  assert.ok(r.some((x) => /High review requires the tester lens/.test(x)));
});

test('each Critical or High finding on a High or Critical change needs its own completed refutation, naming its file', () => {
  const result = reviewResult({ tier: 'High', findings: [finding(), finding({ title: 'Second', path: 'src/b.js', startLine: 4, endLine: 4 })] });
  const base = ['reviewer', 'security', 'tester'].map((lens) => ({ lens, prompt: 'review; High findings will be refuted', status: 'completed' }));
  assert.ok(evidenceReasons({ result, launches: base, floor }).some((x) => /2 of 2 Critical or High finding\(s\) have no completed refutation/.test(x)), 'a lens brief mentioning refutation is not a refutation');
  const one = [...base, { lens: 'reviewer', prompt: 'Refute this finding at src/a.js:3', status: 'completed' }];
  assert.ok(evidenceReasons({ result, launches: one, floor }).some((x) => /1 of 2/.test(x)));
  const two = [...one, { lens: 'reviewer', prompt: 'refute the finding in src/b.js line 4', status: 'completed' }];
  assert.deepEqual(evidenceReasons({ result, launches: two, floor }), []);
});

test('a failed launch outside the lenses is excused by a completed retry with the same brief', () => {
  const launches = [{ lens: null, prompt: 'second read', status: 'failed' }, { lens: null, prompt: 'second read', status: 'completed' }];
  assert.deepEqual(evidenceReasons({ result: reviewResult(), launches: [...launches, { lens: 'reviewer', prompt: '', status: 'completed' }], floor }), []);
});

test('a retried launch that completed is not penalised for the failed attempt', () => {
  const launches = [{ lens: 'reviewer', prompt: '', status: 'failed' }, { lens: 'reviewer', prompt: '', status: 'completed' }];
  assert.deepEqual(evidenceReasons({ result: reviewResult(), launches, floor }), []);
});

test('without the record, a schema-valid complete result is published as incomplete', () => {
  const p = buildPublication({ result: reviewResult(), binding: binding(), project: 'acme/widgets', treeDir: makeTree(), previousFindings: [] });
  assert.equal(p.result.complete, false);
  assert.ok(p.result.incompleteReasons.some((r) => /record of its subagents was not available/.test(r)));
});

test('a lens\'s own review launch is never its refutation, even when its brief names the finding and asks for one', () => {
  const result = reviewResult({ tier: 'High', findings: [finding()] });
  const launches = ['reviewer', 'security', 'tester'].map((lens) => ({ lens, prompt: 'review src/a.js; refute anything weak', status: 'completed' }));
  assert.ok(evidenceReasons({ result, launches, floor }).some((x) => /1 of 1/.test(x)));
});

test('a failed launch outside the lenses with no completed retry is a reason', () => {
  const launches = [{ lens: null, prompt: 'second read', status: 'failed' }, { lens: 'reviewer', prompt: '', status: 'completed' }];
  assert.ok(evidenceReasons({ result: reviewResult(), launches, floor }).some((x) => /did not complete \(failed\)/.test(x)));
});

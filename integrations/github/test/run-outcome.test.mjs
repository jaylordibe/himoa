import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runOutcome } from '../lib/run-outcome.mjs';

const line = (o) => JSON.stringify(o);
const ok = { type: 'result', subtype: 'success', is_error: false, structured_output: { a: 1 } };

test('a successful session is usable with no reasons', () => {
  const r = runOutcome({ stream: line(ok), timedOut: false, code: 0, timeoutMinutes: 40 });
  assert.equal(r.usable, true);
  assert.deepEqual(r.reasons, []);
});

test('a turn or budget limit is a reason even when a structured result exists', () => {
  const r = runOutcome({ stream: line({ ...ok, subtype: 'error_max_turns' }), timedOut: false, code: 0, timeoutMinutes: 40 });
  assert.match(r.reasons[0], /stopped early \(error_max_turns\)/);
  const e = runOutcome({ stream: line({ ...ok, is_error: true }), timedOut: false, code: 0, timeoutMinutes: 40 });
  assert.equal(e.reasons.length, 1);
});

test('a timeout is never usable, and no result is a reason', () => {
  const t = runOutcome({ stream: line(ok), timedOut: true, code: null, timeoutMinutes: 40 });
  assert.equal(t.usable, false);
  assert.match(t.reasons[0], /40-minute limit/);
  const n = runOutcome({ stream: '{"type":"assistant"}\n', timedOut: false, code: 1, timeoutMinutes: 40 });
  assert.match(n.reasons[0], /without a result \(exit 1\)/);
  assert.equal(n.usable, false);
});

test('the last result event is the one used, not an early one before background agents finish', () => {
  const r = runOutcome({ stream: [line({ ...ok, structured_output: { early: true } }), line({ type: 'assistant' }), line(ok)].join('\n'), timedOut: false, code: 0, timeoutMinutes: 40 });
  assert.deepEqual(r.event.structured_output, { a: 1 });
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findingFingerprint, withFindingMarker, readCommentMarker, findingBlock, readBlockMarkers, reviewMarker, readReviewMarker, fingerprintLens } from '../lib/markers.mjs';

const base = { project: 'Owner/Repo', path: 'src/a.js', citedText: 'const x =  1;\n  return x;', lens: 'reviewer' };

test('the fingerprint ignores case of the project and whitespace runs, never the line number', () => {
  const a = findingFingerprint(base);
  assert.equal(a, findingFingerprint({ ...base, project: 'owner/repo', citedText: 'const x = 1; return x;' }));
  assert.notEqual(a, findingFingerprint({ ...base, path: 'src/b.js' }));
  assert.notEqual(a, findingFingerprint({ ...base, lens: 'data' }));
  assert.notEqual(a, findingFingerprint({ ...base, citedText: 'const y = 1;' }));
});

test('a conductor or unknown lens fingerprints as reviewer', () => {
  assert.equal(fingerprintLens('conductor'), 'reviewer');
  assert.equal(fingerprintLens('security'), 'reviewer');
  assert.equal(fingerprintLens('data'), 'data');
});

test('a comment marker counts only when its body still hashes to it', () => {
  const body = withFindingMarker('0123456789abcdef', '**High** — title\n\ntext');
  assert.deepEqual(readCommentMarker(body), { fp: '0123456789abcdef', verified: true });
  assert.equal(readCommentMarker(body.replace('text', 'edited')).verified, false);
  assert.equal(readCommentMarker('no marker here'), null);
});

test('block markers inside a review body verify independently', () => {
  const body = `intro\n${findingBlock('aaaaaaaaaaaaaaaa', 'one')}\n\n${findingBlock('bbbbbbbbbbbbbbbb', 'two')}`;
  assert.deepEqual(readBlockMarkers(body), [{ fp: 'aaaaaaaaaaaaaaaa', verified: true }, { fp: 'bbbbbbbbbbbbbbbb', verified: true }]);
  assert.equal(readBlockMarkers(body.replace('two', 'tampered'))[1].verified, false);
});

test('review markers round-trip', () => {
  const head = 'a'.repeat(40);
  assert.deepEqual(readReviewMarker(`x\n${reviewMarker({ head, runId: '12', runAttempt: '3' })}`), { head, runId: '12', runAttempt: '3' });
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rightSideLines, chooseAnchor } from '../lib/diff.mjs';

const patch = ['@@ -1,3 +1,4 @@', ' a', '-b', '+B', '+C', ' d', '@@ -10,2 +11,2 @@', ' x', '-y', '+Y', '\\ No newline at end of file'].join('\n');

test('commentable lines are the head-side added and context lines', () => {
  assert.deepEqual([...rightSideLines(patch)].sort((a, b) => a - b), [1, 2, 3, 4, 11, 12]);
  assert.equal(rightSideLines(undefined).size, 0);
});

test('an anchor is the whole range, else its end, else its start, else none', () => {
  const lines = rightSideLines(patch);
  assert.deepEqual(chooseAnchor(lines, 2, 3), { start_line: 2, line: 3 });
  assert.deepEqual(chooseAnchor(lines, 4, 6), { line: 4 });
  assert.deepEqual(chooseAnchor(lines, 9, 11), { line: 11 });
  assert.equal(chooseAnchor(lines, 6, 9), null);
  assert.equal(chooseAnchor(new Set(), 1, 1), null);
});

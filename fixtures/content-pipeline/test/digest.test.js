const test = require('node:test');
const assert = require('node:assert');
const store = require('../src/content/store');
const { buildDigest } = require('../src/digest/digest.service');

test('the digest lists items stored in the last day', () => {
  store.clear();
  store.save({ id: 'news:n1', kind: 'news', title: 'Library reopens' });
  const digest = buildDigest(new Date(Date.now() + 1000));
  assert.strictEqual(digest.subject, 'Daily digest: 1 new items');
  assert.match(digest.text, /Library reopens/);
});

test('an empty day says so', () => {
  store.clear();
  assert.strictEqual(buildDigest().text, 'Nothing new today.');
});

test('the digest is queued for the worker, not sent directly', async () => {
  const queue = require('../src/jobs/queue');
  const { sendDigest } = require('../src/digest/digest.service');
  store.clear();
  queue.pending.length = 0;
  await sendDigest();
  assert.strictEqual(queue.pending.at(-1).name, 'email-editors');
});

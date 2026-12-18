const test = require('node:test');
const assert = require('node:assert');
const store = require('../src/content/store');
const queue = require('../src/jobs/queue');
const mailer = require('../src/shared/mailer');
const { drain } = require('../src/jobs/worker');

test('delivers each queued item once', async () => {
  store.clear();
  queue.pending.length = 0;
  store.save({ id: 'news:n1', kind: 'news', title: 'Library reopens' });
  queue.enqueue('deliver-item', { itemId: 'news:n1' });
  const outcome = await drain();
  assert.deepStrictEqual(outcome, { delivered: 1, failed: 0 });
  assert.strictEqual(mailer.sent.at(-1).subject, 'Library reopens');
});

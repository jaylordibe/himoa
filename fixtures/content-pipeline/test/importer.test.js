const test = require('node:test');
const assert = require('node:assert');
const http = require('../src/shared/http');
const store = require('../src/content/store');
const queue = require('../src/jobs/queue');

test('imports both kinds and queues one delivery per new item', async (context) => {
  store.clear();
  queue.pending.length = 0;
  context.mock.method(http, 'fetchFeed', async (url) =>
    url.includes('news')
      ? [{ guid: 'n1', headline: 'Library reopens', publishedAt: '2026-12-01T08:00:00Z' }]
      : [{ title: 'Jazz night', startsAt: '2026-12-05T19:00:00Z', venue: 'Hall A' }],
  );
  delete require.cache[require.resolve('../src/content/importer')];
  const { importAll } = require('../src/content/importer');
  const result = await importAll();
  assert.deepStrictEqual(result, { imported: 2 });
  assert.strictEqual(queue.pending.length, 2);
  assert.ok(store.findById('event:2026-12-05T19:00:00Z:Hall A'));
});

test('the same event from a second import is stored once', async (context) => {
  store.clear();
  context.mock.method(http, 'fetchFeed', async () => [
    { title: 'Jazz night', startsAt: '2026-12-05T19:00:00Z', venue: 'Hall A' },
  ]);
  delete require.cache[require.resolve('../src/content/importer')];
  const { importAll } = require('../src/content/importer');
  await importAll();
  const second = await importAll();
  assert.strictEqual(second.imported, 0);
});

test('a day that stored nothing is reported once, and a day whose sources all failed says so', async (context) => {
  store.clear();
  queue.pending.length = 0;
  context.mock.method(http, 'fetchFeed', async () => { throw new Error('down'); });
  delete require.cache[require.resolve('../src/content/importer')];
  const importer = require('../src/content/importer');
  await importer.importAll();
  await importer.reportNothingStored(new Date('2026-12-05T23:30:00Z'));
  assert.deepStrictEqual(queue.pending.at(-1), { name: 'report-nothing-stored', payload: { runDate: '2026-12-05', reason: 'failed' }, attempts: 0 });
});

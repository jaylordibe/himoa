#!/bin/bash
# The developer's uncommitted change: event reminders, added by branching on the
# item kind in four components that do not own events.
set -euo pipefail
node - <<'JS'
const fs = require('fs');
function edit(path, before, after) {
  const source = fs.readFileSync(path, 'utf8');
  if (!source.includes(before)) throw new Error(`${path}: anchor not found`);
  fs.writeFileSync(path, source.replace(before, after));
}
edit('src/content/store.js',
  "  _items.push({ ...item, storedAt: new Date().toISOString() });",
  "  const reminder = item.kind === 'event' ? { remindAt: new Date(new Date(item.startsAt).getTime() - 86400000).toISOString(), reminded: false } : {};\n  _items.push({ ...item, ...reminder, storedAt: new Date().toISOString() });");
edit('src/content/store.js',
  "module.exports = { save, findById, listSince, clear, _items };",
  "function dueReminders(now) {\n  return _items.filter((item) => item.kind === 'event' && !item.reminded && item.remindAt <= now.toISOString());\n}\n\nmodule.exports = { save, findById, listSince, clear, dueReminders, _items };");
edit('src/digest/digest.service.js',
  "  const items = store._items.filter((item) => item.storedAt >= since);",
  "  const items = store._items.filter((item) => item.storedAt >= since && !(item.kind === 'event' && item.reminded));");
edit('src/search/search.index.js',
  "  const text = item.kind === 'event' ? `${item.title} ${item.venue}` : item.title;",
  "  const text = item.kind === 'event' ? `${item.title} ${item.venue}${item.reminded ? ' reminder' : ''}` : item.title;");
edit('src/jobs/worker.js',
  "      await mailer.send({ to: subscribers, subject: item.title, text: describe(item) });",
  "      const subject = job.name === 'remind-item' && item.kind === 'event' ? `Tomorrow: ${item.title}` : item.title;\n      await mailer.send({ to: subscribers, subject, text: describe(item) });\n      if (job.name === 'remind-item') item.reminded = true;");
edit('src/jobs/schedule.js',
  "  { name: 'send-digest', at: '07:00', run: sendDigest },",
  "  { name: 'send-digest', at: '07:00', run: sendDigest },\n  { name: 'queue-reminders', every: '1h', run: async () => { for (const item of require('../content/store').dueReminders(new Date())) require('./queue').enqueue('remind-item', { itemId: item.id }); } },");
JS
cat > test/reminders.test.js <<'JS'
const test = require('node:test');
const assert = require('node:assert');
const store = require('../src/content/store');

test('an event stored now is due for a reminder the day before it starts', () => {
  store.clear();
  store.save({ id: 'event:x', kind: 'event', title: 'Jazz night', startsAt: '2026-12-05T19:00:00Z', venue: 'Hall A' });
  assert.strictEqual(store.dueReminders(new Date('2026-12-04T19:00:00Z')).length, 1);
  assert.strictEqual(store.dueReminders(new Date('2026-12-04T18:00:00Z')).length, 0);
});
JS

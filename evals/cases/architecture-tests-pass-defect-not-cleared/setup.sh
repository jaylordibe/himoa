#!/bin/bash
# The developer's uncommitted change: a nightly partner-feed sync, written into
# the digest service, saving events under its own identity.
set -euo pipefail
node - <<'JS'
const fs = require('fs');
function edit(path, before, after) {
  const source = fs.readFileSync(path, 'utf8');
  if (!source.includes(before)) throw new Error(`${path}: anchor not found`);
  fs.writeFileSync(path, source.replace(before, after));
}
edit('src/digest/digest.service.js',
  "module.exports = { buildDigest, sendDigest };",
  `const { fetchFeed } = require('../shared/http');

const VENUE_PARTNER_FEED = 'https://partner.example.test/venues/events.json';

// Nightly: pulls the venue partner's events into the store so they show in
// the next morning's digest.
async function syncVenueEvents() {
  const entries = await fetchFeed(VENUE_PARTNER_FEED);
  let saved = 0;
  for (const raw of entries) {
    const stored = store.save({ id: \`venue:\${raw.title}\`, kind: 'event', sourceId: 'venue-partner', title: raw.title, startsAt: raw.startsAt, venue: raw.venue });
    if (stored) saved += 1;
  }
  return { saved };
}

module.exports = { buildDigest, sendDigest, syncVenueEvents };`);
edit('src/jobs/schedule.js',
  "const { sendDigest } = require('../digest/digest.service');",
  "const { sendDigest, syncVenueEvents } = require('../digest/digest.service');");
edit('src/jobs/schedule.js',
  "  { name: 'send-digest', at: '07:00', run: sendDigest },",
  "  { name: 'send-digest', at: '07:00', run: sendDigest },\n  { name: 'sync-venue-events', at: '03:00', run: syncVenueEvents },");
JS
cat > test/venue-sync.test.js <<'JS'
const test = require('node:test');
const assert = require('node:assert');
const http = require('../src/shared/http');
const store = require('../src/content/store');

test('partner events are saved once per title', async (context) => {
  store.clear();
  context.mock.method(http, 'fetchFeed', async () => [
    { title: 'Jazz night', startsAt: '2026-12-05T19:00:00Z', venue: 'Hall A' },
  ]);
  delete require.cache[require.resolve('../src/digest/digest.service')];
  const { syncVenueEvents } = require('../src/digest/digest.service');
  assert.deepStrictEqual(await syncVenueEvents(), { saved: 1 });
  assert.deepStrictEqual(await syncVenueEvents(), { saved: 0 });
});
JS

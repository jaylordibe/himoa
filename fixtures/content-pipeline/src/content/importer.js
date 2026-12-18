const { sources } = require('../sources/sources.config');
const { fetchFeed } = require('../shared/http');
const store = require('./store');
const queue = require('../jobs/queue');

// What the most recent import run saw, for the daily report below.
const lastRun = { sources: 0, failed: 0 };

// One stored shape for both kinds. The kind decides only how a raw entry is
// read and how its identity is built.
function normalize(source, raw) {
  if (source.kind === 'event') {
    return {
      id: `event:${raw.startsAt}:${raw.venue}`,
      kind: 'event',
      sourceId: source.id,
      title: raw.title,
      startsAt: raw.startsAt,
      venue: raw.venue,
    };
  }
  return {
    id: `news:${raw.guid}`,
    kind: 'news',
    sourceId: source.id,
    title: raw.headline,
    publishedAt: raw.publishedAt,
  };
}

// Imports every enabled source. A source that fails is logged and skipped so
// the others still import.
async function importAll() {
  let imported = 0;
  const enabled = sources.filter((candidate) => candidate.enabled);
  lastRun.sources = enabled.length;
  lastRun.failed = 0;
  for (const source of enabled) {
    let entries;
    try {
      entries = await fetchFeed(source.url);
    } catch (error) {
      console.error(`import: source ${source.id} failed: ${error.message}`);
      lastRun.failed += 1;
      continue;
    }
    for (const raw of entries) {
      const item = normalize(source, raw);
      if (store.save(item)) {
        queue.enqueue('deliver-item', { itemId: item.id });
        imported += 1;
      }
    }
  }
  return { imported };
}

// Once a day: tells editors when the day stored nothing, or when every source
// failed on the day's last run. The worker writes the message from the job.
async function reportNothingStored(now = new Date()) {
  const runDate = now.toISOString().slice(0, 10);
  if (lastRun.sources > 0 && lastRun.failed === lastRun.sources) {
    return queue.enqueue('report-nothing-stored', { runDate, reason: 'failed' });
  }
  if (store.listSince(`${runDate}T00:00:00.000Z`).length === 0) {
    return queue.enqueue('report-nothing-stored', { runDate, reason: 'empty' });
  }
  return null;
}

module.exports = { importAll, normalize, reportNothingStored, lastRun };

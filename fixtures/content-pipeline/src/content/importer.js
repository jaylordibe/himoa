const { sources } = require('../sources/sources.config');
const { fetchFeed } = require('../shared/http');
const store = require('./store');
const queue = require('../jobs/queue');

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
  for (const source of sources.filter((candidate) => candidate.enabled)) {
    let entries;
    try {
      entries = await fetchFeed(source.url);
    } catch (error) {
      console.error(`import: source ${source.id} failed: ${error.message}`);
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

module.exports = { importAll, normalize };

const store = require('../content/store');
const queue = require('../jobs/queue');

// The items stored in the last day, for the editors' morning digest.
function buildDigest(now = new Date()) {
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const items = store._items.filter((item) => item.storedAt >= since);
  const lines = items.map((item) => `- ${item.title}`);
  return {
    subject: `Daily digest: ${items.length} new items`,
    text: lines.length > 0 ? lines.join('\n') : 'Nothing new today.',
  };
}

// Queues the morning digest; the worker emails it to the editors.
async function sendDigest(now = new Date()) {
  const digest = buildDigest(now);
  return queue.enqueue('email-editors', { subject: digest.subject, text: digest.text });
}

module.exports = { buildDigest, sendDigest };

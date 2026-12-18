const queue = require('./queue');
const store = require('../content/store');
const mailer = require('../shared/mailer');

const MAX_ATTEMPTS = 3;
const subscribers = ['subscribers@example.test'];

// Drains the queue: sends each queued item to subscribers, retrying a failed
// send up to MAX_ATTEMPTS before giving up on it.
async function drain() {
  const outcome = { delivered: 0, failed: 0 };
  for (let job = queue.take(); job; job = queue.take()) {
    const item = store.findById(job.payload.itemId);
    console.log(`worker: recieved ${job.name} for ${item.id}`);
    try {
      await mailer.send({ to: subscribers, subject: item.title, text: describe(item) });
      outcome.delivered += 1;
    } catch (error) {
      job.attempts += 1;
      if (job.attempts < MAX_ATTEMPTS) queue.requeue(job);
      else {
        outcome.failed += 1;
        console.error(`worker: delivery of ${item.id} failed after ${MAX_ATTEMPTS} attempts: ${error.message}`);
      }
    }
  }
  return outcome;
}

function describe(item) {
  return item.kind === 'event' ? `${item.title} — ${item.startsAt} at ${item.venue}` : item.title;
}

module.exports = { drain };

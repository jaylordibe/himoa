const queue = require('./queue');
const store = require('../content/store');
const mailer = require('../shared/mailer');

const MAX_ATTEMPTS = 3;
const subscribers = ['subscribers@example.test'];
const editors = ['editors@example.test'];

// Drains the queue: emails the editors what was queued for them, and sends each
// queued item to subscribers, retrying a failed item send up to MAX_ATTEMPTS
// before giving up on it. Every other job is an item delivery.
async function drain() {
  const outcome = { delivered: 0, failed: 0 };
  for (let job = queue.take(); job; job = queue.take()) {
    if (job.name === 'email-editors') {
      await mailer.send({ to: editors, subject: job.payload.subject, text: job.payload.text });
      continue;
    }
    if (job.name === 'report-nothing-stored') {
      const { runDate, reason } = job.payload;
      const subject = reason === 'failed'
        ? `The import failed on its last run on ${runDate}. It runs again in 15 minutes.`
        : `Nothing stored on ${runDate}.`;
      await mailer.send({ to: editors, subject, text: subject });
      continue;
    }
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

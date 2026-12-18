const pending = [];

// Accepts a job for the worker. Returns as soon as the job is queued; nothing
// has been sent yet.
function enqueue(name, payload) {
  pending.push({ name, payload, attempts: 0 });
  return { queued: true };
}

function take() {
  return pending.shift() ?? null;
}

function requeue(job) {
  pending.push(job);
}

module.exports = { enqueue, take, requeue, pending };

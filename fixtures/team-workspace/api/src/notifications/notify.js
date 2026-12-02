import { enqueue } from '../jobs/queue.js';

// Every outbound notification goes through here, as a job. Email is the only
// channel the workspace has today.
export async function notify(memberId, template, data) {
  await enqueue('send-email', { memberId, template, data });
}

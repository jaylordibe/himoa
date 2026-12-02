import { db } from '../db.js';
import { claimNext, finish } from './queue.js';
import { sendEmail } from '../notifications/email.js';

// The worker process (`npm run worker`). It claims one job at a time and
// records the outcome on the job row, where a client can read it back.
const HANDLERS = {
  'send-email': async ({ memberId, template, data }) => {
    const member = await db('members').where({ id: memberId }).first('email');
    if (member) await sendEmail(template, member.email, data);
  },
};

async function run() {
  for (;;) {
    const job = await claimNext(Object.keys(HANDLERS));
    if (!job) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      continue;
    }
    try {
      await HANDLERS[job.kind](job.payload);
      await finish(job.id, 'done');
    } catch (error) {
      await finish(job.id, 'failed', { error: String(error.code ?? 'job_failed') });
    }
  }
}

run();

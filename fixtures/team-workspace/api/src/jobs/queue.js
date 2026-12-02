import { db } from '../db.js';

// Jobs are rows in `jobs`, claimed by a worker process with SKIP LOCKED.
// Each has a status the client can read back: queued, running, done, failed.
export async function enqueue(kind, payload, { workspaceId = null, createdBy = null } = {}) {
  const [job] = await db('jobs')
    .insert({ kind, payload: JSON.stringify(payload), status: 'queued', workspace_id: workspaceId, created_by: createdBy })
    .returning(['id', 'status']);
  return job;
}

export async function claimNext(kinds) {
  return db.transaction(async (trx) => {
    const job = await trx('jobs').whereIn('kind', kinds).andWhere({ status: 'queued' })
      .orderBy('id').forUpdate().skipLocked().first();
    if (!job) return null;
    await trx('jobs').where({ id: job.id }).update({ status: 'running', started_at: trx.fn.now() });
    return job;
  });
}

export async function finish(id, status, result = null) {
  await db('jobs').where({ id }).update({ status, result: result && JSON.stringify(result), finished_at: db.fn.now() });
}

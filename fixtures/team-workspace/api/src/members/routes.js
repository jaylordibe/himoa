import { db } from '../db.js';
import { requireMember } from '../auth/session.js';

const PUBLIC_FIELDS = ['id', 'display_name', 'role', 'avatar_file_id', 'created_at'];

export async function memberRoutes(app) {
  app.get('/members', { preHandler: requireMember }, async (request) => {
    const members = await db('members')
      .where({ workspace_id: request.member.workspace_id })
      .orderBy('created_at', 'asc')
      .select(PUBLIC_FIELDS);
    return { members };
  });

  app.get('/members/:id', { preHandler: requireMember }, async (request, reply) => {
    const member = await db('members')
      .where({ id: request.params.id, workspace_id: request.member.workspace_id })
      .first(PUBLIC_FIELDS);
    if (!member) return reply.code(404).send({ error: 'not_found' });
    return { member };
  });
}

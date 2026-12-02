import { db } from '../db.js';
import { requireMember, requireAdmin } from '../auth/session.js';

export async function contactRoutes(app) {
  app.get('/contacts', { preHandler: requireMember }, async (request) => {
    const contacts = await db('contacts')
      .where({ workspace_id: request.member.workspace_id })
      .orderBy('name', 'asc');
    return { contacts };
  });

  // One contact at a time. The email is unique per workspace.
  app.post('/contacts', { preHandler: requireAdmin }, async (request, reply) => {
    const { name, email, company } = request.body ?? {};
    if (!name || !email) return reply.code(422).send({ error: 'invalid_contact', fields: ['name', 'email'] });
    const existing = await db('contacts').where({ workspace_id: request.member.workspace_id, email }).first('id');
    if (existing) return reply.code(409).send({ error: 'duplicate_email' });
    const [contact] = await db('contacts')
      .insert({ workspace_id: request.member.workspace_id, name, email, company: company ?? null, created_by: request.member.id })
      .returning('*');
    return reply.code(201).send({ contact });
  });
}

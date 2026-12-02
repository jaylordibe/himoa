import { db } from '../db.js';

// Sessions are issued at sign-in by the company identity service, outside this
// repository, and arrive as the httpOnly, SameSite=Lax `session` cookie.
//
// Resolves the session cookie to a member of one workspace. Every route that
// reads workspace data runs this first and scopes its query to
// request.member.workspace_id.
export async function requireMember(request, reply) {
  const token = request.cookies?.session;
  if (!token) return reply.code(401).send({ error: 'unauthenticated' });
  const member = await db('sessions')
    .join('members', 'members.id', 'sessions.member_id')
    .where({ 'sessions.token': token })
    .andWhere('sessions.expires_at', '>', db.fn.now())
    .first('members.*');
  if (!member) return reply.code(401).send({ error: 'unauthenticated' });
  request.member = member;
}

export async function requireAdmin(request, reply) {
  await requireMember(request, reply);
  if (reply.sent) return;
  if (request.member.role !== 'admin') return reply.code(403).send({ error: 'forbidden' });
}

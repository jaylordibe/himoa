import { db } from '../db.js';
import { requireMember } from '../auth/session.js';
import { checkUpload } from './limits.js';
import { storeFile, readFileForWorkspace } from './storage.js';

const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export async function avatarRoutes(app) {
  app.put('/me/avatar', { preHandler: requireMember }, async (request, reply) => {
    const part = await request.file();
    if (!part) return reply.code(422).send({ error: 'file_required' });
    const buffer = await part.toBuffer();
    const checked = checkUpload(buffer, AVATAR_TYPES);
    if (!checked.ok) return reply.code(422).send({ error: checked.error });
    const fileId = await storeFile({ workspaceId: request.member.workspace_id, uploadedBy: request.member.id, type: checked.type, buffer });
    await db('members').where({ id: request.member.id }).update({ avatar_file_id: fileId });
    return { avatar_file_id: fileId };
  });

  app.get('/files/:id', { preHandler: requireMember }, async (request, reply) => {
    const file = await readFileForWorkspace(request.params.id, request.member.workspace_id);
    if (!file) return reply.code(404).send({ error: 'not_found' });
    return reply.header('Content-Type', file.type).header('Cache-Control', 'private, max-age=300').send(file.buffer);
  });
}

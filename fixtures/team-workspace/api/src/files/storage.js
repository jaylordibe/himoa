import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { db } from '../db.js';

// The one place file bytes are written and read. A row in `files` records the
// workspace that owns the bytes; nothing is served without checking it.
const ROOT = process.env.FILE_ROOT ?? './data/files';

export async function storeFile({ workspaceId, uploadedBy, type, buffer }) {
  const id = randomUUID();
  await mkdir(ROOT, { recursive: true });
  await writeFile(join(ROOT, id), buffer);
  await db('files').insert({ id, workspace_id: workspaceId, uploaded_by: uploadedBy, type, size: buffer.length });
  return id;
}

export async function readFileForWorkspace(id, workspaceId) {
  const file = await db('files').where({ id, workspace_id: workspaceId }).first();
  if (!file) return null;
  return { type: file.type, buffer: await readFile(join(ROOT, id)) };
}

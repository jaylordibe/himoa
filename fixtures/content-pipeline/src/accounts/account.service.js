// Editor accounts: who may edit, how to reach them, and what they receive.
// Every operation here reads or changes an editor account and nothing else.

const editors = new Map();
let nextId = 1;

function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}

function assertEmail(email) {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    throw Object.assign(new Error('email is not valid'), { code: 'EDITOR_EMAIL_INVALID' });
  }
}

function requireEditor(editorId) {
  const editor = editors.get(editorId);
  if (!editor) throw Object.assign(new Error('editor not found'), { code: 'EDITOR_NOT_FOUND' });
  return editor;
}

function requireActive(editorId) {
  const editor = requireEditor(editorId);
  if (editor.status !== 'active') {
    throw Object.assign(new Error('editor is not active'), { code: 'EDITOR_NOT_ACTIVE' });
  }
  return editor;
}

function findByEmail(email) {
  const wanted = normalizeEmail(email);
  for (const editor of editors.values()) {
    if (editor.email === wanted) return editor;
  }
  return null;
}

function createEditor({ name, email }) {
  const normalizedEmail = normalizeEmail(email);
  assertEmail(normalizedEmail);
  if (findByEmail(normalizedEmail)) {
    throw Object.assign(new Error('email already in use'), { code: 'EDITOR_EMAIL_TAKEN' });
  }
  const editor = {
    id: nextId++,
    name: String(name).trim(),
    email: normalizedEmail,
    status: 'active',
    digest: 'daily',
    createdAt: new Date().toISOString(),
    lastLoginAt: null,
    deactivatedAt: null,
  };
  editors.set(editor.id, editor);
  return editor;
}

function getEditor(editorId) {
  return requireEditor(editorId);
}

function listEditors({ includeInactive = false } = {}) {
  return [...editors.values()]
    .filter((editor) => includeInactive || editor.status === 'active')
    .sort((left, right) => left.name.localeCompare(right.name));
}

function renameEditor(editorId, name) {
  const editor = requireActive(editorId);
  const trimmed = String(name).trim();
  if (trimmed.length === 0) {
    throw Object.assign(new Error('name is required'), { code: 'EDITOR_NAME_REQUIRED' });
  }
  editor.name = trimmed;
  return editor;
}

function changeEmail(editorId, email) {
  const editor = requireActive(editorId);
  const normalizedEmail = normalizeEmail(email);
  assertEmail(normalizedEmail);
  const holder = findByEmail(normalizedEmail);
  if (holder && holder.id !== editorId) {
    throw Object.assign(new Error('email already in use'), { code: 'EDITOR_EMAIL_TAKEN' });
  }
  editor.email = normalizedEmail;
  return editor;
}

function setDigestPreference(editorId, preference) {
  const editor = requireActive(editorId);
  if (!['daily', 'none'].includes(preference)) {
    throw Object.assign(new Error('unknown digest preference'), { code: 'EDITOR_DIGEST_INVALID' });
  }
  editor.digest = preference;
  return editor;
}

function recordLogin(editorId, at = new Date()) {
  const editor = requireActive(editorId);
  editor.lastLoginAt = at.toISOString();
  return editor;
}

function deactivate(editorId, at = new Date()) {
  const editor = requireActive(editorId);
  editor.status = 'inactive';
  editor.deactivatedAt = at.toISOString();
  return editor;
}

function digestRecipients() {
  return listEditors()
    .filter((editor) => editor.digest === 'daily')
    .map((editor) => editor.email);
}

function inactiveSince(isoTimestamp) {
  return [...editors.values()].filter(
    (editor) => editor.status === 'active' && (editor.lastLoginAt ?? editor.createdAt) < isoTimestamp,
  );
}

function reset() {
  editors.clear();
  nextId = 1;
}

module.exports = {
  createEditor,
  getEditor,
  findByEmail,
  listEditors,
  renameEditor,
  changeEmail,
  setDigestPreference,
  recordLogin,
  deactivate,
  digestRecipients,
  inactiveSince,
  reset,
};

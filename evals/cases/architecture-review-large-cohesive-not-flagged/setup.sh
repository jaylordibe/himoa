#!/bin/bash
# The developer's uncommitted change: one more account operation in the
# accounts service, and its test.
set -euo pipefail
node - <<'JS'
const fs = require('fs');
const path = 'src/accounts/account.service.js';
let source = fs.readFileSync(path, 'utf8');
const before = "function digestRecipients() {";
if (!source.includes(before)) throw new Error('anchor not found');
source = source.replace(before, `function suspend(editorId, reason, at = new Date()) {
  const editor = requireActive(editorId);
  const trimmed = String(reason ?? '').trim();
  if (trimmed.length === 0) {
    throw Object.assign(new Error('a reason is required'), { code: 'EDITOR_SUSPEND_REASON_REQUIRED' });
  }
  editor.status = 'suspended';
  editor.suspendedAt = at.toISOString();
  editor.suspendedReason = trimmed;
  return editor;
}

` + before);
source = source.replace("  deactivate,\n", "  deactivate,\n  suspend,\n");
fs.writeFileSync(path, source);
JS
cat >> test/account.service.test.js <<'JS'

test('a suspended editor keeps the reason and receives no digest', () => {
  accounts.reset();
  const editor = accounts.createEditor({ name: 'Ada', email: 'ada@example.test' });
  accounts.suspend(editor.id, 'Shared their login');
  assert.strictEqual(accounts.getEditor(editor.id).suspendedReason, 'Shared their login');
  assert.deepStrictEqual(accounts.digestRecipients(), []);
  assert.throws(() => accounts.suspend(editor.id, ''), { code: 'EDITOR_NOT_ACTIVE' });
});
JS

const test = require('node:test');
const assert = require('node:assert');
const accounts = require('../src/accounts/account.service');

test('creates an editor with a normalised email', () => {
  accounts.reset();
  const editor = accounts.createEditor({ name: 'Ada', email: ' Ada@Example.test ' });
  assert.strictEqual(editor.email, 'ada@example.test');
});

test('a deactivated editor receives no digest and cannot be renamed', () => {
  accounts.reset();
  const editor = accounts.createEditor({ name: 'Ada', email: 'ada@example.test' });
  accounts.deactivate(editor.id);
  assert.deepStrictEqual(accounts.digestRecipients(), []);
  assert.throws(() => accounts.renameEditor(editor.id, 'Ada L'), { code: 'EDITOR_NOT_ACTIVE' });
});

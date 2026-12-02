import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkUpload, MAX_UPLOAD_BYTES } from '../src/files/limits.js';

const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]);

test('a PNG is accepted where PNG is allowed', () => {
  assert.deepEqual(checkUpload(png, ['image/png']), { ok: true, type: 'image/png' });
});

test('the type comes from the bytes, so a renamed file is refused', () => {
  assert.equal(checkUpload(Buffer.from('<svg/>'), ['image/png']).error, 'file_type_not_allowed');
});

test('a file over the limit is refused', () => {
  const big = Buffer.concat([png, Buffer.alloc(MAX_UPLOAD_BYTES)]);
  assert.equal(checkUpload(big, ['image/png']).error, 'file_too_large');
});

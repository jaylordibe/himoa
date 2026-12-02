// What the workspace accepts as an uploaded file. Types are decided from the
// file's own leading bytes, never from its name or the client's claimed type.
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const SIGNATURES = [
  { type: 'image/png', bytes: [0x89, 0x50, 0x4e, 0x47] },
  { type: 'image/jpeg', bytes: [0xff, 0xd8, 0xff] },
  { type: 'image/webp', bytes: [0x52, 0x49, 0x46, 0x46], at8: [0x57, 0x45, 0x42, 0x50] },
  { type: 'application/pdf', bytes: [0x25, 0x50, 0x44, 0x46] },
];

export function sniffType(buffer) {
  for (const signature of SIGNATURES) {
    const head = signature.bytes.every((b, i) => buffer[i] === b);
    const tail = !signature.at8 || signature.at8.every((b, i) => buffer[8 + i] === b);
    if (head && tail) return signature.type;
  }
  return null;
}

export function checkUpload(buffer, allowedTypes) {
  if (buffer.length > MAX_UPLOAD_BYTES) return { ok: false, error: 'file_too_large' };
  const type = sniffType(buffer);
  if (!type || !allowedTypes.includes(type)) return { ok: false, error: 'file_type_not_allowed' };
  return { ok: true, type };
}

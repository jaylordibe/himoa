// Text handling for anything that leaves the runner: hashing in the shape
// standards/hosted-review.md §9 fixes, neutralising model-written Markdown, and
// the conservative security and credential screens.
//
// Everything a model wrote is untrusted (hosted-review §13). These functions
// are the only route from model text to a pull request, so each one is written
// to fail closed: when in doubt, text is escaped, withheld or cut, never passed.

import { createHash } from 'node:crypto';

/** UTF-8, LF line endings, trailing whitespace trimmed per line, no final break (hosted-review §9). */
export function normalizeForHash(text) {
  return String(text)
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t\f\v]+$/u, ''))
    .join('\n')
    .replace(/\n+$/u, '');
}

export function sha256Hex(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

export function hash16(text) {
  return sha256Hex(normalizeForHash(text)).slice(0, 16);
}

// C0/C1 controls and the bidirectional overrides that make text render as
// something other than what it is (CVE-2021-42574 "Trojan Source").
const CONTROL_CHARS = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F‎‏‪-‮⁦-⁩]/gu;
const ZWSP = '​';

/**
 * Neutralise model-written text for a GitHub comment.
 *
 * - No HTML at all: `<` and `>` are escaped, so a model cannot forge a Himoa
 *   marker comment, hide text in a comment, or inject a tag.
 * - No links or images: brackets are escaped and URL schemes broken, so text
 *   cannot point a reader somewhere misleading or load a tracking image.
 * - No notifications: `@name`, `#123` and `owner/repo#123` are broken with a
 *   zero-width space, so text cannot ping a person or team or cross-link.
 * - No fenced blocks: a fence could swallow the rest of the comment, including
 *   the marker that de-duplication depends on.
 * - Bounded length.
 */
export function sanitizeMarkdown(text, maxLength) {
  let s = String(text ?? '').replace(/\r\n?/g, '\n').replace(CONTROL_CHARS, '');
  s = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  s = s.replace(/`{3,}/g, "'''").replace(/~{3,}/g, '---');
  s = s.replace(/\[/g, '\\[').replace(/\]/g, '\\]');
  s = s.replace(/\b([a-z][a-z0-9+.-]{1,20}):\/\//gi, `$1:${ZWSP}//`);
  s = s.replace(/\bwww\./gi, `www${ZWSP}.`);
  s = s.replace(/@(?=[A-Za-z0-9_-])/g, `@${ZWSP}`);
  s = s.replace(/#(?=\d)/g, `#${ZWSP}`);
  s = s.replace(/\b(GH)-(?=\d)/g, `$1-${ZWSP}`);
  s = s.replace(/\n{3,}/g, '\n\n').trim();
  if (s.length > maxLength) s = `${s.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
  return s;
}

/** A single-line label (title, path) with no Markdown structure at all. */
export function sanitizeInline(text, maxLength) {
  return sanitizeMarkdown(String(text ?? '').replace(/\s+/g, ' '), maxLength);
}

// Credential-shaped strings. This is a screen, not a guarantee: it catches the
// common shapes and nothing else, and docs/github-review.md says so. A match
// withholds the whole finding rather than redacting inside it, because a
// partial redaction still says where the secret is.
const CREDENTIAL_PATTERNS = [
  /\bsk-ant-[A-Za-z0-9_-]{10,}/,
  /\bsk-[A-Za-z0-9]{20,}/,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/,
  /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/,
  /\bAIza[0-9A-Za-z_-]{30,}/,
  /\bxox[abposr]-[A-Za-z0-9-]{10,}/,
  /\bglpat-[A-Za-z0-9_-]{20,}/,
  /\bnpm_[A-Za-z0-9]{30,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
  /\b(?:password|passwd|secret|api[_-]?key|token)\s*[:=]\s*['"]?[^\s'"]{8,}/i,
];

// A long opaque run that mixes cases and digits reads as key material. Pure
// hex (commit and content hashes) and ordinary identifiers do not match.
function hasOpaqueBlob(text) {
  for (const [run] of text.matchAll(/[A-Za-z0-9+/_-]{40,}={0,2}/g)) {
    if (/^[0-9a-f]+$/i.test(run)) continue;
    if (/[A-Z]/.test(run) && /[a-z]/.test(run) && /[0-9]/.test(run)) return true;
  }
  return false;
}

export function looksLikeCredential(text) {
  const s = String(text ?? '');
  return CREDENTIAL_PATTERNS.some((pattern) => pattern.test(s)) || hasOpaqueBlob(s);
}

// Conservative security screen. hosted-review §8 withholds "any finding with a
// security impact, whichever lens raised it", and the model's own `security`
// flag is untrusted, so the publisher also withholds anything whose words touch
// a trust boundary. Over-withholding costs a maintainer one local re-run;
// under-withholding publishes an exploit. The asymmetry decides it.
const SECURITY_TERMS = /(secur|vulnerab|exploit|inject|\bxss\b|csrf|xsrf|ssrf|\bxxe\b|\brce\b|authenticat|authori[sz]|\bauth[nz]?\b|privilege|escalat|permission|access[- ]control|credential|secret|passw|\btokens?\b|api[- ]?keys?|private[- ]key|crypt|\bsessions?\b|cookie|\bjwt\b|oauth|\bsaml\b|tenan|\bidor\b|travers|deseriali[sz]|sandbox|bypass|\bleak|exfiltrat|disclos|sensitive|\bpii\b|personal data|tamper|spoof|replay|race condition|toctou|denial[- ]of[- ]service|\bdos\b|redos|prototype pollution|open redirect|clickjack|\bcors\b|\bcsp\b|certificate|signature|\bnonce\b|untrusted|malicious|attacker)/i;

export function touchesSecurity(...texts) {
  return texts.some((text) => SECURITY_TERMS.test(String(text ?? '')));
}

/** A repository-relative path a comment may name: no traversal, no absolute, no controls. */
export function isSafeRepoPath(path) {
  if (typeof path !== 'string' || path.length === 0 || path.length > 1024) return false;
  if (path.startsWith('/') || path.startsWith('\\') || /^[A-Za-z]:/.test(path)) return false;
  if (/[\u0000-\u001F\u007F]/.test(path) || path.includes('\\')) return false;
  return path.split('/').every((segment) => segment !== '' && segment !== '.' && segment !== '..');
}

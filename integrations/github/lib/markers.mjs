// Finding fingerprints and the marker lines that carry them, exactly as
// standards/hosted-review.md §9 defines them. That standard owns the inputs and
// the format; this file is the one implementation of it on the runner.

import { hash16, normalizeForHash } from './text.mjs';

// The lenses §9 names as a fingerprint input. A finding raised by the
// conductor itself (a Low-tier review) takes `reviewer`, the default lens, as a
// bundled skill's finding takes the lens that verified it.
const FINGERPRINT_LENSES = new Set(['reviewer', 'contract', 'data', 'performance', 'tester', 'architect']);

export function fingerprintLens(lens) {
  return FINGERPRINT_LENSES.has(lens) ? lens : 'reviewer';
}

/**
 * fp = first 16 hex of SHA-256 over four lines: project path (lower-cased, no
 * host), file path, the cited lines with whitespace runs collapsed, the lens.
 * Never the line number, so a finding that moves keeps its identity.
 */
export function findingFingerprint({ project, path, citedText, lens }) {
  const cited = String(citedText).replace(/\s+/g, ' ').trim();
  return hash16([String(project).toLowerCase(), path, cited, fingerprintLens(lens)].join('\n'));
}

export function findingMarker(fp, body) {
  return `<!-- himoa-finding v2 fp=${fp} body=${hash16(body)} -->`;
}

export function securityMarker(body) {
  return `<!-- himoa-finding v2 security body=${hash16(body)} -->`;
}

/** A comment's body with its marker as the last line, and the body hash computed over the text before it. */
export function withFindingMarker(fp, body) {
  const text = normalizeForHash(body);
  return `${text}\n${findingMarker(fp, text)}`;
}

const COMMENT_MARKER = /\n<!-- himoa-finding v2 fp=([0-9a-f]{16}) body=([0-9a-f]{16}) -->\s*$/;

/**
 * Read the marker of a standalone comment. It counts only when the body before
 * it hashes to the value it claims — an edited comment, or one that copied a
 * marker, does not.
 */
export function readCommentMarker(body) {
  const text = String(body ?? '').replace(/\r\n?/g, '\n');
  const match = COMMENT_MARKER.exec(text);
  if (!match) return null;
  const before = text.slice(0, match.index);
  if (hash16(before) !== match[2]) return { fp: match[1], verified: false };
  return { fp: match[1], verified: true };
}

// A finding placed in a review body (no changed line to anchor it to) is a
// delimited block, so its own body hash can be recomputed on read-back.
export const BLOCK_START = '<!-- himoa-block -->';

export function findingBlock(fp, body) {
  const text = normalizeForHash(body);
  return `${BLOCK_START}\n${text}\n${findingMarker(fp, text)}`;
}

const BLOCK = /<!-- himoa-block -->\n([\s\S]*?)\n<!-- himoa-finding v2 fp=([0-9a-f]{16}) body=([0-9a-f]{16}) -->/g;

export function readBlockMarkers(reviewBody) {
  const text = String(reviewBody ?? '').replace(/\r\n?/g, '\n');
  const found = [];
  for (const match of text.matchAll(BLOCK)) {
    found.push({ fp: match[2], verified: hash16(match[1]) === match[3] });
  }
  return found;
}

// One summary marker per published review: which head it describes and which
// run wrote it. The run id is what a read-back after an uncertain write looks
// for (hosted-review §11), and the head is what stops a re-run repeating itself.
export function reviewMarker({ head, runId, runAttempt }) {
  return `<!-- himoa-review v1 head=${head} run=${runId}.${runAttempt} -->`;
}

const REVIEW_MARKER = /<!-- himoa-review v1 head=([0-9a-f]{40,64}) run=(\d+)\.(\d+) -->/;

export function readReviewMarker(reviewBody) {
  const match = REVIEW_MARKER.exec(String(reviewBody ?? ''));
  return match ? { head: match[1], runId: match[2], runAttempt: match[3] } : null;
}

// The one way a publication leaves the review job: written owner-only, hashed,
// and announced through step outputs. Both preparation (a pull request it
// stopped as incomplete) and the review step use it, so a review that ran short
// or could not run on this pull request reaches it as incomplete — never as
// silence, which would read as a clean result. A runner failure (an image, a
// checksum, the gateway) fails the job instead: red, and visible.

import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setOutput } from './actions.mjs';
import { assertSha } from './git.mjs';
import { PublishRefused } from './publish-core.mjs';

export const artifactName = (binding) => `himoa-publication-${binding.runId}-${binding.runAttempt}`;

export function emitPublication(publication, outDir) {
  mkdirSync(outDir, { recursive: true, mode: 0o700 });
  const text = `${JSON.stringify(publication)}\n`;
  const publicationPath = join(outDir, 'publication.json');
  writeFileSync(publicationPath, text, { mode: 0o600 });
  const digest = createHash('sha256').update(text).digest('hex');
  const { binding, result } = publication;
  setOutput('publication-path', publicationPath);
  // The publish job's binding: written by trusted code, carried as a job
  // output, never inside the artifact it vouches for.
  setOutput('handoff', JSON.stringify({
    pr: binding.pr,
    head: binding.head,
    base: binding.targetCommit,
    mergeBase: binding.mergeBase,
    digest,
    artifact: artifactName(binding),
  }));
  setOutput('artifact-name', artifactName(binding));
  setOutput('status', result.complete ? 'completed' : 'incomplete');
  setOutput('tier', result.tier ?? '');
  setOutput('confirmed-findings', String(result.counts.confirmed));
  setOutput('blocking-findings', String(result.counts.blocking));
  setOutput('human-review-required', String(result.humanReviewRequired));
  return { publicationPath, digest };
}

// ---- the publish job's side ------------------------------------------------

const MAX_PUBLICATION_BYTES = 2 * 1024 * 1024;

/** The review job's handoff output, parsed and checked for shape. */
export function readHandoff(raw) {
  let handoff;
  try { handoff = JSON.parse(raw); } catch { throw new Error('the handoff input is not the JSON the review stage writes'); }
  const pr = Number(handoff?.pr);
  if (!Number.isInteger(pr) || pr < 1) throw new Error('the handoff names no pull request');
  if (!/^[0-9a-f]{64}$/.test(String(handoff?.digest))) throw new Error('the handoff carries no publication digest');
  if (!/^himoa-publication-\d+-\d+$/.test(String(handoff?.artifact))) throw new Error('the handoff names an unexpected artifact');
  return {
    pr,
    head: assertSha(handoff.head, 'handoff head'),
    targetCommit: assertSha(handoff.base, 'handoff target commit'),
    mergeBase: assertSha(handoff.mergeBase, 'handoff merge base'),
    digest: handoff.digest,
    artifact: handoff.artifact,
  };
}

/** Read the downloaded publication: a regular file, bounded, and exactly the bytes the review job hashed. */
export function readPublication(path, digest) {
  const stats = lstatSync(path);
  if (!stats.isFile()) throw new PublishRefused('rejected-artifact', 'the publication is not a regular file');
  if (stats.size > MAX_PUBLICATION_BYTES) throw new PublishRefused('rejected-artifact', `the publication is ${stats.size} bytes, above the ${MAX_PUBLICATION_BYTES}-byte limit`);
  const bytes = readFileSync(path);
  const actual = createHash('sha256').update(bytes).digest('hex');
  if (actual !== digest) throw new PublishRefused('rejected-artifact', 'the publication does not match the digest the review job recorded; it was not used');
  try { return JSON.parse(bytes.toString('utf8')); } catch { throw new PublishRefused('rejected-artifact', 'the publication is not JSON'); }
}


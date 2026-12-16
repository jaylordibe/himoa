// The prepared manifest: the contract between trusted preparation and the
// review session (hosted-review §13). Its shape is the Core schema; this adds
// what a schema cannot say — that it names exactly the pull request and commits
// this run resolved, that its paths are the container's fixed layout, and that
// the files it points at are where it says, of the right kind and size. A
// manifest that fails is never reviewed. No field in it authorises anything:
// the container, tools and mounts are fixed in code, never read from here.

import { lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validatePreparedManifestShape } from './schema.mjs';
import { CONTAINER_INPUT, CONTAINER_INPUT_DIR } from './layout.mjs';
import { isSafeRepoPath } from './text.mjs';

export const MAX_MANIFEST_BYTES = 64 * 1024;
const MAX_CHANGED_PATHS = 20_000;
const MAX_PREVIOUS = 200;

export class ManifestError extends Error {}

/**
 * @param {object} manifest
 * @param {object} expected  { repository, pr, head, targetCommit, mergeBase } from trusted context
 * @param {string} [inputDir] the host directory mounted at the container's input path; when given, the files are checked too
 */
export function validateManifest(manifest, expected, inputDir) {
  const shape = validatePreparedManifestShape(manifest);
  if (!shape.ok) throw new ManifestError(`the prepared manifest does not match its schema: ${shape.errors.join('; ')}`);
  const mismatches = [];
  if (manifest.project !== expected.repository.toLowerCase()) mismatches.push('project');
  if (manifest.number !== expected.pr) mismatches.push('number');
  for (const key of ['head', 'targetCommit', 'mergeBase']) if (manifest[key] !== expected[key]) mismatches.push(key);
  for (const [key, path] of Object.entries(CONTAINER_INPUT)) if (manifest[key] !== path) mismatches.push(`${key} path`);
  if (mismatches.length) throw new ManifestError(`the prepared manifest does not describe this run's target (${mismatches.join(', ')})`);
  if (inputDir) checkFiles(inputDir);
  return manifest;
}

const onHost = (inputDir, containerPath) => join(inputDir, containerPath.slice(CONTAINER_INPUT_DIR.length + 1));

function kind(path) {
  try { const s = lstatSync(path); return s.isSymbolicLink() ? 'link' : s.isDirectory() ? 'dir' : s.isFile() ? 'file' : 'other'; } catch { return 'missing'; }
}

function parseJson(path, what) {
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { throw new ManifestError(`the prepared ${what} is not JSON`); }
}

function checkFiles(inputDir) {
  const want = { tree: 'dir', declarations: 'dir', diff: 'file', changedPaths: 'file', previousFindings: 'file' };
  for (const [key, type] of Object.entries(want)) {
    const got = kind(onHost(inputDir, CONTAINER_INPUT[key]));
    if (got !== type) throw new ManifestError(`the prepared ${key} is ${got === 'missing' ? 'missing' : `a ${got}, not a ${type}`}`);
  }
  const changed = parseJson(onHost(inputDir, CONTAINER_INPUT.changedPaths), 'changed-path list');
  if (!Array.isArray(changed) || changed.length > MAX_CHANGED_PATHS || !changed.every((p) => typeof p === 'string' && isSafeRepoPath(p))) {
    throw new ManifestError('the prepared changed-path list is not a bounded list of repository paths');
  }
  const previous = parseJson(onHost(inputDir, CONTAINER_INPUT.previousFindings), 'earlier-findings list');
  if (!Array.isArray(previous) || previous.length > MAX_PREVIOUS || !previous.every((p) => /^[0-9a-f]{16}$/.test(String(p?.fingerprint)))) {
    throw new ManifestError('the prepared earlier-findings list is not a bounded list of fingerprints');
  }
}

/** Read the manifest from disk: a regular file, bounded, then validated. */
export function readManifest(inputDir, expected) {
  const path = join(inputDir, 'manifest.json');
  if (kind(path) !== 'file') throw new ManifestError('the prepared manifest is missing or not a regular file');
  if (lstatSync(path).size > MAX_MANIFEST_BYTES) throw new ManifestError('the prepared manifest is larger than any valid one');
  let manifest;
  try { manifest = JSON.parse(readFileSync(path, 'utf8')); } catch { throw new ManifestError('the prepared manifest is not JSON'); }
  return validateManifest(manifest, expected, inputDir);
}

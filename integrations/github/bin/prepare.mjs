#!/usr/bin/env node
// Trusted preparation — the review job's first step, before any model runs.
//
// It does what standards/hosted-review.md §2–§4 ask of a conducting session,
// in deterministic code: resolve the pull request from trusted context, read
// the target tuple from GitHub, fetch exactly the head and merge-base commits,
// write a plain head tree (no .git, no symbolic links), the merge-base diff,
// the changed-path list and the merge-base declaration files, collect earlier
// published findings, and write the manifest §13 names. It decides whether the
// review runs at all: skipped, superseded and too-large are results here, never
// a silent clean pass.
//
// It holds the review job's read token. Nothing it writes for the model
// contains that token, and the model never runs in this process.

import { mkdirSync, mkdtempSync, writeFileSync, chmodSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { GitHubApi, repoPath } from '../lib/github-api.mjs';
import { git, fetchAuth, assertSha } from '../lib/git.mjs';
import { resolveTarget, TargetError } from '../lib/target.mjs';
import { setOutput, appendSummary, warning, requireEnv, intInput, boolInput } from '../lib/actions.mjs';
import { readCommentMarker, readBlockMarkers, readReviewMarker } from '../lib/markers.mjs';
import { CONTAINER_INPUT } from '../lib/layout.mjs';
import { emitPublication } from '../lib/handoff.mjs';
import { validateManifest, ManifestError } from '../lib/manifest.mjs';
import { incompletePublication } from '../lib/build-publication.mjs';

// The merge base's declaration and agent-instruction files (hosted-review §4:
// "read at the merge base, not the head"). Fixed names, never author text.
const DECLARATION_FILES = ['AGENTS.md', 'CLAUDE.md', '.claude/CLAUDE.md'];
const MAX_DECLARATION_BYTES = 512 * 1024;

function finish(status, reason, extra = {}) {
  setOutput('status', status);
  setOutput('reason', reason);
  for (const [key, value] of Object.entries(extra)) setOutput(key, value);
  const label = { ready: 'Ready', skipped: 'Skipped', superseded: 'Superseded', incomplete: 'Incomplete', failed: 'Failed' }[status];
  appendSummary(`### Himoa review — preparation: ${label}\n\n${reason}\n`);
  if (status !== 'ready') warning(`Himoa review ${status}: ${reason}`);
  // A configuration or target failure fails the job, so it is never mistaken
  // for a review that ran and found nothing.
  if (status === 'failed') process.exitCode = 1;
}

async function main() {
  const token = requireEnv('HIMOA_GITHUB_TOKEN');
  const apiUrl = requireEnv('GITHUB_API_URL');
  const serverUrl = requireEnv('GITHUB_SERVER_URL');
  const runnerTemp = requireEnv('RUNNER_TEMP');
  const reviewDrafts = boolInput('HIMOA_REVIEW_DRAFTS', false);
  const maxChangedFiles = intInput('HIMOA_MAX_CHANGED_FILES', 300, { min: 1, max: 3000 });
  const maxDiffBytes = intInput('HIMOA_MAX_DIFF_KIB', 1024, { min: 16, max: 16384 }) * 1024;
  const hasProviderKey = boolInput('HIMOA_HAS_PROVIDER_KEY', false);

  let target;
  try {
    target = resolveTarget();
  } catch (error) {
    if (error instanceof TargetError) return finish('failed', error.message);
    throw error;
  }

  const api = new GitHubApi({ token, apiUrl });
  const base = repoPath(target.repository);
  const { data: pr } = await api.get(`${base}/pulls/${target.number}`);

  // The pull request must belong to this repository. A manual run cannot be
  // pointed at another repository's request, and nothing here ever builds a
  // path from anything but the runner's own GITHUB_REPOSITORY.
  if (String(pr?.base?.repo?.full_name ?? '').toLowerCase() !== target.repository.toLowerCase() || pr.number !== target.number) {
    return finish('failed', `pull request #${target.number} does not belong to ${target.repository}`);
  }

  const head = assertSha(pr.head?.sha, 'head commit');
  const baseSha = assertSha(pr.base?.sha, 'target branch commit');
  const fork = String(pr.head?.repo?.full_name ?? '').toLowerCase() !== target.repository.toLowerCase();
  const common = { pr: String(target.number), head, base: baseSha };

  if (pr.state !== 'open') return finish('skipped', `pull request #${target.number} is ${pr.merged_at ? 'merged' : 'closed'}; nothing to review.`, common);
  if (pr.draft && !reviewDrafts && !target.manual) {
    return finish('skipped', `pull request #${target.number} is a draft; it is reviewed when marked ready for review (or set review-drafts: true).`, common);
  }
  if (target.eventHead && target.eventHead !== head) {
    return finish('superseded', `the pull request moved from ${target.eventHead.slice(0, 12)} to ${head.slice(0, 12)} after this run was triggered; the run for the new head reviews it.`, common);
  }
  if (!hasProviderKey) {
    // GitHub withholds secrets from fork and Dependabot pull_request runs. That
    // is a skip with a stated path forward — never a clean review.
    const why = fork || /\[bot\]$/.test(String(pr.user?.login ?? ''))
      ? 'this run has no inference credential: GitHub does not pass secrets to pull_request runs from forks or Dependabot. A maintainer can run a manual review (workflow_dispatch with pr-number) — see docs/github-review.md#forks-and-dependabot.'
      : 'no inference credential was provided (the anthropic_api_key secret is empty or not passed to the workflow).';
    return finish(fork || /\[bot\]$/.test(String(pr.user?.login ?? '')) ? 'skipped' : 'failed', why, common);
  }
  // The merge base is GitHub's answer for this exact pair, read before any
  // fetch, so the commits fetched are exactly the ones the tuple names.
  const { data: compare } = await api.get(`${base}/compare/${baseSha}...${head}`);
  const mergeBase = assertSha(compare?.merge_base_commit?.sha, 'merge base');
  const targetCommitsSinceMergeBase = Number.isInteger(compare?.behind_by) ? compare.behind_by : null;

  // A pull request preparation will not review is still reported on it, as
  // incomplete (hosted-review §13): silence would read as a clean review.
  const notReviewed = (reason, workRoot) => {
    const binding = {
      repository: target.repository, pr: target.number, head, targetCommit: baseSha, mergeBase,
      himoaRef: requireEnv('HIMOA_REF'), runId: requireEnv('GITHUB_RUN_ID'), runAttempt: requireEnv('GITHUB_RUN_ATTEMPT'),
    };
    const outRoot = workRoot ?? mkdtempSync(join(runnerTemp, 'himoa-review-'));
    emitPublication(incompletePublication({ binding, reasons: [reason], targetCommitsSinceMergeBase }), join(outRoot, 'out'));
    return finish('incomplete', reason, { ...common, 'merge-base': mergeBase });
  };

  if (pr.changed_files > maxChangedFiles) {
    return notReviewed(`the pull request changes ${pr.changed_files} files, above max-changed-files (${maxChangedFiles}); it was not reviewed. Raise the limit or review it locally.`);
  }

  // The run's own directory, owner-only (hosted-review §4 location rule).
  const workRoot = mkdtempSync(join(runnerTemp, 'himoa-review-'));
  chmodSync(workRoot, 0o700);
  const gitDir = join(workRoot, 'git');
  const inputDir = join(workRoot, 'input');
  const treeDir = join(inputDir, 'tree');
  const declarationsDir = join(inputDir, 'declarations');
  mkdirSync(treeDir, { recursive: true });
  mkdirSync(declarationsDir, { recursive: true });

  git(['init', '--quiet', '--bare'], { gitDir });
  const remote = `${new URL(serverUrl).origin}/${target.repository}.git`;
  // Two commits, by hash, shallow, no tags. Fetching by hash works for a fork's
  // head too, because the target repository holds it under its pull request ref.
  git(['fetch', '--quiet', '--no-tags', '--depth=1', '--no-recurse-submodules', remote, head, mergeBase], {
    gitDir,
    auth: fetchAuth(serverUrl, token),
  });
  const fetchedHead = git(['rev-parse', '--verify', `${head}^{commit}`], { gitDir }).toString().trim();
  if (fetchedHead !== head) return finish('failed', 'the fetched head does not match the head GitHub reported', common);

  // A plain tree at the head: checkout with symbolic links written as text
  // files, into a directory with no version-control metadata in it.
  git(['--work-tree', treeDir, 'checkout', '--quiet', '--force', head, '--', '.'], { gitDir, ceiling: workRoot });
  const diff = git(['diff', '--no-ext-diff', '--no-textconv', '--no-color', '--no-renames', mergeBase, head], { gitDir });
  if (diff.length > maxDiffBytes) {
    rmSync(inputDir, { recursive: true, force: true });
    rmSync(gitDir, { recursive: true, force: true });
    return notReviewed(`the diff is ${Math.ceil(diff.length / 1024)} KiB, above max-diff-kib (${maxDiffBytes / 1024}); it was not reviewed. Raise the limit or review it locally.`, workRoot);
  }
  writeFileSync(join(inputDir, 'diff.patch'), diff);
  const changed = git(['diff', '-z', '--name-only', '--no-renames', mergeBase, head, '--'], { gitDir })
    .toString('utf8').split('\0').filter(Boolean);
  writeFileSync(join(inputDir, 'changed-paths.json'), `${JSON.stringify(changed, null, 2)}\n`);

  let declarationsRead = 0;
  for (const name of DECLARATION_FILES) {
    let blob;
    try {
      blob = git(['cat-file', 'blob', `${mergeBase}:${name}`], { gitDir });
    } catch {
      continue; // absent at the merge base
    }
    if (blob.length > MAX_DECLARATION_BYTES) continue;
    const dest = join(declarationsDir, name);
    mkdirSync(join(dest, '..'), { recursive: true });
    writeFileSync(dest, blob);
    declarationsRead += 1;
  }

  // Earlier published findings, for re-checking (hosted-review §9, §13). Only
  // markers whose body hash verifies are carried; the author is recorded so the
  // publisher can keep to its own identity's comments.
  const previous = [];
  const [reviewComments, reviews] = await Promise.all([
    api.paginate(`${base}/pulls/${target.number}/comments`),
    api.paginate(`${base}/pulls/${target.number}/reviews`),
  ]);
  for (const comment of reviewComments) {
    const marker = readCommentMarker(comment.body);
    if (marker?.verified) {
      previous.push({ fingerprint: marker.fp, author: comment.user?.login ?? '', path: comment.path ?? '', line: comment.line ?? comment.original_line ?? null });
    }
  }
  for (const review of reviews) {
    if (!readReviewMarker(review.body)) continue;
    for (const marker of readBlockMarkers(review.body)) {
      if (marker.verified) previous.push({ fingerprint: marker.fp, author: review.user?.login ?? '', path: '', line: null });
    }
  }
  const seen = new Set();
  const previousFindings = previous.filter((p) => !seen.has(p.fingerprint) && seen.add(p.fingerprint)).slice(0, 200);
  writeFileSync(join(inputDir, 'previous-findings.json'), `${JSON.stringify(previousFindings, null, 2)}\n`);

  const host = new URL(serverUrl).host;
  const manifest = {
    schema: 'himoa-prepared/1',
    host,
    project: target.repository.toLowerCase(),
    sourceProject: fork ? String(pr.head?.repo?.full_name ?? '(deleted fork)').toLowerCase() : target.repository.toLowerCase(),
    number: target.number,
    head,
    targetCommit: baseSha,
    mergeBase,
    targetCommitsSinceMergeBase,
    tree: CONTAINER_INPUT.tree,
    diff: CONTAINER_INPUT.diff,
    changedPaths: CONTAINER_INPUT.changedPaths,
    declarations: CONTAINER_INPUT.declarations,
    declarationFilesRead: declarationsRead,
    previousFindings: CONTAINER_INPUT.previousFindings,
    requirement: null,
    planConformance: 'N/A — there is no approved plan for a pull request reviewed by a runner',
    history: 'not available — the head tree carries no version-control metadata, and lenses have no shell',
    restrictions: [
      'enforced (container: read-only root filesystem, read-only inputs, no Linux capabilities, unprivileged user, only the inference credential in its environment)',
      'enforced (Claude Code --restricted and --tools: Read, Glob, Grep, Agent and Skill only; file tools confined to the input and Himoa directories)',
      'enforced (no GitHub token, no git, no shell, no web tools inside the review container)',
      'instruction-only (the session does not try to bypass these restrictions)',
    ],
    provenance: { runner: 'himoa-github', runnerRef: requireEnv('HIMOA_REF'), run: `${requireEnv('GITHUB_RUN_ID')}.${requireEnv('GITHUB_RUN_ATTEMPT')}` },
  };
  // Validated before it is written: preparation never hands the session a
  // manifest the review step would refuse.
  try {
    validateManifest(manifest, { repository: target.repository, pr: target.number, head, targetCommit: baseSha, mergeBase }, inputDir);
  } catch (error) {
    if (!(error instanceof ManifestError)) throw error;
    // Content the pull request controls (a path name) can fail it: the pull
    // request is told it was not reviewed, never left silent.
    rmSync(inputDir, { recursive: true, force: true });
    rmSync(gitDir, { recursive: true, force: true });
    return notReviewed(`it could not be prepared for review safely (${error.message}); it was not reviewed. Review it locally.`, workRoot);
  }
  writeFileSync(join(inputDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

  // Inputs are read-only from here on, for every process, not only the model.
  makeReadOnly(inputDir);
  rmSync(gitDir, { recursive: true, force: true });

  finish('ready', `Reviewing pull request #${target.number} at ${head.slice(0, 12)} against merge base ${mergeBase.slice(0, 12)} (${changed.length} changed paths${fork ? ', from a fork' : ''}).`, {
    ...common,
    'merge-base': mergeBase,
    'target-commits-since-merge-base': targetCommitsSinceMergeBase ?? '',
    'work-dir': workRoot,
    'input-dir': inputDir,
    fork: String(fork),
  });
}

function makeReadOnly(path) {
  const stats = statSync(path);
  if (stats.isDirectory()) {
    for (const entry of readdirSync(path)) makeReadOnly(join(path, entry));
    chmodSync(path, 0o555);
  } else {
    chmodSync(path, 0o444);
  }
}

main().catch((error) => {
  // An unexpected error is a failed review, stated without dumping data that
  // could carry repository content into a public log.
  finish('failed', `preparation failed: ${String(error?.message ?? error).slice(0, 300)}`);
  process.exitCode = 1;
});

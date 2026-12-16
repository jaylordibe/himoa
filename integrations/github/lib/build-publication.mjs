// Turn the session's structured result into the publication handoff.
//
// Runs in the review job, after the review container has exited, as trusted
// code. The result is model output and is treated as untrusted: it is
// validated against Core's schema, every path is resolved inside the head tree
// and checked, and anything with a security impact or a credential-shaped
// string leaves here as a count only. What remains is no more sensitive than
// what the publisher is allowed to put on the pull request.

import { readFileSync, lstatSync, realpathSync } from 'node:fs';
import { join, sep } from 'node:path';
import { validateReviewResult } from './schema.mjs';
import { CONTAINER_INPUT } from './layout.mjs';
import { evidenceReasons } from './session-evidence.mjs';
import { tierFloor } from './tier-floor.mjs';
import { TIER_RANK } from './declared-risk.mjs';
import { findingFingerprint } from './markers.mjs';
import { isSafeRepoPath, looksLikeCredential, touchesSecurity } from './text.mjs';

const TREE_PREFIX = `${CONTAINER_INPUT.tree}/`;

const FIELDS = ['title', 'trigger', 'impact', 'fix', 'regressionTest'];
const MAX_FILE_BYTES = 8 * 1024 * 1024;

/** Lines of a repository-relative path in the head tree, or null if it is not a regular file inside it. */
export function readTreeLines(treeDir, path) {
  if (!isSafeRepoPath(path)) return null;
  const root = realpathSync(treeDir);
  const full = join(root, path);
  let stats;
  try { stats = lstatSync(full); } catch { return null; }
  if (!stats.isFile() || stats.size > MAX_FILE_BYTES) return null;
  const real = realpathSync(full);
  if (!real.startsWith(root + sep)) return null;
  const lines = readFileSync(real, 'utf8').replace(/\r\n?/g, '\n').split('\n');
  // A final newline ends the last line; it does not start one more. Without
  // this a citation one past the end passes, and a reason misstates the length.
  if (lines.at(-1) === '') lines.pop();
  return lines;
}

// Why a confirmed finding could not be placed, as fixed text. The cited path
// is model output and is never echoed: a path that resolves nowhere is
// arbitrary text a hostile pull request could steer onto the review. The
// category and the integers the schema already validated are enough to tell
// which citation form a session used. Kept short: every reason is cut at 300
// characters, and all three can appear in one.
const LOCATE_FAILURES = {
  unsafe: 'cited a path not in repository-relative form',
  missing: 'cited a path that is not a file in the head tree',
  range: 'cited lines outside the file',
};

/** The same file under each citation form a session is known to produce, most literal first. */
function candidatePaths(path) {
  // A lens reads the tree at its container path and may cite it that way.
  if (path.startsWith(TREE_PREFIX)) path = path.slice(TREE_PREFIX.length);
  // `./src/a.js` names the same file as `src/a.js`.
  while (path.startsWith('./')) path = path.slice(2);
  // The session also reads the prepared diff, whose headers are `a/<path>`
  // and `b/<path>`. Stripped only as a fallback, so a repository whose own
  // top-level directory is `a` or `b` keeps its literal path.
  const diffSide = /^[ab]\/(.+)$/.exec(path);
  return diffSide ? [path, diffSide[1]] : [path];
}

/**
 * Resolve a finding's citation inside the head tree: { path, lines } on
 * success, { failure } naming a LOCATE_FAILURES key otherwise.
 */
export function locateFinding(treeDir, finding) {
  const candidates = candidatePaths(finding.path);
  if (!candidates.some(isSafeRepoPath)) return { failure: 'unsafe' };
  for (const path of candidates) {
    const lines = readTreeLines(treeDir, path);
    if (!lines) continue;
    if (finding.endLine < finding.startLine || finding.endLine > lines.length) return { failure: 'range', startLine: finding.startLine, endLine: finding.endLine, fileLines: lines.length };
    return { path, lines };
  }
  return { failure: 'missing' };
}

function locateFailureText(failures) {
  const parts = [];
  for (const key of Object.keys(LOCATE_FAILURES)) {
    const matching = failures.filter((entry) => entry.failure === key);
    if (matching.length === 0) continue;
    let text = `${matching.length} ${LOCATE_FAILURES[key]}`;
    if (key === 'range') text += ` (${matching.slice(0, 3).map((entry) => `lines ${entry.startLine}-${entry.endLine} of ${entry.fileLines}`).join('; ')})`;
    parts.push(text);
  }
  return parts.join('; ');
}

/** An incomplete handoff for a run that produced no valid result at all. */
export function incompletePublication({ binding, reasons, targetCommitsSinceMergeBase }) {
  return {
    schema: 'himoa-publication/1',
    binding,
    result: {
      complete: false,
      incompleteReasons: reasons.slice(0, 20).map((r) => String(r).slice(0, 300)),
      tier: null,
      humanReviewRequired: false,
      lenses: [],
      targetCommitsSinceMergeBase,
      counts: { confirmed: 0, publishable: 0, security: 0, notes: 0, rejected: 0, unresolved: 0, withheldCredentialShaped: 0, invalid: 0, blocking: 0 },
    },
    findings: [],
    previous: [],
  };
}

/**
 * @param {object} args
 * @param {unknown} args.result  the session's structured output
 * @param {object} args.binding  repository, pr, head, targetCommit, mergeBase, himoaRef, runId, runAttempt
 * @param {string} args.project  the target project path, lower-cased (fingerprint input)
 * @param {string} args.treeDir  the head tree on the runner
 * @param {Array<{fingerprint:string}>} args.previousFindings  what preparation found already published
 * @param {string[]} args.runReasons  reasons the run itself was cut short (time, turns, budget)
 */
export function buildPublication({ result, binding, project, treeDir, previousFindings, launches, declared = { tier: null, paths: [] }, runReasons = [], targetCommitsSinceMergeBase = null }) {
  const check = validateReviewResult(result);
  if (!check.ok) {
    return incompletePublication({
      binding,
      targetCommitsSinceMergeBase,
      reasons: [...runReasons, `the review session's result did not match the result schema (${check.errors.length} problem(s)); nothing from it was published`],
    });
  }
  if (result.head !== binding.head) {
    return incompletePublication({
      binding,
      targetCommitsSinceMergeBase,
      reasons: [...runReasons, 'the review session reported a different head commit than the one prepared; nothing from it was published'],
    });
  }

  const counts = { confirmed: result.findings.length, publishable: 0, security: 0, notes: 0, rejected: result.rejectedCount, unresolved: result.unresolvedCount, withheldCredentialShaped: 0, invalid: 0, blocking: 0 };
  const findings = [];
  const seen = new Set();
  const locateFailures = [];

  for (let finding of result.findings) {
    if (finding.severity === 'Critical' || finding.severity === 'High') counts.blocking += 1;
    if (finding.severity === 'Note') { counts.notes += 1; continue; }
    const texts = FIELDS.map((field) => finding[field]);
    if (finding.security || finding.lens === 'security' || touchesSecurity(...texts, finding.path)) { counts.security += 1; continue; }
    if (texts.some(looksLikeCredential) || looksLikeCredential(finding.path)) { counts.withheldCredentialShaped += 1; continue; }

    const located = locateFinding(treeDir, finding);
    if (located.failure) { counts.invalid += 1; locateFailures.push(located); continue; }
    const { lines } = located;
    finding = { ...finding, path: located.path };

    const fp = findingFingerprint({
      project,
      path: finding.path,
      citedText: lines.slice(finding.startLine - 1, finding.endLine).join('\n'),
      lens: finding.lens,
    });
    if (seen.has(fp)) continue; // the same finding twice in one result
    seen.add(fp);
    findings.push({
      fp,
      severity: finding.severity,
      confidence: finding.confidence,
      lens: finding.lens,
      path: finding.path,
      startLine: finding.startLine,
      endLine: finding.endLine,
      title: finding.title,
      trigger: finding.trigger,
      impact: finding.impact,
      fix: finding.fix,
      regressionTest: finding.regressionTest,
    });
  }
  counts.publishable = findings.length;

  // "Resolved" is published only with the evidence that resolves it
  // (hosted-review §9), and that evidence passes the same screens as a finding;
  // one that cannot is reported as unknown rather than resolved.
  const known = new Set(previousFindings.map((p) => p.fingerprint));
  const previous = result.previousFindings
    .filter((p) => known.has(p.fingerprint))
    .map((p) => {
      const evidence = String(p.evidence ?? '').trim();
      if (p.status !== 'resolved') return { fp: p.fingerprint, status: p.status };
      if (!evidence || touchesSecurity(evidence) || looksLikeCredential(evidence)) return { fp: p.fingerprint, status: 'unknown' };
      return { fp: p.fingerprint, status: 'resolved', evidence: evidence.slice(0, 500) };
    });

  // A reason the session wrote is model text. One that touches a trust
  // boundary is held back rather than published, the same rule as a finding.
  const reasons = [...runReasons];
  let heldBack = 0;
  for (const reason of result.incompleteReasons) {
    if (touchesSecurity(reason) || looksLikeCredential(reason)) heldBack += 1;
    else reasons.push(reason);
  }
  if (heldBack > 0) reasons.push(`${heldBack} reason(s) held back because they describe a security-relevant area`);
  // Completeness is checked here, deterministically, against the result's own
  // data — never taken on the session's word alone (hosted-review §13).
  const checks = [];
  if (result.incompleteReasons.length > 0 && result.complete) checks.push('the review session reported complete while giving reasons it was not');
  if (['High', 'Critical'].includes(result.tier) && result.findings.some((f) => ['High', 'Critical'].includes(f.severity) && f.refutation !== 'survived')) {
    checks.push(`a Critical or High finding at ${result.tier} tier did not go through refutation`);
  }
  // The session's own record of its subagents, not its word (session-evidence.mjs).
  // The tier the panel is checked against: the session's, or the floor the
  // repository's declarations impose, whichever is higher (declared-risk.mjs).
  const below = declared.tier && TIER_RANK[result.tier] < TIER_RANK[declared.tier];
  if (below) checks.push(`the repository declares ${declared.paths.length} changed path(s) high-risk (${declared.paths.slice(0, 3).join(', ')}), and the review classified the change ${result.tier}`);
  const checkedTier = below ? declared.tier : result.tier;
  const floor = tierFloor();
  // `ran: false` is a gap when the lens was launched, is the conductor, or is
  // one the tier requires. A session may also list lenses it never selected as
  // not run — the first live Low-tier review listed all seven — and a lens
  // nobody launched and nothing requires was not missed. Launched is read from
  // the session's own record, not its word; without that record every
  // `ran: false` still counts.
  const launched = new Set((Array.isArray(launches) ? launches : []).map((launch) => launch.lens).filter(Boolean));
  for (const lens of result.lenses) {
    if (lens.ran) continue;
    const owed = !Array.isArray(launches) || lens.lens === 'conductor' || launched.has(lens.lens) || floor[checkedTier]?.has(lens.lens);
    if (owed) checks.push(`the ${lens.lens} lens returned no report`);
  }
  if (!Array.isArray(launches)) checks.push('the session\'s record of its subagents was not available, so no lens can be shown to have run');
  else checks.push(...evidenceReasons({ result: { ...result, tier: checkedTier }, launches, floor }));
  if (counts.invalid > 0) checks.push(`${counts.invalid} confirmed finding(s) could not be located in the head tree and were not published: ${locateFailureText(locateFailures)}`);
  reasons.push(...checks);
  const complete = result.complete && runReasons.length === 0 && checks.length === 0;
  if (!complete && reasons.length === 0) reasons.push('the review session reported that it did not complete');

  return {
    schema: 'himoa-publication/1',
    binding,
    result: {
      complete,
      incompleteReasons: reasons.slice(0, 20).map((r) => String(r).slice(0, 300)),
      tier: result.tier,
      humanReviewRequired: result.humanReviewRequired || result.tier === 'Critical',
      lenses: [...new Set(result.lenses.filter((l) => l.ran).map((l) => l.lens))],
      targetCommitsSinceMergeBase,
      counts,
    },
    findings,
    previous,
  };
}

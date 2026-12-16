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
  return readFileSync(real, 'utf8').replace(/\r\n?/g, '\n').split('\n');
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

  for (let finding of result.findings) {
    if (finding.severity === 'Critical' || finding.severity === 'High') counts.blocking += 1;
    if (finding.severity === 'Note') { counts.notes += 1; continue; }
    const texts = FIELDS.map((field) => finding[field]);
    if (finding.security || finding.lens === 'security' || touchesSecurity(...texts, finding.path)) { counts.security += 1; continue; }
    if (texts.some(looksLikeCredential) || looksLikeCredential(finding.path)) { counts.withheldCredentialShaped += 1; continue; }

    // A lens reads the tree at its container path and may cite it that way;
    // the repository-relative path is the same file.
    if (finding.path.startsWith(TREE_PREFIX)) finding = { ...finding, path: finding.path.slice(TREE_PREFIX.length) };
    const lines = readTreeLines(treeDir, finding.path);
    if (!lines || finding.endLine < finding.startLine || finding.endLine > lines.length) { counts.invalid += 1; continue; }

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
  for (const lens of result.lenses) if (!lens.ran) checks.push(`the ${lens.lens} lens returned no report`);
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
  if (!Array.isArray(launches)) checks.push('the session\'s record of its subagents was not available, so no lens can be shown to have run');
  else checks.push(...evidenceReasons({ result: { ...result, tier: checkedTier }, launches, floor: tierFloor() }));
  if (counts.invalid > 0) checks.push(`${counts.invalid} confirmed finding(s) could not be located in the head tree (path or line range) and were not published`);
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

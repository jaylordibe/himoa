// The deterministic publisher — "Himoa Bot".
//
// It applies standards/hosted-review.md §7–§11 on the runner's behalf (§13):
// what may be written, the disclosure rule, de-duplication by marker, reading
// the request back before any write, and the write-failure rules. It is
// deliberately unable to do anything else: it writes one COMMENT review to the
// one pull request its trusted inputs name, and nothing in the publication it
// is handed can change that target, the event type, or the API origin.

import { validatePublication } from './schema.mjs';
import { repoPath } from './github-api.mjs';
import { rightSideLines, chooseAnchor } from './diff.mjs';
import {
  withFindingMarker, findingBlock, securityMarker, reviewMarker,
  readCommentMarker, readBlockMarkers, readReviewMarker,
} from './markers.mjs';
import { sanitizeMarkdown, sanitizeInline, isSafeRepoPath, normalizeForHash } from './text.mjs';

const MAX_INLINE_COMMENTS = 50;
const MAX_BODY_CHARS = 60_000;
const READBACK_PAUSE_MS = 5_000;

export class PublishRefused extends Error {
  constructor(outcome, message) { super(message); this.outcome = outcome; }
}

const short = (sha) => sha.slice(0, 12);
const lineRef = (f) => (f.endLine > f.startLine ? `${f.startLine}-${f.endLine}` : `${f.startLine}`);
const renderablePath = (path) => isSafeRepoPath(path) && /^[^`<>\n\r]+$/.test(path);

export function findingText(f, { withLocation }) {
  const lines = [
    `**${f.severity}** · ${f.lens} · confidence ${f.confidence} — ${sanitizeInline(f.title, 240)}`,
    '',
  ];
  if (withLocation) lines.push(`\`${f.path}:${lineRef(f)}\``, '');
  lines.push(
    `**Trigger:** ${sanitizeMarkdown(f.trigger, 2400)}`,
    '',
    `**Impact:** ${sanitizeMarkdown(f.impact, 2400)}`,
    '',
    `**Fix:** ${sanitizeMarkdown(f.fix, 2400)}`,
    '',
    `**Regression test:** ${sanitizeMarkdown(f.regressionTest, 2400)}`,
  );
  return lines.join('\n');
}

export function securityLine(head, count) {
  // Under a runner there is no private channel to a person (hosted-review §13),
  // so the line never claims anyone holds the detail: this run keeps none of it.
  const it = count === 1 ? 'it' : 'them';
  return `**Security:** ${count} security finding${count === 1 ? '' : 's'} at \`${short(head)}\` need${count === 1 ? 's' : ''} the author's attention. Nothing about ${it} is published or kept by this run; a maintainer can see the detail by running \`/himoa:gate-review <this pull request's URL>\` in Claude Code.`;
}

const INCOMPLETE_LINE = '**This review is incomplete, so it is not a clean result.**';
const HUMAN_LINE = '> **Human security review required.** This is a Critical-tier change: automated review is never sufficient here, and this review does not satisfy that requirement.';

function statusLabel(result) {
  if (!result.complete) return 'Incomplete — not a clean result';
  if (result.humanReviewRequired) return 'Completed — human security review required';
  return result.counts.confirmed > 0 ? 'Completed with confirmed findings' : 'Completed — no confirmed findings';
}

/**
 * @param {object} args
 * @param {import('./github-api.mjs').GitHubApi} args.api
 * @param {string} args.repository        GITHUB_REPOSITORY of this run — the only repository ever written to
 * @param {object} args.publication       parsed handoff (untrusted)
 * @param {object} args.expected          { pr, head, targetCommit, mergeBase } from the review job's trusted outputs
 * @param {object} args.run               { himoaRef, runId, runAttempt } of this run
 * @param {string} args.identity          login the token posts as
 * @param {boolean} args.dryRun
 */
export async function publish({ api, repository, publication, expected, run, identity, dryRun = false, sleep = (ms) => new Promise((r) => { setTimeout(r, ms); }) }) {
  // 1. The handoff's shape, then its binding to this exact run and target.
  const shape = validatePublication(publication);
  if (!shape.ok) throw new PublishRefused('rejected-artifact', `the publication does not match its schema: ${shape.errors.join('; ')}`);
  const b = publication.binding;
  const mismatches = [];
  if (b.repository.toLowerCase() !== repository.toLowerCase()) mismatches.push('repository');
  if (b.pr !== expected.pr) mismatches.push('pull request');
  if (b.head !== expected.head) mismatches.push('head');
  if (b.targetCommit !== expected.targetCommit) mismatches.push('target commit');
  if (b.mergeBase !== expected.mergeBase) mismatches.push('merge base');
  if (b.himoaRef !== run.himoaRef) mismatches.push('Himoa release');
  // "Re-run failed jobs" gives the publish job a later attempt over the same
  // review outputs: the same run, an attempt no later than this one. The
  // artifact itself is pinned by the digest in the handoff.
  if (b.runId !== run.runId || !(Number(b.runAttempt) <= Number(run.runAttempt))) mismatches.push('workflow run');
  if (mismatches.length) throw new PublishRefused('rejected-artifact', `the publication is bound to a different ${mismatches.join(', ')} than this run; nothing was published`);

  const base = repoPath(repository);
  const prPath = `${base}/pulls/${expected.pr}`;
  const { result } = publication;

  // 2. The pull request as GitHub has it now.
  const readTarget = async () => {
    const { data: pr } = await api.get(prPath);
    if (String(pr?.base?.repo?.full_name ?? '').toLowerCase() !== repository.toLowerCase()) {
      throw new PublishRefused('rejected-artifact', 'the pull request does not belong to this repository');
    }
    if (pr.state !== 'open') throw new PublishRefused('superseded', `the pull request is ${pr.merged_at ? 'merged' : 'closed'}; nothing was published`);
    if (pr.head?.sha !== expected.head) throw new PublishRefused('superseded', `the pull request moved to ${short(String(pr.head?.sha))} after ${short(expected.head)} was reviewed; nothing was published — the run for the new head reviews it`);
    // hosted-review §10, unnarrowed: a moved target is a different tuple.
    if (pr.base?.sha !== expected.targetCommit) throw new PublishRefused('stale', `the target branch moved to ${short(String(pr.base?.sha))} after the review; nothing was published — re-run the workflow to review against the current target`);
    const behind = result.targetCommitsSinceMergeBase;
    return { targetCommit: pr.base.sha, behind };
  };
  const target = await readTarget();

  // 3. Where comments may anchor: the diff GitHub shows for this head.
  const files = await api.paginate(`${prPath}/files`);
  const commentable = new Map(files.map((f) => [f.filename, rightSideLines(f.patch)]));

  // 4. What this identity has already said here (hosted-review §9). Only its
  // own comments, and only markers whose body still hashes to their claim.
  const [comments, reviews] = await Promise.all([api.paginate(`${prPath}/comments`), api.paginate(`${prPath}/reviews`)]);
  const mine = (item) => String(item?.user?.login ?? '').toLowerCase() === identity.toLowerCase();
  const posted = new Map();
  for (const c of comments.filter(mine)) {
    const m = readCommentMarker(c.body);
    if (m?.verified) posted.set(m.fp, c.html_url ?? null);
  }
  const myReviews = reviews.filter(mine);
  for (const r of myReviews) for (const m of readBlockMarkers(r.body)) if (m.verified) posted.set(m.fp, r.html_url ?? null);
  const runTag = `${run.runId}.${run.runAttempt}`;
  // Mandatory status — incomplete, security findings, human review required —
  // is stated by every run that has it, whatever is already on the pull
  // request. Markers decide only whether an ordinary finding is a duplicate:
  // under the shared workflow identity anyone's workflow can post as this
  // login, so a marker must never be able to silence a required notice. A
  // marker may only cause a post (an earlier incomplete review at this head is
  // followed by the complete result), never prevent one.
  const headReviews = myReviews.filter((r) => readReviewMarker(r.body)?.head === expected.head);
  const secLine = result.counts.security > 0 ? securityLine(expected.head, result.counts.security) : null;
  const secMarker = secLine ? securityMarker(normalizeForHash(secLine)) : null;
  const mandatory = !result.complete || Boolean(secLine) || result.humanReviewRequired;
  // Only the latest review at this head (the API lists them oldest first): a
  // completion is posted once, after the incomplete review it supersedes.
  const supersedesIncomplete = result.complete && String(headReviews.at(-1)?.body ?? '').includes(INCOMPLETE_LINE);

  // 5. Place each new finding.
  const inline = [];
  const inBody = [];
  const notPublished = [];
  let duplicates = 0;
  for (const f of publication.findings) {
    if (!renderablePath(f.path) || f.endLine < f.startLine) { notPublished.push({ fp: f.fp, why: 'its path or line range is not one the publisher can render' }); continue; }
    if (posted.has(f.fp)) { duplicates += 1; continue; }
    const anchor = chooseAnchor(commentable.get(f.path), f.startLine, f.endLine);
    if (anchor && inline.length < MAX_INLINE_COMMENTS) inline.push({ f, anchor });
    else inBody.push(f);
  }

  // Resolved only with its evidence (hosted-review §9); build-publication
  // downgrades one without screened evidence to unknown, and this re-checks.
  const resolved = publication.previous.filter((p) => p.status === 'resolved' && p.evidence && posted.has(p.fp));
  const remaining = publication.previous.filter((p) => p.status === 'remaining' && posted.has(p.fp)).length;
  const hasNew = inline.length + inBody.length > 0;
  const firstForHead = headReviews.length === 0;
  const somethingToSay = hasNew || mandatory || supersedesIncomplete || (firstForHead && (resolved.length > 0 || result.counts.withheldCredentialShaped > 0));
  if (!somethingToSay) {
    return {
      outcome: result.complete && result.counts.confirmed === 0 ? 'no-findings' : 'nothing-new',
      reviewUrl: '',
      published: 0,
      duplicates,
      notPublished,
    };
  }

  // 6. The review.
  const build = (inlineItems, bodyItems) => {
    const parts = [
      '## Himoa review',
      '',
      `**${statusLabel(result)}** · head \`${short(expected.head)}\` · merge base \`${short(expected.mergeBase)}\` · risk tier **${result.tier ?? 'not established'}** · lenses: ${result.lenses.join(', ') || 'none reported'}`,
      '',
      '> Advisory. This automated review neither approves nor blocks the pull request, and it does not replace any human review the repository requires. Inline comments open discussions like any reviewer\'s; a repository that requires conversations resolved before merging will treat them that way.',
    ];
    if (result.humanReviewRequired) parts.push('', HUMAN_LINE);
    if (!result.complete) {
      parts.push('', INCOMPLETE_LINE);
      for (const reason of result.incompleteReasons) parts.push(`- ${sanitizeInline(reason, 300)}`);
    }
    parts.push('', `Confirmed findings: ${result.counts.confirmed} — ${inlineItems.length} inline, ${bodyItems.length} below, ${duplicates} already posted earlier. Rejected and unresolved candidates (${result.counts.rejected} / ${result.counts.unresolved}) are not published.`);
    if (secLine) parts.push('', secLine, secMarker);
    if (result.counts.withheldCredentialShaped > 0) parts.push('', `${result.counts.withheldCredentialShaped} finding(s) were withheld because their text resembled a credential.`);
    if (bodyItems.length) {
      parts.push('', '### Findings not on a changed line', '');
      for (const f of bodyItems) parts.push(findingBlock(f.fp, findingText(f, { withLocation: true })), '');
    }
    if (resolved.length || remaining) {
      parts.push('', `Earlier findings: ${remaining} remaining${resolved.length ? `, ${resolved.length} resolved at this head` : ''}.`);
      for (const p of resolved) parts.push(`- resolved: ${posted.get(p.fp) ?? `finding ${p.fp}`} — ${sanitizeInline(p.evidence ?? '', 300)}`);
    }
    const behind = target.behind === null || target.behind === undefined ? 'an unknown number of' : String(target.behind);
    parts.push('', `This review covers head \`${short(expected.head)}\` against its merge base. It does not establish that the change is compatible with the latest target branch once merged: ${behind} commit(s) on the target since the merge base (target \`${short(target.targetCommit)}\`) were not reviewed, and whether it merges without conflict was not checked.`);
    parts.push('', `<sub>Himoa ${sanitizeInline(run.himoaRef, 80)} · run ${runTag}</sub>`, reviewMarker({ head: expected.head, runId: run.runId, runAttempt: run.runAttempt }));
    return {
      commit_id: expected.head,
      event: 'COMMENT',
      body: parts.join('\n'),
      comments: inlineItems.map(({ f, anchor }) => ({
        path: f.path,
        side: 'RIGHT',
        line: anchor.line,
        ...(anchor.start_line ? { start_line: anchor.start_line, start_side: 'RIGHT' } : {}),
        body: withFindingMarker(f.fp, findingText(f, { withLocation: false })),
      })),
    };
  };

  // Never alter or merge a finding to fit (§8): keep the whole blocks that
  // fit the body limit, and report the rest as not published, with why.
  const fit = (inlineItems, bodyItems) => {
    if (build(inlineItems, bodyItems).body.length <= MAX_BODY_CHARS) return build(inlineItems, bodyItems);
    const keep = [];
    for (const f of bodyItems) {
      if (build(inlineItems, [...keep, f]).body.length > MAX_BODY_CHARS) notPublished.push({ fp: f.fp, why: 'the review body reached GitHub\'s size limit' });
      else keep.push(f);
    }
    return build(inlineItems, keep);
  };
  let review = fit(inline, inBody);

  if (dryRun) return { outcome: 'dry-run', reviewUrl: '', published: 0, wouldPublish: review.comments.length + (review.body.match(/<!-- himoa-block -->/g) ?? []).length, duplicates, notPublished, preview: review };

  // 7. Read the request back immediately before writing (§10).
  // Throws `stale` or `superseded` if anything in the tuple moved.
  await readTarget();

  // 8. One write, and the §11 rules for anything but a clean success.
  // A write is confirmed only by this identity's review with exactly the body
  // this run sent (hosted-review §11's body hash) — a marker alone, which any
  // workflow under the shared identity could copy, never confirms it.
  const readBack = async () => {
    const all = await api.paginate(`${prPath}/reviews`);
    const sent = normalizeForHash(review.body);
    return all.filter(mine).find((r) => normalizeForHash(String(r.body ?? '')) === sent) ?? null;
  };
  const count = (r) => r.comments.length + (r.body.match(/<!-- himoa-block -->/g) ?? []).length;
  const send = (body) => api.write('POST', `${prPath}/reviews`, body);

  let answer = await send(review);
  if (answer.kind === 'rejected' && review.comments.length > 0) {
    // A definite rejection, most often an anchor GitHub will not accept. Sent
    // once more, corrected: every finding in the body, none inline.
    review = fit([], [...inline.map((i) => i.f), ...inBody]);
    answer = await send(review);
  }
  if (answer.kind === 'rate-limited') {
    if (answer.retryAfter !== null && answer.retryAfter !== undefined && answer.retryAfter <= 60) {
      await sleep(answer.retryAfter * 1000);
      const found = await readBack();
      if (found) return { outcome: 'published', reviewUrl: found.html_url ?? '', published: count(review), duplicates, notPublished };
      answer = await send(review);
    }
  }
  if (answer.kind === 'ok') return { outcome: 'published', reviewUrl: answer.data?.html_url ?? '', published: count(review), duplicates, notPublished };
  if (answer.kind === 'uncertain') {
    await sleep(READBACK_PAUSE_MS);
    const found = await readBack();
    if (found) return { outcome: 'published', reviewUrl: found.html_url ?? '', published: count(review), duplicates, notPublished };
    return { outcome: 'unconfirmed', reviewUrl: '', published: 0, duplicates, notPublished, error: `the write did not answer clearly (HTTP ${answer.status}) and the review was not found on read-back; it was not sent again` };
  }
  return { outcome: 'failed', reviewUrl: '', published: 0, duplicates, notPublished, error: `GitHub refused the review (HTTP ${answer.status}): ${String(answer.data?.message ?? '').slice(0, 200)}` };
}

#!/usr/bin/env node
// The publish job's step. It holds the write token and nothing else: no
// inference credential, no repository checkout, no model. Its inputs are the
// downloaded publication (untrusted) and the review job's outputs (trusted —
// written by preparation code, never by the model), which bind it.

import { GitHubApi } from '../lib/github-api.mjs';
import { publish, PublishRefused } from '../lib/publish-core.mjs';
import { readHandoff, readPublication } from '../lib/handoff.mjs';
import { setOutput, appendSummary, warning, requireEnv, boolInput } from '../lib/actions.mjs';

async function resolveIdentity(api, appSlug) {
  if (appSlug) {
    if (!/^[a-z0-9-]{1,40}$/.test(appSlug)) throw new Error('unexpected GitHub App slug');
    return `${appSlug}[bot]`;
  }
  // A personal or fine-grained token can name itself; the workflow token
  // cannot (GET /user is not available to it) and always posts as this login.
  try {
    const { data } = await api.get('/user');
    if (data?.login) return String(data.login);
  } catch { /* the workflow token */ }
  return 'github-actions[bot]';
}

async function main() {
  const handoff = readHandoff(requireEnv('HIMOA_HANDOFF'));
  const dryRun = boolInput('HIMOA_DRY_RUN', false);
  const api = new GitHubApi({ token: requireEnv('HIMOA_TOKEN'), apiUrl: requireEnv('GITHUB_API_URL') });
  const identity = await resolveIdentity(api, (process.env.HIMOA_APP_SLUG ?? '').trim());

  let outcome;
  try {
    const publication = readPublication(requireEnv('HIMOA_PUBLICATION_PATH'), handoff.digest);
    outcome = await publish({
      api,
      repository: requireEnv('GITHUB_REPOSITORY'),
      publication,
      expected: { pr: handoff.pr, head: handoff.head, targetCommit: handoff.targetCommit, mergeBase: handoff.mergeBase },
      run: { himoaRef: requireEnv('HIMOA_REF'), runId: requireEnv('GITHUB_RUN_ID'), runAttempt: requireEnv('GITHUB_RUN_ATTEMPT') },
      identity,
      dryRun,
    });
  } catch (error) {
    if (!(error instanceof PublishRefused)) throw error;
    outcome = { outcome: error.outcome, reviewUrl: '', published: 0, notPublished: [], error: error.message };
  }

  setOutput('outcome', outcome.outcome);
  setOutput('review-url', outcome.reviewUrl ?? '');
  setOutput('published', String(outcome.published ?? 0));
  const lines = [
    `### Himoa publish — ${outcome.outcome}`,
    '',
    `Posting as \`${identity}\`${dryRun ? ' (dry run: nothing was written)' : ''}.`,
    outcome.reviewUrl ? `Review: ${outcome.reviewUrl}` : '',
    outcome.wouldPublish !== undefined ? `Would publish ${outcome.wouldPublish} finding(s).` : '',
    outcome.duplicates ? `${outcome.duplicates} finding(s) already posted earlier were not repeated.` : '',
    ...(outcome.notPublished ?? []).map((n) => `- finding \`${n.fp}\` not published: ${n.why}`),
    outcome.error ? `**${outcome.error}**` : '',
  ].filter(Boolean);
  appendSummary(lines.join('\n'));
  // `stale` fails the job: a target-branch push starts no new run, so a green
  // job would leave the pull request without the review — and without any
  // required notice it carried. `superseded` stays green: a new head has its
  // own run, and a closed pull request needs none.
  if (['failed', 'unconfirmed', 'rejected-artifact', 'stale'].includes(outcome.outcome)) {
    warning(`Himoa publish ${outcome.outcome}: ${outcome.error ?? ''}`);
    process.exitCode = 1;
  } else if (outcome.outcome === 'superseded') {
    warning(`Himoa publish ${outcome.outcome}: ${outcome.error ?? ''}`);
  }
}

main().catch((error) => {
  setOutput('outcome', 'failed');
  appendSummary(`### Himoa publish — FAILED\n\n${String(error?.message ?? error).slice(0, 300)}`);
  process.stdout.write(`::error::Himoa publish failed: ${String(error?.message ?? error).slice(0, 300).replace(/[\r\n%]/g, ' ')}\n`);
  process.exitCode = 1;
});

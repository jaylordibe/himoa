// Which pull request this run may review, decided only from trusted runtime
// context: the event GitHub delivered, the ref the workflow runs from, and an
// explicit input for a manual run. Nothing from the pull request itself — its
// title, body, branch name or files — can name or change the target.

import { readFileSync } from 'node:fs';
import { assertRepository } from './github-api.mjs';

export const SUPPORTED_EVENTS = ['pull_request', 'workflow_dispatch'];

/**
 * @returns {{repository:string, number:number, eventName:string, eventHead:string|null, manual:boolean}}
 */
export function resolveTarget(env = process.env) {
  const repository = assertRepository(env.GITHUB_REPOSITORY);
  const eventName = env.GITHUB_EVENT_NAME;
  const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'));

  if (eventName === 'pull_request') {
    const pr = event.pull_request;
    if (!pr || !Number.isInteger(pr.number)) throw new TargetError('the pull_request event carries no pull request number');
    if ((env.HIMOA_PR_NUMBER ?? '') !== '') {
      throw new TargetError('pr-number is only for a manual (workflow_dispatch) review; a pull_request event names its own pull request');
    }
    return { repository, number: pr.number, eventName, eventHead: String(pr.head?.sha ?? ''), manual: false };
  }

  if (eventName === 'workflow_dispatch') {
    // A manual review spends the provider key on a pull request a maintainer
    // chose, possibly a fork's. Who may dispatch is GitHub's decision (write
    // access); which workflow definition runs is ours to check: only the
    // default branch's, so a branch cannot ship a modified review workflow and
    // dispatch it against someone else's pull request.
    const defaultBranch = event.repository?.default_branch;
    if (!defaultBranch || env.GITHUB_REF !== `refs/heads/${defaultBranch}`) {
      throw new TargetError(`a manual review must run from the default branch (refs/heads/${defaultBranch ?? '?'}), not ${env.GITHUB_REF}`);
    }
    const raw = String(env.HIMOA_PR_NUMBER ?? '').trim();
    if (!/^[1-9]\d{0,9}$/.test(raw)) throw new TargetError('a manual review needs pr-number: the pull request number, digits only');
    return { repository, number: Number(raw), eventName, eventHead: null, manual: true };
  }

  throw new TargetError(`unsupported event "${eventName}"; Himoa reviews pull_request events and manual workflow_dispatch runs only (see docs/github-review.md)`);
}

export class TargetError extends Error {}

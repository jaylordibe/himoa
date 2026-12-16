# Himoa review on GitHub pull requests

Run Himoa's `gate-review` on every pull request: a risk-tiered, multi-lens
review whose confirmed findings are posted as one advisory review. The model
runs in an isolated container with no GitHub credentials. A separate job with no
model holds the only write token.

> **Release candidate.** The 4.3.1 integration has run live on one private
> repository, on a Low-tier pull request, posting as `github-actions[bot]`.
> Medium and higher tiers, fork pull requests, posting as an App, and the
> superseded and stale paths have not yet run live. Try it on a non-critical repository first,
> using [the rollout checklist](#rollout-checklist). Why it is built this way, and
> what it does not protect against:
> [architecture and decisions](github-integration-architecture.md).

## What it does and does not do

- **Posts at most one review per pull request head:** confirmed findings inline
  where they fall on the diff, the rest in the review body. If the review is
  complete and found nothing, it posts nothing.
- **Never approves, never requests changes, never sets a status.** It is
  advisory: it cannot block or allow a merge, and it does not replace a human
  review your repository requires. A Critical-tier change is always reported as
  needing a human security review.
- **Never publishes security findings it recognises.** It posts a count, with no
  location or detail, and keeps nothing: a maintainer sees the detail by running
  `/himoa:gate-review <PR URL>` in Claude Code. Recognition is a broad screen,
  not a guarantee — a security problem worded as an ordinary bug can be
  published like one.
- **Never says a review was clean when it was not.** A review cut short by a
  limit, one with a lens missing, one whose findings could not all be placed,
  and a pull request too large to review are all published as incomplete. A
  configuration error fails the job.

## Quick start

The workflow file below goes in `.github/workflows/himoa-review.yml`. It needs
one repository secret, `ANTHROPIC_API_KEY`.

**Use a dedicated key with a spend limit — this is required, not advice.** Not
a personal or shared one. The review session never holds this key: a gateway
beside it does, and forwards only to the provider's API. What a hostile pull
request could still do, if it broke Claude Code's tool restrictions, is spend
it through that gateway — and the spend limit is what bounds that
([why](github-integration-architecture.md#isolation)).

**A Claude subscription (Pro, Max, Ultra, Team, Enterprise) is not accepted
here.** Its token cannot be held by the gateway, since Anthropic's terms bar a
third-party tool from holding or passing on Claude.ai credentials, so it would
sit in the container that reads the pull request, uncapped and tied to one
person's account; and one member's token serving a team's pull requests is the
credential sharing the consumer terms forbid. Spend a subscription where it
belongs: each developer running `/himoa:gate-review` in their own Claude Code
before pushing, with this capped key as the second look in CI.

```yaml
name: Himoa review

on:
  pull_request:
    types: [opened, synchronize, reopened, ready_for_review]
  workflow_dispatch:
    inputs:
      pr-number:
        description: Pull request number to review
        required: true

permissions: {}

jobs:
  himoa:
    permissions:
      contents: read
      pull-requests: write
    # Pin to a full commit SHA of a release you have reviewed, and record the tag.
    uses: jaylordibe/himoa/.github/workflows/review.yml@<commit-sha> # v4.3.1
    with:
      pr-number: ${{ inputs.pr-number }}
    secrets:
      anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
```

**The caller grants `pull-requests: write`** because a called workflow can only
narrow what its caller grants. Himoa's review job narrows that to
`pull-requests: read`; only its publish job writes.

**A manual run** (Actions → Himoa review → Run workflow) reviews the number you
give. It must be started from the default branch, and any other branch is
refused. Use it for a fork pull request (below) or to re-run a review.

## Inputs, secrets and outputs

**Inputs:**

| Input | Default | Meaning |
|---|---|---|
| `pr-number` | — | Manual runs only |
| `model` | Claude Code's default | Model name or alias |
| `max-turns` | `200` | Session turn limit |
| `max-budget-usd` | `10` | Session spend limit; a client-side estimate that can be exceeded slightly |
| `review-timeout-minutes` | `40` | Wall-clock limit |
| `review-drafts` | `false` | Review draft pull requests too |
| `max-changed-files` | `300` | Above this, the pull request is reported as not reviewed |
| `max-diff-kib` | `1024` | Above this, the pull request is reported as not reviewed |
| `app-client-id` | — | Post as your GitHub App ([below](#posting-as-a-github-app)) |
| `dry-run` | `false` | Do everything except write to the pull request |

Reaching a turn, budget or time limit makes the review **incomplete**, never
clean.

**Secrets:**

- `anthropic_api_key`
- `app_private_key` (only with `app-client-id`)

**Outputs:**

| Output | Values |
|---|---|
| `status` | `completed`, `incomplete`, `skipped`, `superseded`, `failed` |
| `tier` | The risk tier the review established |
| `confirmed-findings` | Number of confirmed findings |
| `blocking-findings` | Number of confirmed Critical and High findings |
| `human-review-required` | Whether a human security review is required |
| `outcome` | What the publish job did: `published`, `nothing-new`, `no-findings`, `dry-run`, `superseded`, `stale`, `rejected-artifact`, `unconfirmed`, `failed` |

**`superseded` is not a failure:** the pull request got a new head (whose own
run reviews it) or was closed, and nothing was posted against code that was not
reviewed. **`stale` fails the publish job:** the target branch moved during the
review, and a push to the target branch starts no new run, so re-run the
workflow to get the review posted. A publish job that failed can be retried
with "Re-run failed jobs".

**Do not make these outputs, or the job's result, a required check** — a
failed run shows red like any job, so marking it required quietly turns it into
the merge gate this integration does not offer — without
reading [why the merge gate is withheld](github-integration-architecture.md#why-the-merge-gate-is-withheld).
A team that uses them anyway, for example to require a human approval when
`human-review-required` is true, owns the gaps that section lists.

## Using the Action directly

The reusable workflow is the recommended interface. To run Himoa inside your
own pipeline, call the Action twice, **in two jobs**. The review stage holds
the inference credential, the publish stage holds the write token, and only a
job boundary keeps them apart:

```yaml
jobs:
  review:
    runs-on: ubuntu-24.04
    permissions: { contents: read, pull-requests: read }
    outputs:
      handoff: ${{ steps.himoa.outputs.handoff }}
    steps:
      - id: himoa
        uses: jaylordibe/himoa@<commit-sha> # v4.3.1
        with:
          stage: review
          anthropic-api-key: ${{ secrets.ANTHROPIC_API_KEY }}

  publish:
    needs: review
    if: ${{ !cancelled() && needs.review.outputs.handoff != '' }}
    runs-on: ubuntu-24.04
    permissions: { contents: read, pull-requests: write }
    steps:
      - uses: jaylordibe/himoa@<commit-sha> # v4.3.1
        with:
          stage: publish
          handoff: ${{ needs.review.outputs.handoff }}
```

**Runners:** Linux x64 runners with Docker. GitHub-hosted `ubuntu-24.04` has
both. GitHub Enterprise Server is not supported.

## Forks and Dependabot

GitHub gives `pull_request` runs from forks and from Dependabot no secrets and
a read-only token. **Himoa does not work around that.** Such a run is reported
as `skipped` with the reason. To review one, a maintainer starts a manual run
with its number. The run then executes your default branch's workflow with
your secrets, reviewing the fork's code under the same isolation.

**Do not switch to `pull_request_target` to get secrets on fork runs.** It runs
with your secrets in your repository's context, and Himoa refuses that event.

## Posting as a GitHub App

By default reviews post as `github-actions[bot]`. To post under your own name
and avatar instead, register a GitHub App:

1. **Create the App.** Settings → Developer settings → GitHub Apps → New. No
   webhook. Repository permissions: **Pull requests: Read and write**,
   **Contents: Read-only**. Nothing else.
2. **Install it** on the repositories that run Himoa, and only those.
3. **Generate a private key.** Store it as the secret `HIMOA_APP_PRIVATE_KEY`.
   Store the App's client ID as the variable `HIMOA_APP_CLIENT_ID`.
4. **Pass both to the workflow:**

   ```yaml
       with:
         app-client-id: ${{ vars.HIMOA_APP_CLIENT_ID }}
       secrets:
         anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
         app_private_key: ${{ secrets.HIMOA_APP_PRIVATE_KEY }}
   ```

The publish job mints a one-hour installation token scoped to the current
repository, with exactly those two permissions.

- **Rotate:** generate a new key, update the secret, delete the old key.
- **Uninstall:** remove the App from the repository and delete the secret. The
  workflow then falls back to `github-actions[bot]` once `app-client-id` is
  removed.

**Use an App if other workflows in the repository post reviews or comments as
`github-actions[bot]`:** they share Himoa's default identity, and one that
echoes pull-request text could make Himoa skip a notice
([why](github-integration-architecture.md#isolation)).

**De-duplication is per identity.** After switching identity, findings already
posted under the old one are posted once more under the new one.

An official Himoa App, when one exists, will use the same two inputs.

## Repository protections you need

The integration trusts the workflow that calls it
([why](github-integration-architecture.md#caller-trust)). Keep that
workflow trustworthy:

- **Protect the default branch** (required pull request reviews), because a
  manual run executes the workflow file from it.
- **Own `.github/workflows/` with CODEOWNERS,** so a change to the caller
  workflow needs a maintainer's review.
- **Pin Himoa by full commit SHA,** and update deliberately ([below](#upgrading-and-rolling-back)).
- **Restrict who can start a manual run:** only users with write access can,
  and that is GitHub's rule.

## Cost and limits

One review is one Claude Code session, plus one subagent session per review
lens the risk tier calls for. Spend depends on the size of the change and its
tier. `max-budget-usd` caps each run's estimate, and a provider spend limit on
the dedicated key caps the total.

Concurrency cancels an older run for the same pull request when a newer push
arrives, so bursts of pushes cost one review, not one per push.

## Troubleshooting

| Symptom | Cause |
|---|---|
| `skipped` on a fork or Dependabot PR | No secrets on that run. Start a manual run |
| `failed` — "no inference credential" | The secret is missing or not passed as `anthropic_api_key` |
| `failed` — "must run from the default branch" | A manual run was started from another branch |
| `incomplete` — too many files or too large | Raise `max-changed-files` / `max-diff-kib`, or review locally |
| `incomplete` — limit reached | Raise `max-turns`, `max-budget-usd` or `review-timeout-minutes` |
| `incomplete` — findings could not be located in the head tree | The session cited a file or lines the publisher could not place, so those findings were not posted. The reason says how they were cited (wrong form, missing file, or lines outside the file) but never the cited path. If it repeats, report it as a bug with the run's job summary |
| `superseded` | The PR got a new head or was closed during the review. The newer run reviews it |
| `stale` | The target branch moved during the review. Re-run the workflow |
| `rejected-artifact` | The handoff did not match this run. Re-run. If it repeats, report it as a security issue ([SECURITY.md](../SECURITY.md)) |
| `unconfirmed` | GitHub did not answer the write clearly, and no review was found on read-back. Check the PR before re-running |
| A finding you dismissed appears again | Only if its code changed. Findings are keyed by file, cited code and lens, not by line |

The job summary of each run states the status, counts and reasons. It never
contains finding text.

## Running alongside, or instead of, CodeRabbit

Run both on the same repository for a period. They post as different identities
and do not interact. To compare them on your own pull requests, follow
[the benchmark methodology](../evals/review-benchmark/README.md). It scores
confirmed defects, false positives, noise and cost, not comment volume.

## Upgrading and rolling back

**Upgrading.** Point the `uses:` line at a new release's commit SHA, after
reading its [CHANGELOG](../CHANGELOG.md) entry. Methodology, runtime pins and
publisher all come from that one commit.

**Rolling back.** Point it at the previous SHA. The integration keeps no state
of its own; its markers stay readable across releases.

**Stopping.** Delete the workflow file. Reviews already posted stay as ordinary
reviews.

The interactive plugin updates on its own schedule, and pinning the workflow
does not pin it.

## Rollout checklist

Before relying on this in a repository that matters:

1. Run it with `dry-run: true` on a test pull request, and read the job summaries.
2. Run it for real on a test pull request with a known defect. Check the inline
   comment, the review body and the job summary.
3. Push again and confirm the second run does not repeat the finding.
4. Push while a review is running, and confirm the older run reports
   `superseded` or `stale` and posts nothing.
5. Open a pull request from a fork, then review it by manual run.
6. If you use an App, confirm reviews post as the App.
7. Have a maintainer read the [threat model](../SECURITY.md#github-review-integration).

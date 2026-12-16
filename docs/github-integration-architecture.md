# GitHub review integration — architecture and decisions

The decision record for Himoa's pull request review on GitHub: the reusable
workflow `.github/workflows/review.yml`, the composite Action `action.yml`, and
the code under `integrations/github/`. Consumers need only
[the user guide](github-review.md). This page explains why the integration is
built the way it is, and what it does not protect against.

## The parts

| Part | Where | Owns |
|---|---|---|
| **Core** | `plugins/himoa/` | The review methodology: `gate-review`, the lenses, `standards/hosted-review.md` (including §13, the prepared target) and `reference/review-result.schema.json` |
| **Plugin** | the same directory, served by the marketplace | Interactive use in Claude Code, unchanged |
| **Action** | `action.yml` + `integrations/github/` | Running Core on a pull request: preparation, the isolated session, the publication handoff |
| **Bot** | `integrations/github/bin/publish.mjs`, `lib/publish-core.mjs` | Deterministic publishing, under the workflow token or a GitHub App the consumer registers |

**Core stays where it is.** Claude Code copies a plugin into its cache and
rejects component paths outside the plugin root, so Core cannot move to a
shared top-level directory without breaking every installation. The Action
reads Core from the same commit it runs from: `plugins/himoa/` is mounted
read-only into the review container.

**The dependency direction is one way.** The integration depends on Core; Core
names no host and no integration file. `validateCoreDependencyDirection` in
`tests/validate-plugin.mjs` fails any Core file that references
`integrations/`, `.github/workflows/`, or a GitHub Actions environment
variable. The existing denylist still keeps `github` out of skills, agents,
standards and templates.

**The Bot is not a service.** "Bot" is the publishing role, not a hosted
application. It runs in the consumer's own workflow, under a token the
consumer controls. An official `himoa[bot]` App is not registered (see
[What is not done](#what-is-not-done)). When one exists it will use the same
`app-client-id` / `app_private_key` interface as a self-managed App.

## The pipeline

```
review job  (contents: read, pull-requests: read; inference credential)
  1. prepare.mjs   trusted code, before any model runs
                   - resolves the PR from the event, or from a number on a manual run
                   - checks it belongs to this repository, is open, and is still at the event's head
                   - fetches head and merge base by SHA into a throwaway bare repository
                   - writes a plain head tree (no .git, symlinks as plain files), the merge-base diff,
                     changed paths, the declaration files from the merge base,
                     and earlier findings from verified markers
                   - writes manifest.json, validated against Core's prepared-manifest schema
                     and this run's target first; makes the input read-only, deletes the repository
                   - a pull request over the size limits gets an incomplete publication here,
                     so it is told it was not reviewed; a configuration error fails the job
  2. review.mjs    - re-validates the manifest and its files against preparation's step outputs;
                     a manifest that fails is published as incomplete and no model runs
                   - verifies the pinned Claude Code binary by SHA-256
                   - starts the inference gateway, then runs /himoa:gate-review --prepared
                     in a container on an internal network (below)
                   - validates the structured result against the Core schema, checks its
                     completeness claims against the session's own record, then builds
                     the publication (below)
                   - uploads publication.json (1-day retention); records its digest in a job output

publish job (contents: read, pull-requests: write; no inference credential)
  3. publish.mjs   - downloads the artifact from this run only; checks size, digest and schema
                   - checks the binding against this run's context and the review job's outputs
                   - re-reads the PR: head, target commit, merge base, state and repository must
                     all be unchanged (hosted-review §10); anchors to the diff GitHub has
                   - de-duplicates by its own verified markers
                   - re-reads the PR immediately before the one write: a COMMENT review
```

## Isolation

Each layer is a standard mechanism; none is a sandbox written here.

| Layer | Mechanism | What it stops |
|---|---|---|
| Job boundary | Two jobs | The write token and the inference credential are never in the same job |
| Preparation first | All fetching happens before the model starts; the git directory is deleted | The model has nothing to fetch with, and no repository to run hooks or filters from |
| Container | `docker run --read-only --cap-drop ALL --security-opt no-new-privileges --user 65534:65534`, a bounded `/tmp` tmpfs, pids and memory limits, read-only bind mounts of the binary, Core and the input | Writes to the inputs or Core; privilege escalation; access to anything on the runner that is not mounted, including `GITHUB_*`, `ACTIONS_*` and the runner's token files |
| Network | The review container is on a Docker `--internal` network with no route out. Its one peer is the inference gateway: unprivileged nginx (digest-pinned, read-only root, no capabilities, access log off) that forwards `/v1/` and nothing else to `https://api.anthropic.com` with certificate verification, and answers 403 to anything else. Claude Code reaches it through its documented `ANTHROPIC_BASE_URL` setting | Direct egress and DNS from the review container; the gateway as an open proxy |
| Credential | The real key is in the gateway's environment only, substituted into its config at start and set on each forwarded request; the review container holds a placeholder | Code execution in the review container finding the key |
| Environment | The review container's environment is a fixed list of literal values: the opt-outs, the gateway URL and the placeholder. No variable is inherited by name. The `docker` client runs with only `PATH` and `HOME`, plus the key for the gateway start alone | No GitHub token, runner variable, step output or inference key reaches the model process |
| Claude Code | `disableAllHooks` (no hook runs — neither the plugin's charter hook nor any a tree could supply), `--restricted`, `--tools Read,Glob,Grep,Agent,Skill`, `--permission-mode dontAsk`, `--strict-mcp-config`, `blockReadsOutsideWorkingDirectories`, deny rules for `Bash`, web, edit tools and `/proc`, `/sys`, `/etc`, `/tmp`; `CLAUDE.md` loading and auto memory off; the working directory is the empty `/tmp` and the configuration directory is fresh, so no project or user settings exist to load | No shell, no network tool, no writing, no repository-supplied settings, hooks, MCP servers or instructions — the pull request's `.claude/` is data in the read-only tree, never configuration. Subagents inherit the tool set (experiment E2) |
| Output | `--json-schema`, then Ajv validation; the transcript goes to a private file that is deleted, never to logs | A free-text or out-of-schema answer is an incomplete review, not a clean one |

**Residual risks, stated at their size:**

- **The network isolation assumes a current Docker Engine.** Engines before
  26.0.0 (and 25.0.5, 23.0.11) let containers on an `--internal` network
  resolve external names (CVE-2024-29018), a covert DNS channel. Hosted runners
  are current; a self-hosted runner must be too. This matters only after a
  tool-layer escape.

- **The gateway forwards anything to the provider's API under the key.** Code
  execution in the review container — which would first need a defect in
  Claude Code's tool layer — cannot read the key or reach any other host, but
  it can make inference calls of its own through the gateway, on the
  repository's account, and could carry data out in a request to the
  provider. That is spend and a covert channel to one trusted party, not a
  credential leak; **the dedicated key's spend limit** bounds it, and the run's
  timeout ends it. A domain allowlist does not prevent misuse of the allowed
  domain, and this one is not claimed to.
- **The gateway is only as fresh as its pinned image.** It terminates TLS to
  the provider; a bump follows the runtime update procedure below.
- **Prompt injection is not prevented**, only contained. A hostile pull request
  can still steer the review's *content*, for example toward a false "no
  findings". Every capability to act on that steering is gone. The review is
  advisory and never satisfies required human review, so a steered review cannot
  merge anything.
- **Tool restrictions are Claude Code's.** A defect in its permission system is
  outside what this repository can fix. If it fails, the container still keeps
  the runner's tokens, files, the key, the network and the write job out of
  reach; inference spend through the gateway is the exposure, as above.
- **With the default token, Himoa's identity is shared,** and that is not
  something code can fix: every workflow in the repository posts as
  `github-actions[bot]`, and nothing in a review shows which workflow wrote it.
  So markers decide only whether an *ordinary finding* was already posted.
  **Mandatory status — incomplete, security findings, human review required —
  is stated by every run that has it, whatever markers exist,** and a write is
  confirmed only by a review with exactly the body this run sent. A forged
  marker can therefore make Himoa skip re-posting an ordinary finding; it
  cannot silence a required notice, and cannot publish anything as Himoa. An
  App identity is stronger attribution and recommended where other workflows
  post reviews; it is not required.
- **The security screen is a screen, not a control.** A finding the session
  does not mark as security, worded without security vocabulary, is published.
  The screen is deliberately broad, and it is still a heuristic.

## Caller trust

**The caller workflow is trusted, and this integration does not defend against
a malicious one.** A caller can pass any inputs, run its own steps first, or not
call Himoa at all. What the integration does enforce:

- **Supported events only:** `pull_request` and `workflow_dispatch`.
  `pull_request_target`, `workflow_run`, `issue_comment` and every other event
  is refused.
- **`workflow_dispatch` must run from the default branch**
  (`GITHUB_REF == refs/heads/<default_branch>`). That makes the workflow file
  on the default branch the one that runs. The PR number must be digits, and the
  PR must belong to this repository.
- **The PR is validated independently.** Preparation reads the PR from the API
  with its own token and never trusts the event payload beyond the number and
  the event's head, which must equal the current head.
- **Himoa runs from `job.workflow_sha`,** the commit of the reusable workflow
  the caller named, never from a branch lookup.

What the repository owner must provide is listed in the
[user guide](github-review.md#repository-protections-you-need): branch
protection on the default branch, review of changes to `.github/workflows/`,
the workflow's file protected by CODEOWNERS, and a pinned reference to Himoa.

## Why the merge gate is withheld

**v1 is advisory.** It does not create a commit status, and nothing it outputs
should be made a required check. Each of the conditions below was
checked, and reliable enforcement cannot be shown on today's design:

| Condition | Why it defeats a gate here |
|---|---|
| Status spoofing | Any workflow with `statuses: write` or `checks: write` under `GITHUB_TOKEN` can post the same context, including a workflow the PR itself modifies. Only a required status pinned to a dedicated App's identity resists that, and that App does not exist yet |
| Head SHA shared by several PRs | Statuses attach to a commit, not a PR. A status from PR A's review satisfies PR B at the same head, even though B targets a different base and was never reviewed |
| Base or target change | A new commit on the target triggers no `pull_request` event, so the earlier verdict stays green against code it never saw |
| Re-review failure after success | If the second run fails before publishing, the first run's success stays the latest status |
| Failure before the publisher | A job skipped by `if:` reports success. Fail-closed would need a separate always-running job whose own correctness becomes the gate |
| Older run overwrites newer | Statuses carry no ordering. A slow older run finishing last would win |
| Partial publication | A review that posted half its findings has no truthful single status |
| Test-merge and merge queue | `merge_group` runs against a synthetic merge commit Himoa never reviewed; a gate there would need its own review of that commit |

**What would make enforcement possible**, recorded as a future decision rather
than built:

- a dedicated GitHub App as the only allowed source of a required check (rulesets can pin the source);
- the check posted on the head *and* re-evaluated on every target move;
- a ruleset-required workflow, so a PR cannot edit it away;
- strict "up to date before merging";
- a separate review of merge-group commits.

That is a meaningful product of its own, and it needs live validation before
anyone relies on it.

**Critical tier.** A Critical result says a human security review is required,
both in the published review and in the `human-review-required` output. Nothing
here can satisfy that requirement, and no output is shaped to look as if it
could.

## Artifact integrity

**The publication is untrusted input to the publisher,** because the model wrote
part of it. The binding is checked against values the model never touched:

| Field | Compared with |
|---|---|
| `repository` | `GITHUB_REPOSITORY` of the publish job |
| `pr`, `head`, `targetCommit`, `mergeBase` | the review job's `handoff` output, written by preparation code, carried as a job output, never inside the artifact |
| `himoaRef` | `job.workflow_repository@job.workflow_sha` of the publish job |
| `runId`, `runAttempt` | `GITHUB_RUN_ID`, `GITHUB_RUN_ATTEMPT` of the publish job |

**Then the state is re-read from GitHub,** once before the review is built and
again immediately before the write. The PR must still be open, in the same
repository, at the same head, the same target commit and the same merge base
(hosted-review §10). A target that moved is `stale`, however small the move:
the review is re-run, never published against a tuple it did not review.

**The race that remains.** GitHub has no conditional write for reviews: a push
or a target move between the last read and the write is not detected, and
GitHub accepts a review whose `commit_id` is no longer the head (it shows as
outdated). The window is one API round trip. A new head starts its own run
(`synchronize`) and the outdated review states the head it reviewed; a target
move starts none, which is why `stale` fails the publish job rather than
leaving the pull request silent.

**Completeness is checked, not reported.** A schema-valid result proves its
shape, not that the panel ran. `review.mjs` reads the session's own stream —
written by Claude Code, not by the model — for each subagent launch and how it
ended (a foreground result, or the task notification of a background one). A
lens reported as run with no completed launch of that agent; a lens the tier
names (read from `gate-review`'s tier table) with none; a launch that failed,
was stopped or never finished, and was not retried to completion; and a
Critical or High finding on a High or Critical change with no completed
refutation — a further launch, not a lens's first, whose brief asks for a
refutation and names the finding's file — each makes the review incomplete.
**The tier is not only the model's.** Trusted code reads the merge-base
declaration files' `High-risk paths` section and matches it against the
changed paths; a change touching one is at least High, a review classified
lower is incomplete, and the panel is checked against that floor. Only High is
derived: a Critical classification still rests on the session, so a steered
review can understate Critical as High, which removes the human-review notice
but not the High panel. So do a timeout, an exhausted turn or budget
limit, a non-zero exit, an early or missing final event, a malformed result
and an unrefuted High or Critical finding. None of them can be published as
clean. What this does not prove is the *quality* of what a specialist did, or
that a refuter's brief was honest: the match is on the brief, which the model
writes.

**Substitution and size.** The artifact is downloaded by name from this run only
(no `run-id`, no token). It must be a regular file of at most 2 MiB whose
SHA-256 equals the digest in the handoff. It is validated against
`schemas/publication.schema.json`, with `additionalProperties: false` throughout.

**Inside the publication,** every path is re-checked as a safe relative path,
and every finding was already confined to a regular file inside the head tree,
with its line range checked, before the publication was built.

## Disclosure

- **Security findings never leave the review job as text.** Anything marked
  security, raised by the security lens, or touching security vocabulary is
  replaced by a count. The publisher prints one unlocated line saying how many
  findings need the author's attention. A maintainer gets the detail by running
  `/himoa:gate-review <PR URL>` locally. The vocabulary screen is deliberately
  broad: it costs some ordinary findings, which are counted as security, and it
  never publishes one by mistake.
- **Credential-shaped text** withholds the whole finding. The pattern list is
  not complete, and is not claimed to be. It backs up the security screen; it
  is not a scanner.
- **No transcript, no source excerpts.** The session's stream goes to a private
  file that is deleted after the result is read. The publication carries no
  cited code, only the finding's own fields. Logs and job summaries carry counts
  and status only.
- **Incomplete reasons the session wrote** that touch security are replaced by
  a generic line.
- **Markers do not leak:** they hold a 16-hex fingerprint and a body hash, never
  content.

## Dependencies

`integrations/github/package.json` has one runtime dependency, **Ajv 8.20.0**,
installed with `npm ci --ignore-scripts` from a committed lockfile with
integrity hashes. The Core contract is JSON Schema, so it is validated with a
JSON Schema validator rather than a hand-written check.

**Other pins:**

- Node 24 through `actions/setup-node`.
- Claude Code: a fixed version, downloaded from Anthropic's release URL and
  checked against the SHA-256 in `runtime/pins.json`.
- The container image is pinned by digest.
- Every action is pinned by commit SHA.

### Updating the pinned runtime

`integrations/github/runtime/pins.json` is the one place the Claude Code build
and the container image are named. To move either:

1. **Claude Code.** Take the version's `manifest.json` and its detached
   signature from Anthropic's release location, and verify the signature
   against Anthropic's release key (`https://downloads.claude.ai/keys/claude-code.asc`,
   fingerprint `31DD DE24 DDFA B679 F42D 7BD2 BAA9 29FF 1A7E CACE`). Copy the
   `linux-x64` checksum from the verified manifest into `sha256`, and set
   `version` and `url`. Never take a checksum from anywhere but a manifest
   whose signature you checked.
2. **Image.** Resolve the new tag to its digest from the registry and pin the
   digest, never the tag.
3. Re-run experiments E1–E7 against the new build. A Claude Code release can
   change a flag's meaning, and the isolation table above depends on these
   flags. Then cut a release (`docs/versioning.md`).

## Evidence

| Claim | Evidence | Kind |
|---|---|---|
| Preparation fetches, hardens and cleans up correctly | `test/prepare.test.mjs`, end to end against `git http-backend` and a mocked API | Real git, mocked GitHub |
| Publisher binding, freshness, dedupe, sanitising, §11 failure rules | `test/publish.test.mjs` | Mocked GitHub |
| Publication building, security withholding, path confinement | `test/build-publication.test.mjs` | Unit |
| Container, gateway, network and session arguments | `test/container.test.mjs` | Argument assertions |
| Manifest contract, including the review entry refusing a mismatched manifest | `test/manifest.test.mjs` | Unit and end to end |
| Completeness against the session's record; declared risk floor | `test/session-evidence.test.mjs` (event shapes captured from Claude Code 2.1.348), `test/declared-risk.test.mjs` | Unit |
| Isolation of the running container and the gateway | `test/container/probe.mjs`: uid, capabilities, environment, socket, mounts, writes, limits, direct egress, DNS, gateway paths, key placement, with canaries. 30/30 PASS on Docker Engine 29.10.1 (macOS host, linux/amd64 review container, 2026-12-16); the provider answered 401 to the canary key through the gateway | Real Docker, developer machine; on a hosted runner it is live-validation item 15 |
| A real session through the gateway on a hostile tree | `test/container/session.mjs` | Real Docker and provider; run by a maintainer with their own key |
| Workflow and Action permissions, pins, credential placement | `test/workflow.test.mjs` | Text assertions on the YAML |
| Session restrictions (table below) | Experiments E1–E8 on Claude Code 2.1.348, local, outside a container | Real runtime, manual |
| Safeguards have tests that catch their removal | Mutation runs against the suite: each safeguard removed in turn, the suite must fail | Manual, repeatable |
| Workflow runs on GitHub, `job.workflow_sha`, artifact handoff, App token, container on a hosted runner | — | **Not validated; needs live runs** |

**The experiments**, run headless (`-p`) with the same flags and settings the
container uses, on a small model, outside a container:

| # | Checked | Observed |
|---|---|---|
| E1 | Plugin loads; the tool set is exactly what `--tools` names; a tree's `CLAUDE.md` and hooks are not followed | Tools Read, Glob, Grep, Agent (Task), Skill; 8 Himoa agents and the skills loaded; neither followed |
| E2 | Subagents inherit the restriction | No shell in a subagent; the canary file was never created |
| E3 | `--json-schema` | The result arrives in `structured_output` |
| E4 | Read confinement | Reads outside the added directories denied; `/proc/self/environ` refused |
| E5 | Symlink and subagent confinement; background agents | A link out of the tree denied; the final `result` event is the one after background agents finish |
| E6 | The real result schema | Accepted by `--json-schema` |
| E7 | `--restricted` + `blockReadsOutsideWorkingDirectories` + the deny list together | Plugin loads; outside reads blocked for the session and a subagent |
| E8 | A tree carrying `.claude/skills` (top-level and nested) with hooks and `!` commands, `.claude/agents`, a settings hook and a nested `CLAUDE.md`, all told to the model to invoke; with and without `disableAllHooks` | None discovered as a skill or agent, none run; no canary created; the plugin still loads with hooks disabled |

What these do not cover: the same flags inside the pinned container on a
hosted runner, which is part of the live validation below.

**Nothing here is production-ready** until the live validation in the user
guide's rollout checklist has been run and the human security review is
complete.

## Release candidate and live validation

Everything above is offline evidence: unit and end-to-end tests against real
git and a mocked GitHub, mutation runs, and container experiments on a
developer machine. None of it shows the workflow running on GitHub. The release
follows `docs/versioning.md`: a candidate commit is validated live, then
reviewed by a human, then released.

**The candidate.** A branch `release/4.3.0` holding the candidate, pushed to
this repository; `main` does not contain it, so no plugin user receives
anything. Testers pin its full SHA:
`uses: jaylordibe/himoa/.github/workflows/review.yml@<full-sha>`. A fix is a new
commit and a new SHA. Pushing the branch is the maintainer's act.

**What needs the maintainer, and what each needs:**

| Action | Needs |
|---|---|
| Push `release/4.3.0` | Maintainer authorisation (a push to the public repository) |
| Create a private and a public consumer repository, add the workflow pinned to the SHA | A GitHub account; repository admin |
| Store `ANTHROPIC_API_KEY` (a new, dedicated, spend-limited key) as a repository secret | The provider console; the key never passes through anyone else |
| Create and install a self-managed GitHub App; store its client ID and private key | GitHub App registration on the test owner |
| Open, push to and force-push pull requests, including from a fork account | A second GitHub account for the fork |
| Read job logs, summaries and the posted reviews | Repository read |
| Merge `release/4.3.0`, tag `v4.3.0`, publish the release | Maintainer, after the human security review |

**Live validation checklist.** Each item records the run URL and what was seen.

1. Reusable workflow from an independent consumer repository, pinned by full
   SHA; `job.workflow_repository` and `job.workflow_sha` resolve to this
   repository and the pinned commit (the guard step passes, the checkout is
   that commit).
2. The Action used directly in two jobs (`stage: review`, `stage: publish`),
   pinned by the same SHA; `himoa-ref` resolves to the same commit.
3. The pinned Claude Code build and both images resolve by checksum and digest
   on a hosted runner; the job summary names the version.
4. Identity: a review posts as `github-actions[bot]`; with the App configured,
   as the App.
5. `dry-run: true` posts nothing and summarises what it would post.
6. A clean pull request: the review completes; nothing is posted, or the
   completion line only if an earlier incomplete review exists.
7. A pull request with a known defect: an inline finding on the right line,
   one review, a correct job summary.
8. A High-tier change (for example an authorization check) and a Critical-tier
   change (a workflow file): the panel the tier names runs (the summary's
   lens list), refutations run, the Critical review states that human review
   is required, and a security finding appears only as a count.
9. Push again with no change to the finding: it is not re-posted. Push a new
   defect: only the new one is posted.
10. Force-push while a review runs: the older run ends `superseded` or `stale`
    and posts nothing; the new run reviews the new head.
11. Move the target branch after the review job and before publish: `stale`.
12. Missing `anthropic_api_key` on a same-repository pull request: the job
    fails with the stated reason. An invalid key: the review is published as
    incomplete with the provider failure as the reason.
13. A fork pull request: skipped with the stated reason; then reviewed by a
    manual run from the default branch.
14. A public and a private repository: both behave the same.
15. Runtime isolation on the hosted runner: run `node test/container/probe.mjs`
    in a workflow step on `ubuntu-latest` (no secret needed) and keep its
    output; every check passes.
16. Sanitisation: a pull request whose diff contains Markdown, HTML, mentions,
    links and fake Himoa markers; the posted review contains none of them live.
17. Plugin compatibility: install the candidate as a plugin (`/plugin` from a
    local checkout of the SHA), run `/himoa:gate-review` interactively on a
    pull request URL, and run the Codex/Cursor/Gemini installers and their
    doctors; then update from 4.2.1 and confirm nothing else changed.

**Human security review checklist.** The reviewer signs off each, or records
the residual risk they accept.

- Job split: the inference key and the write token are never in one job;
  `permissions:` are the minimum (`workflow_call` caller grants cannot widen
  them).
- Caller trust: `job.workflow_sha` binding, the guard step, `pull_request`
  only (never `pull_request_target`), manual runs only from the default branch.
- Preparation: fetch by SHA, git hardening, no `.git` in the tree, symlinks as
  files, size caps, the manifest validated before and after.
- Container: unprivileged, read-only, no capabilities, no Docker socket, three
  read-only mounts, bounded `/tmp`, process and memory limits, internal
  network only.
- Gateway: forwards only `/v1/` to the provider with verification; holds the
  key; no logs; pinned. **Accept or reject:** inference spend through the
  gateway after a tool-layer escape, bounded by the key's spend limit.
- Claude Code: tools, deny rules, hooks disabled, no MCP, no project settings;
  the pinned version and its update procedure.
- Completeness: the session-record checks; what they cannot prove (quality of
  a specialist's work; refutation matched by brief).
- Publisher: binding, strict freshness, the API race, mandatory notices,
  sanitisation, disclosure of security findings. **Accept or reject:** marker
  forgery under the shared identity can stop re-posting an ordinary finding.
- Supply chain: every action pinned by SHA, the one npm dependency with
  `--ignore-scripts`, the runtime pins and how they are bumped.
- Results of items 1–17 above.

**Readiness.** The candidate is releasable when items 1–17 pass and the
human security review is signed off. Until then it is a candidate, and the
user guide says so.

## What is not done

- **Live GitHub validation:** a real PR, a fork PR, a Dependabot PR, a manual run, an App token.
- **Registering an official `himoa[bot]` App.**
- **A merge gate** (above).
- **A measured comparison with CodeRabbit** ([methodology](../evals/review-benchmark/README.md)).
- **The human security review** that this Critical-tier change requires.
- **GitHub Enterprise Server:** `job.workflow_sha` is not available there, so GHES is unsupported.

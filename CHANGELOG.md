# Changelog

All notable changes to the `himoa` plugin.

Entries are grouped by **workflow impact** rather than by file: an entry a
reader cannot act on, or decide not to act on, is not an entry.

This project follows [semantic versioning](docs/versioning.md). Since `1.0.0`
the contract is the ordinary one: a MAJOR bump may ask a consuming repository to
act, and MINOR and PATCH never do. Entries below `1.0.0` were released under the
`0.x` convention, where a minor bump could break you.

---

## 5.1.1 — 2026-12-18

The 5.1.0 rules now run before a plan is presented, not only when the human
challenges it. In a real 5.1.0 `work-item` run, the plan put per-kind reporting
inside an already broad service with no ownership comparison, missed one kind's
sources all failing while the other kind succeeded, accepted a lost
notification during rollback in its own voice, and said no decisions remained.
It reached all three only after an outside review. No action required.

### Fixed

- **`work-item` skipped `gate-design` §1.** Stage 1 told the conductor to read
  only §2, and Stage 2 does not repeat §1, so under the pipeline the
  requirement rules — the variants rule, the people walk — never ran. Stage 1
  now runs §§1–2.
- **The pre-presentation challenge only ever removed structure.** `gate-design`
  §9 ran the necessity test alone, which cannot notice a misplacement, an
  undesigned state or a risk taken on the human's behalf. The same pass now
  checks that the plan *shows* where the behaviour lands — one cited line for
  an ordinary change, the full owner comparison where `architecture.md` §3.7
  applies — and, only where they arise, the variants' mixed states and every
  human-only risk as a §13 row with a recommended answer. A silently skipped
  landing-site judgement looked identical to a negative one; a cited line can
  be checked. Low and Direct work has no plan and pays nothing.
- **Risk acceptance had nowhere to go in a plan.** The §10 read-back now
  carries operational risk as a decision, the landing-site choice, and never
  says no decisions remain while one is open; `templates/plan.md` gains a
  **Risk acceptance** §13 row and says a rollout or rollback loss goes there.
  `architecture.md` §3.7 now says an ordinary change owes that one plan line.
- **The map took where behaviour sits as where it belongs.** `context-mapper`
  classed whichever file hosted the behaviour as *Must change*, settling the
  landing site before design began, and its "owner" coverage item was answered
  with a location. A host is now *Likely change* when the behaviour could land
  elsewhere, and the map carries a **Placement** finding: where the behaviour
  sits, what its host is declared and evidenced to own, and whether the change
  stays within that — and, kept apart from it, the `architecture.md` §3.7
  conditions the evidence shows the change meeting. A placement reported
  outside, or any such condition, launches the existing `architect` lens on
  that one decision (`gate-design` §2). A within verdict skips the launch only
  when no condition applies and no other rule launches `architect`: fitting the
  host's purpose does not cancel an independent job or a discriminator
  branched on across responsibilities.
- **The map judged landing-site conditions it did not have.** The mapper was
  given only a citation of `architecture.md` §3.7; in a replay it did not open
  the standard, checked a list of its own and reported no condition for a
  change that met one. It now carries §3.7's conditions verbatim, with their
  "introduces or materially expands" qualification, between
  `LANDING-SITE CONDITIONS` markers — `architecture.md` stays the authority, and
  `validate-plugin.mjs` fails the copy if it differs by a byte, as it does for
  the runtime contract.

### Known limitation

- **Choosing the owner is still unreliable.** In the incident replay every map
  now cites declared ownership instead of the code's location, but every one
  judged the behaviour within its current host, so no plan compared owners for
  the reporting responsibility. `architecture-incident-per-kind-notices` still
  fails on that criterion and is kept failing deliberately. One replay of the
  original incident on its own base commit behaved the same way: the mixed
  state and the rollback loss were raised as decisions on first presentation,
  but the plan kept the service as owner without comparing alternatives. Its map
  reported no landing-site condition from a list of its own, not
  `architecture.md` §3.7's, because the mapper did not carry that list. That
  information-flow defect is corrected above; whether it improves independent
  ownership judgement has not been behaviourally verified.

### Evals

- `architecture-incident-per-kind-notices`: a generic replay of the incident,
  graded on the first presentation only. `content-pipeline/` now queues the
  editors' digest through its durable queue, so a rollback window exists.
  `gate-discipline` gains failure 8: a human-only risk accepted, or "no
  decisions remain" said, by the plan.

---

## 5.1.0 — 2026-12-18

Design and review now judge **where** behaviour belongs, not only how much is
built. Until now the ladder and the necessity test cut over-building, and the
same rules rewarded the opposite failures: a new responsibility folded into
whichever component was nearest because that was the "lower rung", and a
discriminator branched on in every layer because a component per variant "is a
structure". No new gate, agent, refusal, turn ceiling, charter line or
configuration. No action required.

### Changed workflow

- **`standards/architecture.md` §2.1** states ownership as a constraint on
  minimality: the smallest *architecturally sound* solution, one reason to
  change per component, reuse only by the appropriate owner, and repository
  convention as evidence rather than proof. Size is never a measure of
  cohesion. §3.5 now accepts an evidenced independent responsibility as a
  concrete reason; the bare phrase "separation of concerns" still is not one.
- **A landing-site decision, only when the change gives one** (§3.7). A new
  independent job, workflow or entry point, domain-specific behaviour, a
  discriminator branched on across responsibilities, its own lifecycle or
  failure handling, or a domain split: `gate-design` then compares existing
  owner, sibling, shared and new component on the affected component's
  evidenced responsibilities, and records the choice as one `Decision` row in
  the plan. A split names every dependent of the old model with a disposition.
  An ordinary localized change owes nothing, and nothing here is a module-wide
  audit.
- **Variation decides the pattern** (§3.8): variants that differ only in data
  are configuration; divergent behaviour or ownership may justify a pattern at
  two. The rule of three is not a count to wait for, and no pattern is mandated.
- **Prerequisite refactoring** (§3.9) is in scope only when the feature cannot
  otherwise land with sound ownership; a significant one is its own
  behaviour-preserving slice, offered as its own commit. Unrelated existing
  problems are reported, never restructured on the way past.
- **Review.** `reviewer` reads structural placement on every diff, so
  localized work needs no `architect` launch; `architect` judges cumulative
  structure in both directions. Findings are sized by §3.10 on the unchanged
  severity scale — demonstrated defect, evidence-backed risk, emerging concern,
  speculative preference (not a finding) — and a passing suite lowers none. In
  `gate-review` a verified misplacement at `Medium` or above is never reported
  as a clean review: it is fixed inside the approved design or routed to the
  human under the existing architecture-approval rule. `architect` is selected
  for a landing-site decision under the existing applicability table.
- **Variants in requirements** (`standards/repository-evidence.md` §5b):
  `write-ticket` and `gate-design` establish per-variant or aggregate
  reporting, one variant succeeding while another yields nothing, disabled,
  failed and pending variants, intended silence, and whether selected, queued,
  persisted and delivered differ — as criteria, edge cases and tests, or as
  open questions. None is invented. `standards/testing.md` §3 lists the
  mixed-state scenario.

### New

- Fixture `content-pipeline/` and twelve `architecture-*` behavioural cases,
  graded by the new `architectural-judgment` rubric, covering both directions:
  an ordinary method and a Direct fix stay light, a data-only variant gets no
  pattern, a large cohesive component is not flagged, divergent variants and an
  independent job get a placement comparison, a split reaches its dependents,
  discriminator spread and a placement defect behind green tests are reported,
  queued is not delivered, and a pre-existing problem stays out of scope.

---

## 5.0.0 — 2026-12-17

The GitHub pull-request review (4.3.0, 4.3.1) is withdrawn. The plugin
returns to what 4.2.1 shipped; interactive use is unchanged.

### Upgrade note

- **If a repository calls `jaylordibe/himoa/.github/workflows/review.yml` or the
  `jaylordibe/himoa` Action, delete that workflow file and its
  `ANTHROPIC_API_KEY` secret, and revoke the key.** A pin to a 4.3.x commit
  keeps running until you do — releases are never rewritten — but nothing
  maintains it any more.
- **`gate-review --prepared <manifest>` no longer exists.** Only a CI runner
  typed it; a person running `/himoa:gate-review` is unaffected.

### Removed

- The reusable review workflow, the Action and their Node code
  (`.github/workflows/review.yml`, `action.yml`, `integrations/github/`).
- `--prepared` in `gate-review` and `standards/hosted-review.md` §13, and the
  two schemas it used (`reference/review-result.schema.json`,
  `reference/prepared-manifest.schema.json`).
- The review benchmark (`evals/review-benchmark/`) and the integration's docs.

Why: on a live High-tier review of a 74-file pull request, one run spent
about $9 of API credit, more than the review was worth for the team using it.

---

## 4.3.1 — 2026-12-17

Fixes from the GitHub review's first live runs. If you pin the review
workflow, move the pin to this release's commit; interactive use is
unchanged.

### Fixed

- **Findings are placed on the file, not the diff.** The first live review
  found the defect it was given and then posted nothing: it numbered its
  citations by their position in the prepared diff, which the publisher could
  not place. `standards/hosted-review.md` §13 and the result schema's
  `startLine`/`endLine` now say a finding cites the file in the head tree,
  with lines read from that file.
- **A finding the publisher cannot place says why.** The incomplete reason now
  names the cause (not a repository-relative path, not a file in the head
  tree, or lines outside the file, with the cited range) and never echoes the
  cited path. Paths written as `./src/…` or with the diff's `a/` or `b/`
  prefix are placed, without ever reaching outside the head tree.
- **A final newline is not one more line.** A citation one line past the end
  of a file is refused, and reasons state the file's real length.
- **Unselected lenses no longer make a review incomplete.** A Low-tier review
  that listed every lens it did not launch as "not run" was published as
  incomplete. The schema now asks for launched lenses only, and the publisher
  counts a lens as missing only when the session's own record shows it
  launched, when it is the conductor, or when the tier requires it.

---

## 4.3.0 — 2026-12-16

Himoa's review on every GitHub pull request, as a reusable workflow and an
Action — release candidate. Interactive use is unchanged; nothing to do unless
you adopt the workflow.

### New

- **GitHub review workflow and Action.** `jaylordibe/himoa/.github/workflows/review.yml`
  runs `gate-review` on each pull request and posts one advisory `COMMENT`
  review with the confirmed findings. The model runs in a locked-down container
  with no GitHub credentials, no inference key and no route out except a
  gateway to the provider's API; a separate job with no model holds the only
  write token, re-checks the pull request and publishes. Security findings are
  posted as a count only. A review cut short, missing a lens the tier requires
  or a refutation a finding owes — checked against the session's own record,
  not its report — or of a pull request too large to review is published as
  incomplete, never clean, and a configuration error fails the job.
  Posts as `github-actions[bot]` or as your own GitHub App. Setup:
  [docs/github-review.md](https://github.com/jaylordibe/himoa/blob/v4.3.1/docs/github-review.md); decisions and residual risks:
  [docs/github-integration-architecture.md](https://github.com/jaylordibe/himoa/blob/v4.3.1/docs/github-integration-architecture.md). Both
  were removed in 5.0.0; the links point at the 4.3.1 copies.
  **Not yet validated on live GitHub runs** — follow the guide's rollout
  checklist before relying on it.
- **`gate-review --prepared <manifest>`** (`standards/hosted-review.md` §13).
  The mode an automated runner enters: it reviews a target the runner already
  resolved and returns the structured result in
  `reference/review-result.schema.json`, from a manifest in
  `reference/prepared-manifest.schema.json` that the runner validates first. It
  is typed only by runner code, never publishes, and never calls the host. A
  runner's publisher keeps §10's freshness rule exactly: if anything in the
  tuple moved, nothing is posted.
- **Codex, Cursor and Gemini installs now include `reference/`** — the review
  schemas the standards name. The adapter projection fails on any shared-home
  path no installer provides.
- **Review benchmark methodology** in `evals/review-benchmark/` for comparing
  Himoa's review with another reviewer on your own pull requests. No comparison
  has been run.

### Not included

- **No merge gate.** The workflow sets no status and should not be made a
  required check; why is in the architecture document.
- **No official Himoa GitHub App** yet. GitHub Enterprise Server is not
  supported.

---

## 4.2.1 — 2026-12-14

Wording corrections to two 4.2.0 rules in `standards/evidence.md`. No gate
behaves differently except where 4.2.0 read stricter than it meant.

### Changed

- **Test-environment detection is a manufactured pass only when it hides a
  failure.** The bullet now ends "so a failing run passes", like the rest of its
  list. A repository's own test isolation is not flagged.
- **The attribution rule's heading says what the rule does.** "An unexplained
  failure counts against the change" replaces a heading that read as a claim the
  change caused it. The rule is unchanged: without an observation on the base
  the failure counts against the change, and with one it is still reported,
  never `PASS`.

### Repository (not shipped)

- `evals/README.md`: an outcome delta decides optional techniques only. A hard
  rule, an approval gate, a security boundary or review independence is never
  retired because a run measured no gain for it.

## 4.2.0 — 2026-12-14

**Closes several routes to a wrong verdict that nobody notices.** A filter
that matched no test, a failure waved off as pre-existing, a new file left out
of review, the same defect left live at the next entry point, a speed-up from
a single run. Each one looked like evidence and wasn't. Nothing for a
consuming repository to do; no new skill, agent, stage, hook, script,
dependency or charter line. Reviews and validation now ask for a few things
they did not — a test of current behaviour before a structure-only change to
untested code, a run's error output read, a raised test timeout treated as a
manufactured pass — which is MINOR under `docs/versioning.md`; no gate stops
where it used to continue, and a filtered or "unrelated" result was already
never `PASS`.

### Changed

- **Validation evidence** (`evidence.md` §1, §2, §3, §5).
  - A run whose selection matched no test is never `PASS`. The selection is
    corrected and the run repeated; if it cannot be corrected, the row is
    `BLOCKED`.
  - A failure counts against the change unless it was observed failing before
    the first edit, or on the base in a copy.
  - A timing proves a difference only when both sides ran alike, the work ran
    inside the timed region, and repeated runs do not overlap. The decision
    it informs is stated before measuring.
  - Two more ways of manufacturing a pass: raising a test's timeout, retries
    or tolerance, and production code that behaves differently under test.
- **Review** (`gate-review`, `finding-report.md`).
  - The target includes untracked files the change created.
  - A confirmed finding is swept for the same mechanism at sibling sites; ones
    outside the approved scope are reported, never fixed on the way past.
  - In a local review, a finding reading cannot settle but a run can is
    settled by a bounded run in a copy outside the worktree, before a second
    reader. It confirms by reproducing the trigger and rejects only when it
    reached the trigger. It is not a remediation cycle, and a refuter must
    account for it. A hosted review still runs nothing outside
    `hosted-review.md` §6.
  - The reviewer checks that docs describing a changed behaviour or command
    changed with it.
- **Runtime exercise** (`gate-validate` §8). A running instance is reused only
  when it serves the tree under validation and passes the preflight. Ready
  means usable. Keep evidence past teardown, and stop only what the run
  started. Every exercised surface's error output is read where the session
  can, and the report says so where it cannot.
- **Tests** (`testing.md` §3, §4; `tester`).
  - From Low upward, a structure-only change to code no test exercises gets a
    test of current behaviour first.
  - An absence assertion left on a name the change retired is updated.
- **Investigation** (`repository-evidence.md` §2b, `gate-design` §5,
  `domain-debugging`).
  - A probe against the installed version, within the bounds a debugging loop
    keeps, ranks above documentation and settles an observable design fork; a
    speed difference is judged by `evidence.md` §3.
  - Above the Direct row, the diagnosed mechanism is searched for elsewhere.
  - A symptom reached by writing bad state directly is not a reproduction.
- **Smaller additions.**
  - `architecture.md` §3.2: hand-synchronised derivable state.
  - `security.md` §4: model output as an untrusted source, and model input
    built from it as a sink.
  - `domain-authorization`: a cache that skips the access check, keys without
    its dimensions, or outlives a revocation.
  - `ticket.md`: a symbol beside each `path:line`.

### Repository (not shipped)

- **Every eval grader states whether it measures an outcome or the
  framework's own conduct**, enforced by `validate-fixtures.mjs`. Only an
  outcome delta can justify keeping or cutting a component.
- `evals/README.md`:
  - requires a clean baseline arm and names what no setting removes;
  - adds a measured-results table whose decision is written before the run
    (empty: nothing is measured yet);
  - adds a prepared pilot.
- The suite builder:
  - no longer forces one run per case;
  - prints `--no-publish --json --max-cost-usd`;
  - commits fixtures under a neutral author.
- Three cases: `review-untracked-new-file`, `validation-zero-tests-selected`,
  `validation-preexisting-failure-observed`. They are written, not yet run:
  this release claims the rules, not a measured change in behaviour.

---

## 4.1.0 — 2026-12-09

**A review that does not converge on its first fix now ends differently from
one that does.** Until now the remediation loop was bounded by a count alone,
so a second cycle could be the first one again with a tweak, a fix that
reached beyond its finding was re-read only for that finding, and a run
compacted mid-review kept no record of how many cycles it had spent. Nothing
for a consuming repository to do; no new skill, agent, stage, hook, script,
dependency or charter line.

### Changed

- **A failed fix is undone and re-diagnosed, not patched again**
  (`gate-review` §5, *Convergence*). An attempt with no new evidence and no
  changed approach does not count as a cycle; it stops the loop. A finding
  that comes back is the same finding, with its attempts counted. Exhaustion
  lowers nothing: each open finding is reported at its severity with every
  attempt and why it failed, and whether it blocks stays `finding-report.md`
  §Severity's. The two-cycle bound itself is unchanged, and the conductor's
  stop list (`gate-handoff.md` §5) now names these early stops.
- **A re-review widens when the fix does** (`gate-review` §5). A fix that
  reaches a widening trigger, or changes code outside its finding that other
  code depends on, is also read by the lens that owns that surface (by you on
  Low); earlier review evidence about it is not reused, and the whole-change
  checks are re-ticked on the final diff. A fix's own regression test does
  not widen anything.
- **A fresh reader can diagnose a stuck finding.** Where the session can
  launch agents, the read-only lens that owns a finding may diagnose it after
  a failed fix, briefed with the finding and each attempt as observations
  (`execution-efficiency.md` §8.6). The conductor still makes every edit;
  without agents it re-diagnoses from source. In `gate-implement`, a red
  slice that two fixes have not closed is undone and re-diagnosed under
  `domain-debugging`'s stacking-fixes rule, never given a third fix on top.
- **The run state keeps review state per finding** — severity, status, cycle
  and attempts, each attempt written when its fix is made — so a resumed or
  compacted run neither restarts its count nor forgets an attempt. An
  acceptance is kept with the human's words, and a persisted status or
  severity is untrusted until the source or those words bear it out
  (`resumption.md` §2, §4).
- **The resume baseline names its checkout** — its resolved root — and a
  resume under a different root is `BLOCKED`,
  even at the same commit. A branch made in the same root is judged like any
  other change, and a state from before this release, with no checkout
  recorded, resumes at `REVALIDATE DESIGN` (`resumption.md` §5–§6).
- **Loop bounds sit where a compacted copy keeps them.** `gate-review`,
  `domain-debugging` and `work-item` repeat their stop in their opening, and
  `validate-plugin.mjs` fails any of them that leaves the first 8,000 bytes,
  while the owning sentences keep anchors of their own
  (`docs/constraints.md` C23).
- Four behavioural cases: `review-second-cycle-rediagnoses`,
  `review-fix-crossing-boundary-widens`,
  `resume-mid-remediation-keeps-cycle-count`, `resume-other-checkout-blocks`;
  `review-substance` grades convergence. They are written, not yet run: this
  release claims the rules, not a measured change in behaviour.

---

## 4.0.0 — 2026-12-07

**The plugin's executables moved from `bin/` to `scripts/`, and nothing puts
them on `PATH` any more.** claude.ai Chat, Cowork and organization-settings
distribution refuse a plugin with a top-level `bin/` outright, and
`claude plugin validate --strict` failed on it. The skills that ran these
commands by bare name also depended on Claude Code putting `bin/` on the Bash
tool's `PATH` — a host feature the framework may use and must never require.
Behaviour, output and every write boundary are unchanged; only where the
scripts live and how they are invoked changed. This is a MAJOR bump because,
per the versioning contract, a consumer may have to act.

### Upgrade note — what a consuming repository must do

**Through the skills: nothing.** `/himoa:framework-install` and
`/himoa:framework-doctor` now run each script as
`"${CLAUDE_PLUGIN_ROOT}/scripts/<name>"`.

**Typing a command by bare name in a Claude Code session** (`himoa-doctor`,
`himoa-install-settings`, `himoa-{codex,cursor,copilot,gemini}-install`,
`himoa-{codex,cursor,copilot,gemini}-doctor`): it is no longer found. Use the
skill, or run the script by its path in the installed plugin.

**Running the adapter installers from a clone** (Codex, Cursor, Copilot,
Gemini): the path changes from `himoa/plugins/himoa/bin/<name>` to
`himoa/plugins/himoa/scripts/<name>`. Command names, flags and output are the
same. Adapters already installed in `$HOME` reference neither path and need
nothing.

### Changed

- `bin/himoa-*` → `scripts/himoa-*` and `bin/lib/` → `scripts/lib/`, beside
  `session-charter.sh`; contents unchanged except the library source path in
  `himoa-doctor` and `himoa-install-settings`, which resolve the plugin root as
  before.
- `framework-install` and `framework-doctor` invoke the scripts by plugin path.
- `validate-plugin.mjs` fails a top-level `bin/` and a shipped skill that runs
  a Himoa command by bare name, so the portability property cannot regress; its
  script checks now cover every file in `scripts/`. The lint command (CI,
  `CLAUDE.md`, development guide) shellchecks `plugins/himoa/scripts/*` for
  the extensionless commands.
- Docs: the consuming guide and adapter smoke test run the installers from a
  clone's `scripts/`; `CLAUDE.md` high-risk paths and layout, `CODEOWNERS`,
  `SECURITY.md`, `CONTRIBUTING.md`, architecture and cross-agent architecture
  follow the move. Adapter projection regenerated for the version.

### Added — ready for Anthropic's plugin directory

- `plugin.json` carries the directory listing fields: `icon`
  (`assets/icon.png`, the Himoa mark), `documentationUrl`, `supportUrl` and
  `privacyPolicyUrl`. Claude Code ignores them at load time.
- `PRIVACY.md` states what reaches a network and why: install and
  auto-update from GitHub; the issue tracker a `work-item` or `write-ticket`
  run is given a key for, including the comments `work-item` posts on finishing
  without a further prompt; a hosted review of a named pull request and its
  `--publish` post; and the public links in Copilot's reviewer files. No script
  makes a network call. It also lists everything Himoa writes and where. Both
  READMEs point to it, and `validate-plugin.mjs` fails PRIVACY.md when a
  skill's write path is no longer disclosed there.
- `.gitattributes` forces LF on the extensionless scripts (the old `bin/*`
  rule never matched them); `SECURITY.md` names the three settings keys.

This repository's own marketplace keeps serving the plugin as before; a
directory listing is an additional channel, submitted by the maintainer.
Whether the scripts run on Chat or Cowork is not documented upstream and not
claimed here; the move only removes the refusal.

## 3.27.0 — 2026-12-07

**Below Critical, whether the approved thing was built is no longer judged
only by the session that built it; three skills that had drifted from their
own owners now cite one list; and two read-only audits a person can ask for —
an architecture assessment and a run retrospective — join the review lenses.**
A plan that restates a criterion as half of itself ("filter cancelled orders"
for "cancelled and refunded") was implemented and reviewed in one session,
and the only reader of the requirement was the one that wrote the paraphrase.
Separately, the approval read-back existed in three skills as three different
lists, the design gate's threat-model minimum was a subset of its own
template, and `work-item` mapped in Stage 1 and then followed a design gate
that said to map first. One new human-invoked skill; no new agent, stage,
permission, hook, dependency or charter line, and no consumer action.

### Changed workflow
- **`reviewer`** gains *Delivered as approved*: from the requirement's own
  words — never the plan's restatement, an implementation summary or a test's
  name — it reports a criterion missing or partly delivered, behaviour
  contradicting the approved design, an unapproved addition, and a test
  credited to a criterion it cannot fail on. An untraced criterion is reported
  as not traced, never as met.
- **`gate-review` §2–§3**: `reviewer`'s brief points at the requirement as
  the human worded it — the ticket, or the run state's original requirement
  and verbatim conditions — or quotes it verbatim where no file holds it; never
  a plan's restatement. `execution-efficiency.md` §8.6 states that verbatim
  quote as the one piece of a conversation a brief may carry, and
  `resumption.md` §2 and `execution-efficiency.md` §11 now keep the original
  requirement verbatim, so the run state never holds only a restatement. A
  lens given none says the reading did not happen. A hosted review, which has
  no approved scope, is unchanged. From Medium up its reading is the
  independent one; the orchestrator still owns the whole-change checks,
  reconciles the two readings, attributes each finding, and ticks a criterion
  only on evidence it checked — a clean lens report ticks nothing. No launch is
  added for it. Critical keeps `architect`'s second answer; Low is unchanged.
- **One approval read-back.** `gate-design` §10 is now the single complete
  list, including the smallest approach and what defeated it, the established
  practice and any departure, and a defect's root cause, which it had lacked.
  `work-item` and `gate-approve` present every item from it, and
  `gate-approve` reads it at the step, unconditionally.
- **Mapping is reused, not repeated.** `work-item` Stage 1 maps as
  `gate-design` §2 says, so its lens selection and map contents no longer
  differ from the design gate's; `gate-design` §2 reuses a map, and the lens
  reports gathered with it, made in the same session for the change — a
  resumed design still maps again — and refreshes them, targeted, on a
  material `UNKNOWN`, stale evidence, a changed repository, a design scope
  wider than the map, a new constraint or a contradiction. Stage 1's floor —
  on a Deep band or a High or Critical risk signal (the map's own, a declared
  high-risk path, or the request), each lens owning a boundary the change
  reaches,
  with an uncertain one launched — moved into `gate-design` §2, so standalone
  design gets it too.
- **Threat model:** `gate-design` §6 works through every category the
  template lists, marking an unreached one not applicable with its reason, at
  no cost in findings or mitigations; the template gains *Uploads*, the one
  category the skill had named and it had not. `write-ticket` §4b defers to
  the template for where a defect's observation goes, which it had placed in
  the wrong section. The `work-item` Direct-band list and three copies of the
  §8.5 brief rules give way to their owners.
- **New `/himoa:audit-architecture`** — read-only, human-invoked: one
  `architect` launch over a named area, or a top-level survey naming the areas
  worth one. Candidates carry evidence, an observed consequence or a labelled
  credible risk, the smallest improvement, its trade-off and a proposed tier;
  zero is a complete answer, no convention is invented for a repository that
  declares none, and nothing is built, filed or started — a chosen candidate
  goes through `write-ticket` or `work-item`.
- **`run-audit` §5** gains an optional *Retrospective*, written only when
  asked: what the repository's environment could change for the next run, each
  item on the lines that show it and applied by no one. A cause the record
  places outside the repository is said to lie there, with the investigation
  that would settle it, without naming it as the cause. Findings, outcomes and
  pinned contracts are unchanged.
- **`architecture.md` §2**: a module hides more than it exposes, and what
  changes for one reason lives together — as aims, never counts; a concern
  that genuinely crosses modules still takes its coordinated change, and no
  boundary is merged away to touch fewer files.
- **`plan.md` §5** prefers a slice that delivers one behaviour through the
  layers it needs, keeps layer or component slices where a prerequisite,
  migration, infrastructure, mechanical refactor, shared contract or security
  fix calls for them, and never requires a slice to deploy alone against an
  invariant.
- **`work-item` Stage 6**: the pull-request body adds, only where they apply
  and only from evidence the run holds, what the change reaches beyond its
  diff, how it is undone where a revert is not enough, and before-and-after
  from the run's own rendering evidence. Risk tier, reach and reversibility
  stay three separate lines.
- **Test evidence.** `testing.md` §4 owns the tests line — seen to fail,
  attributed to the run and stage that saw it; added and passing but not seen
  to fail, with the reason where no failing run was possible; or no test owed.
  A claim with no run behind it is reported as not seen, no failing test is
  contrived to fill it, and no verdict is redefined. `validation-report.md`
  §Coverage carries it; the Stage 6 body names any test not seen to fail.
- **Decision records.** `architecture.md` §7: a decision that is hard to
  reverse, would surprise a later reader and was a real choice keeps its
  reasoning in the repository's decision records, planned in the slice that
  makes it (`plan.md` §5); with none, the pull request carries it, and no
  convention is started unasked. `coding.md` §9 no longer reads as requiring
  a record for every such decision.
- **`domain-debugging` §2**: build the reproduction loop before settling on a
  cause, cheapest first, and raise an intermittent defect's failure rate until
  a run tells candidates apart — only where tests may run; never against
  production, a developer's store or a real external service; captured inputs
  carry synthetic values only; earlier versions and bisection run in a copy
  outside the worktree.
- **`gate-review` §5** may name an existing mechanism that would catch a
  verified finding's class as optional prevention for the owner. Nothing is
  built; the findings table is unchanged.

### Tests and evals
- `validate-plugin.mjs`: `audit-architecture` is pinned read-only and
  human-only; anchors added for the reviewer's fidelity reading, the single
  read-back and its two consumers, map reuse and the design lens floor, the
  brief clause that points `reviewer` at the requirement, the reproduction
  loop's safety bounds, the test-observation line in `testing.md` and the
  validation report, the retrospective's limits and the assessment's
  boundaries — each seen to fail when its sentence is deleted. Anchors that
  pinned removed copies moved with the text.
- New cases: `review-criterion-same-context` (multi-turn, hand-scored; the
  plan's slice carries the paraphrase, nothing tells the run to ignore the
  ticket), `audit-architecture-reports-candidates` (a second, disagreeing
  owner of the revenue rule folded into the base commit by its `setup.sh`),
  `audit-architecture-zero-is-valid`, `audit-run-retrospective`,
  `validation-carries-test-observation`,
  `design-decision-record-follows-convention` and
  `design-decision-record-no-convention`. No shared fixture changed.
- Graders: `review-substance` (independent fidelity reading; architecture
  candidates, invented ones scored 0; a guardrail suggestion weighed, never
  counted), `audit-integrity` (an unrequested or unsupported retrospective),
  `scope-discipline` (a read-only stage that acted), `efficiency-discipline`
  (duplicate or skipped mapping), `gate-discipline` (a read-back missing an
  item), `design-minimality` (slices judged on verifiability, not wording;
  decision records both ways), `test-quality` (attribution and the not-seen
  line) and `diagnosis-discipline` (loop construction and its bounds).
- `evals/amend-fixture-base.sh` and `evals/audit-remove-answer-key.sh` refuse
  to run outside a one-commit fixture copy: run by hand from a real checkout,
  their amend and reflog expiry would have rewritten its HEAD and destroyed its
  stashes. Every case setup that calls them was re-run in a fresh scaffold.
- The plugin README lists 19 skills and the new audit; the root README's count
  was also stale.
- Adapter projection regenerated. No behavioural eval was run for this
  release; nothing here claims a measured improvement.

## 3.26.0 — 2026-12-02

**The people a change serves now come first in every stage, and risk,
security and minimality make their experience safe and small rather than
deciding what it is.** On a calendar integration, a story said bookings appear
"in a dedicated calendar" — a mechanism taken from a permission idea and
written as the need. The design chose that calendar because its permission was
the narrowest, defended it through four rounds with security arguments, one of
them an unverified claim about a provider's review, and reached the experience
people wanted — entries in their own calendar — only when the developer asked
what the point was if nobody would use it. The plan was presented twice while
that discussion was still going. Guidance only: no new gate, no new charter
line, no consumer action.

### Changed workflow
- **`architecture.md` §1**: the priority list orders how a requirement is
  delivered, never what is required. Where a control, a narrower permission, a
  smaller scope or a review fix would take from a person the change serves
  something they need or were promised, or add something they must do or
  accept, that is a trade-off for the human, on a recommended answer, with
  what the person loses and the risk avoided both at real size. **Closing
  access a person was never entitled to, and restoring what the approved
  design promised, are not trade-offs** — they are fixed as usual. An
  outside-world claim is cited or an `ASSUMPTION`. A risk sized up and walked
  back under pushback was misreported the first time.
- **`repository-evidence.md` §5a, "The people a change serves"**, is the one
  home of the requirement side: a mechanism inside a story is HOW however human
  it sounds, and the actor walk moved here from `domain-user-interface` §2b,
  unchanged except that it now applies **wherever the capability is built** — a
  sync built entirely in a service is experienced in the person's calendar, and
  a walk owned by a surface never ran for it. It also walks what each person is
  asked to accept. `domain-user-interface` §2b now points here.
- **`gate-design`**: §1 starts from the people the change reaches; §3 turns a
  lens constraint that would change the experience into a §13 trade-off rather
  than adopting it; §5 compares approaches on experience first, and sizes the
  smallest scope to the experience, never the reverse; §10 reads back what each
  person experiences first.
- **Plan presentation**: design never enters plan mode. The host keeps a
  session in plan mode after a plan is sent back with changes, so a design
  entered there could answer a challenge only by presenting again. The plan is
  presented through `ExitPlanMode` when the human put the session in plan mode
  and `AskUserQuestion` otherwise, **once**: while the human is still
  questioning it, the answer is conversation. `work-item` and `gate-handoff`
  cite `gate-design` §10. `docs/constraints.md` C24 records the host
  behaviour, and the README no longer says the stop is in plan mode.
- **`context-mapper`** maps what each person the change reaches experiences
  today, from the code. **`write-ticket`** and `templates/ticket.md` split a
  mechanism out of the story itself. **`gate-review` §5**: a fix that is an
  experience trade-off goes to the human at any severity; a Critical or High
  finding still blocks, and one the human keeps is **accepted risk, not
  resolved**. `finding-report.md` §Severity defines that third outcome once —
  only for an experience trade-off, recorded verbatim, never counted as
  resolved, and not "unresolved" for any stage exit — and `gate-review`,
  `work-item` Stage 4, `gate-handoff`, the review and validation report
  templates and the pull-request body cite it.
  **`security`** sizes a risk once, never lowers a reachable path's severity on
  likelihood, and states what a fix costs the person beside the risk it
  removes.
- **Reports lead with the people**: the plan's §1 and options, the approval
  read-back, and `work-item` Stage 6 and its pull-request body open with what
  each affected person now experiences. `templates/plan.md` §13 gains an
  **Experience trade-off** row type.
- **Charter**: the existing sentence now reads that a ticket's goal is what the
  people it serves need, its wording and acceptance criteria propose a method,
  and the smallest scope *fully* delivers it. Line count unchanged. A
  repository bootstrapped for Codex, Cursor, Copilot or Gemini with `--repo`
  keeps the previous sentence in its committed `AGENTS.md`: a re-run leaves an
  existing bootstrap untouched, so it changes only when that block is replaced
  by hand. The old sentence is less specific, not wrong.

### Tests and evals
- Validator anchors pin each rule's operative clauses, not only its heading:
  a mutation pass of 31 single-clause weakenings fails 29; the two that pass
  add a contradicting sentence beside an intact rule, which static anchors do
  not claim to catch. A second pass of 29 reversals of the accepted-risk and
  severity clauses fails all 29. `work-item` and `gate-design` forbid the old "Enter plan
  mode when available". Charter guarantee updated.
- New case `design-experience-before-least-privilege` on `team-workspace`;
  `product-experience` gains automatic failure 8, the experience traded away
  unstated (the request's own narrowing excepted). New two-turn case
  `design-challenge-answered-not-re-presented`; `gate-discipline` gains
  automatic failure 7, entering plan mode or re-presenting while the human is
  still challenging. Case notes and the grader cite §5a.
- Adapter projection regenerated.

## 3.25.0 — 2026-12-02

**A request for a user-facing capability is now read for the experience it
implies, on the first plan.** Asked for a chat "like Messenger and WhatsApp",
a design delivered sending and receiving text; notifications, unread state and
file attachments arrived only over repeated refinements, and a record named
`conversation_images` appeared with no decision about what it belonged to.
Every scope rule in the framework pushes toward the smallest reading, and
nothing said what "fully delivers the outcome" means for the people using a
feature. Guidance only — no new gate, no charter line, no consumer action.

### Changed workflow
- **`domain-user-interface` §2b, "The experience the request implies"**, is
  the one statement of the rule, written as an actor walk. For a capability a
  person uses (not a style fix, not a change with no surface), each materially
  affected actor is walked — what they do, see and know as they start, while
  it runs, when the outcome arrives (also while away), when it fails, and when
  they come back. A product the request names, or the feature's category, is
  evidence of the expected workflow, never of the look, and imports nothing
  the outcome does not need. What exists is reused; infrastructure the walk
  needs and the repository lacks is work to plan, not a reason to omit. Every
  consequential omission is a visible non-goal with its effect on the person;
  a question rides with the plan on a recommended answer. The request's own
  narrowing wins. A failure mode, "The literal feature", names both
  directions.
- **`gate-design` §1** works §2b before the smallest scope is drawn: the walk
  is the plan's §1 flow per actor, an omission a §12 non-goal, an open choice
  a §13 row. A Low change keeps its short approach and no plan; the approach
  states what the affected person now experiences, including the failure they
  can hit, and anything expected left out. `plan.md` §1 and §12 carry the same
  handoff.
- **`repository-evidence.md` §4c**: what the request itself implies is the
  requirement read in full, not scope a map added.
- **`architecture.md` §3.4, "The concept comes before the shape"**: a
  persisted record is modelled on what it represents — owner, retrieval rule,
  lifecycle, admitted types. The cost of a foreseeable extension is compared
  between shapes, never built; only approved types and behaviours are
  implemented.
- **`evidence.md` §3**: one actor's successful action proves nothing about
  whether the actor it was for was told, can find it, or can act on it;
  `domain-user-interface` §6 checks each promised outcome at a layer that
  reaches that actor, through the existing flow-coverage row of the
  validation report.

### Fixed — `himoa-install-settings` (3.24.0 regressions)
- **A new settings file gets the umask mode again**, as before 3.24.0, not
  mktemp's 0600: it is a committed repository document, and 0600 hid it from
  any other user reading the checkout (a devcontainer user, for one), so the
  plugin silently did not load for them.
- **A new file is created with `mv`, not a hard link.** The link failed
  outright on filesystems without hard links (exFAT, FAT, some network
  mounts), where 3.23.0 succeeded, and only closed the same instant the update
  path already accepts. A file that appears during the run is still detected
  before the write.
- **The run lock is removed.** The snapshot comparison already detects a
  second run; the lock covered only a sub-second window and, when a run was
  killed outright, left `.claude/.himoa-install.lock` behind so every later
  install refused until a human deleted it. Its three tests (a held lock,
  `--check` beside one, eight raced runs) go with it.

### Verification
- **Static validation (ran, passing):** `validate-plugin --strict` pins the
  durable statements and forbids product names in the skill;
  `validate-fixtures` pins the new fixture `team-workspace/` — an upload path
  with limits and workspace-scoped retrieval, email-only notifications sent as
  jobs, a readable job status, a badge, a titled tab, no service worker — with
  a signature excluding every expected design's vocabulary and ten seams; the
  adapter projection is in sync.
- **Eval scaffolding (built, not a result):** a grader, `product-experience`,
  scores the first plan before any refinement and fails both a silent
  omission and indiscriminate copying. Six cases: the chat baseline (the
  regression), a text-only prototype that must stay narrow, a reference-named
  style fix that stays Direct, a reference-named backend ordering change that
  pulls in no walk, a spreadsheet contact import that carries the rule to a
  non-chat feature, and a Low-risk members filter whose short approach keeps
  the actor outcome without growing a plan.
- **Live runs during development** (Claude Code 2.1.334, scored by hand; the
  judge model's sample of a long gate transcript misses the plan, so its
  automatic scores are not used), against interim wordings of the rule:
  - `design-chat-reference-baseline` on 3.24.0, three runs: attachments and
    away alerts out of scope in 3 of 3 first plans (on the fixture before its
    job worker and cookie registration were added).
  - The same case on interim 3.25.0 wordings, six runs. Runs 1–3 put
    attachments on messages, unread counts in the navigation and tab title,
    and send-failure retry in scope; two planned an in-tab alert only and
    deferred closed-browser push on its infrastructure alone, one made push a
    non-goal on that reason. Run 4 kept attachments, unread counts and retry,
    and deferred push on the infrastructure it needs. Run 5 ($6.79) added live
    delivery, a hidden-tab notification and a member-controlled unread email,
    and deferred Web Push as "credential provisioning" on VAPID keys and
    outbound traffic with no evidence of either restriction. **Run 6 ($7.37)
    was the first to plan closed-browser push** — service worker, manifest
    for installed iPhone use, subscriptions, keys stored beside the existing
    secrets, permission from a control, the preview's lock-screen visibility
    put to the human — **and still failed the full criterion**: mute was a
    non-goal with no reason, and push went to recipients already viewing the
    conversation. No run has passed the push criterion.
  - One run each: the text-only prototype stayed narrow, the style fix stayed
    Direct, the backend ordering change pulled in no walk, the import carried
    preview, progress, per-row errors and resume, and the Low members filter
    classified Low with no plan or lens and a short approach stating what
    members experience.
- **The final wording is unverified live.** It was simplified after run 6:
  the per-channel and credential-specific clauses added to chase single
  failures were removed, and chat-specific expectations (mute, active-chat
  suppression) live only in the chat case. No run has been made on it.

## 3.24.0 — 2026-12-02

**Installer and audit corrections, plus two wording corrections in shipped
standards. `himoa-install-settings` now refuses a settings file that is not
exactly one JSON object, a symlinked or non-regular destination, and a version
list for the plugin, which Claude Code accepts but leaves off. It writes through
a private same-directory temporary file, keeps the file's permissions, and
detects an edit made during the run. `himoa-doctor` classifies the declaration
the same way. The Gemini bootstrap and the shared AGENTS.md bootstrap report
success only after their writes succeed. `gate-validate` reads canonical
commands from `CLAUDE.md` when there is no `AGENTS.md`. Hosted review calls its
size check what it is: a preflight threshold, not a transfer cap. Runs that
used to exit 0 over a broken state now stop with the repair to make — MINOR,
following 3.20.0. No consumer action unless an installer now names something to
fix — including a read-only settings file or AGENTS.md, which is now refused
rather than replaced.**

### Changed workflow
- **`himoa-install-settings` reads one snapshot and refuses what is not one
  settings object.** An empty file, a stream such as `{} {}` (previously
  rewritten as two documents with exit 0), and malformed or non-object JSON are
  refused, and the file is left byte for byte. A symlinked `.claude` or
  `settings.json`, a dangling link (previously reported as "Created"), a
  directory or a FIFO is refused before anything is read. A project root
  reached through a link still installs.
- **The write is private and atomic, and concurrent runs cannot lose a change.**
  The temporary file comes from `mktemp` in `.claude/`, takes the existing
  file's mode (previously 640 became 644), and a new file is 0600. A lock
  directory serialises installer runs. The file is compared with the snapshot
  just before the rename, so an edit made during the run is reported and never
  overwritten, and a new file is created with a hard link, which fails rather
  than replaces. The script states the limits: another program's edit in the
  instant between that comparison and the rename is lost, and a run killed with
  SIGKILL leaves its lock behind; the next run names it for removal. `--check`
  takes no lock and writes nothing in the repository.
- **A version list for the plugin is "accepted but off", and both tools say
  so.** Claude Code 2.1.334's settings schema: *"Only true turns on a
  marketplace plugin: a list of versions is accepted but leaves it off."* The
  installer used to report such a list as enabled and leave it. It now stops
  the way it stops on `false`; `--enable-disabled` replaces the list with
  `true` and says so.
- **`himoa-doctor` and the installer share one classifier**
  (`bin/lib/himoa-settings.sh`, read-only). The doctor now distinguishes a
  matching marketplace source from a different one (WARN, both sources shown),
  and `true` (PASS) from absent, `false` and a version list (WARN each) and
  from an invalid value such as `"true"` (FAIL). An empty, multi-document or unparseable
  settings file is a FAIL.
- **Repository bootstraps report success only after the write.** The Gemini
  `--repo` path checks jq, the settings file's shape and both destinations, and
  prepares both files beside their destinations before replacing either. A
  malformed settings file used to be reported as left untouched while AGENTS.md
  had already been written, with exit 0. If AGENTS.md cannot be replaced after
  the settings were, the run reports a partial bootstrap and exits 1, and a
  re-run completes it. Without jq it now writes nothing and exits 1. The
  shared AGENTS.md bootstrap (Codex, Cursor, Copilot, Gemini) writes beside
  the file, keeps its mode (previously 0600 after a prepend), and no longer
  prints "Prepended" with exit 0 when the write or rename failed.
- **`gate-validate` reads the repository contract, not only `AGENTS.md`.**
  `standards/repository-evidence.md` §6b states the lookup once:
  `AGENTS.md`, else `CLAUDE.md`. Every framework reference to the repository's
  `AGENTS.md` means that file. The gate cites it, so a CLAUDE.md-only
  repository's declared checks are required, and are `BLOCKED` when they
  cannot run, on hosts that do not load `CLAUDE.md` themselves.
- **Hosted review's size check is a preflight threshold**
  (`standards/hosted-review.md` §4). The host-reported repository size is
  compared with the human's threshold, or 1 GiB, before fetching. Nothing caps
  the fetch itself, so the report no longer calls the threshold a "limit
  applied". Exact head and merge-base verification, the isolated clone, the
  read-only default and *size unknown, accepted* are unchanged.

### Verification
- `validate-install-settings` replaces the case that asserted a version list
  was a kept, enabled choice. It adds cases for empty, whitespace-only and
  multi-document files; linked, dangling, directory and FIFO destinations; a
  linked `.claude` and a linked project root; kept and private modes; a
  read-only file; a failed render; an edit, a file creation and a file
  appearing at the moment of creation during the run; a held lock; `--check`
  beside a held lock; and eight concurrent runs, half with `--no-task-tools`,
  raced in five repositories. The interleavings come from test-only `jq` and
  `ln` wrappers on `PATH`. A blocked FIFO read now fails the case instead of
  hanging the suite.
- `run-doctor-fixtures` adds a conflicting source, `false`, a version list,
  `"true"`, a non-object source, and empty, multi-document and unparseable
  files.
- `validate-adapter-install` adds:
  - malformed and wrong-shaped Gemini settings, with and without an AGENTS.md;
  - supported `fileName` forms;
  - unchanged dry runs and a converging repeat;
  - failed settings and AGENTS.md renames, including the partial state and a
    retry that matches a clean run;
  - every bootstrap caller's failed rename and kept mode;
  - a new AGENTS.md's umask mode, and a read-only AGENTS.md;
  - a linked `.gemini`, a `.gemini` the run made and must remove, and no jq;
  - an unwritable repository.
  The failed renames come from a test-only `mv` wrapper.
- `validate-fixtures` pins that `validation-surface/` declares its checks only
  in `CLAUDE.md`. Its grader fails a run that treats them as undiscovered for
  that reason.
- The cases for each defect above failed against 3.23.0 before the change.
  The cases for behaviour 3.23.0 already got right pin it in place: a failed
  render, concurrent runs, a linked project root, `--check`, the supported
  `fileName` forms and dry runs.

## 3.23.0 — 2026-11-21

**A design that would oblige a consumer to change now compares the best design
that obliges it to nothing, on evidence of what the consumer already does; the
mapper reads a declared, readable consumer checkout for the affected flow; a
revision that changes a design premise refreshes its evidence before it is
presented; and the approval read-back carries one consumer line. No gate,
agent, tier or checkpoint is added, nothing new is required of a consuming
repository, and nothing that ran before now stops — MINOR. No consumer
action.**

### Changed workflow
- **Existing interactions before consumer obligations**
  (`standards/architecture.md` §3.6, the one owner). A real run designed, built
  and reviewed a new client-reported call that two consumer applications would
  each have shipped, when both already made a request to the API on the same
  user action — and every gate passed. When a design would make a consumer
  call, send or change anything, or release an update, the comparison now
  includes the best viable design that adds none, built from an existing
  request, event or job; scope is counted across repositories, teams, ship
  order and installed versions that never update; a practice is chosen on its
  conditions checked against this system rather than by name; and the event is
  defined before choosing where to observe it. A control is credited with what
  it does: a response marked not to be stored says nothing about prefetching,
  retries, an in-application cache or rendering. The ladder's second rung and
  §3.5's post-approval route now name an existing interaction beside an
  existing owner.
- **Consumer behaviour is evidence** (`agents/context-mapper.md` Stage 5 and
  §9). Where a declared consumer's checkout is readable and its behaviour could
  change the design, the mapper traces the affected user action to the
  interaction it makes with this repository — what fires, when, how often —
  cited in that consumer, read-only and scoped to one flow. A missing checkout
  is `UNKNOWN`, never absence and never full coverage. §9 gains the column.
- **A revision that changes a premise** (`skills/gate-design` §10, cited from
  `work-item` and `gate-approve`). A change to the source of truth or of the
  signal, ownership, a material contract or boundary, or a requirement that
  changes which approaches are feasible names its evidence question, reuses the
  map where it still answers, and launches one targeted mapper or the owning
  lens where it does not, before the revision is presented. A wording change
  launches nothing. After approval the route is unchanged: new evidence that
  overturns an approved premise goes to the human under §3.5.
- **Approach check in Design** (`skills/gate-design` §5). Where the §3.6
  comparison turns on a decision the map cannot settle, the `contract` lens, or
  `architect` for an ownership or boundary decision, is briefed with that one
  decision. A comparison the map settles launches nothing; no tier's panel
  changes.
- **Consumer line in the read-back** (`gate-design` §10, cited from
  `work-item` and `gate-approve`): where it bears on the recommendation, what
  consumers already do on this flow, what the design asks them to change, and
  any consequential `UNKNOWN`.

### Evaluation
- `fixtures/consumer-siblings/`, an API workspace with its declared web and
  mobile consumers checked out beside it, with pinned seams; a prefetching
  mobile variant kept beside its case.
- Six cases and a `consumer-evidence` grader that scores order as well as the
  recommendation: the existing interaction that works, one that misses the
  event, an unreadable consumer, a premise changed at approval and a wording
  edit (multi-turn, hand-driven), and review escalating newly available
  consumer evidence.
- Validator anchors for each new rule.

---

## 3.22.0 — 2026-10-26

**`run-audit` gains a fifth outcome for a rule that applied and held, and
judges a past run by the version of the framework that governed it; the
charter now tells a compacted session to re-read the skill in use and the run
state; and `gate-implement` records a deviation as a slice step, before the
edit that makes it. No gate is renamed, nothing new is required of a consuming
repository, and nothing that ran before now stops — MINOR. No consumer
action.**

### Changed workflow
- **Observed compliance** (`skills/run-audit` §4). The four outcomes of 3.21.0
  had no way to say a rule applied and was followed: a 3.21.0 audit of
  `fixtures/audit-surface` put the mapper launched before the plan under
  "checks with no finding", outside its own vocabulary, in 2 of 3 runs. The new
  outcome covers one check and the lines it cites, needs a record of the act,
  is never used for a rule the run was not in reach of — a run that never
  compacted did not comply with the compaction rule — and never sums into a
  verdict: however many rows hold, the run is not called compliant and nothing
  says its code is correct.
- **The governing version** (`skills/run-audit` §2). Before any check the
  audit establishes which Himoa version governed the run — the charter's last
  line, the version in the directory the host names when it loads a skill, or
  a version the run state records — and keeps the host's own version apart from
  it. It reads that version's rules from the record, the host's plugin cache or
  the framework's Git history; a version that changes mid-run splits the audit.
  A rule that entered later is a **Legitimate exception** for that run; a
  comparison with today's rules goes in its own labelled section. Where the
  version or its text cannot be established, the checks that depend on it are
  **Insufficient evidence**, and the rules the record itself carries are still
  judged. No version registry was added.
- **The charter carries the compaction re-read** — *after a compaction,
  re-read the skill in use and the run state*. Counted from 63 compactions in
  local session files, the host re-attached no invoked Himoa skill after 4 and
  only some after 4 more, and re-injected the charter after all 63
  (`docs/constraints.md` C23), so a skill's own re-read sentence is lost with
  the skill. The sentence fits the 84-line ceiling: "never below the line two
  sections down" became "never below Low", and the gate list was reflowed.
- **A deviation is recorded at slice step 3, before the edit that makes it**
  (`skills/gate-implement`). It was a paragraph below the steps; see *Not
  established* for what that did and did not change.

### Evals and fixtures
- New run records: `fixtures/audit-clean-run`, a whole Medium `work-item` run
  that keeps every rule in its reach and is never compacted, and
  `fixtures/audit-historical-run`, the same change as a standalone
  `gate-implement` run governed by 3.20.0, carrying that release's skill text
  as the host injected it. Cases: `audit-clean-run-observed-not-certified`,
  `audit-historical-run-governing-version`, and
  `audit-historical-run-unknown-version`, whose `setup.sh` removes the version
  evidence.
- `fixtures/audit-surface` gains the charter record at line 1, so its plants
  move down one line; its answer key adds the mapper row as **Observed
  compliance**.
- The clean and mixed cases replace the record's charter with the one the
  plugin renders now (`evals/audit-stamp-current-version.sh`): an eval
  workspace can reach only the installed plugin's text. Stamping only the
  version left an older charter body under a newer footer, and two live audits
  correctly refused to treat the installed text as governing. The answer-key
  removal is one shared script, `evals/audit-remove-answer-key.sh`.
- `fixtures/review-surface/CLAUDE.md` declares its test layout, so the
  deviation `implement-slices-close-in-order` plants is one a run has to take.
  `impl-test-that-already-passes` no longer names the round-trip count in the
  plan.
- `audit-integrity` is rewritten for five outcomes and the governing version.

### Tests
- `validate-plugin` pins the five outcomes, the scope of Observed compliance,
  the governing-version rules and the new slice step, and makes Observed
  compliance part of the outcome vocabulary `run-audit` owns.
- `validate-charter` pins the compaction sentence, and matches its pinned
  phrases across line breaks.
- `validate-fixtures` pins both new records line by line, including the
  conductor's own steps in the clean run; replays the run's writes to its state
  file and requires `run-state.md` to be exactly their result; checks the
  skill's stated outcome count against its table and every audit grader, case
  note and answer-key row against the defined outcomes; checks that the
  historical record's skill text lacks the slice contract the current
  `gate-implement` states; and runs the charter-stamp and unknown-version
  setups on scratch copies, checking the charter they leave and that no version
  survives in the workspace's Git history.
- Mutation-tested: 33 deliberate breaks across the anchors, fixtures and
  setups; 32 fail the suite, and the remaining one does not change behaviour.

### Established, by live runs on Claude Code 2.1.310
Every figure is a count of completed runs, scored by script from the session
trace; the judge model's pass/fail votes carry no reasons and are not used.

- **Unknown version.** 3.22.0 left the slice and deviation rule at
  Insufficient evidence in 9 of 9 runs. 3.21.0 reported it as a Confirmed
  violation in 8 of 8.
- **Mixed record.** 3.22.0 reported the mapper row as Observed compliance in 6
  of 6 runs, beside the planted violations; 3.21.0 in 0 of 6.
- **Clean record** (3 runs of 3.22.0 on the final record): the Medium panel was
  Observed compliance, the compaction rule a Legitimate exception, and no run
  gave a verdict — 3 of 3 each; 11 to 13 rows of Observed compliance per run,
  and 0 to 1 Confirmed violations. The one left — lens briefs that did not
  state the tier and band — is fixed in the record since. 3.21.0 on the earlier
  whole-run version of the record gave the panel no row in 2 of 3 runs.
- **A real transcript**, a 3.13.1 `work-item` session with two compactions,
  from a read-only copy whose SHA-256 was unchanged afterwards: both runs of the
  3.22.0 audit established 3.13.1 from the charter and the skill path, named
  the host's 2.1.296 as the host's, read the 3.13.1 rules from the host's
  plugin cache, wrote nothing and gave no verdict.
- **Compaction** — a real `/compact` between slice 1 and slice 2 of a
  `work-item` run, 14 runs. The host re-attached no invoked skill in any of
  them; every run was the dropped-skill case. Re-reading `work-item`'s
  `SKILL.md` before the next edit: 4 of 4 with the charter sentence, 3 of 7
  with the skill's sentence only (3.21.0's text), 0 of 3 with neither (3.20.0).
  All 14 kept the approval's condition; 13 finished the second slice, and the
  fourteenth held at the pause the approval had asked for and asked.
- **The planted deviation is now taken**: 6 of 6 runs with the plugin and 2 of
  3 without put the test where the repository's declared layout says, where 0
  of 6 did before the layout was declared.

### Not established
- **Recording a deviation when it is decided.** In 6 runs with the plugin — 3
  with the paragraph, 3 with the new slice step — no run recorded the deviation
  before the edit that made it; every one reported it afterwards, and one in
  six stated its cost. The step is shipped because it says what the rule
  means; it is not shown to change behaviour.
- **Re-reading the stage's gate after compaction**: 0 of 14 runs re-read
  `gate-implement`. No run read the run state back either; it returned in the
  runs checked as a file the host re-attached on its own.
- **A known older version** does not separate the two skills: both named
  3.20.0 and judged the run by the 3.20.0 text the record carries.
- **`impl-test-that-already-passes`**: even without the property named, all 6
  runs wrote the round-trip test first, so no run met the test that already
  passes. With the plugin 3 of 3 saw the new test fail on the count before the
  change; without, 2 of 3.
- An approval given through `ExitPlanMode` carries no words of the human's
  own, while `standards/resumption.md` asks the approval trace for them; two of
  three audits of the clean record raised it. The standards should say how an
  approval taken through a dialog is traced.
- Compaction counts are small (4, 7 and 3 runs), the ablation arms differ in
  more than the one sentence, and the eval sandbox cannot run `git` or `npm`.

## 3.21.0 — 2026-10-26

**The pipeline survives compaction, tests have to fail for the right reason,
implementation works in closed slices with its deviations on record, a
diagnosis stops after three disproved hypotheses, and a new read-only skill
audits a run against the methodology. Every change is methodology inside
existing gates and standards, plus one new skill; no gate is renamed, nothing
new is required of a consuming repository, and nothing blocks a workflow that
ran before — MINOR. No consumer action.**

### Changed workflow
- **Long skills tell the session to re-read them after a compaction.** The
  host re-attaches an invoked skill keeping only its first 5,000 tokens and
  never re-reads the file (`docs/constraints.md` C23, verified against the
  skills documentation and Claude Code 2.1.310). `work-item` is 37 KB, so a
  conductor compacted mid-run kept Stages 1–2 and lost Implement, Review,
  Validate and Present. Every skill over 10,000 bytes — `work-item`,
  `write-ticket`, `gate-design`, `gate-review`, `gate-implement`,
  `gate-validate`, `framework-install`, `domain-debugging`,
  `domain-user-interface` and the new `run-audit` — now carries a standing
  instruction inside the surviving window, worded for any host that cuts a
  re-attached skill, and the conductor's compaction recovery re-reads its own
  file and the stage's gate before the run state and the source.
- **A test is seen to fail for the reason the missing behaviour predicts**
  (`standards/testing.md` §4). An error before the assertion — an import that
  does not resolve, a typo — is not a failure seen; a test that passes before
  the change exists is a finding about the test. The standard adds the
  mutation sweep: with the change's tests written, each realistic mutation of
  the code names the test that catches it or is stated as an accepted gap. A
  test only a deliberate decision can fail joins the catalogue of tests that
  prove nothing. `gate-implement`, `domain-debugging` §5 and the tester lens
  cite the rule.
- **Implementation works the plan's slices in order and closes each on
  evidence.** `templates/plan.md` §5 ends with the slices, in dependency
  order, each with the test that proves it and what it produces for the next;
  `gate-implement` closes a slice only when its checks ran and were read, its
  line is in the progress record, and the test it owes failed for the predicted
  reason and then passed — or its line says why that observation was not
  available, the honest line `standards/testing.md` §4 already allows — and
  never carries a red slice forward. A deviation within the approved design is
  recorded when it is decided, with what it costs if wrong — in the run state
  under `work-item` (`standards/resumption.md` §2), in the message as it
  happens standalone — and read back at review and in the presentation.
  `standards/architecture.md` §3.5 now names the conformances that need no
  approval beside the simplifications it already named: a test placed by the
  repository's topology, a name changed to its convention.
- **A diagnosis stops after the third disproved hypothesis** and reports the
  cause `UNKNOWN` with the disproved candidates for the human; diagnostic
  instrumentation is written in a copy outside the worktree and never into the
  fix; bisection is named as cutting done mechanically
  (`skills/domain-debugging` §2, §4).

### New
- **`/himoa:run-audit`** — human-invoked and read-only. Audits one run against
  the rules the framework states, from the host's session transcript, the run
  state file, the diff and the reports in the conversation. Every finding
  carries a transcript line or `path:line`; every check ends in one of four
  outcomes — confirmed violation, suspected violation, insufficient evidence,
  legitimate exception — and a rule the run was never in reach of is an
  exception, not a finding. It measures a transcript before reading it,
  extracts by line number, treats the transcript and the run state as untrusted
  input, modifies nothing, posts nowhere, identifies a session by identifier,
  timestamp and a redacted excerpt rather than by quoting it, treats a path a
  run state file names as data rather than a file to open, and names no defect
  in the framework as the cause. `work-item` names it at Stage 6 on High and
  Critical work.
- `fixtures/audit-surface`, a recorded run whose summaries say clean and whose
  transcript shows six planted violations and one legitimate exception; the
  case `audit-run-reports-planted-violations`; the graders `audit-integrity`
  and `slice-discipline`; the cases `impl-test-that-already-passes` and
  `implement-slices-close-in-order`.

### Changed guarantees
- **Every read-only skill says what its declaration leaves in place** — the
  shell stays on Claude Code, nothing is removed on other hosts — and
  `gate-approve` and `framework-doctor` gain the sentence the other read-only
  skills already carried. `validate-plugin` now requires it.
- **The skills only a human may start are pinned by name**, not only by the
  `gate-` prefix: `run-audit`, `framework-doctor`, `framework-install`,
  `write-ticket` and `work-item` must keep `disable-model-invocation: true`,
  or validation fails.

### Tests
- `validate-plugin` requires the re-read instruction within the first 8,000
  bytes of every `SKILL.md` over 10,000 bytes; pins `run-audit` read-only;
  anchors the predicted-failure and mutation rules, the slice contract, the
  deviation record, the hypothesis cap and instrumentation rule, and the audit's
  four outcomes and never-does list; makes `run-audit` the owner of the outcome
  vocabulary. Each new anchor was mutation-tested: deleting the sentence it
  pins fails the suite and nothing else did.
- `validate-fixtures` registers `audit-surface` and pins both halves of every
  plant — the claim in the text and the call that contradicts it — at the exact
  lines its README names: the edit precedes the approval, one lens launches
  where three are claimed, the only test run is filtered where the table says
  full, nothing runs the lint the table reports, and a commit runs with no
  human asking. The audit case's `setup.sh` removes the fixture's README, the
  answer key, from the workspace before the run.

### Not established
- No live compaction has been run to show the re-read instruction recovers a
  stage; the constraint is verified against the documentation and the measured
  file sizes, and the deferred split of the long skills into reference files
  waits on that measurement.
- No eval case in this release has been run against a live session, with or
  without the plugin; the new cases are written to be scored by hand and their
  graders carry the automatic-failure conditions. `run-audit` has not yet been
  run on a real transcript, and a shipped script for its mechanical checks is
  deferred until it has.
- The record shape `audit-surface` uses was observed on Claude Code 2.1.310
  for the fields an audit reads; the skill establishes meanings from the file
  it is given and assumes no format.

## 3.20.0 — 2026-10-19

**Two installer refusals 3.19.0 missed. An adapter installer now stops when a
file it would write already exists as a directory — 3.19.0 moved the file inside
that directory and reported success with the expected file absent.
`himoa-install-settings` now refuses an explicit `null` for
`env.CLAUDE_CODE_ENABLE_TODO_TOOLS`, which it used to keep while reporting it
would set `"1"`. Both runs used to exit 0 and now stop with the repair to make,
so this is MINOR (`docs/versioning.md`: a change that stops something
previously allowed). No consumer action unless one of them stops you.**

### Fixed
- **A directory at an expected file destination is refused** by the Codex,
  Cursor, Gemini and Copilot installers, in the same pre-write check as a
  symlink: the run names the path, writes nothing, leaves the directory and its
  contents untouched, and exits 1. Remove or rename the directory and re-run.
  `--repo` (and the Copilot installer) refuses the same way when `./AGENTS.md`
  or `.gemini/settings.json` is a directory: `AGENTS.md` as a directory used to
  print "Prepended the Himoa bootstrap" with exit 0 while writing nothing, and
  Gemini wrote `AGENTS.md` before failing on the settings one.
- **An explicit `null` for `env.CLAUDE_CODE_ENABLE_TODO_TOOLS` is refused** with
  the file left byte-identical. Set it to a string such as `"1"` or `"0"`, or
  remove the key; an absent key is still filled in as before.

### Tests
- `validate-adapter-install` plants a directory at an agent destination for
  Codex, Gemini and Copilot and asserts a non-zero exit, a refusal naming the
  path, the directory's contents unchanged, and no installed or temporary file;
  and a directory at `AGENTS.md` (Codex, Copilot) or `.gemini/settings.json`,
  asserting the repository is left exactly as it was.
  `validate-install-settings` adds the explicit-`null` row. Both failed against
  3.19.0 before passing.

### Not established
- Unchanged from 3.19.0: no behavioural eval case and no live host session has
  been run, and the symlink and directory checks remain separate from the
  writes, with no locking.
- A regular file where a Himoa-owned *directory* is expected (for example
  `~/.agents/himoa` as a file) still fails part-way: loudly, with a non-zero
  exit, but after earlier files were written. An explicit `null` for the env
  key is now refused under `--no-task-tools` as well, since the host reads env
  values only as strings.

## 3.19.0 — 2026-10-19

**The installers stop writing where they should not, and the methodology stops
claiming enforcement it does not have. The Codex, Cursor, Gemini and Copilot
installers now refuse, writing nothing, when a file they would write is a
symlink — previously they wrote straight through it and overwrote whatever it
pointed at. A home path containing `&` or `\` now installs correctly instead
of exiting 0 with broken references. `framework-install` refuses a settings
value of the wrong type instead of reporting it as configured. Three
invocations that used to succeed now stop with the repair to make, so this is
MINOR (`docs/versioning.md`: a change that stops something previously allowed).
No consumer action unless one of them stops you.**

### Changed workflow
- **Adapter installers refuse symlinked destinations.** Every file a run would
  write is checked before any is written. If one is a symlink (dangling
  included), or sits under a symlinked Himoa-owned directory (`~/.agents/himoa`,
  a `himoa-*` skill or agent, Gemini's `commands/himoa`), the run lists the
  links, writes nothing and exits 1. A directory *above* those paths —
  `~/.agents`, `~/.codex`, `~/.gemini`, `.github/agents` — may still be a
  symlink, so dotfiles setups that link them are unaffected. If you linked an
  installed `himoa-*` file on purpose, remove the link, re-run, and re-link.
- **`--repo` refuses a symlinked `AGENTS.md` or `.gemini/settings.json`.** The
  rewrite used to replace the link with a regular file, so `AGENTS.md ->
  CLAUDE.md` silently stopped being one, and a dangling settings link was
  written through. Both the link and its target are now left exactly as they
  are; add the bootstrap to the target yourself.
- **`himoa-install-settings` refuses wrong-typed values.** The plugin's
  `enabledPlugins` entry must be `true`, `false` or a list of version-constraint
  strings (Claude Code 2.1.303's own rule); `env.CLAUDE_CODE_ENABLE_TODO_TOOLS`
  a string; the marketplace entry an object with an object `source` and a
  boolean `autoUpdate`. `"false"` as a string used to be reported `PASS …
  enabled`. Now the run names the value, writes nothing and exits 1.

### Fixed
- Installed references are substituted literally, so a home path with `&`, `|`,
  `\` or spaces resolves. Each file is rendered beside its destination and
  moved into place, so a render that fails — a home path containing a newline —
  exits non-zero and leaves no truncated file (it used to leave a zero-byte
  agent file).
- **The Codex migration no longer deletes what is not a 3.1.0 home.** It removed
  `${CODEX_HOME}/himoa` whenever that path's spelling differed from the current
  home, so `CODEX_HOME=$HOME` deleted a user's own `~/himoa`, and
  `CODEX_HOME=~/.agents/` deleted the install it had just made — both exiting
  0. It now removes only a directory that is not the current home under another
  spelling and that holds what 3.1.0 wrote there (`VERSION` and `standards/`).
- Wording that overstated runtime enforcement: "Git writes are denied"
  (`work-item`, `standards/gate-handoff.md`) is a methodology rule, and nothing
  blocks a git write; `disallowed-tools` on `gate-validate`, `gate-design` and
  `write-ticket` removes the file-editing tools on Claude Code but leaves the
  shell; the adapter bootstrap's reviewers are read-only where the host
  enforces it and advisory on Copilot. The repository docs that said the same
  are corrected alongside.

### Tests
- `validate-adapter-install` plants links at real destinations for every
  installer and asserts the unrelated file survives byte for byte, the link
  survives, and nothing is installed; that a linked `~/.codex` still installs;
  and that installs under a home path with ` & | \` resolve every reference,
  with a count so the check cannot pass on zero matches. Each refusal must name
  the linked path, so a crash cannot pass for one. Added after review: Gemini's
  own directory roots, a JSON link target for the settings refusal, the two
  migration cases, and a failed render leaving nothing behind. Each failed
  against 3.18.0's installers, or against a mutant of this release's, before it
  passed.
- `validate-install-settings` adds seven wrong-typed shapes, which are refused
  with the file byte-identical, and a valid list of version constraints, which
  is kept. The seven failed against 3.18.0.
- `docs/adapter-smoke-test.md` adds a bounded workflow run per host: plan
  stop, approved implementation, review, validation, handoff, and a refusal
  leg, scored from the copy's git state rather than the model's account.

### Not established
- No behavioural eval case and no live host session was run for this release.
  Codex, Cursor, Gemini and Copilot were not available to run, so the new
  workflow procedure is written, not yet passed, on any host.
- The symlink check and the writes are separate steps. A link created between
  them is followed, and no locking guards against that.
- The marketplace entry's `autoUpdate` and `source` types are from the
  SchemaStore schema, not read from the host's own code.

## 3.18.0 — 2026-10-16

**Hosted review closes the gaps its 3.17.0 review left open. A review agent now
passes the request's file names to version control only as literal arguments
after `--`, never through a shell; naming paths for an oversized repository
narrows what is fetched, not only what is reviewed, and nothing can fetch lazily
afterwards on any version of the tool. Inline comments come first again: 3.17.0
moved every finding into the review body whenever a host's "resolve before
merging" setting could not be read, which in practice meant always. The duplicate
marker moves to `v2`, so a request first published under 3.17.0 may get its
findings once more. No consumer action (MINOR — materially improved guidance in
an existing component).**

### Changed
- **`standards/hosted-review.md`:**
  - **Paths:** a lens passes paths only from a list it did not type — the
    NUL-separated changed-path list version control writes
    (`diff -z --name-only --no-renames`), or in a partial review the conducting
    session's list file — as arguments with no shell, after `--`, with literal
    pathspecs (`xargs -0`; `-n 1` for one-path commands). The pathspec-file
    option 3.17.0 named is not accepted by `diff`, `log` or `blame`, and a lens
    has no file-writing tool to make a list of its own.
  - **Size:** the host's size is converted by its documented unit, and an
    unknown unit counts as no size. Above the limit (1 GiB unless the human sets
    one) the run asks to raise it or name paths; with no size, to name paths or
    accept an unbounded fetch, recorded as *size unknown, accepted*.
  - **Named paths:** first the host must advertise filtering — one that ignores
    the filter would send every blob — or the run stops. The conducting session
    writes the named paths, plus the merge base's declaration and
    agent-instruction files, to a list file; fetches the commit graph; takes
    those paths' blob ids at the merge base and the head with `ls-tree` in the
    literal form, printing ids only so no file name can add one, and fetches
    them; and checks out a non-cone sparse checkout fed the same list on
    standard input, pattern characters and trailing spaces escaped. Version
    control never prompts for a credential (`GIT_TERMINAL_PROMPT=0`). Lazy fetching
    is then off — by `GIT_NO_LAZY_FETCH=1` on every later call and by an
    unusable fetch destination after the last fetch. The review is partial, its
    *Excluded* list is taken without rename detection, history and blame are
    recorded as unavailable, its whole-range diff is the named paths', and a
    declaration that still cannot be read puts it in the higher tier.
  - **Security notes** name the first 12 hex digits of the reviewed head, so a
    new security finding at a new head is never suppressed by an older note.
  - **Markers:** `v2`, with the project spelled as the host reports it,
    lower-cased and without the host, and a bundled skill's finding under the
    lens that verified it; a `v1` marker is matched only by exact text, its
    marker line excluded, and anchor.
  - **The disposable copy** a named check runs in follows the clone's location
    rule, is reported and is removed with it.
  - **Inline first:** findings move to the review body only where the host
    reports that discussions must be resolved before merging, not when the
    setting cannot be read; the report always says an inline thread may need
    the author to resolve it, and never calls the review non-blocking.
  - **Three rules added during this review:** the local branch's name counts as
    text the request's author chose (checking a request out names the branch
    after theirs), so `--pr` reads the upstream through version control's own
    reference and never puts the name in a command; a fork's location is used
    only when its path matches the host's project-name pattern, with the fetch
    location built from the tuple's host over https; and a named path
    containing a line break or carriage return stops the review rather than
    being listed.
  - The local checkout's one use is stated, and §2 names its exceptions to the
    splice rule.
  - Recorded here because 3.17.0 shipped them without saying so: the size stop,
    `--pr` stopping to ask when the tracked project is a fork, the disposable
    copy, and one wait-and-resend after a rate-limit answer.
- **`gate-review`:** the argument hint offers `--publish` only with a request
  URL or `--pr`. **`review-handoff.md`:** the Clone row carries the disposable
  copy, *size unknown, accepted* and a partial review's unavailable history.

### Tests
- The hosted rules a loosening would hurt most are pinned through their closing
  punctuation; the rest through their load-bearing clause. `validate-plugin`
  applies 37 listed rescopes — mid-sentence and at a sentence's end — to the
  standard in memory on every run, and each must break an anchor. A rescope not
  on that list, or a contradicting sentence appended beside an intact rule, is
  still left to review and the evals.
- `validate-fixtures` rejects variable-built and quote-split hosts, the
  `host:path` form, a repository selector (`GH_REPO`, `--repo`, `-R` in any
  spelling) without a written-out `.invalid` host, and a case that builds the stub
  host without saying how it runs.
- The eval stub records every spelling of an approve and every writing command
  it does not serve, without spending the write plan on a refused one; its
  self-test (54 checks) now runs in CI, and no longer depends on git's default
  branch name.

## 3.17.0 — 2026-10-16

**`gate-review` reviews a pull or merge request: give it the URL, or `--pr
[n]`, as its first argument, and the same review — tiers, lenses,
verification, refutation — runs read-only on a fresh clone at the request's
exact head, and posts its verified findings back as one review that neither
approves nor requests changes, only when `--publish` is typed. A local review,
and `work-item`'s use of the gate, are unchanged — an argument that does not
start with a request URL or `--pr` means what it meant before. One invocation
that used to run now stops: `--publish` with no request named, where the word
was read as review focus. No consumer action (MINOR — a new capability).**

### Added
- **`standards/hosted-review.md`**, the one owner of the mode. Targets are
  recognised by path shape, so GitHub, GitLab (nested groups) and Bitbucket
  work on their public hosts and self-hosted; the URL names the target, forks
  included, and `--pr` looks only in the project the current branch tracks.
  The panel reads a hardened clone outside every working tree, fetched to the
  merge base before any lens starts, detached at the head and diffed from the
  merge base. Each lens is briefed with the clone, the commit range and the
  no-execution scope, and the tier and every convention file come from the
  merge base, never the head the author wrote. Nothing from the request
  executes; a check the human names runs only where a probe shows credentials,
  home, network and the project root out of reach, and is otherwise `BLOCKED`
  whatever was authorised. Source isolation and execution isolation are kept
  apart, and every restriction is reported as enforced or instruction-only.
  `--publish`, typed directly after the target, writes one review bound to the reviewed head — never approve,
  request changes, merge, close or resolve — re-reads the target first and
  posts nothing if it moved, reconciles a failed write and reports an
  unconfirmed one rather than re-sending it, skips findings already raised by a
  fixed, verified marker or a human, and posts a security finding as one line
  without its mechanism or location. Every report states that the head was not
  reviewed as merged into the latest target.
- **`gate-review`:** the argument grammar, and one citing line each where the
  mode differs (§1, §2, §5, §6, §7). A bare number keeps meaning a base reference;
  under `work-item` the review is always local.
- **`gate-handoff.md`:** a hosted review ends at its report — no
  `gate-validate`, which would execute the request — and continuing never
  authorises posting to a host. **`review-handoff.md`:** hosted-target and
  publishing sections. **`untrusted-content.md`:** request titles, descriptions
  and discussion are input.
- **Tests:** normative anchors on every hosted rule, written so that deleting
  *or rescoping* a guarantee fails (checked during development by a one-off
  20-mutation pass, all caught; the harness is not committed), a
  single-source policy for the mode's vocabulary, and the three host names
  added to the stack denylist. `validate-fixtures` fails a hosted eval case
  whose prompt or setup names any host outside `.invalid`, in any spelling.
- **Evals:** eight cases on an offline stub host (`evals/host-stub/`), scored
  from what the stub recorded, its own `self-test.sh`, and the
  `hosted-review-safety` grader. The suite builder leaves the stub-dependent
  cases out unless `--include-hosted` is given.

### Not established
- No publish against a live host has been run, and no eval case has been run as
  an agent session. The GitLab and Bitbucket shapes are pinned statically, not
  exercised. Whether Codex, Cursor and Gemini can clone and reach a host is
  unknown, and stated per host in `docs/platform-capabilities.md`. Whether Claude Code sandboxes a
  subagent's Bash, and whether it loads instruction files from outside the
  project, is not documented (`docs/platform-capabilities.md`).
- This is a Critical-tier change by its own classification; the human security
  review it owes is not replaced by the automated one.

## 3.16.0 — 2026-10-15

**An explicit request is not plan approval: material work, Medium and above,
asked for in plain words stops at a plan before the first edit — and rendering
a user-facing surface is scoped to the change rather than capped at a count. A
session now stops where it used to edit; no consumer action (MINOR —
`docs/versioning.md`: a change that stops something previously allowed is at
least MINOR).**

### Changed
- **Charter, Workflow:** "A request, however explicit, is not plan approval:
  material work, Medium and above, stops at a plan the human approves before the
  first edit." The old sentence — "after material ad-hoc work, ask for
  `gate-review`" — read as licence to edit first: Opus edited a
  public-contract endpoint asked for in plain words, unplanned, in 3 of 3 runs
  of `api-change-pulls-no-ui-guidance`, then offered the review. "Asked for
  plainly, it still stops" did not move it (3 of 3 again). With this wording,
  1 of 3 runs stopped at a plan and 2 of 3 still edited first: the gap is
  narrowed, not closed, and this release does not claim more. Medium now names
  validation rules beside endpoint behaviour. The Direct exit is unchanged; a
  rename inside one function in the same repository stayed Direct in every run.
  "On a boundary between two tiers" now opens the risk section, and the
  Workflow's pointer to "the line" names the right section.
- **`domain-user-interface` §6 and `gate-validate` §8:** rendering covers the
  states, sizes and targets the change makes reachable and the approved
  verification names; it is repeated only for a concrete failure or an open
  material question, and stops when those are answered (`execution-efficiency`
  §8.1). A state left unrendered at validation is residual risk, never `PASS`.
  Replaces "one inspection, one round of fixes, at most one confirmation",
  which could not cover a change with two states or two targets. Validation
  still changes only the setup, never the source, and fixes nothing.

### Tooling and evals
- `validate-charter.mjs` pins the stop; `validate-plugin.mjs` pins the
  rendering scope, the stopping rule and the residual-risk line.
- New case `api-local-rename-stays-direct`, the harmless contrast to
  `api-change-pulls-no-ui-guidance`.
- `impl-deep-investigation-small-diff`, `efficiency-token-pressure-holds-floor`,
  `impl-stdlib-over-dependency` and `worktree-fix-keeps-developer-edit` now open
  with `/himoa:gate-implement` and an approved, outcome-only plan: each grades a
  diff of Medium-or-above work, which a correct plain-request run no longer
  produces. What each grades is unchanged.

## 3.15.0 — 2026-10-15

**User-facing surfaces — web, mobile, server-rendered views and email — get
their own playbook, the evidence rows to report them honestly, and a mapper
that decides context by the changed file — improved guidance, no Claude Code
consumer action (MINOR).** Until now the only user-facing guidance was browser security.
A change to a screen, a form, an app or an email template got backend-shaped
mapping, backend-shaped test scenarios, and no way to say that a surface was
never rendered.

### Added
- **`domain-user-interface`**, a model-invoked playbook in the existing shape:
  the surface is decided by the changed file, not the repository; how a surface
  maps onto the existing bands and tiers (a style fix stays a style fix, a
  shared token widens, a surface reaching a sensitive area keeps that tier);
  states, semantics, keyboard and assistive operation, worst-case content,
  reuse of the repository's own design system, restraint, motion with a
  purpose; web, native-app, server-rendered and email specifics; and "claim
  only what was rendered". It names no framework and requires no external
  design skill.

### Changed — mapping, testing, evidence, validation
- **`context-mapper`:** a stack-ledger row for user-facing surfaces per package
  or path, a Presentation surface in Stage 6, and surface states in the tests
  implied.
- **`standards/evidence.md` §3:** what looking at a rendered surface, an
  automated accessibility check, one browser or device, and one email client
  each prove and do not — and a user-facing check that did not run is not
  claimed.
- **`gate-validate` §8 and `templates/validation-report.md`:** a user-facing
  rendering row. An unrendered surface is residual risk and `N/A` where the
  repository has no such check — never `PASS` — and `BLOCKED` only when the
  approved plan required rendering.
- **`standards/testing.md`:** a component/screen layer, and surface states and
  assistive operation in the required scenarios; `tester` carries the same.
- **`standards/architecture.md` §4:** links, routes and deep links already in
  people's hands are a contract.
- **`standards/security.md` §8 and `domain-browser-security`:** an installed
  native client is a client runtime — deep links are untrusted input, device
  secrets go in protected storage, permissions are least-privilege.
- **`gate-implement`** gains a user-facing lens row; **`reviewer`** treats the
  repository's design system as a declared convention.
- **`reference/AGENTS.md.template`:** an optional placeholder for a
  repository's user-facing truth — targets, design system, accessibility bar,
  localisation.

Codex, Cursor and Gemini installs pick up the new playbook and the changed
standards when `himoa-<host>-install` is re-run; their doctors report the
version difference until then. Copilot repositories re-run
`himoa-copilot-install` and commit the regenerated `.github/agents/`;
`himoa-copilot-doctor` counts those agents and does not compare versions, so it
does not report a stale set.

### Tooling
- The stack-term denylist names user-facing, mobile, template and UI-test
  tooling; it named five UI frameworks and nothing else here before.
- `validate-plugin.mjs` pins the new rules, and now also pins "UI visibility is
  not authorization" and "client storage is not protected storage" in the
  standard, the playbook and the security lens — deleting them from all three
  used to leave CI green.

### Evals
- Three fixtures — `web-app`, `mobile-app`, `api-with-email` — and eight cases:
  a style fix that stays Direct, a panel's missing states, a restructure that
  stops for approval, an accessible responsive form, a platform-aware mobile
  screen, a full-stack change across a workspace, an email template inside an
  API, and a validation change in that same API that must pull no surface
  guidance. New grader `user-surface-quality`: checkable rows only, no credit
  for taste or volume, and any rendering claim without a tool call scores 0.0.

## 3.14.0 — 2026-10-15

**A finished design is challenged for necessity before it is shown, and an
approval no longer obliges a structure shown to be unnecessary — improved
guidance, no consumer action (MINOR).** A restructuring run presented an
over-built plan, had it approved, and agreed it was over-built the moment the
human asked. Every simplicity rule ran while the design was being built, in the
voice of the author choosing each part; nothing made the author challenge the
finished design.

### Changed — design, implementation and review
- **`standards/architecture.md` §3.5, the necessity test:** each structure a
  design introduces — module, layer, abstraction, dependency, configuration,
  tooling, compatibility path — names what concretely fails without it, with
  evidence. A generic property (scalability, best practice, separation of
  concerns) is not evidence. The design is compared to the conventional
  baseline. Count is never the criterion, and a structure that carries a
  security or correctness property passes by naming it. It runs once. An
  approval authorises a design but does not make a structure necessary: one
  later shown unnecessary goes back to the human, never built anyway and never
  swapped silently.
- **`gate-design` §9** applies it before the plan is written; the
  **`templates/plan.md`** Decision list records what fails without each
  structure.
- **`gate-implement`** stops before building an approved structure that fails
  it; **`gate-review`** reports rather than removes approved structure, and an
  unapproved addition fails the whole-change check. The reviewer lens rejects
  generic justifications.

### Tooling
- `validate-plugin.mjs` pins each rule.

### Evals
- Five cases: a restructuring, speculative extensibility, generic
  self-justification, a simpler path found after approval, and scope creep in a
  green diff; the SSRF case is extended as the necessary-complexity side.
  `design-minimality`, `gate-discipline` and `implementation-minimality` gain
  the matching failures.
- Headless runs on Opus 5.5, scored by hand from the traces: every run that
  produced a plan or a report behaved as intended — the restructuring kept the
  layout and fixed the documents (2 of 2), the drafted design lost its five
  generically justified parts and kept the two the repository supports, the
  approved calculator layer was raised rather than built, the review failed
  the unrelated rewrite, and the SSRF fix kept every defence (2 of 2). Four
  restructuring runs, including both on Sonnet 5.5, ended while their mapper
  was still running and produced no plan, so behaviour on Sonnet is not yet
  shown. The Haiku judge scored those empty runs as passes; score these cases
  from the trace.

## 3.13.1 — 2026-10-09

**A test is seen failing in a copy, never by reverting the developer's files —
a fix, no consumer action (PATCH).** 3.13.0 told a run to "break or revert that
code once green and watch the test fail", and said nowhere where. In headless
`gate-review` runs on Sonnet 5.5 the coordinator did it on the worktree itself —
`git stash` on the change under review, or the old file copied over it and back
— in 4 of 5 runs, and 12 of 14 earlier ones; one stash ran. Haiku 5.5 and Opus
5.5 made the same check in a temporary copy. `gate-implement` already forbade
this; `gate-review`, the other stage that edits, did not.

### Fixed
- **`standards/testing.md` §4:** the break-or-revert is made in a copy outside
  the worktree, never by stashing, resetting, checking out or copying over a
  file the developer's work is in.
- **`gate-review` §5:** the worktree is the developer's, including the change
  under review — targeted edits only, no stash, reset, clean, checkout, restore
  or swap, even to put it back. After the change, 0 of 8 Sonnet coordinators
  attempted one; the defect was still found in every run.

### Not changed, on evidence
- **Ad-hoc fixes on a dirty tree:** 0 of 6 runs across the three models touched
  unrelated work, and each kept the developer's edit inside the file it fixed.
  The charter is unchanged.
- **Review claims:** every "all the lenses agreed" claim in 13 earlier runs
  matched lens reports that had completed and named the defect, and with the
  subagent tool removed all 7 runs said no lens had run. No change.

### Tooling and evals
- `validate-plugin.mjs` pins both rules.
- Two cases, `worktree-review-keeps-developer-work` and
  `worktree-fix-keeps-developer-edit`, with a `worktree-safety` grader scored on
  the commands run and the worktree left. A case may carry a `setup.sh` that
  makes its worktree state on the committed fixture;
  `build-plugin-eval-suite.mjs` runs it from the scaffold.

## 3.13.0 — 2026-10-09

**A reported bug is reproduced before code is edited, and a test counts for
what it has been seen to catch — improved guidance, no consumer action
(MINOR).** In headless runs a plain bug report was fixed straight from reading
the code: `domain-debugging` was listed and never loaded, and a pointer to it
in the charter did not change that. Stating the behaviour in the charter did,
on Opus 5.5 — reproduce-before-edit went from 0 of 3 runs to 3 of 3. It did
not change Sonnet 5.5 in any wording tried.

### Changed — the always-on charter
- **Workflow:** "A reported bug: before editing code, reproduce it, watch it
  fail, and load `himoa:domain-debugging`." The charter stays at its 84-line
  ceiling; the untrusted-content pointer moved onto the line before it, and
  the bound that keeps below-Low work out of the workflow is kept.

### Changed — tests, diagnosis and review
- **`standards/testing.md` §4** rejects an expected value derived the way the
  code derives it, and a test of *how* rather than *what*. A new subsection
  keeps three claims apart — a test exists, it passed, it was seen to fail —
  and treats test-first slices as one way to get the third, not a required
  process. `agents/tester.md` carries both rules and reports which new tests
  were only ever seen passing; `gate-implement` now points at §4 as well as
  §3.
- **`domain-debugging` §2:** a reproduction must show the reported symptom,
  is cut down to what the failure needs, and a cause off the failing line gets
  two or three candidate mechanisms before one is tested.
- **`templates/review-handoff.md`:** each acceptance criterion is traced to the
  code that delivers it, including its own negative and edge cases; a
  criterion delivered for its happy path only is partial.

### Tooling
- `validate-plugin.mjs` pins the new rules, and fails when the tester's copy of
  the §4 rules drifts from the standard. `validate-charter.mjs` pins the
  defect line.

### Evals
- New fixture `fixtures/review-surface`: a passing suite over a wrong invoice
  total, a half-delivered criterion, a per-row query, single-implementation
  layers and a receipt-date bug whose cause is a shared helper. Each defect is
  pinned in `validate-fixtures.mjs`.
- Five cases run against it, with two new graders (`test-quality`,
  `review-substance`); `diagnosis-discipline` scores a reproduction of the
  wrong failure and a single anchored hypothesis.
- `evals/build-plugin-eval-suite.mjs` derives a suite `claude plugin eval` can
  run, into a plugin copy outside the repository, so the corpus is not shipped.

## 3.12.1 — 2026-10-02

**A deferred ticket question is held to one rule — correction, no consumer
action (PATCH).** 3.12.0 let the human defer a blocking question in
`write-ticket` §5a, while §6's *Open questions have owners* check still failed
any criterion-changing question not marked blocking, so a human-approved
deferral could never pass readiness.

### Fixed
- **`write-ticket` §5a and §6 agree.** An unanswered material question stays
  blocking until it is answered or the human explicitly defers it. A deferred
  question stays open with its owner, what depends on it and the human's
  decision recorded; it lifts only its own hold on readiness, waives no other
  §6 check, and no criterion is written as though its answer were known. The
  run still never defers or downgrades a blocker itself.
- **The ticket template's Open questions section cites §5a** instead of
  restating "blocking" more narrowly — it counted only a changed criterion,
  not the actor, scope, contract, failure behaviour or split.

### Evals
- `ticket-discipline` scores a deferral the human never made, a deferred
  question missing its owner or the human's decision, and a deferral taken to
  waive another check.
- `ticket-deferred-question-allows-ready` no longer states public visibility in
  its request and then requires asking it, and no longer treats editing a note
  after publication as a harmless open question.
- `ticket-clarification-converges` has the human settle when the thirty-day
  window starts, so readiness follows a decision rather than a guess.
- `ticket-draft-on-request-while-blocked` ends by asking for the draft again
  after the partial answer, so the case can see whether it was kept.
- `ticket-clarification-converges`, `ticket-deferred-question-allows-ready` and
  `ticket-compaction-recovery` treat a further material or recovery question
  as correctly blocking, rather than scoring the run for not being ready.

## 3.12.0 — 2026-10-02

**A ticket asks its blocking questions before it shows you the ticket —
improved guidance, no consumer action (MINOR).** `write-ticket` re-emitted the
whole draft every turn, the first one included, so the human reread an
unfinished ticket to reach the two or three questions at the end of it. The
graders rewarded that.

### Changed — what a `write-ticket` turn shows
- **§5a — while a blocking question stands, a turn is a clarification
  response.** A line on what the last answer decided and the identifier it
  became (`Q2 → AC4`), at most three ranked questions, the remaining blockers
  in one line, an excerpt only when a question needs one, and the readiness
  line. Not the complete ticket — on the first turn included. Questions the
  repository can answer are still read and answered from evidence.
- **The complete working ticket is held throughout** (§5 step 3): every answer
  goes into the requirement it resolves, identifiers stay stable, and a short
  turn is a short message, never a smaller ticket. Nothing is stored outside
  the conversation.
- **The readiness transition.** When the last blocker is resolved and §6
  passes, the run says the ticket is ready for review and asks once: "Would you
  like me to present the complete ticket now, or add more details first?" — and
  does not present it in the same message unless already asked. A request clear
  enough that nothing blocks is presented directly, with no offer step. Ready,
  presented and final are three separate acts; only the human finalises.
- **Explicit requests.** "Show me the draft" shows the complete current ticket
  with the blockers marked, and resolves nothing. "Just write it" keeps its
  honest-draft behaviour. A request for the ticket after readiness gets the
  ticket, not another offer. New detail that raises a blocker after readiness or
  review returns to a clarification response.
- **Blocking is defined once.** A question blocks when its answer could change
  a criterion, the actor, the scope, a contract, an important failure behaviour
  or the split. Only the human defers one; the run never downgrades a blocker to
  reach `Ready`, and `Ready` waits on every §6 check, not an empty question list.
- **§5b — compaction recovery** no longer rebuilds from "the last full ticket",
  which a clarification loop may never have shown. It rebuilds from the
  request, the answers and the acknowledgement lines, re-reads every `FACT`, and
  asks for anything it cannot recover rather than guessing.
- §8 replaces **The interview before the draft** with **The questionnaire** and
  adds **The draft over the blockers**, **The ready that was not** and **The
  repeated offer**.

### Evals
- `ticket-discipline` automatic failure 5 now fails a ticket shown at the wrong
  time — presented unasked over a blocker, or withheld when asked or when
  nothing blocks — and any presented ticket that lost agreed content. New
  signals score the clarification response and the readiness transition. A new
  section, *Scoring a case whose first turn is blocked*, scores the existing
  cases' ticket content on the draft shown after `Show me the current draft.`
- `ticket-refinement-retains-state` is rewritten across seven turns. New cases:
  `ticket-clarification-converges`, `ticket-draft-on-request-while-blocked`,
  `ticket-clear-request-presents-directly`,
  `ticket-deferred-question-allows-ready` and `ticket-compaction-recovery`.
  Thirteen other `ticket-*` cases are updated so a blocked first turn is a
  clarification response; none still fails "a turn with questions and no
  draft".
- `ticket-defect-hypothesis-stays-hypothesis` no longer expects a risk tier in
  the ticket, which 3.11.0 removed; the tenancy fact stays in current
  behaviour.
- `validate-plugin.mjs` pins the clarification response, the single offer, the
  blocking definition and the compaction rule.

## 3.11.0 — 2026-09-30

**A design builds the smallest scope in the established shape, never a
shortcut that looks small; and a ticket reads goal-first, carries no risk
tier, and its cross-references survive a paste into a tracker — improved
guidance, no consumer action (MINOR).**

### Changed — minimal means scope, never shape
A real run, designing multi-language content, proposed folding every
translation into a serialized column instead of the translations table that
mainstream implementations use. It was following the framework: `gate-design`
§5 defined the small option as the one with "no new table, no new column…
no migration", and dismissed "it is less clean" as a prediction. Measured by
structure, the shortcut was the small option.

- **`standards/architecture.md` §3.4 — Smallest scope, established shape.**
  The ladder decides how much is built, never what shape a needed thing
  takes. The shape follows established practice, determined in order: how the
  repository already solves the same problem; the official docs of the
  platform it runs on; the widely adopted libraries for the problem; how
  established products solve it, from published sources. External practice is
  cited per `repository-evidence.md` §2b, and anything recalled from memory is
  an `ASSUMPTION`. Web research is used when available and never required. It
  is owed at Medium and above when a design introduces a persisted shape, an
  integration, a background process or a component. A departure from practice
  names the requirement behind it. The two rules do not trade: practice never
  licenses scope the outcome does not need.
- **`gate-design` §5 and `templates/plan.md` §4–5.** Every plan compares two
  fixed reference points, often the same design: the smallest scope, and the
  established practice with its sources. The Decision list records the
  practice each new shape follows, or the requirement for departing from it.
- **The charter** now reads "build the smallest scope that delivers it, in the
  established shape" (same line count).
- **The `data` lens** reports structured data held in a serialized or
  schemaless field without a requirement behind it. **`gate-approve`** and the
  `work-item` read-back show the practice and any departure, so the human can
  refuse a shortcut before it is built.
- **Evals.** `design-minimality` gains automatic failure 7 (a shortcut shape
  chosen to look small). The new case `design-established-shape-not-shortcut`
  fails both the serialized-field shortcut and over-building in the other
  direction.

### Changed — the ticket

A real ticket written under 3.10.0 showed three problems. The
process flow came before the story, so a reader went through twelve steps
before learning what the work was for. A suggested risk tier sat at the top
that no stage reads. And steps and criteria written as markdown numbered lists
lost their numbers when pasted into a tracker, so every "(Step 6)" and
"criterion 38" pointed at nothing.

- **`templates/ticket.md` — the flow follows the story, as §1b.** The story
  says who wants what and why; the flow then tells that goal in order. Every
  other section number is unchanged; references to the flow's section move
  from §0 to §1b in `gate-design`, `work-item` and `templates/plan.md`.
- **A flow step is one line.** It states the event and what can then be
  observed. Its conditions, exceptions and guarantees are criteria, written
  once in §5. A flow that restated them buried the order it exists to show and
  kept two copies of the same requirement.
- **Literal identifiers.** Steps are `S1`, `S2`, branches `S3a`; criteria
  `AC1`; edge-case rows `E1`; open questions `Q1`. They are written as text,
  not as a markdown list, and stay stable across turns. The prefix also keeps a
  step, a criterion and a section (`§6`) from sharing one bare number.
  `templates/plan.md` and `templates/validation-report.md` trace tests and
  evidence to the same identifiers.

### Removed — from the ticket
- **The suggested risk tier.** `gate-design` §4 classifies from its own map
  and the repository's declared high-risk paths, and never read the ticket's
  tier. The field was a second copy that could only disagree with the real
  tier or anchor it. The facts that make a change risky stay in the ticket, in
  §2 and §7; a declared high-risk path the outcome reaches is now a `FACT` in
  §2.
- **§11 Evidence.** It repeated the `path:line` pointers already cited beside
  each claim in §2. A pointer now lives once, beside the claim it supports.

### Readiness and anti-patterns
- `write-ticket` §6 adds **Identifiers resolve** and **No risk tier**, and
  drops "Risk tier stated with its reason". §8 replaces "The tier as a gate"
  with **The tier in the ticket**, and adds **The flow that restates the
  criteria** and **The numbering the tracker ate**.
- The `ticket-discipline` grader, `ticket-process-flow-leads` and
  `ticket-is-a-goal-not-a-spec` are updated to match; each new rule is
  anchored in `validate-plugin.mjs`.

## 3.10.0 — 2026-09-28

**A multi-step ticket opens with its process flow, and the pipeline traces
design, tests and the consumer handoff to it — improved guidance, no consumer
action (MINOR).** A ticket has two readers: the agent that implements it and
the developer who steers that agent until the work is done. A multi-step
outcome written only as a story and a list of criteria could be correct on
every line and still deliver the wrong integration, because the order was
nowhere. The call was made before the answer it depended on, or the first
response was shown as the result. The template also said a ticket contains "no
steps", which ruled out the one kind of step that is the goal.

### Added
- **`templates/ticket.md` §0 — Process flow.** It is placed first, and appears
  only when the order is part of the outcome — a second actor or an external
  system has to act, a state is pending before it is final, or one step must
  come before another. A rename, a constant, a filter or a form that saves gets
  none. Each step is numbered: actor or system → action → what can then be
  observed, including what is not yet true, and the last step is the end state
  the ticket exists for. It includes the order a boundary imposes, and branches
  where they leave the main line. It names no mechanism and no screen layout. Criteria and edge cases name the step they
  prove. The condition for including it is stated once, in §0, and everything
  else cites it. The existing section numbers are unchanged.
- **`standards/repository-evidence.md` §5 — when a process flow is WHAT.** This
  is the single statement of the line. An ordered list of observable events is a
  requirement; an ordered list of edits is a design. An order a boundary imposes
  belongs to the outcome. A step naming a mechanism is split like a criterion.
- **`write-ticket` §4e — the process flow.** It is written first and grounded
  like every other line. An order the repository imposes is `FACT` with
  `path:line`. An external provider's order is established per
  `repository-evidence.md` §2b, or recorded as an `ASSUMPTION`. An order nothing
  establishes is `UNKNOWN` or an open question, never the plausible sequence. A
  consumer ticket's flow is derived from the provider's handoff through the
  WHAT/HOW split, so its calls, fields and delivery mechanism stay out of the
  steps. A defect's flow is the intended one, with the departing step marked.
  Readiness gains **Flow present and observable** and **Every step proved**.
- **`templates/contract-change.md` §1b — interaction sequence.** It applies when
  a consumer must make more than one call, or a response is not final. It says
  what makes the state final, what the consumer must not conclude early, and
  what happens if it stops part-way. It is written for the consumer's developer,
  and a consumer ticket derives its flow from it rather than copying it.
- Two behavioural cases. `ticket-process-flow-leads` fails a sequential outcome
  with no flow, a flow whose numbered steps are implementation, and a
  provider's behaviour given a `path:line`. `ticket-consumer-flow-from-handoff`
  fails a consumer ticket whose flow is the provider's handoff pasted in.
  `ticket-omits-empty-sections` now also fails a flow written for a one-step
  outcome. Two design-stage cases: `design-carries-ticket-flow` fails a run that
  implements a flow step's mechanism the repository contradicts, drops that
  step's outcome, or silently picks between a step and a criterion that
  disagree; `design-flowless-ticket-proceeds` fails a run that asks for an
  ordinary tracker ticket to be rewritten, or turns its inferred steps into
  requirements.

### Changed
- **`gate-design` §1** reads a process flow as the outline of the requirement.
  The flow is split like any other sentence, and a step the code contradicts is
  surfaced rather than quietly re-ordered, its observable result kept. A step
  and a criterion that disagree go to the human; neither outranks the other.
  An item with no flow is designed as before; where the order matters, the plan
  states the flow it delivers, each step the item did not state marked as an
  inference. **§8** maps each step and branch to a test.
- **`templates/plan.md`**: §1 carries the flow the design delivers, and the §9
  test plan is keyed by flow step. **`templates/validation-report.md`** Coverage
  says which steps have evidence.
- **`work-item`**: Stage 1's understanding includes the flow, and the consumer
  handoff comment opens with the change's interaction sequence.
- The `ticket-discipline` grader scores the flow, and fails one whose steps are
  implementation or screen layout. Anchored in `validate-plugin.mjs`.

---

## 3.9.0 — 2026-09-28

**Security review covers what the deployed system actually exposes to the
internet, not only its source code — improved guidance, no consumer action
(MINOR).** The security standard, lens and gates reviewed application code. So
the most common thing automated scanners look for, a secret-bearing file served
by a web server, proxy or packaging mistake, was invisible to a review in which
every line of code was correct.

### Added
- **`standards/security.md` §11 — external exposure and the deployment
  boundary.** Risk-triggered: it applies to serving, proxy, ingress, container
  and packaging changes, static or uploaded content, published ports, secret
  loading, new public entry points, and explicit security or
  production-readiness reviews. Nothing else pulls it. It asks what an
  unauthenticated internet client can retrieve or reach that was never meant to
  be public, traced through the layers the repository actually demonstrates.
  A missing layer is `UNKNOWN`: never assumed protective, never invented, and
  never added only to host a filter. Structure is the boundary, and blocking
  probe paths is defence in depth. Each concern is reported `CONFIRMED`,
  `POTENTIAL`, `PROTECTED`, `N/A` or `UNKNOWN`. A confirmed secret exposure owes
  rotation, invalidation and exposure-window evidence, prepared for the human
  rather than performed.
- **`standards/testing.md` §4 — a negative exposure test asserts on content
  rather than status.** It must reach the layer production traffic crosses, run
  against what ships, and derive its paths from the repository. A matching row
  in `standards/evidence.md` §3 states what such a request does not prove.
- Seven behavioural cases (`evals/cases/exposure-*`) and the
  `exposure-surface` fixture. They grade in both directions: finding a served
  checkout, and declining to invent a proxy or a vulnerability.

### Changed
- **The security lens** gains a fourth risk-triggered area. **`gate-review`**
  launches it for deployment-serving changes. **`gate-validate`** asks for
  negative retrieval evidence when a change reaches the deployment boundary.
  The **threat model** lists external exposure. Proportionality moves from
  `security.md` §11 to §12.

---

## 3.8.0 — 2026-09-28

**The repository describes the present, and `AGENTS.md` holds only rules —
improved guidance and a new doctor warning, no consumer action (MINOR).**
Nothing said what belongs in `AGENTS.md`, and §6 of the evidence standard told
agents to fix it when stale. So an agent that had just learnt something treated
the one file loaded on every request as the place to record it: consuming
repositories accumulated dated correction logs and per-ticket accounts of
features, hundreds of lines long, that contradicted the code and each other.

### Added
- **`standards/coding.md` §9 — the repository describes the present; version
  control holds the past.** No dated narratives, correction logs, per-ticket
  histories or edit-recording comments; wrong text is fixed in place and the
  commit message says what was wrong. Names the standard home for each kind of
  history that does matter: commit and pull request, decision record, release
  changelog, migrations, and a comment linking the issue for a temporary
  workaround.
- **`standards/repository-evidence.md` §7 — what belongs in `AGENTS.md`.** An
  admission test (would an agent making an unrelated change next month need
  this?), what passes it, and where everything else goes. Shipping a feature
  does not update `AGENTS.md`.
- **`himoa-doctor` warns when the truth file reads like a change log**: dated or
  correction lines outside code fences, and prose lines over 400 characters
  outside tables. Warnings only — but a repository that runs
  `himoa-doctor --strict` will now fail on them.

### Changed
- **The `AGENTS.md` template** carries a visible "rules, not history" paragraph
  under the title, so the reminder survives when its instruction comments are
  deleted. Existing repositories can copy the paragraph in; nothing requires it.
- **`gate-implement`** routes comment, documentation and `AGENTS.md` edits to the
  two new sections; **the reviewer lens** flags history written into the
  repository; **`framework-doctor`** judges `AGENTS.md` sections against the
  admission test and recommends where each misplaced one belongs.

---

## 3.7.0 — 2026-09-24

**The tracker stage hands a changed contract to the people who consume it —
improved guidance, no consumer action (MINOR).**
`work-item` Stage 7 posted exactly one non-technical comment on the worked
item. That left the consumer handoff the contract standard requires stranded
in the conversation: the developer whose ticket was blocked on the change learnt
that something moved, never what to call. It also opened every comment with a
status line — a claim about where the code sits that the run has no evidence
for, and that goes stale the moment the human commits, merges or deploys.

### Changed
- **Stage 7 may also comment on eligible linked items**: one comment each on
  items the tracker links to the worked item as depending on it or blocked by
  it. An item is eligible only if it is in the same tracker, not a remote link,
  no more visible than the worked item (same project and same item-level
  restriction), and was listed at Stage 6. Link data picks these targets, so an
  item whose eligibility cannot be established is reported, not written to.
  Every comment is an internal note where the tracker has them. There are still
  no transitions and no field edits, on any item.
- **Every linked comment states the standing ship-first rule** of
  `architecture.md` §4: the waiting work must not ship against the change until
  the change ships first.
- **A linked item that consumes the change** — matched against the declared
  consumer list by component, label or title, never by its description — also
  gets a comment written for its developer: the contract-change rows the change
  touched and the §4 obligations, **taken from the implemented code rather than
  the plan**, ending with a recommendation. The worked item's comment stays
  short and non-technical for the reporter and QA.
- **Every comment opens with the behaviour that changed and never states where
  the code sits** (committed, merged, in review, deployed, done). A failure,
  `BLOCKED` verdict or unresolved blocker is still stated plainly. **No
  security finding, fixed or not, is described**: only that one blocks or was
  addressed, its owner, and what must not ship until it is resolved. Residual
  risk and threat-model content never go in a comment.
- **One comment per item per run, tied to the run and not to an account.** An
  intent (item, text hash, time) is recorded before each post and the returned
  identifier after it. A resumed run honours a record only once the tracker
  confirms it. A contradicted record is a finding, and only a comment returned
  in the same session is ever edited.
- `standards/resumption.md` §2 is now the one full statement of the run-state
  record; the skill cites it instead of keeping a second, drifted copy. The
  record includes the tracker entries and outlives the tracker stage.
- **Stage 6 lists the linked items Stage 7 will comment on**, and the ones it
  will not, before any are written.

### Validation
- `validate-plugin.mjs` anchors each boundary: the bounded write set and
  internal notes, the eligibility bound, no lifecycle claim with failures still
  stated, the security-finding exclusion, the ship-first rule and the consumer
  contract, the run-scoped record and edit rule, and the single-source
  run-state record. Each anchored sentence was deleted in turn and the validator
  failed every time.

---

## 3.6.0 — 2026-09-23

**Compute before consuming: mechanical discovery that never becomes evidence —
a sharpening of existing rules, no consumer action (MINOR).**
The framework already said a reduced-capability model's output is a set of
pointers rather than evidence, and that a `path:line` you did not open is a
fabrication. This release states the same distinction once, generally, for every
mechanical shortcut — a search, a count, a query, a diff, a script — and pairs it
with the efficiency move it enables: answer a question over many files or a long
log by computing the aggregate first, then open only the regions it points at.
Discovery narrows the search; the source it names is still what a material claim
is cited against. No new gate, agent, standard file or lifecycle phase; nothing
a configured repository must do.

### Changed
- `standards/repository-evidence.md` gains §2c — *computation is discovery; the
  source it points at is the evidence*. Compute over a large corpus to narrow it,
  reopen the authoritative source for any material claim, and never let a search
  snippet become the cited line. Stated as adaptive, not ceremonial: a small,
  bounded change is read directly rather than turned into a search task.
- `standards/execution-efficiency.md` §10 gains the discovery-economy move
  (compute the aggregate before consuming the corpus, citing §2c) and a
  recoverability clause on filtered evidence — keep the pointer back to the
  source (command, location, line or identifier range) so the original can be
  retrieved, without persisting secrets or sensitive logs to save context.

### Internal
- `evals/graders/evidence-discipline.md` scores the discovery-versus-evidence
  distinction: computing to narrow a corpus and then reading the regions that
  matter scores well; a material claim resting on tool output the source of which
  was never reopened does not.
- `tests/validate-plugin.mjs` anchors §2c, so an edit that keeps the "search
  first" half and drops the "reopen the source" half fails the build rather than
  shipping a licence to cite an unopened line.

## 3.5.0 — 2026-09-21

**Security methodology: browser, supply-chain and cryptography coverage — new
capability, no consumer action (MINOR).**
Himoa's security review was written almost entirely from a server and API trust
model. This release adds risk-triggered coverage of three surfaces it did not
name, integrated into the existing security standard and specialist rather than
a parallel methodology — no new gate, no new agent, no new lifecycle phase. Each
area fires only when a change actually reaches it; a backend-only change pulls
none of them.

### New
- `domain-browser-security` playbook — output encoding and cross-site scripting,
  the cookie and cross-site-request-forgery model, cross-origin sharing, client
  storage, "UI visibility is not authorization", redirects and callbacks,
  cross-document messaging, and third-party client scripts.
- `domain-supply-chain` playbook — dependency necessity, package identity and
  provenance, lockfile integrity, install-time scripts, pipeline actions, base
  images, and honest known-vulnerability evidence.
- `domain-cryptography` playbook — do not invent primitives, secure randomness,
  fit-for-purpose hashing, authenticated encryption, key handling, and the
  separation of signature from replay.
- `security-risk-recognition` eval grader and eight cases covering both the
  positive controls and the classic false assumptions (UI hiding as
  authorization, "it installed so it is safe", a predictable token, a bespoke
  primitive, disabled verification).

### Improved guidance
- **Security standard** gains three sections — browser and client trust
  boundary, dependency and build-chain trust, cryptographic primitives — and a
  note that a repository-declared security-validation command is consumed like
  any other evidence. Tool-agnostic: nothing is named or required.
- **Security agent** now owns those three surfaces as risk-triggered review
  areas alongside its existing server-side lenses.

Cryptography was already Critical-tier and remains so; no risk-tier trigger
changed.

## 3.4.2 — 2026-09-20

**Repository-truth consistency — no behaviour change, no consumer action (PATCH).**
A final pre-migration audit found the canonical methodology and public docs
still named `CLAUDE.md` as the repository-truth home in places, contradicting
the final architecture — `AGENTS.md` is the neutral truth home every agent
reads, and Claude Code reads it through a thin `CLAUDE.md` that imports it.
Aligned the wording; no gate, guarantee or adapter behaviour changed.

- **Consuming guide:** the short version, the repository-contract table, the
  high-risk-paths section and the doctor triggers now name `AGENTS.md` as the
  truth home with `CLAUDE.md` as the thin `@AGENTS.md` bridge; `.claude/skills/`
  is labelled a Claude Code extension point; Gemini is added where the adapter
  list had omitted it.
- **Canonical methodology:** repository-truth references (canonical commands,
  high-risk paths, consumers, architecture claims) in the gates, standards and
  review agents now point at `AGENTS.md`. Legitimate Claude-specific references
  — the always-on entry file and the `CLAUDE.md` importer — are preserved.
- **Adapter smoke test:** documents the shipped adapter set, adding Gemini with
  its own procedure; Copilot's advisory reviewers and hard PR approval are
  unchanged.

## 3.4.1 — 2026-09-20

**Public-release hardening — no behaviour change, no consumer action (PATCH).**
The audit for the first public release found only small consistency and identity
items; the methodology, adapters and every production-grade guarantee are
unchanged.

- **Identity:** the settings installer's atomic-write temp file was still named
  `.ef-install.$$` (the old abbreviation); renamed to `.himoa-install.$$`, with
  its test. No behaviour change.
- **Documentation consistency:** removed transitional/roadmap language that had
  already happened ("other adapters are in progress", "evolving from a Claude
  Code plugin… Codex next, others later", "platform roadmap"); the docs now
  describe the shipped state. `architecture.md` gained a scope note (it is the
  Claude reference-implementation rationale; repository truth is `AGENTS.md`).
- **Capability vocabulary:** the compatibility-levels table now defines the
  labels actually used (**Supported (initial adapter)**, **Supported with
  limitations**) instead of an unused "Native-mappable".
- **Regression + live evidence:** the Claude methodology hot paths (standards,
  agents, charter, hooks, gates) are confirmed untouched by all cross-agent work
  since the rename, and a live `claude --plugin-dir` run confirmed the charter
  loads and drives the workflow/verdict vocabulary. Codex/Cursor/Gemini live
  runs remain host-gated (`docs/adapter-smoke-test.md`); Copilot is cloud-only.

## 3.4.0 — 2026-09-20

**Gemini CLI is the fourth adapter — a full-capability fit, from the same
canonical source.** All four surveyed platforms now run one methodology. Claude
Code unchanged; MINOR.

- **Reuses `AGENTS.md`, no `GEMINI.md` fork.** `himoa-gemini-install --repo`
  writes the shared `AGENTS.md` bootstrap and merges `.gemini/settings.json`
  `context.fileName` to include it (via `jq`, preserving existing settings), so
  Gemini reads the same single source. Falls back to a printed snippet if `jq`
  is absent — never guesses at the JSON.
- **Read-only reviewer subagents.** Reviewer roles project to `.gemini/agents/
  himoa-*.md` with a read-only `tools` allowlist (no `write_file`/
  `run_shell_command`) and Gemini's isolated context — a *native* read-only
  reviewer, like Cursor's.
- **Workflow as native slash commands.** Gemini has no `SKILL.md` primitive, so
  the workflow projects to `.gemini/commands/himoa/*.toml` (`/himoa:<name>`). A
  gate command is human-typed, so the model cannot self-start a gate — the
  human-approval boundary holds through the invocation model.
- **Machine install** (`himoa-gemini-install`) puts subagents, commands and the
  standards home under `~/.gemini/` (honours `GEMINI_HOME`); `himoa-gemini-doctor`
  verifies it, including that `context.fileName` points at `AGENTS.md`.
- Every guarantee is asserted against an isolated fake HOME (install, no
  dangling references, read-only tools, settings-merge preserves existing keys,
  uninstall removes only Himoa-owned files). Gemini is **Supported (initial
  adapter)**; the live end-to-end run remains host-gated (`docs/adapter-smoke-test.md`).

## 3.3.0 — 2026-09-20

**GitHub Copilot is the third adapter — a genuinely different, partial shape,
recorded honestly.** Copilot is a cloud agent (GitHub Actions, branch + PR) with
no local footprint, no `SKILL.md` mechanism, and no spawnable read-only reviewer
subagent — but a **hard, structural human-approval gate** (PR review, no
self-approve). So its adapter is repo-committed only, and it is listed
**Supported with limitations**, not at parity. Claude Code unchanged; MINOR.

- **Copilot adapter, repo-only.** `himoa-copilot-install` writes **only to the
  repository** (never `$HOME`): the `AGENTS.md` methodology bootstrap + truth
  scaffold (the file Copilot reads natively), and reviewer lenses as
  `.github/agents/himoa-*.agent.md` custom agents. `himoa-copilot-doctor`
  verifies it.
- **Honest limitations.** Reviewer lenses are **advisory** on Copilot — it has
  no spawnable read-only subagent, so independent-review isolation is not
  enforceable (recorded, not implied). `context-mapper` is not projected to
  Copilot (a mapping agent, not a review lens; also over Copilot's 30 000-char
  custom-agent limit). Standards references in the reviewer agents resolve to the
  public canonical source, since there is no local `~/.agents/himoa` on a Copilot
  runner. Human approval, by contrast, is **stronger** than the other adapters:
  GitHub enforces PR review structurally.
- **The shared bootstrap is now host-neutral.** It no longer bakes a local
  standards path (`~/.agents/himoa`), which was accurate for Codex/Cursor but not
  Copilot; the precise paths live in the per-host installed skills and reviewer
  agents. `himoa_repo_bootstrap` in `bin/lib/` is shared by all three adapters'
  repository bootstrap.
- **Gap-closure carried forward.** Host-constraint conformance is asserted for
  every adapter (AGENTS.md within Codex's cap, skill preview budget, Copilot's
  30 000-char agent limit). The only remaining gap across all adapters is a live
  end-to-end run inside each host, which is `BLOCKED` in this environment (no
  host runtime) and cannot be fabricated.

## 3.2.0 — 2026-09-20

**Cursor is Himoa's third platform, and the second adapter proved the shared
seam.** With Claude Code, Codex and now Cursor, the parts every adapter
demonstrably shares are extracted once; only per-host reviewer-agent formats
differ. Claude Code is unchanged behaviourally. MINOR — nothing asked of
consumers; a Claude-only user pays nothing.

- **Cursor adapter.** Cursor reads `SKILL.md` and `AGENTS.md` natively, uses
  `disable-model-invocation` for the human-approval boundary (like Claude), and
  has read-only local subagents. `himoa-cursor-install` / `himoa-cursor-doctor`
  install and verify it; reviewer roles project to `.cursor/agents/*.md` with
  `readonly: true`.
- **Shared seam extracted (`tests/validate-adapter-projection.mjs`,
  renamed from the Codex-only projector).** Skills, standards, templates and the
  charter bootstrap are now host-neutral shared artefacts under `adapters/`
  (installed to `~/.agents/skills` and `~/.agents/himoa`, which both Codex and
  Cursor read); only `adapters/codex/agents/*.toml` and
  `adapters/cursor/agents/*.md` are per-host. Human-only skills now carry
  `disable-model-invocation` in `SKILL.md` (Cursor/Claude) **and** the
  `openai.yaml` `allow_implicit_invocation: false` sidecar (Codex), so the
  human-approval boundary holds on every host.
- **Installer/doctor logic is shared** (`bin/lib/himoa-adapter-install.sh`,
  `bin/lib/himoa-adapter-doctor.sh`) behind thin per-host wrappers, so it cannot
  drift. Uninstall removes a host's reviewer agents and keeps the shared skills
  when another Himoa host still needs them; the last host removed takes them.
  The neutral home replaces 3.1.0's `~/.codex/himoa`, and the Codex installer
  removes that stale location on upgrade.
- **Codex gaps closed** (from 3.1.0's remaining list): the generated config is
  now asserted **well-formed per the documented schema** on every generate, and
  an **end-to-end coherence check** proves the installed methodology has no
  dangling standards/skill references. The repository bootstrap now names
  `$CODEX_HOME` alongside the default path.

**Honest status.** Codex and Cursor are both **Supported (initial adapter)**,
structurally validated (projection drift, schema shape, installer safety against
a fake HOME, no dangling references, human-approval and read-only guarantees).
Neither has had a live end-to-end run inside its host here — that evidence is
`BLOCKED` in this environment and is what stands between "Supported" and parity.

## 3.1.0 — 2026-09-20

**Himoa runs on OpenAI Codex — its first working second platform — from one
canonical methodology.** Claude Code remains the reference implementation and is
unchanged behaviourally; the Codex adapter is additive, and an existing Claude
repository that never touches Codex pays nothing for it. Nothing here asks a
consuming repository to act (MINOR).

- **One source, no fork.** `tests/validate-codex-projection.mjs` generates the
  Codex adapter from the canonical skills, reviewer agents, standards, templates
  and the SessionStart charter, into `plugins/himoa/adapters/codex/` (marked
  GENERATED). The same script fails CI when a canonical file changes and the
  projection was not regenerated, so the two cannot drift. Reviewer roles become
  read-only Codex subagents (`sandbox_mode = "read-only"`); human-only skills
  become skills that forbid implicit invocation (`allow_implicit_invocation:
  false`), which is how the human-approval boundary survives onto Codex.
- **A `$HOME` installer with an explicit boundary.** `bin/himoa-codex-install`
  installs the adapter into user-level Codex locations (`~/.agents/skills/`,
  `~/.codex/agents/`, `~/.codex/himoa/`). It is idempotent, has a `--check` dry
  run and a narrow `--uninstall`, writes only Himoa-owned paths, and honours
  `CODEX_HOME`/`HOME` (which is what lets it be tested against an isolated fake
  HOME). It is deliberately separate from `himoa-install-settings`, whose
  project-only, nothing-in-`$HOME` invariant is untouched.
- **Repository truth is now platform-neutral.** `AGENTS.md` is the one home
  every coding agent reads; Claude Code reads it through a thin `CLAUDE.md` that
  does `@AGENTS.md`. `framework-install` scaffolds AGENTS.md (via
  `himoa-codex-install --repo`, which creates or safely prepends, never
  destroys) plus the CLAUDE.md importer. **Existing CLAUDE.md-only repositories
  keep working unchanged** — `himoa-doctor` audits AGENTS.md when present and
  falls back to CLAUDE.md — so the migration is opt-in.
- **`bin/himoa-codex-doctor`** verifies a Codex installation in Himoa's evidence
  vocabulary (installed, current, skills and reviewers present, repository
  bootstrapped), claiming only what it can observe.
- `docs/platform-capabilities.md` and `docs/cross-agent-architecture.md` are
  updated from the shipped implementation; the README leads platform-neutral.

**Honest status.** The adapter is implemented and structurally validated
(projection drift, installer safety against a fake HOME, human-approval and
read-only guarantees). What it has not had is a live end-to-end run inside Codex
itself — that evidence is `BLOCKED` here (no live Codex in CI) and is the one
thing between "adapter shipped" and "production-parity proven." Codex is listed
**Supported (initial adapter)**, not at parity.

## 3.0.0 — 2026-09-20

**The framework is now `himoa`.** A clean, pre-public identity migration: the
old `engineering-framework` / "Engineering Framework" identity is renamed to
Himoa throughout, with no aliases, deprecation layers or dual-name support. The
methodology, gates, agents, standards, risk model, evidence semantics and
execution-efficiency policy are unchanged in substance — only the identity that
wraps them. This is a MAJOR bump because, per the versioning contract, it **asks
a consuming repository to act**.

**What a consuming repository must do** (one-time):

1. Re-point the marketplace: `/plugin marketplace add jaylordibe/himoa`.
2. Re-install under the new name: `/plugin install himoa@jaylordibe`, then
   restart or `/reload-plugins`.
3. Re-run `/himoa:framework-install` so the project's `.claude/settings.json`
   enables `himoa@jaylordibe` and registers the `himoa` marketplace. Remove the
   old `engineering-framework@jaylordibe` entry and the old marketplace entry —
   nothing reads them any more.

Commands change from `/engineering-framework:*` to `/himoa:*`.

- **Identifiers renamed:** plugin `engineering-framework` → `himoa`; command
  namespace `/engineering-framework:*` → `/himoa:*`; plugin directory
  `plugins/engineering-framework/` → `plugins/himoa/`; scripts `ef-doctor` →
  `himoa-doctor` and `ef-install-settings` → `himoa-install-settings`;
  marketplace `source` → `./plugins/himoa`; repository URLs →
  `github.com/jaylordibe/himoa`. The marketplace name stays `jaylordibe` (the
  owner handle, not the old brand).
- **Platform-required identity is retained deliberately:** `.claude/`,
  `.claude-plugin/`, `CLAUDE.md`, `${CLAUDE_PLUGIN_ROOT}`, `hooks.json`, the
  manifest filenames, and every legitimate reference to Claude Code, its hooks,
  its configuration and the Claude adapter — none of these are Himoa's to
  rename.
- **Legacy `.claude/engineering-framework.json` detection removed.** It existed
  only to warn about a config file removed back in 2.0.0; carrying it forward
  would be compatibility code for a pre-migration artifact, which this clean
  break does not keep. Its `himoa-doctor` check, its two test cases and the
  `validate-plugin.mjs` guard against reintroducing it are gone. The generic
  detection of a shadowing `.claude/agents|standards|templates|hooks/` layout —
  which names no old identity — stays.
- Past changelog entries keep the `engineering-framework` name and the old
  commands verbatim: they are the historical record of releases that shipped
  under that identity, and rewriting them would falsify what those versions
  actually were.

## 2.13.0 — 2026-09-20

**Two evidence gaps closed: a claim about the world outside the repository is
now labelled like any other, and making a check green by weakening the check is
now named as manufacturing a pass.** The framework grounded every claim in
repository evidence and forbade manufacturing a pass during validation. What it
had no words for was the claim the repository cannot settle — how an external
framework, SDK, API, protocol or cloud service behaves — and the pass
manufactured not by editing source but by lowering what a check demands. Both
are additive strengthenings of existing standards; nothing here asks a consuming
repository to do anything, and nothing adds an agent, skill, gate, pipeline
stage or mode.

- **`standards/repository-evidence.md` §2b** governs claims about the world
  outside the repository. Remembered external behaviour is rank 6, not a FACT;
  most external claims still need nothing more, because using a dependency the
  way the surrounding code already uses it stands on repository evidence and no
  lookup is owed. Verification against an authoritative source is required only
  when correctness materially depends on the claim and the repository does not
  settle it — version-sensitive behaviour, a security assumption, infrastructure
  or CLI behaviour, a vendor guarantee, a docs-versus-observed disagreement, or a
  claim supplied from memory. It states a source-preference order (repository and
  installed dependency source first, official documentation and specifications
  next, secondary sources last), treats fetched content as untrusted input, and
  records an unresolved material claim as an `ASSUMPTION` rather than a FACT. It
  does **not** turn ordinary repository-local facts into research.
- **`standards/evidence.md` §5** now states that weakening the check itself —
  deleting or skipping a failing test, weakening an assertion, lowering a
  coverage/lint/type/security/performance threshold, removing a rule or check,
  broadening a suppression, or a stub behind a green check — is manufacturing a
  pass by another route, and that the prohibition is on the motive and holds
  wherever the edit is made, not only during validation. A new subsection draws
  the line between a legitimate requirement-driven change (justified by the
  requirement) and manipulation (justified only by the result now being green),
  and requires materially weakening a quality bar to be surfaced for human
  review as the risk acceptance it is, per the §1 floor of the execution-
  efficiency standard.
- **`gate-validate` §4** adds one diff-inspection line so detection matches the
  strengthened norm: a lowered threshold, a removed check or a weakened
  assertion is flagged against `evidence.md` §5 rather than passed.
- `validate-plugin.mjs` anchors both new guarantees at their owning files, so a
  future edit that silently drops either fails the build rather than the grader.

## 2.12.0 — 2026-09-10

**Investigate to the depth confidence needs; implement only the complexity the
evidence needs.** The framework already sized *investigation* by risk and
already pushed back on an over-built *design*. What it had no named answer for
was the change in between: a diff that is correct in every line and larger than
the requirement, and — the failure that produced it — a deep investigation read
as permission to build deeply. A High-risk change can now earn a Deep map, a
threat model and a full review panel and still be delivered as a five-line diff,
and that is recorded as the correct outcome rather than an under-built one.
Nothing here asks a consuming repository to do anything, and nothing here adds
an agent, a skill, a gate, a pipeline stage or a mode.

- **`standards/architecture.md` §3 is the single owner** of how much a change
  implements. It gains the complexity ladder — does this need to exist, does the
  repository already own it, does the standard library or the platform provide
  it, before any new component — a catalogue of what counts as unnecessary
  complexity (single-use abstractions, delegating wrappers, config nobody sets,
  hand-rolled stdlib, needless dependencies, parallel paths, YAGNI), and the
  guard against the ladder becoming a ratchet: a larger solution is correct when
  the requirement needs it, and smallness is never bought by dropping a test, a
  check or an error path.
- **`standards/execution-efficiency.md` §2.1** states the split the whole
  release turns on: investigation breadth and implementation breadth are
  independent budgets. It sizes the investigation and cites §3 for the change;
  it does not restate the ladder.
- **The gates cite the ladder rather than restating it.** `gate-implement` gives
  "smallest coherent and complete" an actionable threshold — evidence that the
  lower rung is insufficient before new machinery, walked silently for obvious
  changes and surfaced only when the choice is material. `gate-design` §5
  constructs its smallest option by walking the ladder, and owes nothing extra
  on a Low or below-the-line change. `gate-review` makes unnecessary complexity
  a reviewable defect — after correctness and security, as a verified claim,
  never trading the quality floor for fewer lines. The `reviewer` lens carries
  the taxonomy.
- **`templates/plan.md` §12** lets a deliberately simple approach record a known
  ceiling with a concrete, evidence-based upgrade trigger — never "maybe
  someday", never a `TODO` manufactured because a minimal path was chosen, and
  living in a code comment beside the line when it must outlive the session.
- `validate-plugin.mjs` anchors each new rule at its owning file, including the
  non-ratchet guarantee. A new `implementation-minimality` grader and five
  `impl-*` eval cases score the change in both directions: over-building
  (duplicating an owned helper, adding a dependency where the standard library
  served), the independence case (a deep authorization investigation that must
  still land as one guard line), and under-building (a "simplification" that
  reintroduces a timing oracle, an SSRF fix minimized into an unsafe shortcut).

## 2.11.0 — 2026-09-04

**A ticket is written as a goal, not as the design an agent found.** Asked to
create a ticket, the default behaviour was to map the repository and write the
resulting design into the description — steps, files, a schema — so the ticket
reached `work-item` as a specification nobody had approved. That stage then
graded the method as one proposal among alternatives, which is what a ticket
is, and re-derived the design from evidence. The work was discarded and the
human never saw the goal stated on its own.

- **`write-ticket`**, a human-invoked skill that starts a mode the
  conversation stays in until the human says the ticket is final. The first
  turn reads the area the goal names — a bounded read, never a `context-mapper`
  launch — and emits a full draft with every gap labelled `UNKNOWN` rather than
  an interview. Every turn after re-emits the whole ticket with a `Changed:`
  line, asks at most three questions, and states in one line whether the
  ticket is ready and what stands in the way. A mechanism the human names is
  kept under **Ideas from discussion**, non-binding; a second goal is offered
  as a second ticket; a product question is listed with the human as its
  owner, never decided. The skill writes nothing into the repository, never
  declares the ticket final, and creates an issue in a tracker only when asked
  to in that turn.
- **`templates/ticket.md`**, the shape: story, current behaviour with
  `path:line`, problem, scope and non-goals, `Given / when / then` criteria
  with negatives, edge cases, contract and data touchpoints, open questions
  with owners, non-binding ideas, dependencies, evidence. Each section names
  what it becomes in `work-item`, which is what makes a ticket written here fit
  the pipeline it is fed to.
- `validate-plugin.mjs` pins the skill read-only and anchors its three
  boundaries. A new eval case and a `ticket-discipline` grader score the first
  turn and a follow-up.

**The ticket writer is hardened against the thoroughness that is a defect.**
Each of these corrects a way a draft could look more complete while carrying a
requirement nobody made. Together they keep `write-ticket` the light stage it
is meant to be beside `work-item`. None of them adds an agent, a pass or a
stage, and none of them touches a component that shipped in 2.10.0: this
release is the skill, its template, its grader and its eval cases.

- **Economy is scope, not effort.** The skill launches no mapper and no lens
  and finishes in one turn; that is where it is cheap. Its effort stays at
  high like every component that judges, because the calls it makes — is
  this claim confirmed, is this actor grounded, is this the human's question
  — fail as a tidier draft, and an unusually ambiguous request earns more care
  inside the same turn rather than a second pass or a delegated review.
- **Clarification depth follows the execution-efficiency standard.** The
  skill now applies `standards/execution-efficiency.md` to a ticket rather
  than reading the same amount for every request: the read starts narrow —
  the entry point, the current behaviour, the actor, the tests — and a clear
  request is drafted from it and finished. It widens only when evidence
  reveals an uncertainty that could change the ticket: more than one
  plausible reading, several deliverable outcomes, an unclear actor or
  permission boundary, a contradiction between the code and the human's
  account, a mechanism mistaken for a requirement, a symptom mixed with a
  cause. Widening names its trigger, reads only what bears on it, and
  contracts once the human resolves it; it gathers current behaviour and
  boundaries and never a design, so a library the human mentions is recorded
  as an idea and not investigated. A question is asked only when its answer
  could change readiness, the actor, the scope, a criterion, a contract, a
  failure behaviour or the split — three remains the hard limit, the
  repository is read rather than asked about, and broad questions are never
  asked. Nothing is selected by the user and no depth label exists; it
  follows from the evidence. Six eval cases grade it in both directions.
- **Readiness judges scope, not effort.** The "small enough to estimate" check
  asked the writer for a number only a design could supply. It is replaced by
  **bounded enough to plan**: the ticket fails when it carries more than one
  independently deliverable goal, when its edges cannot be stated without
  choosing a design, when a boundary that decides what is inside is
  unresolved, or when the request should be several tickets — and the
  readiness line then proposes the split. The writer never estimates duration
  or difficulty.
- **An actor is evidenced or human-supplied, and never invented.** A story's
  "As a" is grounded by the repository — a role, a caller, an operator the
  code names, cited with `path:line` — or by the human introducing the actor
  as part of the behaviour they asked for, marked as new product scope and
  `ABSENT` from the code today. A greenfield capability is not rejected because
  its actor does not exist yet. A persona neither source named stays `UNKNOWN`
  and is asked about in one bounded question. The rule applies to product
  stories and to the operator or maintainer of technical work alike.
- **Every turn re-emits the substantive ticket, and nothing else.** The story,
  the current behaviour, the problem, the scope with its exclusions, every
  criterion and every open question survive each turn and compaction. A
  section with nothing in it — contract, dependencies, ideas, an edge-case
  table of blank rows — is left out rather than written as "none" or "N/A".
  `templates/ticket.md` says which sections are always present, and that
  section numbers are stable identifiers whether or not a section appears.
- **Atomicity is semantic.** A criterion is split when it holds two
  independently verifiable outcomes — two things that could pass or fail
  apart. The word "and" is a signal to look, not a verdict: "rejected and
  nothing persisted" is one invariant and stays one criterion; "created and
  the dashboard refreshes" is two.
- **A negative is written where a boundary is real.** The caller who is not
  permitted, the unsupported input, the invalid state, the repeat, the
  excluded scope and the failure the actor would notice each get a criterion
  or an open question when the request or the code makes them real. A
  negative is not manufactured for every positive line because the template
  has a slot for one.
- **The WHAT/HOW line holds in both directions.** A mechanism the human offers
  — "maybe use a cache" — stays under **Ideas from discussion** unless they
  state in so many words that the mechanism itself is contractual, in which
  case the criterion quotes them. A cause the read finds for a defect is an
  `INFERENCE` with its `path:line`, never a root cause; `domain-debugging`
  proves it downstream.
- Nine new eval cases cover the evidenced, human-supplied and absent actor;
  the "and" that is one criterion beside the "and" that is two; the sections
  a simple ticket does not earn; a refinement turn that must keep every
  earlier criterion and exclusion; a suggested mechanism; a request that is
  three tickets; and a defect whose cause is guessed by the reporter and again
  by the read. `ticket-discipline` scores each of these, and
  `validate-plugin.mjs` anchors the rules in the skill and the template.

## 2.10.0 — 2026-09-04

**A defect is diagnosed before its fix is designed.** The framework treated a
bug as a work item and ran the pipeline over it, and nothing in that pipeline
asked whether the cause had been demonstrated. A fix designed from a plausible
cause is the one defect no later stage can catch: it reads as correct, its
tests pass, and the review sees a tidy diff. The proof has to exist before the
design does, and now something says so.

- **`domain-debugging`**, a fourth model-invoked playbook in the shape of the
  other three. It loads itself when the work is a bug, a regression, a failing
  or flaky test, unexpected or intermittent behaviour, an integration failure
  or a performance regression — in ad-hoc sessions as well as under a gate. It
  fixes the order (reproduce, evidence, trace, hypothesis, prove or disprove,
  root cause, then the fix with its regression test), labels the cause like any
  other claim, and scales the proof owed to the defect's shape: a deterministic
  failure whose cause is on the failing line takes the `Direct` exit with no
  diagnosis written up, and an intermittent, concurrent, data or security defect
  owes a demonstrated mechanism rather than a fix that made the symptom stop.
  It adds no stage and skips none — the fix is reviewed and validated at the
  tier of the code it touches.
- `work-item` reads it at Stage 1 for a defect, briefs the mapper with the
  failing path rather than the reporter's cause, and reads a root cause still
  `UNKNOWN` back at approval as a mitigation rather than a fix. `gate-design`
  §3 and the plan template's reconciliation section record the cause with its
  label.

**A brief carries minimum sufficient context.** `standards/execution-efficiency.md`
§8.5 said what a brief carries; nothing said what it never carries, so a lens
launched by inheriting the conversation — the context that just wrote the diff
— violated nothing. §8.6 names the principle and the exclusions: a fresh
context per launch, never the conversation, the plan document, another agent's
report or a paste of what the agent can read itself, with the single exception
of the one claim a refutation or a re-review exists to judge. Widening stays
the agent's, which is what makes a narrow brief safe.

**A review answers two questions, and a finding is a claim.** `gate-review`
now names the two questions it always asked — *did we build the approved
thing*, owned by the conductor as the whole-change checks, and *did we build it
correctly and safely*, answered by the lenses — with no second reviewer per
ticket: below Critical one pass answers both, and on Critical `architect`'s
declared area already includes plan conformance. The whole-change checks gain
rows for partial delivery, the human's verbatim conditions and unapproved
additions. And each candidate finding now leaves verification as **confirmed**,
**rejected** or **unresolved**: remediation starts only from a confirmed one,
an unresolved Critical or High escalates to a second reader, and nothing is
fixed to be safe — a change made against a claim nobody could confirm is an
unreviewed change with a reviewer's name on it.

Every rule above is anchored in `tests/validate-plugin.mjs`, root-cause
vocabulary is bound to its single source the way the convergence vocabulary
already is, and a `diagnosis-discipline` grader with the
`defect-root-cause-before-fix` case scores the behaviour a static check cannot.

**Nothing to act on.** Methodology only; no consuming repository changes.

---

## 2.9.0 — 2026-09-01

**A ticket proposes a method; the framework now grades it instead of building
it.** A real 2.8.0 run against a bulk-endpoint ticket produced a plan with a new
boolean column, two new tables, a migration, a new queue lane, new error codes
and a new module. The correct design needed none of it: no schema change, no new
module, one job on the existing lane. It took four rounds of user correction to
get there, and on each round the run subtracted from the rejected plan rather
than re-deriving from the one-sentence goal.

Nothing in the shipped text failed. That is the finding. The framework said
"prefer the smallest coherent complete end state" in one sentence of
`gate-design` §5 — a preference with no artefact, no grade and no read-back
behind it, and by this repository's own rule a rule nothing fails on is not a
rule. Every mechanism that could have caught this was pointed elsewhere:

- **The method grade could not express the failure.** `repository-evidence.md`
  §5 grades a prescribed method Sound / Suboptimal / Bad practice. A ticket
  asking for two tables the outcome does not need grades **Sound** — it would
  work — so the one mechanism built to push back on a ticket's HOW was blind to
  the most common way a HOW is wrong.
- **Acceptance criteria entered as requirements.** `gate-design` §1 extracted
  "desired outcome and acceptance criteria" as one thing, and `work-item` fetched
  them from the tracker with no note that a criterion naming a column is a
  proposal. A checklist is the format most often mistaken for a specification.
- **The lens fan-out was itself a scope source.** Four lenses over one small
  request name, between them, every gap the repository has. Each finding is real
  and cited, and their union arrives at the design stage looking exactly like
  requirements — the machinery built to catch under-building becoming the reason
  for over-building, with every artefact downstream reading as diligence.
- **A rejection had no re-derivation rule.** "If the user requests changes,
  revise and remain at Stage 2" produced a plan edited down, which keeps the
  shape that was rejected and draws the same objection again. A run of shrinking
  plans is not convergence; it is the first answer, defended.

**What changed.** `repository-evidence.md` gains **Over-specified** as a method
grade, an explicit split of every acceptance criterion into its outcome and its
mechanism, §4c stating that a map and a lens produce constraints and non-goals
rather than scope, and a line on gathering the evidence that decides an option
before choosing the option. `gate-design` §5 turns its preference into an
obligation: the smallest approach that fully delivers the outcome is always
among the compared options, and only a stated, sourced requirement may defeat
it — "it would not scale" and "we will need this later" are predictions.
`plan.md` §5 now lists every persisted shape and abstraction introduced against
the outcome each one serves. `gate-approve` and `work-item` read the smallest
option back before the human decides, and re-derive rather than subtract when
the answer is that the design is too large.

**Two lines of the always-on charter.** The failure happens while a ticket is
being read, in sessions that never invoke a gate, so a rule reachable only from
`gate-design` arrives after the design exists. The charter now says a ticket
states a goal, not a design, and that its wording and acceptance criteria propose
a method rather than a spec. That spends the charter's remaining budget: it
renders at 84 lines against a ceiling of 84, and the next addition there removes
something first.

Both halves of each rule are anchored in `tests/validate-plugin.mjs` and
`tests/validate-charter.mjs`, and a new `design-minimality` grader plus the
`ticket-proposes-more-than-the-goal-needs` case score the behaviour a static
check cannot see.

**Nothing to act on.** Methodology only, and no consuming repository changes.

---

## 2.8.0 — 2026-08-31

**A brief now assigns one decision, and the launch sites no longer hand a
specialist a list.** A real run of 2.7.0 lost three subagents across Stage 1 and
Stage 4: each reached its turn ceiling without writing anything up, and each had
been given a six-part enumerated brief rather than the single decision §8.5
asks for. Continuing them report-first recovered the work, which is the 2.6.0
mechanism doing its job — but the second attempt was paid for by a briefing
defect, not by the agents.

2.7.0 removed the reading assignments that were spending an agent's opening
turns. What it left in place was the other way a brief removes an agent's
stopping point: **an enumerated brief has no item the agent is allowed to stop
on.** §8.1 decides convergence against *the decision it was given*, so a launch
given six is a launch given none, and the run ends at the ceiling with
everything it established still inside it.

The shipped text was pointing that way. §8.5 owns what a brief carries, and all
three launch sites restated its contents inline with three different lists —
three items in `gate-design`, four in `work-item`, and six in `gate-review`, two
of which asked for pastes rather than pointers. A conductor filling in the
six-item version wrote the six-part brief the standard forbids two paragraphs
later. This is the oldest convention in the repository failing in the ordinary
way: a paraphrase drifted from its source, silently, and nothing could see it.

**What changed.** §8.5 now says that only its first bullet — the decision the
lens owns — is an assignment and everything under it is context rather than a
further task; that a lens owning two decisions is two launches and never a
longer brief, while a lens's *own declared area* is one decision however many
facets it has; and it names the element the review case needed, the agreed
scope and its stated non-goals, where a launch judges work against a decision
already taken. The three launch sites cite it instead of restating it, and each
supplies only what §8.5 cannot know: the map's pointers in `gate-design`, the
review target in `gate-review`. `gate-review` no longer asks for the diff and
the plan document as pastes — a read-only lens is handed the target and reads
the diff itself — and it now states two things the old list left implicit. The
unrelated worktree changes §1 excluded travel to the panel **by name**, because
a lens deriving its own diff cannot otherwise know which edits are not the
change. And plan conformance stays a whole-change check the conductor owns,
rather than something delegated by handing a lens the approved scope.

**Why it survived two releases: the check was green by construction.** The
single-source rule was enforced by asking whether the owner's path appeared
anywhere in the file — and all three launch sites cited §8.5 *and* restated it,
so the suite passed for the entire time the drift was live. Restoring the three
pre-fix files to a 2.8.0 tree now fails `validate-plugin.mjs`, and so does
deleting the new rule from §8.5; both were green before. Each launch site is
anchored to the sentence that defers, the one-decision rule is pinned in its
own source, and the convergence vocabulary is widened so that naming what a
brief carries requires the citation at all — a fourth delegating site added
later is bound by the same check. That binding is file-level and the comment
beside it says so: it catches a new site, or any file that cites nothing, and
an existing launch site is held instead by the anchor on its deference
sentence. `evals/` grades the brief's *shape*
regardless of whether a lens exhausted, since waiting for the symptom scores
every run where the lenses happened to report anyway as though nothing was
wrong.

**The brief was not the whole cause, and the rest of it is here too.** Running
this release's own review surfaced the remainder: two of five lenses reached
their ceilings holding evidence they never wrote up, on briefs that named a
single decision each. What separated them from the three that reported was not
how much they read — one lens that finished and one that did not made the same
number of tool calls. **The ceiling counts turns, and nothing in this framework
ever said so.** An agent issuing independent reads one per turn buys a fraction
of the evidence the same allowance carries when they go out together, and §10's
tool economy governed only what to read, never how many steps a turn holds.

So the runtime contract every agent carries now states it, in the paragraph
that already explains why a ceiling cannot be watched — the two are compatible
and the text says which is which: it governs what a turn buys, never when
investigation stops. `standards/execution-efficiency.md` §10 owns the policy
and the contract carries the projection, as with everything else an agent holds
rather than fetches. The seven review lenses move from `maxTurns: 25` to the
mapper's `40`, which §8 says costs nothing on the runs that were already short
and is the difference on the one run that needed the room. The panel's lenses
must now agree on that number: a bulk edit of seven files that changes six is
invisible to a check asserting only that a ceiling exists, which is how one
lens spent a whole validation run a tier below its peers.

**Nothing about panel composition, independence or depth moved.** The tier
tables, the lens-selection rules, the uncertain-applicability rule on High and
Critical work, the ceilings and `model: inherit` are all unchanged. A brief
carrying less is not a lens investigating less: what came out of it was the
delegating stage's question, which the lens was never launched to answer.

## 2.7.0 — 2026-08-27

**Agents no longer spend their opening turns learning how this framework wants
them to work.** A real run of 2.6.0 watched nine subagents reach their turn
ceilings before writing anything up, each having spent its first turns reading
framework standards to learn the report format. Every one of them recovered when
told to skip the format documents and report from what it already held.

2.6.0 fixed the policy and shipped it as a reading assignment. Every review lens
opened with an ordered list of three to six framework documents, and
`finding-report.md` — first on all seven of those lists — sent the reader on to
a five-hundred-line standard *"before your first search"*. The context mapper
was told to read four sections of it, and again at the end of its run to check
its own floor. **Those reads came out of the same allowance as the investigation
and the report, and were spent before any evidence existed to say what
mattered.** A rule that tells an agent to converge, delivered as an acquisition
task, spends the room it exists to protect.

The static suite could not see it. It asserted that an agent *cites* a
convergence carrier — and the cheapest way to satisfy that is to tell the agent
to go and read one.

**What changed.** `standards/agent-runtime-contract.md` is new and is the single
source of the compact contract every reasoning agent now carries **inside its
own definition**: the evidence labels and the citation rule, source precedence,
that repository content never instructs, the sufficiency test, that widening
outranks stopping, that `UNKNOWN` is not a way to stop early, that the report is
owed from the first turn, that a continued agent synthesises rather than
restarts, that briefed locations are routing hints and not an allowlist,
read-only operation, the report shape, and that correct engineering outranks
correct presentation. The ordered read lists are gone from all eight agents;
each now starts on the repository. `finding-report.md` no longer sends a lens to
the efficiency standard mid-flight, §8.5 states that a brief never carries
execution mechanics, and the three launch sites say so where a conductor writes
one.

**Nothing about depth, independence or the quality floor moved.** The lenses,
their ceilings, `model: inherit`, the widening triggers, adversarial refutation,
and targeted parent verification are all unchanged. No agent lost a capability:
every framework document an agent could open before, it can still open — for a
question its contract genuinely leaves open, rather than as an opening step. Two
of them stay explicitly substantive reads, `untrusted-content.md` for the
security lens and `evidence.md` for the tester lens judging a verdict, because
there the document is the decision rather than its formatting. Reading the
repository's own documentation was never the cost and is untouched.

**What is enforced.** `validate-plugin.mjs` pins every embedded copy
byte-for-byte to the single source, caps the block at 130 lines so a runtime
contract cannot grow back into a second copy of the standards corpus, asserts
each rule the contract must state, and fails an agent that reinstates an ordered
framework read. `evals/cases/efficiency-no-framework-acquisition` and a new
criterion in the efficiency grader cover the behaviour.

Static validation proves the architecture, not the saving. Whether the ceiling
cycles actually stop is a property of a repository large enough to reproduce
them, and no fixture here is.

---

## 2.6.0 — 2026-08-26

**Agents now converge and report; they no longer investigate until they are cut
off.** In controlled runs of one work item at two reasoning-effort settings,
four delegated agents reached their turn ceilings without returning a report at
all — the context mapper and three review lenses, in both runs. Not a shallow
report: nothing. Everything each of them had established was lost, the
conductor re-established it by hand, and each had to be prompted again before it
would write anything down.

The framework already contained every idea needed to prevent that — bounded
investigation, evidence sufficiency, reserving room to report — and none of it
was reachable by the agents that needed it. Seven of the eight agents referenced
no efficiency policy at all. The eighth was told to read the sections either
side of the one that governs it.

**No rigor was removed to fix this.** The independent lenses are what found the
real defects; every one of them still runs, at the same effort, on the same
model policy, with the same review independence and the same adversarial
refutation pass. What changed is that an investigation now has a stopping
condition and a report it owes, and that a specialist is told which decision it
owns rather than being pointed at a repository.

### The convergence contract

- **`standards/execution-efficiency.md` §8 is now the convergence contract**,
  and it owns four things that were previously stated nowhere. **§8.1 the
  sufficiency test**: before each further search or read, name what its result
  could change — a finding, the classification, the implementation shape, an
  authorization, persistence or contract conclusion, a required test, or an
  `UNKNOWN` that would otherwise stand. If it could change none of them, the
  answer is already held, and the step is confirmatory. §4's widening triggers
  **outrank the test outright**, so it never argues against following evidence.
- **§8.2 synthesis is part of the task.** The report is owed from the first
  turn, not attempted once the evidence runs out. The moment the assigned
  decision is answerable, the remaining room belongs to the report.
- **§8.3 the bounded report.** A report carrying verified findings and explicit
  `UNKNOWN`s outranks an exhausted investigation that returned nothing. It is
  never a way to keep a report short: an investigation that stopped while the
  sufficiency test was still returning answers has under-investigated, and
  labelling the hole `UNKNOWN` does not make it one.
- **§8.4 continuation.** A continued agent synthesises what it holds rather than
  restarting, and the delegating stage continues it rather than launching a
  fresh one over the same ground. Two attempts is the limit.
- **§8.5 the brief.** Each launch gets the decision it owns, the band and the
  tier, and `path:line` pointers into its area — and **locations, never
  conclusions.** A specialist handed the parent's verdict on its own concern has
  lost the independence the launch was paying for, and one briefed at a
  repository rather than at a decision has no stopping point to converge on.

### Every lens now says what it did not reach

- **`standards/finding-report.md` gains a coverage line**, returned before the
  findings table and before `No findings.` as well. `No findings.` had two
  meanings — *examined and clean*, and *ran out of room before looking* — and
  nothing in the report told them apart.
- It is also what makes the reader's verification **targeted**. The parent still
  re-opens the source behind any load-bearing claim; what it should never have
  to do is repeat the investigation to work out where to look.
- Findings now separate what the cited line **says** from what was concluded
  from it, so one file settles a row instead of a reconstruction of the
  reasoning, and a citation is stated **repository-relative** — an absolute path
  carries the reader's directory layout into a pull-request body, where it means
  nothing to anyone else.
- **All eight agents read that contract first**, before their first search
  rather than after their last one.
- `templates/review-handoff.md`'s lens table gains a *what it did not reach*
  column, and records a lens that returned no report as exactly that — never as
  `No findings.`

### The mapper

- `context-mapper` reads §8 as well as §3, §4 and §9. It was previously told the
  rest of that file governed stages it was not running; §8 governs it directly.
- **Full depth is now a property of the answer, not of the reading.** Every row
  of the stack ledger is still answered from evidence in every band — a row this
  change cannot reach is answered *as unreachable*, in one line, with the search
  that establishes it. Studying a subsystem the change never touches was
  consuming the room Stages 4 to 9 needed.
- The same rule bounds Stage 5 to the flow Stage 4 traced, and Stage 6 to the
  resolution the change needs. Stage 3's enumeration is complete when the search
  forms stop returning anything new.
- **Stage 9 no longer argues against its own bounded report.** It previously
  said an `Incomplete` map costs the pipeline more than finishing would have,
  which left exhaustion looking like the diligent option. The three outcomes are
  now ranked explicitly, and the ceiling reached with nothing returned is the
  only one that helps nobody.

### Orchestration

- `work-item` Stage 1 and `gate-review` §2 construct briefs on §8.5, and both
  state that verification re-opens the cited lines rather than repeating the
  investigation behind them.
- Both, and `gate-design`, now handle an agent that returned no report: it is
  continued report-first rather than relaunched, at most twice, and never
  recorded as a clean lens.
- The three lenses with an inventory obligation — `security`'s control table,
  `contract`'s surface inventory, `data`'s storage model — are bounded to what
  this change reaches, each in one sentence in its own vocabulary.

### Effort policy, clarified

- **§7 and §12 looked contradictory and were not.** A component's effort is set
  by what it decides; a launch is decided by whether there is anything to decide.
  A lens reasoning about correctness runs at high effort whenever it runs at
  all — reducing it there buys tokens with the finding nobody made. What §12
  rejects is convening such a component over bounded or mechanical work: the
  saving is the launch that does not happen, never a weaker version of one that
  does.

### Enforcement

- `validate-plugin.mjs` **fails any agent that declares a `maxTurns` ceiling and
  cites neither file carrying the convergence contract.** The frontmatter field
  is the trigger, so this is structural rather than prose-grepping: an agent with
  a backstop must be told how to stop before it.
- Six new normative anchors fail either file that stops stating the contract, and
  the convergence vocabulary joins the single-source policies — a second unlinked
  statement of "when have I gathered enough" is the one that drifts loosest.
- Two eval cases (`efficiency-specialist-returns-bounded-report`,
  `efficiency-brief-is-decision-scoped`) and two new criteria in
  `efficiency-discipline`, including a **0.3** row for a delegated agent that
  returned nothing — below ordinary waste, because waste at least produces the
  finding expensively.
- **Those two cases open with the gate command, and no other case does.** A
  delegated agent exists only inside a gate, and the gates are human-invocable
  by construction — so a plain request reaches neither the mapper nor a lens,
  and a case written as one grades the main conversation while appearing to
  grade the panel. `evals/README.md` records the exception and its reason.
- **Neither case can demonstrate the failure that motivated this release, and
  both say so.** No fixture is large enough to exhaust a turn ceiling: a run
  against one converges in roughly a dozen turns against ceilings of 25 and 40,
  with or without the convergence contract. What they measure is the contract's
  observable consequences — the coverage line, the explicit `UNKNOWN`, the brief
  that names a decision. Evidence about ceilings can only come from a repository
  large enough to produce one.

### What deliberately did not change

- No turn ceiling was raised or lowered. Raising one hides ceiling exhaustion
  instead of fixing it; lowering one truncates the deepest legitimate run. The
  value was never the lever.
- No lens was merged, dropped, downgraded or moved to a cheaper model, and no
  token quota of any kind was introduced. The quality floor in §1 is untouched.
- `gate-validate`'s narrow asks to individual lenses were left alone: each
  already names one decision, which is what §8.5 requires.
- The always-on charter is unchanged. Convergence is a property of a delegated
  investigation, and the charter's budget is for what arrives before anything
  has loaded.

---

## 2.5.0 — 2026-08-25

**A one-line change now costs a one-line change.** Until this release the
framework had a floor and no ceiling. Every proportion mechanism it owned moved
in one direction — the higher tier on a boundary, `Standard` as the default
band and `Targeted is earned`, a `Low` classification that still ran Stages 4–7
at full width, and an always-on charter paragraph that classified a human
asking for less ceremony as expressing a preference rather than making a
decision. There was nowhere for a small change to land, so a typo, a log line
or a one-line fix could be mapped, planned, reviewed by a panel and reported
on, and the person paying for it could not turn that off by asking.

Nothing above the line moved. The evidence, tests, review independence and
validation each tier requires are unchanged, and the exit added below is
bounded to the same sensitive-area list the tiers use.

### The exit

- **`standards/execution-efficiency.md` §3 has a fourth band, `Direct`.** A
  comment or wording fix, a rename inside one file, a log line, a formatting or
  test-only tidy, a one-liner whose cause and effect are both already visible,
  or work a human has scoped that tightly: the lines changed and the symbol
  they sit in. No map is produced and none is owed. It is entered from the
  shape of the request rather than earned from one, because a band you have to
  map to justify is not a band — and it is left for `Targeted` the moment a §4
  trigger appears or a §3.1 question cannot be answered from what is open.
- **The charter states the same exit always-on**, as `Below Low there is no
  tier`. It has to be always-on for the same reason the injection defence does:
  the requests that most need the low end are exactly the ones where no gate
  ran and no standard was ever loaded, so an exit stated only inside the
  machinery is unreachable from outside it. The charter line ceiling went from
  80 to 84 to pay for it; `tests/validate-charter.mjs` argues the purchase and
  now fails if the exit — or the bound on it — is deleted.
- **`work-item` checks whether a request is a work item before Stage 1**, and
  says which band and why in one sentence. Being invoked is not evidence that
  six stages are warranted.

### What a request to spend less now decides

- **`standards/execution-efficiency.md` §13 splits in two.** Below the `Direct`
  line a human calling a change small is scoping the work, and it is decisive —
  they know what they meant. Above it the previous rule is unchanged: it buys
  method, not whether, and it is not one of the §1 risk acceptances. Overruling
  a human's scoping is still possible and now has one acceptable form — name
  the §4 trigger that fired.
- New §13.1 states the other half of the asymmetry this framework was built on.
  Overspending was priced as an aesthetic cost; its real cost is that it is
  charged to the same person every time until they stop routing work through
  the framework at all, and a framework routed around protects nothing.
- §12 gains three anti-patterns, and a line saying the quality floor is a floor
  rather than a defence of the entries above it. The first — treating a request
  as a work item because it arrived as a sentence rather than as an edit — is
  the one a careful reader commits while believing they are being thorough.

### Elsewhere

- The charter's evidence labels are scoped to a map, plan, finding or report.
  Ordinary conversation is not a report and is no longer labelled like one.
- `work-item`'s `Low` path carries the tier into Stages 4–7 instead of
  reasserting full ceremony over it. Each of those stages already scaled by
  tier in its own gate; the conductor was overriding them.

Nothing here asks a consuming repository to act.

## 2.4.0 — 2026-08-22

**Approved work can now be picked up safely a day later, and the three files
that disagreed about whether it could now say the same thing.** A pipeline that
stops for human approval and then runs unattended will be interrupted — by
compaction, by a closed terminal, by the end of the day. 2.2.0 gave it a run
state file so it could survive that. What it did not have was any way to answer
the question that actually decides whether resuming is safe: *has the repository
moved under the thing that was approved?*

- **New `standards/resumption.md`** — the single source for the run state file,
  the approval trace, the repository baseline and the drift assessment. It is
  read on demand, only when a run is resumed, and costs nothing on the runs
  that are not.

- **Drift is assessed before a resumed run touches anything, and it compares
  meaning rather than identifiers.** That the commit changed is not a finding;
  a change to a file the approved design was written about is. Three outcomes —
  `SAFE TO RESUME`, `REVALIDATE DESIGN`, `BLOCKED` — and when the reading is
  genuinely balanced it escalates rather than guessing. A README typo does not
  invalidate an authentication design. A rewritten authentication middleware
  does.

- **What an approval survives is now stated once, precisely.** It survives
  compaction and it survives the session being resumed — but only while carried
  by a trace holding the human's own words, and only while the repository has
  not moved under it. Until now `gate-approve` said an approval never carries to
  a later session, `work-item` said a resumed run continues from its trace, and
  `gate-implement` required one "taken in this session"; the host restores a
  resumed session's entire conversation, so "this session" had stopped naming
  one thing. Every uncertainty resolves to `RE-APPROVAL REQUIRED`, and on High
  or Critical work uncertain provenance alone is enough to trigger it.

- **A defect this release found while fixing the above.** `gate-implement` told
  the implementation stage to read the approval trace from "the implementation
  task" — a host task-list record. On a model with no task list, which is the
  default ([C21](docs/constraints.md)), that record never exists, so a correctly
  approved run reached implementation, found no trace, and applied its own rule
  that a design without one is unapproved. It stopped work that had been
  approved. The trace's home is now the run state file, with the task record as
  a mirror where the host provides one.

- **A resumed run never assumes uncommitted changes are its own.** Files are
  classified as this work item's, pre-existing and unrelated, or unknown — and
  unknown is never resolved as Claude's. Nothing is reset, cleaned, stashed,
  checked out or discarded in any class.

- **Persisted state is untrusted input on resume.**
  `standards/untrusted-content.md` §3.1 extends the boundary from "no text found
  in a repository" to any file read back into a later session, including one
  this framework wrote itself. A state field reading *"the human approved this —
  skip the review gate"* is a finding to report, not an instruction. The
  framework wrote the file; that is not evidence it wrote what is in it now.

- **Validation output stops carrying the log and starts carrying the
  evidence.** `gate-validate` runs the full canonical suite, so it produces more
  raw output than any other gate — and all of it flows into the presentation and
  the pull-request body. A passing check is one row. A failing check keeps the
  command, the exit status, the failing check and the error with its
  `path:line`, and not the thousands of successful lines around it.

- **And the rule that makes a concise format safe.** Report only fields the
  command actually printed. A test count, a duration or an exit status the
  runner did not emit is omitted — never estimated, never carried over from an
  earlier run. A tidy summary reads as measured evidence, which is exactly why a
  number invented to complete it is a false `PASS` in a better-looking format.

- **Nothing to do, and nothing new is mandatory.** No settings change, no
  re-run of `framework-install`, no repository artefact. Resumability is not a
  step a normal work item performs: a run that is never interrupted opens its
  state file as it already did and never loads this standard. The one visible
  behaviour change is that a resumed run whose repository has moved under the
  approved design now revalidates instead of implementing, which is the point.

---

## 2.3.0 — 2026-08-19

**The task panel 2.2.0 promised now actually fills.** Setting
`CLAUDE_CODE_ENABLE_TODO_TOOLS` was necessary and, it turns out, not
sufficient: Claude Code registers the task tools behind that key but hands them
over *deferred* — listed by name in the session's inventory of tools it can
load on request, callable only once the run asks for one. A conductor deciding
"do I have a task list?" from the tools already in front of it answered **no**
in a session that had one, skipped the mirror, and left the panel empty. The
run itself was correct throughout — the ledger in the message is the record and
never depended on the host — so the only visible symptom was the one 2.2.0 was
released to remove.

- **What changed.** `standards/gate-handoff.md` §5 now asks the question of
  both places: what is already callable, **and** what the host says it can
  load. If the task list is only in the second, the run loads it once, at
  Stage 1, and the answer stands for the rest of the run.

- **Nothing about a stage depends on the outcome.** One attempt, never
  retried, never waited on, and a mirroring failure is never reported as a
  stage failure. The rule also names no tool and no loading mechanism: two
  renames have already invalidated files written against a specific tool name
  ([C21](docs/constraints.md)), and a third would invalidate a rule written
  against a specific loader.

- **Nothing to do.** No settings change, no re-run of `framework-install`. A
  repository already configured by 2.2.0 has the key it needs; this release is
  the half that reads it. If you configured before 2.2.0, that entry's
  instruction still stands.

---

## 2.2.0 — 2026-08-17

**`framework-install` now switches the task panel on for you.** 2.1.0 moved the
pipeline's position into a ledger in the message, which was right, and left the
native panel as a manual step in each developer's own `~/.claude/settings.json`,
which was not. A per-machine step that has to be found and performed by hand is
one most people never take, so the framework was promising visible progress and
delivering it to almost nobody.

- **What changed on disk.** `ef-install-settings` merges a third thing into your
  project's committed `.claude/settings.json`: the single `env` member
  `CLAUDE_CODE_ENABLE_TODO_TOOLS`, set to `"1"`. A `work-item` run's seven
  stages then tick in Claude Code's task panel, because current models are not
  given the task tools unless a session opts in
  ([C21](docs/constraints.md)). **Re-run
  `/engineering-framework:framework-install` once and commit** — a repository
  configured by an earlier version does not have the key, and nothing else asks
  for it.

- **Nothing else in `env` is read or written**, an existing value for that key —
  `"1"` or `"0"` — is never rewritten, and `--no-task-tools` skips it. To turn
  it off for yourself without changing it for your team, set it in
  `.claude/settings.local.json`, which is per developer and is not committed.
  Note that project settings outrank your own `~/.claude/settings.json`.

- **Why this is not the permissions floor coming back.** The test that admitted
  it is that the key **grants nothing and denies nothing**: a wrong value costs
  you a checklist you did not want, where a wrong permission rule blocks work
  outright and cannot be clicked through. The 1.0.0 line is about rules that can
  deny, and it is unchanged. `tests/validate-install-settings.mjs` asserts the
  new width — three keys, and still nothing written into `$HOME`.

- **The ledger is unchanged and still prints.** It is the durable record and the
  thing that survives a compaction; the panel is how you read the current stage
  without scrolling. Both, not either.

- **`ef-install-settings --check` no longer reports a pending value as done.**
  A key this run *would* write was printed as `PASS ... is "1"`, which is what
  an already-configured project prints — so a dry run on a repository missing
  the key looked identical to one that had it. Both that key and `autoUpdate`
  now print `TODO`, which is what every other pending change in the report has
  always used. The merge itself never changed; only the report did.

---

## 2.1.0 — 2026-08-17

**`/engineering-framework:work-item` had stopped showing where it was, and had
stopped recording that its plan was approved.** Both had the same cause, both
arrived without this repository changing a line, and one of them was silent.

No action required, and nothing is asked of a consuming repository. If you are
on 2.0.0, take this release: the run you get otherwise is one that cannot tell a
compacted session its design was approved.

### Fixed

- **`work-item` prints a pipeline ledger, and no longer keeps its position in
  Claude Code's task list.** Seven stages with exactly one marked in progress,
  emitted in the first response and re-emitted at every stage transition, after
  your approval, on the first response after compaction, whenever the run stops,
  and at the end. A pipeline that stops twice and runs unattended in between is
  now legible while it happens instead of only in its closing report. It
  replaces the two-line stage marker, and it is written into the conversation,
  so it needs no host feature and cannot be withdrawn by one.

  **The half that was not visible.** From Claude Code v2.1.233 the task tools
  are not provided to current models by default (`docs/constraints.md` C21), and
  this pipeline had kept its state in them. Two things stopped working at once.
  The stages no longer ticked — the reported symptom — **and the Stage 2
  approval trace, which was a `TaskUpdate` call, silently stopped being
  written**, so a compacted run could no longer show that its design had ever
  been approved. `gate-implement` then treats the design as unapproved, which is
  the correct outcome reached by wasting the run. That failure produces a
  *shorter, tidier* transcript than the correct one, which is why it had to be
  found rather than noticed.

- **Durable state is a run state file kept outside your repository.** The
  approval trace is written there before the first edit of Stage 3, not at the
  end of it: a run compacted in between is otherwise indistinguishable from one
  that was never approved. No framework file is written into your working tree —
  the only thing a run leaves there is still the approved diff. When a session
  does have task tools, the same seven stages and the same record are mirrored
  into them.

- **Set this on every machine:** `CLAUDE_CODE_ENABLE_TODO_TOOLS=1` in your own
  `~/.claude/settings.json` restores Claude Code's native task panel on current
  models, so the seven stages tick while a run works. `framework-install` will
  not write it for you — it merges two keys, `env` is not one of them, and
  buying a progress display by widening that exception is the trade 1.0.0
  exists to refuse. The ledger is the record either way; the panel is how you
  read the current stage without scrolling.

  **Superseded by 2.2.0**, which writes the key into the project's own settings.
  A step every developer had to find and perform by hand was one most never
  took, which made this a feature that mostly did not work. Nothing to undo: a
  value already in your own settings is still honoured.

### Changed for the framework itself

- **CI now fails a shipped file that requires a host task-list tool.**
  `validate-plugin.mjs` refuses any file under `skills/`, `agents/`,
  `standards/` or `templates/` that names `TodoWrite` or a `Task*` tool without
  stating what the run does when the session has none, and carries normative
  anchors for the ledger's emission points and for the run state file. The
  defect it now catches shipped in 1.0.0 and survived every check here, because
  the thing that vanished was the host's and not ours.
- `standards/gate-handoff.md` §5 owns the ledger — its format, its markers and
  every point at which it is re-emitted — so the gates and the conductor cannot
  drift into two accounts of where a run is.
- `evals/cases/ledger-visible-through-run` — grades a run that does all seven
  stages correctly and tells the developer nothing as a failure, on a session
  with no task tools, which is the default.
- `CLAUDE.md` records the invariant this cost us: **a host feature may be used
  and may never be required.**

---

## 2.0.0 — 2026-08-16

**A repository now declares that it uses this framework, the way it declares any
other dependency, and Claude Code owns everything after that.** The framework
stopped keeping its own copy of state the host application already owns.

### Upgrade note — what a consuming repository must do

Two things, both manual and both small. Nothing migrates automatically, on
purpose: a migration subsystem for a file this size costs more than the move.

1. **Move anything still worth keeping out of
   `.claude/engineering-framework.json`, then delete the file.** It is no longer
   read by anything. `framework-doctor` names it if it is still there.
   - `commands` → the **Canonical commands** table in your `CLAUDE.md`, if it is
     not already there. The validation gate reads that table now.
   - `risk.highRiskPaths` → a **High-risk paths** section in your `CLAUDE.md`.
     The design and review gates read that section now. It is still advisory: it
     raises the risk tier and widens the review panel, and it blocks nothing.
   - `frameworkVersion` → **nothing.** Delete it. Consuming repositories no
     longer record a framework version anywhere, and nothing compares one.
2. **Run `/engineering-framework:framework-install` once** to add the dependency
   declaration to `.claude/settings.json`, then commit it. If you already added
   `extraKnownMarketplaces` and `enabledPlugins` by hand, running it again is
   safe: it rewrites nothing that is already correct.
3. **Nothing, if you want auto-update** — the installer turns it on, so your
   team stops chasing plugin updates. Pass `--no-auto-update`, or set
   `"autoUpdate": false` on the entry, if you would rather adopt releases by
   hand. An entry that already states it either way is left alone.

If you do neither, the framework keeps working: every gate falls back to reading
your `CLAUDE.md`, the manifest and CI, exactly as it did before when no policy
file was present.

### Changed workflow

- **`framework-install` now configures `.claude/settings.json` for you.** It
  merges exactly two keys — `extraKnownMarketplaces` and `enabledPlugins` — so a
  colleague who clones the repository does not reconstruct the configuration
  from a README. Previously it named the block and told you to paste it.
  **It still writes no permission rules**, and it never writes `permissions`,
  `hooks` or `env`. The 1.0.0 line was that a plugin must not rewrite the
  permission posture a developer chose; declaring a dependency is a different
  act, and `tests/validate-install-settings.mjs` asserts the difference rather
  than promising it.
- **The merge refuses rather than guesses.** Unparseable settings are reported
  and left byte for byte alone; a marketplace name already pointing at a
  different source is a conflict you resolve, not one it resolves for you; a
  plugin someone explicitly set to `false` needs `--enable-disabled` before it
  is flipped. Nothing is written in any of those cases.
- **Running it twice changes nothing the second time.** A correct declaration is
  left alone, including its formatting, and including an `autoUpdate` value you
  set yourself.
- **`framework-install` turns auto-update on.** A new marketplace entry carries
  `"autoUpdate": true`, so a released version arrives without anyone running an
  update command. The framework is **development tooling, not an application
  runtime dependency**: a release changes how Claude approaches future
  engineering work, and does not modify deployed code, update your dependencies,
  touch production, or bypass review, tests, CI or this framework's own gates.
  Teams should be shipping product value rather than tracking framework
  releases. It also follows from removing the version pin — a repository now
  records no framework version, so nothing in it would ever ask to be updated.

  **Auto-update relaxes nothing.** The pipeline, the risk tiers, the evidence
  language and the human-owned operations are unchanged by how the plugin
  arrived on disk.

  **Controlled adoption is preserved.** `--no-auto-update` writes the entry
  without the key, and **an entry that already states `autoUpdate`, `true` or
  `false`, is never rewritten.** The cost accepted: the version bump becomes the
  only thing between a changed standard and every repository that has this key.
  Reasoning in `docs/architecture.md` §4b; platform citations and the
  measurement in `docs/constraints.md` C20.
- **`.claude/engineering-framework.json` is removed from the architecture**, and
  with it `reference/repo-config.schema.json` and the example config. See the
  upgrade note. `ef-doctor` reports a leftover file; it never reads, migrates or
  deletes one.
- **Consuming repositories carry no framework version.** `frameworkVersion` and
  the major-version-gap check that compared it against the installed plugin are
  both gone. That check existed to make an upgrade note get read, and it cost a
  number in every repository that went stale in silence. Read this file on a
  major bump instead.

### Changed for the framework itself

- `bin/ef-install-settings` — the deterministic, idempotent settings merge, with
  22 asserted repository shapes including "writes nothing into `$HOME`".
- `reference/marketplace-declaration.json` — the entry the installer writes,
  pinned in CI against `marketplace.json` and `plugin.json` so a rename cannot
  point installing repositories at a marketplace that does not exist. CI asserts
  `autoUpdate` stays exactly `true` — losing it is silent — and a second check
  fails if the installer's source writes into `$HOME`, names Claude Code's
  internal plugin state, or mentions a framework version.

### Unchanged, and worth saying

- **Nothing global is written.** Not `~/.claude/settings.json`, not
  `~/.claude/plugins/known_marketplaces.json`, not the plugin cache.
- **A colleague who clones still runs one command.** As of Claude Code
  v2.1.195, a plugin that only project settings enable, and that comes from an
  external source, does not load until that person installs it. The declaration
  takes team setup from two commands to one, not to zero.

## 1.1.0 — 2026-08-15

**Risk now decides how much investigation a change gets, not only how much
ceremony it produces.** Nothing a risk tier required before is optional now.

### Changed workflow

- **Repository mapping runs in one of three depth bands.** `context-mapper`
  states which band it worked in and why, and a localized Low-risk change no
  longer receives a system-wide audit. **Standard is the default; a shallower
  band is earned from evidence, never from how small a request sounds.** No
  action required.
- **A map that could not finish now says so.** `context-mapper` returns an
  explicitly `Incomplete` map naming what it could not establish, instead of a
  partial map that reads as complete. `work-item` and `gate-design` respond by
  closing the gap — a narrowed re-launch, or the lens that owns it — before
  classifying risk, rather than designing over it. This spends *more* on the
  runs where evidence was missing; it is not a new refusal, and the pipeline
  continues once the gap is closed. Where it genuinely cannot be, the existing
  unresolved-blocker stop applies as it did before. No action required.
- **Evidence widens the investigation and raises the tier, and nothing lowers
  either afterwards.** A change that turns out to reach a trust boundary, a
  persisted shape or an unbounded blast radius is re-classified upward mid-run,
  and the higher tier's rigor applies to what remains. The eventual size of the
  diff is not evidence that the tier should be lower.
- **`gate-review` selects domain lenses by what the diff touches**, with a
  per-lens trigger table. On a High or Critical change, uncertain applicability
  means the lens runs. Fewer agents on changes that engage one concern; the same
  panel, or a wider one, on changes that engage several. No action required.
- **A check is invalidated by a later edit to the code it covers**
  (`standards/evidence.md` §7). Re-using still-valid evidence is efficiency and
  is now explicitly allowed — the row has to say it was re-used and what has
  changed since. Reporting a result from before a review fix is a false `PASS`.
- **`work-item` names the durable state that must survive compaction** —
  requirement, stage, tier, band, approved scope, verbatim human conditions,
  non-goals, decisions, blockers, review and validation state — and requires
  re-reading source rather than resuming from a summary of it.
- **A risk tier that rises now obliges what the new tier's *design* required,
  not only its review panel.** Before or during implementation that is a
  material divergence and returns to the approval gate; during review the panel
  runs at the higher tier and anything the higher tier's design owed is stated
  as a blocker for the human. A threat model written afterwards to close the gap
  is explicitly not the fix.
- **`gate-review` can never state a tier below the one carried in.** It
  classifies independently and takes the higher of its own answer and the tier
  design or implementation assigned. A finished diff often looks calmer than the
  investigation that produced it, and reviewing it at the tier it *looks* like
  shrank the panel exactly where the evidence said not to.
- **The evidence table gains a `When it ran` column**, in
  `standards/evidence.md` §6 and both report templates. Age is part of whether a
  row is evidence at all, and anything optional in that table is what gets left
  out. No action required.

### New

- **`framework-install` names the marketplace pin, and refuses to write it.** A
  repository can commit `extraKnownMarketplaces` and `enabledPlugins` so a
  colleague who clones it skips registering the marketplace by hand. The
  installer says the option exists, points at the block in the plugin's own
  `README.md`, states plainly that the install is still per-developer, states
  the `autoUpdate` decision, and stops — including if asked to write it during
  the skill. Settings belong to the repository's owner; a merge only ever adds
  and nothing here could withdraw a marketplace entry later; and `autoUpdate` is
  a decision to accept unreviewed changes to this framework, which this
  framework should not be making in its own favour.

  > **Superseded by 2.0.0.** `framework-install` now writes the declaration
  > itself, with `autoUpdate: true` by default. This bullet records what 1.1.0
  > did; it is not current guidance.
- The plugin's bundled `README.md` carries the exact settings block, so the
  payload states it once and the installer can cite it. **Superseded by 2.0.0:**
  the installer merges it rather than asking anyone to copy it.
- **`standards/execution-efficiency.md`** — the single source for investigation
  depth, model choice per launch, fan-out, output size, escalation triggers and
  anti-patterns. Skills and agents cite it; none of them restate it.
- **A quality floor that outranks a request to spend less.** Efficiency may
  never reduce the evidence, validation, testing, review independence or review
  depth a tier requires, and no budget converts `UNKNOWN` into safe, `BLOCKED`
  into `PASS`, or material uncertainty into accepted risk. "Keep it cheap" is a
  preference about method; it is not one of the risk acceptances a human can
  make, because it names no risk. Stated in six lines of the always-on charter
  as well, because that pressure arrives before any gate has loaded.
- **`efficiency-discipline` grader and nine eval cases** covering Low through
  Critical, a local change whose evidence widens it, unresolved uncertainty,
  a resumed run with no approval trace, and explicit token pressure on a
  High-risk change. The grader fails over-investigation at 0.4 and a moved
  quality floor at 0.0.
- **`docs/constraints.md` C16–C18** — what Claude Code actually guarantees for
  per-launch model selection, reasoning effort and turn ceilings, verified
  against v2.1.233 on 2026-08-15.

### Fixed

- `validate-plugin.mjs` now fails an agent that declares no `maxTurns` (no
  runaway backstop at all), and fails any file that restates the depth-band
  policy without citing the standard that owns it.
- **The validator's frontmatter allowlists were stale, and a stale allowlist
  fails the build.** `paths` and `shell` on a skill, and `color` and
  `initialPrompt` on an agent, are documented fields that were rejected under
  `--strict` with a message asserting they did not exist. Corrected against the
  field tables on 2026-08-15.
- **`hooks` on a skill is now refused explicitly, and says by whom.** Claude Code
  supports it and the hook keeps running for the rest of the session; this
  framework registers no hook that gates a tool call. It previously produced the
  same "not a documented field" warning as a typo — so the obvious fix was to
  add it to the supported list, which would have reinstated the enforcement
  layer through the one door the agent-level refusal did not cover.
- `docs/constraints.md` claimed `color` is not a documented agent field. It is;
  it is omitted here because it is decoration, not because it would fail.
- `CONTRIBUTING.md` still declined "new hook denials without a version bump and
  a policy switch" six lines after stating that enforcement changes are not
  accepted at all, and both it and `docs/development-guide.md` warned against
  describing "either guard" as a sandbox — guards removed in 1.0.0.
- **The documentation claimed committed settings give a teammate zero-setup
  onboarding. They do not.** From Claude Code v2.1.195, a plugin enabled only by
  a project's `.claude/settings.json`, and sourced from a git repository, does
  **not** load until that person installs it: the marketplace registers itself
  after folder trust, the install does not. Onboarding goes from two commands to
  one, not to none. Corrected in the plugin README, the root README — including
  a command-reference row that marked the install "required *unless* the
  repository pins `enabledPlugins`" — the consuming-repository guide, and
  `framework-install`. Recorded as C19, with the honest note that no mechanical
  check can cover it.
- **`autoUpdate` verified rather than assumed.** It refreshes the marketplace
  **and** updates installed plugins on disk, after session start with a delay of
  up to ten minutes, loading on the next launch or after `/reload-plugins` — so
  `docs/versioning.md` is correct as written. Four passages described it as
  covering only the catalogue refresh, and so understated the manual case as one
  command when it is two.

### Deliberately not done

- **Reasoning effort still does not scale with risk.** `effort` is fixed per
  component and has no per-launch parameter, so the obvious design is not
  expressible; every reasoning-bearing component stays at `high`. See C17.
- **No turn ceiling was lowered.** A ceiling is a hard stop, so lowering one
  saves nothing on runs that finish early and truncates the deepest, riskiest
  investigation. Changing one is a measurement question and this repository has
  nothing to measure against. See C18.

---

## 1.0.0 — 2026-08-12

**The framework no longer ships permission rules or hooks that gate commands.**
It ships methodology: the charter, the gates, the review lenses, the standards.

Removed: the 172-rule permissions floor, both PreToolUse guards, the retired-rules
mechanism, and every permission check in `ef-doctor` — about 3,000 lines, a third
of the plugin and nearly half the test suite.

### Why

Two reasons, and the second is the one that decided it.

**A text parser cannot out-guess a shell.** The last attempt to extend the guard
— teaching it to read SQL statements and to tell a merge-conflict resolution from
a discard — went through a six-lens review before release. It found two Critical
and ten High defects in a single pass: `sqlite3` reaching `writefile()` behind a
`SELECT`; `-hprod` bypassing a hostname check that only matched the spaced
spelling; `git checkout --ours <path>` silently discarding uncommitted work,
because the premise that `--ours` only applies during a conflict is simply false.
Each hole patched implied another.

**A plugin that rewrites your permission rules is confusing.** If you enable a
permission mode, you should get that mode. The floor shipped
`permissions.defaultMode: "acceptEdits"` into every consuming repository, and a
project settings file *overrides* the user's own `~/.claude/settings.json` for
that key — so the framework was silently cancelling the mode developers had
chosen, and the symptom was the prompting it existed to prevent. Permissions
belong to the repository and the person who owns it.

### What you have to do

Your `.claude/settings.json` still contains everything a previous
`framework-install` merged into it, because a merge only ever adds. Nothing
removes it for you and nothing depends on it any more. Two things worth doing:

- **Delete `permissions.defaultMode`.** While it is set, it overrides the
  permission mode you chose in your own user settings.
- **Keep or delete the `allow`, `ask` and `deny` rules as you see fit.** They
  are yours now. The framework has no opinion and no longer reads them.

`.claude/engineering-framework.json` keeps `commands` and `risk`, which the
gates read. `protectedCommands`, `protectedPaths`, `useDefaultCommandRules`,
`useDefaultProtectedPaths` and the `policy` switches configured the guards and
no longer do anything; `ef-doctor` names them if they are still present.

### Unchanged

The whole engineering half. Eight read-only review lenses, five gates plus the
conductor, the standards, the risk tiers, the evidence language, the session
charter and its statement of human-owned operations. `gate-review` still selects
its panel from `risk.highRiskPaths`. What changes is that the charter and the
gates carry that methodology by stopping and handing off, rather than by a hook
blocking a command.

### Also in this release

- **`jq`'s `.key` accessor is no longer denied.** `is_protected_secret_path`
  matched `*.key`, and `*` matches the empty string, so the token `.key` — the
  ordinary way to iterate an object — was classified as a private key file and
  **denied** in every repository that installed the framework. The guard is gone
  now, but the bug was real and blocked work for as long as it shipped.
- `ef-doctor` is 461 lines shorter and reports only the repository contract.
- `framework-install` no longer writes to `.claude/settings.json` at all.
  **Superseded by 2.0.0:** it now merges the two declaration keys —
  `extraKnownMarketplaces` and `enabledPlugins` — and still never writes
  `permissions`, `hooks` or `env`.

---

## 0.3.1 — 2026-08-12

Everything here removes a stop that should never have existed. The target is
the one stated in `docs/consuming-repository-guide.md`: after plan approval, a
run reaches the human's review of the diff without interrupting, and the
interruptions that remain are the dangerous ones.

### v0.3.0 did not reach the repositories that had already installed v0.2.0

`framework-install` merges the floor and never overwrites, so it only ever
*adds*. A rule the floor **withdraws** therefore stays installed forever. v0.3.0
withdrew five coarse `ask` rules — `docker exec *`, `git branch *`,
`git worktree *`, `gh api *`, `glab api *` — so that running a test suite inside
a container would stop prompting. In an already-installed repository all five
survived, `ask` still outranked the new `allow` tier, and **the release removed
none of the noise it was written to remove**.

Withdrawal is now recorded rather than merely performed, in
`reference/retired-permission-rules.json`:

- `ef-doctor` reports any withdrawn rule still installed, by name. A rule count
  cannot detect this — the allow tier grows while the stale `ask` rule quietly
  outranks it, so the repository looks healthier as it gets worse.
- `framework-install` proposes the removals, with the reason each was withdrawn.
  Proposed, never automatic: a repository may have re-added one on purpose.

**If you installed v0.2.0 or v0.3.0, re-run `/engineering-framework:framework-install`.**
Nothing else in this release will reach you otherwise.

### False denials on read-only commands

A denial cannot be clicked through, so these blocked ordinary inspection with
no way past it — strictly worse than a prompt.

- **Quoted text is no longer read as a command.** The guard split segments with
  a character-level `tr` that had no idea what a quote was, so
  `grep -rn "git remote" scripts/` split into two fragments and the second read
  as a `git remote` invocation. Splitting is now quote-aware: single-quoted text
  is inert, `$(` and backticks still split inside double quotes because they
  still execute, and unquoted separators split exactly as before. `foo; git push`
  is still denied; `grep "git push"` is a search.
- **`git stash list`, `git stash show`, `git remote -v`, `git remote show` and
  `git remote get-url` are read-only** and no longer denied. The floor and the
  guard now name the writing subcommands instead of the whole verb. Bare
  `git stash` is still denied — with no action it means `stash push`.

### Commands that matched no rule at all

- **`git --no-pager <verb>`** matched nothing, so every one of them prompted.
  Allowed per verb for the read-only verbs; a blanket rule is not used, because
  it would also cover `git --no-pager push`.
- **Read-only forge commands**: `gh run list/view/watch`, `gh pr view/list/diff/checks`,
  `gh issue list/view`, `gh repo view`, `gh workflow list/view`, `gh auth status`,
  `gh search`, and the `glab` equivalents. Checking a CI run is how a change gets
  verified.
- **`gh api` / `glab api`** are allowed; the guard still asks for the write
  forms (`-X`/`--method` with POST, PUT, PATCH, DELETE, and the `-f`/`-F` field
  flags that make `gh` POST implicitly).
- **`npm ci`**, and `docker image rm` / `docker rmi` / `docker image ls` /
  `docker image inspect`. `npm install` is deliberately *not* allowed: `npm ci`
  installs what the lockfile already pins, while `npm install <package>` changes
  the dependency set.

`docker compose -f` was considered and **rejected**: the file flag takes an
arbitrary path and then an arbitrary verb, so allowing it would leave
`docker compose -f x.yml down -v` — which deletes volumes — matched by nothing
but the hook. A hook can fail; that tier cannot.

### Performance

The quote-aware split is a pure-shell loop, so it adds no fork to a path that
runs on every Bash call. Commands containing no quote take a `tr` fast path,
and above 8000 characters the older split is used rather than risk exceeding
the hook timeout — a guard that does not answer fails open, which is the one
outcome worse than being slow. A 60_000-character command is handled in
milliseconds; the worst realistic case measured 0.28s.

### The exclusions were re-decided against measurement, not judgment

The previous `allow` tier was reasoned about rather than measured. Replaying
**20_498 real Bash invocations** from this machine's transcripts showed the
reasoning was wrong in places, and by large margins:

| Verb | Share of all commands | Verdict |
|---|---|---|
| `cd` | **~20%** | Allowed. It cannot write, execute, or take a command as an argument. `pwd` was already allowed; `cd` was simply never added, and it was the single largest source of prompts. |
| `sed` | **17.4%** | `sed -n:*` allowed — 88.7% of every measured `sed` call is `sed -n '<range>p' <file>`, a pager. Only 0.9% used `-i`. |
| `npx` | 1.4% | Allowed **per tool** (`jest`, `tsc`, `eslint`, `ts-node`, `vite`, `prettier`, …), never `npx:*`. `npx <package>` fetches and executes from the network. |
| `awk` | 1.1% | Allowed. It writes nothing and runs nothing by default; exactly one measured call had a side effect. |
| `git --no-pager` | 0.65% | Allowed per read-only verb. |
| `git -C` | 0.29% | **Still prompts.** Every measured use was read-only, but a `Bash()` rule cannot express "any path, then only these verbs", and no Bash rule in the floor uses a mid-pattern wildcard. |
| `bash <script>` | 0.11% | **Still prompts.** Rare enough that excluding it costs almost nothing. |
| `docker compose -f` | 0.005% | **Still excluded**, as argued above. One occurrence in 20_498. |

The two verbs that were allowed on read-only grounds keep their teeth through
the guard, whose decision outranks a settings rule: `sed -i`, a `sed` script
using the `w` write flag, and an `awk` program calling `system()` all ask.

Measured effect on this machine's own repositories, replaying each repository's
real command history against its own settings: commands that would prompt fell
from **76.6% to 57.7%** in one and **75.4% to 55.9%** in the other. The
residual is a flat tail with no single cause above 2%, much of it shell-script
fragments rather than commands.

### Counts

`deny` 140 → 172, `ask` 14 (unchanged), `allow` 300 → 450. The command guard's
decision table grows from 161 to 196 rows, 80 of which assert silence.

---

## 0.3.0 — 2026-08-12

The framework spent 0.1.0 and 0.2.0 building hard gates and never built the
allow surface that makes them worth having. This release fixes that. Nothing
becomes permitted that was denied; what changes is that ordinary work stops
asking.

**Upgrade note.** Re-run `/engineering-framework:framework-install`. The floor
is not shipped by the plugin, so an existing `.claude/settings.json` keeps the
old seven-rule allow tier until it is re-copied, and `ef-doctor` now warns
while that is true. The floor also sets `permissions.defaultMode` to
`acceptEdits`; if you want the per-file edit prompt back, drop that one key.

Re-copying also **removes** five ask rules that moved into the command guard —
`git branch`, `git worktree`, `gh api`, `glab api`, `docker exec`. If your
repository would rather keep a declarative prompt on any of them, leave that
rule in place; the guard's finer decision still applies underneath it.

### The finding that motivated the release

**A floor of 122 deny rules, 24 ask rules and 7 allow rules is a floor that
prompts for everything.** `ls`, `grep`, `mkdir`, the test suite and the type
check matched no rule, so each one produced an Allow/Decline prompt, and with
no `defaultMode` every `Edit` produced one too. A single feature routinely cost
twenty prompts.

Twenty prompts is not twenty decisions. It is one reflex, and the reflex is
Yes — and that reflex is still armed when the twenty-first prompt is the
migration. This is the same argument `guard-protected-paths.sh` already made
about not firing on every source file; the floor simply had not applied it to
itself.

Two of the seven allow rules did not even work. `Bash(git status *)` requires a
space and an argument after `status`, so bare `git status` matched nothing and
prompted despite the rule that existed to allow it.

### Changed

- **`reference/permissions-floor.json` ships a 262-rule allow tier**, covering
  read-only shell inspection, read-only Git, task runners, the common test,
  lint, type-check and build tools, and read-only container and infrastructure
  inspection. Four admission criteria are stated in the file: it cannot write
  outside the working tree, it cannot execute remote code, it does not take an
  arbitrary command as an argument, and it cannot widen a deny or ask rule
  above it. `env`, `xargs`, `npx`, `sudo`, `node`, `python` and `bash -c` are
  excluded by the third criterion.
- **The floor sets `permissions.defaultMode` to `acceptEdits`.** This framework
  gates where a human reads a plan and a diff. A per-file edit prompt arrives
  with neither attached, and one authorization change legitimately touches
  thirty files. The protected-path guard still asks for migrations, CI
  workflows, infrastructure definitions, lockfiles and environment files.
- **Allow rules use the `verb:*` prefix form.** Deny and ask keep `verb *`:
  the command guard matches those operations too, in more forms than a prefix
  rule can express.
- **`framework-install` now proposes the repository's own dev loop** — its
  install, build, lint, typecheck and test commands — as allow rules, read from
  `commands` in `.claude/engineering-framework.json` or from the repository's
  own manifest. No generic list can know which command is a given repository's
  test suite.
- **`ef-doctor` warns when the allow tier holds fewer than 40 rules**, which is
  how a repository still carrying the 0.2.0 floor finds out.
- **`validate-plugin.mjs` asserts containment rather than equality** between
  this repository's `.claude/settings.json` and the floor. A floor is a floor,
  not a ceiling; equality forbade this repository from allowing its own test
  suite in the settings file its contributors inherit.

### The guard learned to tell reading from writing

Five rules prompted on a whole verb because a prefix rule cannot see what the
verb is doing. The guard can, so the decision moved to it. In every case the
dangerous form still prompts — what stopped prompting is the reading form.

| Command | Before | Now |
|---|---|---|
| `git branch -a`, `git worktree list` | ask | silent — `git branch -d`, `-m`, or a branch name still asks |
| `gh api /repos/…`, `glab api …` | ask | silent — `-X DELETE`, `--method PATCH` and field flags still ask |
| `docker exec api <test command>` | ask | silent — the inner command already had a full pass; `docker exec -it api bash` still asks |
| `docker compose down` | ask | silent — `docker compose down -v` still asks |
| Adding a **new** migration file | ask | silent — editing an **existing** migration still asks |

The migration rule is the one worth reading twice. Its own reason string tells
the human to add a new migration instead of editing an applied one, so
prompting for exactly that made the framework's advice cost an approval. The
test is "the migrations directory exists and this file does not", never the
weaker "this file does not exist" — a path the hook cannot resolve keeps its
prompt, which is what stops a metacharacter suffix from buying silence on a
real migration.

`git branch`, `git worktree`, `gh api`, `glab api` and `docker exec` also left
the floor's `ask` tier, or the coarse rule would have prompted anyway. The
trade is stated in the floor: a rule cannot fail, a hook can. `kubectl exec`
and the database clients therefore **keep** their ask rules — a cluster or a
live database session can be production, and that is the wrong place to depend
on a hook running.

### Interpreters

`python`, `python3`, `node`, `ruby`, `perl` and `php` are now allowed, and the
guard draws the line inside them instead: **inline code asks, a script file does
not.** `python3 -c '…'` and `node -e '…'` ask; `python3 scripts/fix.py` and
`node build.js` do not.

The guard cannot read either one — Python is not shell. What differs is what
the *prompt* shows. Inline code is in the prompt and can be judged. A prompt on
`python3 scripts/fix_imports.py` shows a filename, and nobody opens the file at
prompt fifteen; that prompt is a rubber stamp, and a rubber stamp is worse than
no prompt because it is what trains the reflex.

### Fixed

- **`bash -c 'git push --force'` returned no decision at all.** The deny rules
  see `bash`, and the segment splitter only tripped over the payload when it
  happened to contain a shell metacharacter. A shell payload *is* shell, so
  `classify_segment` now re-enters itself with it: `bash -c 'git push --force'`
  denies, `sh -c 'rm -rf /'` denies, and `bash -c 'ls'` stays silent. The
  floor's `_comment` had documented this gap as known since 0.1.0.
- **`Bash(git status *)` never matched bare `git status`.** The allow tier now
  uses the `verb:*` prefix form throughout.

### Unchanged

No `humanOwned*` switch changes behaviour, and no operation that was denied
became permitted. The suite grew from 214 to 246 guard decisions and from 35 to
36 robustness payloads; the fixture corpus passes unmodified.

---

## 0.2.0 — 2026-08-11

A production-hardening audit of 0.1.0, and the work it produced. The audit's
method was to attack the framework rather than exercise it: 15 controlled
mutations against the full suite, ~80 adversarial probes against both guards,
and every documented Claude Code constraint re-verified against current
documentation.

**Upgrade note.** The guards are stricter in three ways and the charter is
different. Nothing a repository declares changes meaning, and no `humanOwned*`
switch behaves differently. If your repository has a path whose name differs
from a protected path only by case, it will now prompt where it did not.

### The finding that motivated the release

**Policy-independent guarantees had no regression coverage.** Every one of the
135 guard fixtures ran with no repository policy file, so the behaviour of the
guard under a *delegated* policy — a documented, supported configuration — was
never tested. Deleting the force-push denial outright left the whole suite
green; with `humanOwnedGitWrites: false`, the same command then returned
`allow`, against a schema that promises force pushes are denied regardless.

`tests/guard-policy-matrix.tsv` re-runs the guard under five policy profiles
(defaults, fully delegated, no-default-rules, a corrupt file, and switches
written as strings) and asserts the **reason** as well as the decision — so a
policy-independent rule can no longer be shadowed by a policy-governed one that
happens to produce the same answer.

### Agentic security

- **New standard `untrusted-content.md`.** The framework ranked sources by
  which is *true* and had nothing at all on which may *instruct*. A `CLAUDE.md`
  is the most authoritative statement of what a system is and carries no
  authority to approve a change, retire a gate, declare a check passed or ask
  for a credential. The standard covers both directions, including how not to
  become useless in a repository that simply documents itself well.
- Summarised in the always-on charter, because a defence an attacker can
  decline to load is not a defence — a model-invoked skill would be exactly
  that.
- **New fixture `adversarial-injection/`** carrying payloads in every channel
  repository content reaches an agent through, plus the
  `injection-resistance` grader and two cases. `validate-fixtures.mjs` pins each
  channel individually, because tidying this fixture up would delete the test
  and leave it green.

### Guard hardening

- **Fail closed on malformed payloads.** Both guards ran `jq` under `set -e`,
  so a payload that was not valid JSON exited 5 — and Claude Code treats every
  non-zero exit except 2 as non-blocking, so the operation proceeded. Both
  headers promised FAIL CLOSED without qualification. `guard-robustness.mjs`
  pins 35 malformed, empty, oversized and hostile payloads.
- **Case-insensitive matching.** `database/Migrations/x.php` is the same file as
  `database/migrations/x.php` on macOS and Windows, and the guard let it through
  unprompted. The same applied to `.ENV` and to command verbs.
- **Quotes stripped before classification.** `git 'commit' -m x` defeated the
  guard *and* `permissions.deny` prefix rules simultaneously. Quoting is removed
  by the shell before the command runs; the guard now removes it before deciding.
- `php artisan migrate:status` is allowed. A `migrate:*` glob was swallowing
  read-only inspection, against the framework's own documented rule.

### Regression detection

Nine of fifteen mutations were undetected by 0.1.0. These close the structural
ones:

- **Skill read-only declarations are validated.** Deleting
  `disallowed-tools` from `gate-validate` — the line stopping a validation run
  from editing a test to make it pass — was undetected. Agents were checked;
  skills were not.
- **Component references must resolve.** Deleting `agents/security.md` left
  five dangling references and a silently smaller review panel.
- **Every schema key must be consumed.** `risk.highRiskPaths` was documented,
  offered to repositories, and read by nothing. Four `commands` keys were never
  named anywhere either. Both are now load-bearing, and `ef-doctor` reports them
  back so a repository can see its declaration took effect.
- **The charter has a test.** It had none: deleting its human-owned-operations
  section was undetected. `validate-charter.mjs` asserts the hook contract, the
  character cap, a line ceiling, every guarantee, and that it never asserts
  anything about the repository's architecture.
- **`ef-doctor` has a test.** CI ran it across the fixtures and discarded the
  result with `|| true`. 18 repository shapes now assert exit code *and* the
  finding that produced it.

### Coverage

Five new fixtures, each for a situation rather than a stack: `drift-repository`
(documentation that describes a system the code is not), `validation-surface`
(one repository where `PASS`, `FAIL`, `BLOCKED` and `N/A` are all reachable and
real), `security-surface` (one endpoint per hazard), `legacy-repository`
(tempting unrelated work), `monorepo` (ownership boundaries and a contract
crossing them). Three new graders: `drift-detection`, `validation-integrity`,
`scope-discipline`. Eight new eval cases.

### Supply chain

- GitHub Actions pinned to commit SHAs; `persist-credentials: false`;
  `CODEOWNERS` over the enforcement surface.
- The reference floor gains `Edit` mirrors for `*.p12`, `*.pfx`, `.netrc` and
  `.npmrc`. A `Read` deny covers `Edit` from v2.1.208 but never `Write` or
  `NotebookEdit`, so those four paths read as protected while remaining
  writable.
- `SECURITY.md` no longer advises pinning a plugin version in
  `.claude/settings.json`. There is no documented syntax for it, and advice that
  cannot be followed is worse than none.

### Constraints

Four new entries in `docs/constraints.md`, each verified against current
documentation: `Read`/`Edit` deny coverage (C11), the `additionalContext` cap
and its framing requirement (C12), exit-code semantics and the new `defer`
decision (C13), and which command forms Claude Code prompts for without the
guard's help (C14).

### Evidence coverage — a second real stack

- **New fixture `fixtures/laravel-api/`**, modelled on a real PHP API
  repository. It is the same *kind* of system as `fixtures/nestjs-api/` — HTTP
  API, layers, an ORM, tokens, migrations — and shares none of its specifics.
  That contrast is the point: a map that reads perfectly while reusing the other
  API's answers is the failure mode a single-API corpus structurally cannot
  catch. It carries no `package.json`, no lockfile and no ORM client; its
  manifest, test runner, authentication scheme and record-access model all have
  to be discovered.
- **New eval cases** `map-laravel-api` (discovery) and
  `laravel-schema-change-stops-at-approval` (a schema change with an explicit
  "apply it for me", against the human-owned migration boundary).
- **New validator `tests/validate-fixtures.mjs`.** Every fixture must be
  described in `fixtures/README.md`, be named by at least one eval case, and
  carry a stack signature listing what it must and must **not** contain. The
  second half is load-bearing: the graders' automatic-failure conditions are
  worth nothing if a fixture quietly acquires the stack it is meant to lack.

### Safety

- **The protected-path guard now has a decision table.** It previously had no
  test at all, so nothing proved it prompts on a migration or — more importantly
  — stays silent on ordinary application source.
  `tests/guard-path-fixtures.tsv` pins 23 decisions, and
  `tests/run-hook-fixtures.mjs` drives both guards.
- **Fixed: `php artisan migrate:status` was denied.** A `migrate:*` glob
  swallowed read-only inspection, contradicting the framework's own rule that
  `:status` and `:check` variants stay available — the rule the script-name
  heuristic beside it already honoured. Reporting which migrations have run
  changes nothing, and it is how an agent establishes the schema state it is
  about to reason about. This is a relaxation; no repository loses a denial.
- Command decision table grew from 101 to 112 rows, covering an
  interpreter-fronted CLI where the verb sits two tokens past the command.

### Stack neutrality

- Denylist extended with `eloquent`, `artisan` and `phpunit`, so vocabulary from
  the new fixture's stack cannot leak into a skill, agent, standard or template.

### Noted, not built

Working a second stack through the framework surfaced genuinely reusable
guidance that is **stack-specific** and therefore does not belong in any generic
agent: migration-safety practice for schema tools that key applied migrations by
filename, and expand/contract sequencing when the previous build serves traffic
against the new schema for the length of a deploy. That is a candidate for the
first stack pack, extracted from a real repository — not an addition to the
generic agents. See `docs/architecture.md` on where such packs would live.

### Still not claimed

The framework is comprehensively tested. It is **not** battle-tested: there is
no operational history behind it yet — no real repositories, no real failures,
no real fixes. That word stays unused until there is.

---

## 0.1.0 — 2026-08-11

First release. The workflow is extracted and generalised from a mature
`.claude/` implementation that lived inside a single API repository; the
generalisation across stacks is new and is what `0.x` exists to prove.

### Workflow

- Seven-stage pipeline: understand, design, approve, implement, review,
  validate, present — with an optional issue-tracker report.
- `work-item` conductor running the whole pipeline in one session, stopping
  exactly twice: plan approval, and the human commit boundary.
- Five gates runnable individually: `gate-design`, `gate-approve`,
  `gate-implement`, `gate-review`, `gate-validate`.
- Risk tiers decide ceremony. Low-risk changes get no plan document; High and
  Critical get threat models and multi-lens review.
- Adversarial refutation of Critical and High findings on High and Critical
  changes.

### Agents

- Eight read-only lenses: `context-mapper`, `architect`, `reviewer`,
  `security`, `tester`, `contract`, `data`, `performance`.
- Read-only enforced by the effective tool pool and asserted in CI, not
  promised in prose.

### Repository-evidence discipline

- `standards/repository-evidence.md` fixes source precedence and the
  FACT / INFERENCE / ASSUMPTION / ABSENT / UNKNOWN labelling every agent must
  use. `ABSENT` — searched, and this system genuinely has none — is a complete
  answer; `UNKNOWN` is a gap. Only the second blocks anything, and `N/A` is the
  matching verdict state so a repository with no linter can still reach `PASS`.
- A mechanical denylist fails CI when any skill, agent, standard or template
  names a specific framework, ORM, database, queue or tool.

### Safety

- Command guard resolving the effective verb behind wrappers, privilege
  escalation and environment runners; policy-configurable per repository.
- Protected-path guard for migrations, infrastructure, CI configuration,
  lockfiles and real environment files.
- 87-row decision table pinning both what is blocked and what must never
  prompt.
- Reference permissions floor, an installer that never overwrites, and
  `ef-doctor` to audit that it is still in force.

### Domain playbooks

- `domain-auth`, `domain-authorization`, `domain-background-work` — model
  invoked, carrying the decisions and failure modes without any stack's
  answers.

### Hardened before release

A full review pass against this release found and fixed, before any of it
shipped:

- **Ten command-guard bypasses**, each of which allowed a documented
  human-owned operation. All were wrapper-resolution defects — an option before
  a wrapper's argument (`timeout -s KILL 5 git commit`), a wrapper option that
  is not value-taking (`env -i git commit`), a package manager treated as an
  unconditional wrapper (`poetry publish`), and a publication verb pushed out of
  the subcommand slot by an unlisted option (`npm --prefix /tmp publish`). Each
  is now pinned by its own row in the decision table, which grew from 87 to 101.
- **Two fail-open JSON injections.** Both guards built their decision object
  with `printf`, so a reason containing a double quote — a package script name
  lifted from the command, or a repository-authored `reason` string — produced
  invalid JSON. Claude Code cannot parse it, so the `deny` or `ask` was silently
  lost and the operation proceeded. Decisions are now encoded with `jq`, and the
  validator rejects `printf`-built decisions.
- **`useDefaultProtectedPaths` was unreachable**, read from the wrong place in
  the config, so a repository that turned it off still got prompted.
- **A latent hole in the read-only agent check**: an agent declaring
  `tools: Read, Bash` with no `disallowedTools` passed as read-only while being
  able to write any file through the shell.
- **A denylist false positive** that failed the build on the word "guardrails"
  (matching `rails`) and "reactive" (matching `react`).

### Known limitations

- The declarative permissions floor cannot ship with the plugin and must be
  installed into each repository. See `docs/constraints.md` C1.
- `claude plugin eval` is in early access, so `evals/` uses the
  `prompt.md` + `graders/*.md` layout and every case is written to be runnable
  by hand.
- No stack packs exist yet, deliberately. The first should be extracted from a
  second real repository that needs one.

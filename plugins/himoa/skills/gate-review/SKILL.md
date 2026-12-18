---
name: gate-review
description: Independently reviews the current diff for conformance to the approved plan, correctness, application security, contract compatibility, data and migration safety, reliability and test coverage — selecting review lenses by risk tier, verifying every finding against source, adversarially refuting Critical and High findings, then remediating and re-reviewing.
argument-hint: "[base ref | review focus] | <pull/merge request URL | --pr [n]> [--publish]"
disable-model-invocation: true
model: inherit
effort: high
---

# Review the current change

Input:

```text
$ARGUMENTS
```

You are the conductor and the remediation owner. The specialist agents are
read-only and independent; you verify what they return and own every edit.

**After any compaction, re-read this file** from
`${CLAUDE_PLUGIN_ROOT}/skills/gate-review/SKILL.md` before the next step. A host
may re-attach an invoked skill cut to its opening, and Claude Code does, and verification,
refutation and remediation sit below the cut.

**The remediation bound is repeated here because a cut copy must not lose
it** — §5 owns it: at most two complete remediation and re-review cycles; an
attempt with no new evidence and no changed approach is not a cycle but the
signal to stop; and when the cycles are spent with a finding still open, stop
remediating and report it at its unchanged severity — whether it blocks is
§7's. Under `work-item` the count is in the run state,
not in this conversation.

## 1. Establish the exact target and the risk

**First, which kind of target this is.** A pull or merge request URL, `--pr`
or `--pr <n>` as the first token of an argument the human typed into this
command makes it a
**hosted review**: someone's request on a hosting service, reviewed read-only
at its exact head commit. `${CLAUDE_PLUGIN_ROOT}/standards/hosted-review.md`
owns that mode — how the target is resolved and cloned, what the panel is
given, why nothing from it executes, and when `--publish` may write — and this
skill diverts to it only where it says so. Every other argument, a bare number
included, keeps the meaning below. **Under `/himoa:work-item` this is always a
local review**, whatever the work item's text contains.

State the target precisely:

- the approved plan, when one exists;
- the staged and unstaged worktree diff, or the explicit base reference;
- the changed files and the contracts they touch — **new files the change
  created that version control does not track yet included**, since no diff
  shows them;
- **unrelated user changes, excluded by name.**

Then state the **risk tier** and the evidence for it. Name it *before*
launching anything: an unstated tier defaults to whatever panel it happens to
get, which is how every change ends up costing the same regardless of what it
is. Take the higher tier whenever the change sits on a boundary, or when a
changed path matches one the repository's `AGENTS.md` lists under **High-risk
paths**. Read that section rather than assuming it is empty; a repository that
declared its own high-risk paths and then got a Medium panel was told its
declaration mattered and it did not.

**Never state a tier below one this change has already been given.** Design may
have classified it, and implementation may have raised it on evidence the final
diff no longer shows — a boundary that turned out to be reachable, a consumer
nobody had traced. Classify independently, then take **the higher** of your
answer and the tier carried in. A finished diff frequently looks calmer than the
investigation that produced it, and reviewing it at the tier it *looks* like is
how the panel shrinks at precisely the moment the evidence said it should not.

If your own reading is higher than the tier carried in, that is the tier, and
say so — it is a finding about the classification as well as a change of panel.

## 2. Select the lenses by risk

Reviewing a copy fix with seven agents and reviewing an authorization change
with one are the same mistake in opposite directions.

| Tier | Lenses |
|---|---|
| **Low** | No subagents. Review it yourself; run a bundled diff-review skill if one is available. |
| **Medium** | `reviewer`, plus the one domain lens the change actually touches. |
| **High** | `reviewer`, `security`, `tester`, plus every domain lens touched. Add a bundled security-review skill when available. |
| **Critical** | The full panel including `architect`, plus everything High requires. **Automated review is never sufficient here** — say so explicitly in the report. |

### Which domain lenses the change actually touches

This table resolves the phrase **"every domain lens touched"** in the tier table
above, and does nothing else. **It never removes a lens a tier names outright:**
High gets `reviewer`, `security` and `tester` whatever the rows below say, and
Critical gets the full panel including `architect`. A tier's named set is a
floor, and this table only ever adds to it.

"Touched" is decided by what the diff does, not by what the change is called.
Launch a lens when its row is true of the diff, and leave it out when the row is
false — a lens launched on a change it has nothing to say about is a whole agent
returning `No findings.`

| Lens | Launch when the diff touches |
|---|---|
| `himoa:contract` | Anything a consumer can observe: an entry point or its shape, a field's presence, nullability or type, an enumerated value, a stable error identifier, status semantics, pagination or ordering, an event or webhook payload, a generated schema |
| `himoa:data` | Persistence: a query, a persisted shape, a constraint or index, a transaction boundary, a migration or backfill, lifecycle or delete semantics, ownership or tenancy in data access |
| `himoa:performance` | Workload-sensitive behaviour: query shape, unbounded work, asynchronous or scheduled work, an external call, timeouts, retries, idempotency, caching, resource limits |
| `himoa:security` | Any trust boundary or sensitive operation — authentication, authorization, tenancy, personal or financial data, uploads, webhooks, secrets, untrusted input reaching a sensitive sink, or what the deployment serves publicly — serving, proxy, ingress or container configuration, packaging, published ports |
| `himoa:tester` | The tier requires it, or coverage adequacy is material to whether this change is correct |
| `himoa:architect` | Cross-cutting or structural change, a new component, an ownership or boundary decision — including a landing-site decision `${CLAUDE_PLUGIN_ROOT}/standards/architecture.md` §3.7 made, or should have made — and every Critical change. Not ordinary localized work: there, `reviewer`'s structural-placement reading covers it |

Two rules bound the table in opposite directions, and both matter:

- **On a High or Critical change, uncertain applicability means launch it.** The
  cost of a lens that finds nothing is one agent. The cost of the missing lens
  is the finding nobody made.
- **A lens is never launched to look thorough.** A panel that always runs at
  full width is a panel whose composition carries no information, and it makes
  the reader stop reading the "why this set" row — which is the row that says
  what was *not* examined.

Record the set and the reason in the report either way. The full policy for
fan-out, model choice per launch and output size is
`${CLAUDE_PLUGIN_ROOT}/standards/execution-efficiency.md`; it does not change
anything this section requires.

Launch the selected agents **in parallel**, each in a fresh context, on the
brief `${CLAUDE_PLUGIN_ROOT}/standards/execution-efficiency.md` §8.5 defines.
It owns what a brief carries, §8.6 there owns what a brief never carries, and
this section does not restate it. What §1 supplies to it is the review
target: the worktree diff or the explicit base reference the lens runs the diff
from, whichever §1 established — or, for a hosted review, what
`${CLAUDE_PLUGIN_ROOT}/standards/hosted-review.md` §4 says each lens is given; the changed files as `path:line` pointers; the
approved scope, as context for the lens's own decision — and, to `reviewer`,
the requirement as the human worded it, as a pointer it opens itself: the
ticket's path, or the run state's original requirement and verbatim
conditions — never a plan's or an approved scope's restatement of them; where
no file holds it, the brief carries it as
`${CLAUDE_PLUGIN_ROOT}/standards/execution-efficiency.md` §8.6 says;
and **the unrelated
user changes §1 excluded, by name**. A lens derives the diff itself, so an
exclusion that is not stated does not travel — and the panel then spends its
allowance reviewing edits this change never made.

**Plan conformance is not delegated by handing a lens the approved scope.** It
stays one of the whole-change checks you own, in
`${CLAUDE_PLUGIN_ROOT}/templates/review-handoff.md`, which is where that list
lives. `reviewer` reads the same requirement independently (§3); its report is
evidence for those checks, never a substitute for them.

**Each lens is given one decision, not the panel's.** Splitting a review into
dimensions is what the panel *is*; handing one lens the list of everything the
review has to answer un-splits it, and that lens spends its allowance deciding
which part of the list it was launched for. The decision the lens owns is the
whole assignment — everything else in the brief is context, not a further task.

**Do not paste contract text into the prompt** — name the file and let the agent
read it, so it reviews against the current rule rather than your summary of it.
The same rule generalises, and §8.5 is where it lives: **hand over locations,
never conclusions.** A pointer costs the lens nothing to re-open and saves it
the search; your reading of the lens's own concern removes the independence you
launched it for. A lens told an area is already clear cannot find the defect in
it.

A brief you cannot state in a few lines has a scope you have not decided yet,
and a specialist that spends its whole allowance investigating is usually
reporting that rather than a defect in itself.

Bundled skills supplement the panel; they never replace it.

**Unnecessary complexity is one of the things this review is for.** A diff can
be correct in every line and still carry a single-use abstraction, a wrapper
that only delegates, configuration nobody sets, a hand-rolled version of what
the platform already does, a needless dependency, a parallel path, or
architecture beyond the approved scope. `reviewer` owns this lens by default and
`${CLAUDE_PLUGIN_ROOT}/standards/architecture.md` §3 owns the catalogue; this
gate adds only the discipline around it:

- **Correctness and security first, always.** Run the simplification pass
  **only after** the correctness and security findings above are resolved. A
  shorter diff that drops a check, a validation step or an error path is not a
  simplification — the quality floor in
  `${CLAUDE_PLUGIN_ROOT}/standards/execution-efficiency.md` §1 is never traded
  for fewer lines, and §2.1 there is why a small correct diff is a success and
  not something to shrink further.
- **A simplification proposal is a claim, like any finding.** It is verified
  against repository evidence and the approved scope before remediation — the
  §4 rule that a finding is a claim, not a fact, applies to "this could be
  deleted" exactly as it does to "this is a bug." A wrongly-cut helper that had
  a second caller is a defect the shorter diff introduced.
- These are ordinarily **Note** or **Low** severity, since the code works; they
  do not block the gate, and they are never remediated ahead of a real defect.
  An addition **outside** the approved scope — an unrelated refactor, an
  unapproved layer — is also a failed whole-change check, whatever its
  severity as complexity.
- **Misplacement is not a complexity note.** Behaviour under the wrong owner,
  a discriminator spread across responsibilities, or an independent job inside
  an unrelated component is sized as
  `${CLAUDE_PLUGIN_ROOT}/standards/architecture.md` §3.10 says, by its trigger,
  and a passing suite does not lower it. A verified one at `Medium` or above is
  never reported as a clean review: it is fixed within the approved design, or
  — when the fix changes approved ownership or boundaries — routed to the human
  under §5's architecture-approval rule and listed as unresolved until they
  decide. Only what this change introduces or materially amplifies counts;
  pre-existing structure it does not worsen is context, not scope.
- **Review does not remove a structure the approved plan introduced.** Where one
  fails `${CLAUDE_PLUGIN_ROOT}/standards/architecture.md` §3.5 on the evidence,
  report it and route it as that section's last paragraph says. A decision the
  approval already examined is reopened only on evidence the design did not
  have.

## 3. What to review against

Each lens reviews against its own authoritative source — the repository's own
documentation first, then `${CLAUDE_PLUGIN_ROOT}/standards/`. This skill does
not restate those contracts, for the same reason `gate-implement` does not: a
paraphrased checklist drifts from the rule it paraphrases, silently, and no
tooling can detect it.

A review answers two questions, and different readers answer them.

**Did we build the approved thing?** Every approved outcome delivered in full,
every condition the human attached honoured, nothing partial, nothing the plan
excluded, nothing added that nobody approved. It is judged against the approved
scope and its conditions, verbatim from the run state under `work-item`, and
it is **yours**, because it is about the change as a whole rather than about
one dimension of it. The list is the "Whole-change checks" in
`${CLAUDE_PLUGIN_ROOT}/templates/review-handoff.md`, which is also the report
you fill in at §6 — so it lives there, once, and cannot drift from the report
that asks for it.

**Did we build it correctly and safely?** Correctness, security, contracts,
data, performance, tests, conventions. That is what the lenses were launched
for, each on its own decision, and their answer is the findings table.

From Medium up, `reviewer` — already on every panel — also reads the first
question against the approved requirement in its own words (not on a hosted
review, which has no approved scope —
`${CLAUDE_PLUGIN_ROOT}/standards/hosted-review.md` §4), from a fresh
context, so it is not answered only by the context that wrote the diff. No
lens is launched for it alone. You still answer it in full: you reconcile
`reviewer`'s reading with your own, and a criterion is ticked only on the
evidence you checked, attributed to whichever reader found it — a clean lens
report ticks nothing. On Critical, `architect` adds a second independent
answer, through conformance to the approved plan in its declared area. On Low,
no lens runs and you answer both questions.

## 4. Verify every finding

Verification is **targeted, not repeated**. Each lens returns a coverage line
and a `path:line` for every claim — `${CLAUDE_PLUGIN_ROOT}/standards/finding-report.md`
— so re-open those lines. Independence comes from reading the source yourself,
never from rediscovering the route the lens took to it.

A lens that stopped without returning its report returned nothing, not a clean
result. `${CLAUDE_PLUGIN_ROOT}/standards/execution-efficiency.md` §8.4 owns what
happens next: continue it report-first rather than launching a fresh one over
the same ground, at most twice, and never record it as `No findings.`

For each candidate, before it becomes a finding:

1. open the surrounding source — actually open it;
2. cite the exact `path:line`;
3. state the concrete trigger, and expected versus actual behaviour;
4. state the impact;
5. assign Critical / High / Medium / Low / Note;
6. prescribe the smallest correct fix;
7. specify the regression coverage;
8. state confidence.

Reject speculative, duplicate, irrelevant and style-only findings. A finding
that cannot name a trigger is a worry. A confirmed finding is a mechanism, not
a line: sweep for its siblings as
`${CLAUDE_PLUGIN_ROOT}/standards/finding-report.md` says.

**A finding is a claim, not a fact.** The lens that returned it opened the
source; so do you, before anything changes. Every candidate leaves this step
with one of three outcomes: **confirmed** — you re-opened the cited lines and
the trigger is real; **rejected** — you re-opened them and it is not, and the
evidence that settles it goes in the report, whichever lens returned it and
however confidently it was worded; or **unresolved** — the trigger could
neither be confirmed nor ruled out from the source. Remediation starts from a
confirmed finding and from nothing else. In a local review, where reading
cannot decide but a run can — a test or a short probe against the real code, in
a copy outside the developer's worktree and within the bounds
`${CLAUDE_PLUGIN_ROOT}/standards/repository-evidence.md` §2b sets for a probe —
the run decides: it confirms the claim when it reproduces the trigger, and
rejects it only when it reached the trigger and the behaviour was correct; a
run that never reached the trigger leaves the claim unresolved. The run is
evidence, not a remediation cycle. A hosted review runs nothing from the change
except as `${CLAUDE_PLUGIN_ROOT}/standards/hosted-review.md` §6 allows. An
unresolved Critical or High goes to
`${CLAUDE_PLUGIN_ROOT}/standards/execution-efficiency.md` §5 — a second
independent reader on that one claim; an unresolved Medium or Low is reported
as unresolved, with what would settle it. **Neither is fixed to be safe.** A
change made against a claim nobody could confirm is an unreviewed change with a
reviewer's name on it, and on a concurrency or ordering claim it is the change
most likely to introduce the defect it was meant to remove.

### Adversarial verification — Critical and High only

You commissioned the review, so you are the worst available judge of whether
its findings are real: the same context that produced a finding tends to
confirm it.

For each **Critical or High** finding on a **High or Critical risk** change,
launch one independent agent — the specialist whose lens owns the finding —
with the single instruction to **refute** it:

> Here is a claimed defect at `path:line`: <claim>. Read the surrounding source
> and try to prove it is NOT a defect: that the trigger is unreachable, that
> the invariant is enforced elsewhere, that the behaviour is intended, or that
> the cited line does not say what the claim says. Default to `refuted: true`
> when the evidence is ambiguous. Return `refuted` plus the evidence that
> settles it.

Where a run confirmed the finding, the refuter is also given the run's command
and output, and a refutation must account for what the run observed: ambiguity
in the source does not refute a reproduced trigger.

A refuted finding is dropped and recorded in the rejected-findings summary with
its refutation. A surviving finding proceeds to remediation with the refutation
attempt on record — that record is what makes the severity credible later.

Do not run this for Medium and below, and do not run it on Low or Medium risk
changes; the cycle costs more than the precision it buys there.

## 5. Remediate

A hosted review does not remediate: the code is someone else's, and the report
is the deliverable — `${CLAUDE_PLUGIN_ROOT}/standards/hosted-review.md` §7.
Everything below is the local review, unchanged.

- Fix verified Critical and High findings within the approved scope.
- **A fix that is an experience trade-off is not routine remediation**, at
  any severity — one that takes from, or adds a burden to, a person the change
  serves beyond what the approved design promised, as
  `${CLAUDE_PLUGIN_ROOT}/standards/architecture.md` §1 defines it. Stop before
  making it and bring it to the human on a recommended fix, with what the
  person loses and the risk avoided, both at real size. Closing access nobody
  was entitled to, and restoring what the approved design promised, are fixed
  as usual. A Critical or High finding still blocks the gate until the human
  decides; **one the human decides not to fix is accepted risk, not resolved**
  — `${CLAUDE_PLUGIN_ROOT}/standards/finding-report.md` §Severity owns that
  outcome and what it carries.
- Fix Medium findings unless they require product or architecture approval.
- Fix Low findings only when the fix is safe and local.
- Add regression tests for every fix.
- Where a verified finding belongs to a class a mechanism the repository
  already has could catch in every later instance — a rule its linter
  supports, a type, a shared test — the report may name that guardrail as
  optional prevention for the repository's owner
  (`${CLAUDE_PLUGIN_ROOT}/standards/coding.md` §8). It is not built, not in
  scope, and not owed for an isolated finding.
- **The worktree is the developer's, including the change under review.** Edit
  it only with targeted fixes; never stash, reset, clean, check out, restore or
  copy over a file in it, even to put it back afterwards. A test seen failing
  against the old code is seen in a copy —
  `${CLAUDE_PLUGIN_ROOT}/standards/testing.md` §4.
- Return to the approval gate for material divergence. **Never edit the plan to
  match the diff.**
- Re-run the affected checks after fixes, and re-run the affected lenses —
  each on the finding its fix answered, never on the panel's other reports.

### Re-review, and when it widens

A re-review reads the finding, the fix and what the fix touches — not the code
it left alone. **It widens when the fix reaches beyond its finding:** a fix
that hits a widening trigger in
`${CLAUDE_PLUGIN_ROOT}/standards/execution-efficiency.md` §4, or changes code
outside the finding that other code depends on — a shared helper, a caller's
contract; the fix's own regression test is not that — is also read by the lens
that owns that surface, on
the fix. Earlier review evidence about that surface described different code
and is not reused; a tier the fix raised stays raised. On Low, or where the
session cannot launch agents, read that surface yourself.

After the last cycle, re-tick the whole-change checks against the final diff.
A tick earned on an earlier diff is evidence with an age
(`${CLAUDE_PLUGIN_ROOT}/standards/evidence.md` §7).

### Convergence

Perform **at most two** complete remediation and re-review cycles.

- **A fix that did not close its finding is diagnosed, not patched again.**
  Undo it with a targeted edit and start the next attempt from the source and
  the evidence of why it failed —
  `${CLAUDE_PLUGIN_ROOT}/skills/domain-debugging/SKILL.md`'s rule on stacking
  fixes, applied to review. The context that wrote the failed fix is the one
  least able to see past it: where this session can launch agents, the
  read-only lens that owns the finding may diagnose it on the brief
  `${CLAUDE_PLUGIN_ROOT}/standards/execution-efficiency.md` §8.6 allows, and
  you still make the edit. Where it cannot, re-diagnose from the source
  yourself.
- **An attempt with no new evidence and no changed approach is not a cycle.**
  It says this context cannot settle the finding. Stop remediating then, rather than
  spend the second cycle repeating the first.
- **A finding that comes back is the same finding**, carrying its earlier
  attempts against the bound — never a new one with a fresh count.
- **Exhaustion changes nothing about a finding.** Stop and report each one
  still open at its unchanged severity, with every attempt and the evidence of
  why it failed. Whether it blocks, and whether the human may accept it, is
  §7's and `${CLAUDE_PLUGIN_ROOT}/standards/finding-report.md` §Severity's —
  exhaustion changes neither. Lowering a severity, deferring a finding or
  calling the review converged to end the loop is a manufactured pass.

## 6. Report

Use `${CLAUDE_PLUGIN_ROOT}/templates/review-handoff.md`:

exact target and risk tier · lenses selected and why that set · findings by
severity · adversarial verification outcomes · rejected and unresolved
findings and why · fixes and their tests · command evidence with real scopes ·
unresolved blockers and risks · consumer handoff · readiness for validation.

A hosted review fills the template's hosted-target section as
`${CLAUDE_PLUGIN_ROOT}/standards/hosted-review.md` §12 says, and publishes only
under its §8.

Do not commit, push, deploy, apply migrations, or claim production readiness.

## 7. Handoff

Follow `${CLAUDE_PLUGIN_ROOT}/standards/gate-handoff.md`, starting with its §0
mode table.

**Standalone** — offer to continue into `gate-validate`. A hosted review ends at
its report, and does not offer it — §2 of that file.

**Conductor** — re-emit the pipeline ledger and go straight into validation.

**An unresolved Critical or High finding stops the work in both modes** — one
the human accepted is not unresolved
(`${CLAUDE_PLUGIN_ROOT}/standards/finding-report.md` §Severity). Name
what remains and stop. This is not the inter-stage prompt that conductor mode
removes; it is the gate doing its only job, and a pipeline that runs past it
has not saved anyone time.

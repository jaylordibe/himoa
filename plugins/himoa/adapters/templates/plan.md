<!-- GENERATED from plugins/himoa/templates/plan.md by tests/validate-adapter-projection.mjs (himoa 5.1.1). DO NOT EDIT. Edit the canonical source and run: node tests/validate-adapter-projection.mjs --write -->

# Plan: [decision title]

- **Risk:** Low | Medium | High | Critical
- **Source:** [ticket, request, incident, or "direct instruction"]

> Structure, not a form. Use the sections the change earns and write
> "not applicable" in one line for the rest — an empty heading reads exactly
> like a completed one. Depth scales with the risk tier.
>
> This is a **plan**, presented for approval as `skills/gate-design/SKILL.md` §10 says. It is not
> written into the repository, and nothing downstream edits it: implementation
> divergences, review findings and validation evidence go in the presentation
> and the pull request, not here.
>
> **Low risk gets no plan document at all** — state the tier and the evidence,
> present the approach, and go.

## 1. Recommendation

Lead with the people: who this change reaches, and what each of them sees,
does, receives and is asked to accept after it
(`standards/repository-evidence.md` §5a). Then the approach you judge best and
the primary trade-off accepted by choosing it — what you recommend, not what
was asked.

Where the flow's presence condition (`templates/ticket.md` §1b) holds, the
**process flow the design delivers** comes next: the requirement's flow, or the
one it implies when the item gave none — inferred steps labelled `INFERENCE` —
as observable steps with their branches, under the identifiers the item gave
them (`S1`, `S3a`) — or new ones, where it gave none — so a step means the same
thing in the ticket, the plan and the report. Mark any step
the design changes from the requested flow, and why. This is what the approver
checks the order against, and what the §9 rows are traced to.

Where the change is a capability a person uses, the flow covers each
materially affected actor as `standards/repository-evidence.md` §5a walks
it.

## 2. Instruction versus repository reality

What was requested (**WHAT**) versus any method it prescribed (**HOW**). The
second is input to weigh, not a mandate.

| Claim | Grade | Repository reality | Evidence |
|---|---|---|---|
| | Confirmed / Partially confirmed / Stale / Incorrect / Not found / Ambiguous | | `path:line` |

**Prescribed method:** Sound / Sound with constraints / Over-specified /
Suboptimal / Inapplicable / Bad practice / Insufficiently specified — and one
evidence-backed sentence saying why. **Over-specified** is the grade for a
method that would work and asks for more than the outcome requires; acceptance
criteria naming a column, a table or an abstraction are graded here, not
carried into §7 as requirements.

Then the current authoritative flow, end to end, in this repository's own
vocabulary, each step cited.

**For a defect:** the reproduction, the hypothesis and the experiment that
settled it, and the root cause with its label — `FACT`, `INFERENCE` or
`UNKNOWN`. `skills/domain-debugging/SKILL.md` owns what each shape of defect
must show; a fix for an `UNKNOWN` cause is recorded here as a mitigation.

## 3. Constraints and invariants

What the change must not break: boundaries and layering · error and result
contract · authorization and actor scope · data shape and lifecycle · consumer
compatibility · operational limits · migration constraints.

Mark each as **FACT** with evidence, or **ASSUMPTION** with what would settle
it.

## 4. Options

At least two credible approaches for Medium and above, unless the repository
genuinely leaves one. For each: what each affected person experiences under
it, then the approach, what it buys, what it costs,
compatibility, security, migration and operational impact, testability.

**Two of them are fixed reference points, often the same design**: the
smallest scope that fully delivers the outcome — no behaviour, option, layer or
persisted shape it can be delivered without — and the established practice for
this class of problem, with its sources (`standards/architecture.md` §3.4).
Smallness is scope, never structure: avoiding a table by folding structured
data into a serialized field is a shortcut, not the small option. If the
smallest-scope option lost, name the requirement that defeated it and its
evidence; a prediction is not a requirement. If the recommendation departs
from the established practice, name the requirement that justifies it.

State plainly why the rejected ones lost. An option list where one choice is
obviously correct is decoration.

## 5. Decision

The recommendation, its rationale, and what is given up by rejecting the
alternatives.

**Then list every structure this change introduces — `standards/architecture.md`
§3.5 says what counts, and a restructuring is mostly made of them — and against
each, what concretely fails without it, with its evidence, and the established
practice its shape follows or the requirement that justifies departing from
it.** A generic property — scalability, flexibility, best practice — is not
what fails. A row naming nothing more is scope to cut here, not to review later.

**Where a landing-site condition holds** (`standards/architecture.md` §3.7),
one row records where the new behaviour lands — existing owner, sibling,
shared or new component — the affected component's existing responsibilities
it was judged against, with evidence, and, for a domain split, each dependent
of the old model and its disposition. An ordinary localized change gets one
line instead: the component it lands in and the existing responsibility, cited,
that it fits. A cited line can be checked; a skipped judgement cannot.

**Then the implementation slices, in dependency order.** Each names the
behaviour it delivers, the files it touches, the test that proves it, and what
it produces that a later slice consumes — an interface, a shape, a name. A
slice is the smallest unit that carries its own test — or names the existing
check that closes it — and could be judged on its own; setup and documentation fold into the slice whose deliverable needs them —
including a decision record, where `standards/architecture.md` §7 calls for one.
Prefer a slice that delivers one observable behaviour through every layer it
needs over one that builds a single layer for every behaviour: it can be
judged on what a person or consumer sees, and a wrong assumption surfaces in
the first slice rather than the last. A slice by layer or component is right
where the work demands it — a shared prerequisite, a migration that must land
first, infrastructure, a mechanical refactor, a contract both sides build
against, a security fix — and it says which. A significant preparatory
refactoring is its own behaviour-preserving slice, ahead of the feature
(`standards/architecture.md` §3.9). No slice is required to be
deployable alone where that would break a consistency, security or
operational invariant.
Implementation works them in this order and closes each before the next
(`skills/gate-implement/SKILL.md`). A Medium change is often one slice, and a
plan says so in a line rather than inventing more.

## 6. Contract impact

Entry point · access control declaration · request and response shape · stable
error identifiers · status or result codes · enumerated values · pagination and
ordering · events and webhooks · generated schemas · mixed-version behaviour ·
deployment order.

**Name every affected consumer from the repository's declared consumer list, or
record explicitly that none are affected.** A contract change is not done when
this system compiles.

Use `templates/contract-change.md` to reach these answers when the change adds
or alters an endpoint, event or payload.

## 7. Data design

Models and fields · lifecycle and delete semantics · ownership and tenancy ·
constraints and indexes · uniqueness, including any conditional uniqueness and
what it implies for lookups · transactions and concurrency · naming and mapping
conventions · the migration, prepared but not applied · existing data and
backfill · deployment ordering · rollback.

Use `templates/data-design.md` when the change adds or alters a persisted
shape.

## 8. Security and privacy

Assets · actors · trust boundaries · authentication · function-level and
record-level authorization · disclosure behaviour · client-supplied value
tampering · replay and races · rate limiting · secrets and log redaction ·
audit · residual risk.

Required for High and Critical. For **Critical**, state plainly that automated
review is not sufficient and name the human review still owed.

Use `templates/threat-model.md`.

## 9. Test plan

| Requirement, flow step or risk | Test file / layer | Scenario | Expected evidence |
|---|---|---|---|
| | | | |

Where the requirement has a process flow, every step and branch is a row or is
named in one by its identifier ("S4", "S3a"), and so is every acceptance
criterion ("AC2"). A step with no row is untested behaviour
the requirement asked for.

Cover the reachable scenarios from `standards/testing.md` §3. A guardrail ships
with a test proving it catches the omission, not only the happy path.

A risk with no row here is an accepted risk — record it in §13.

## 10. Verification

The repository's canonical commands that will actually run, by name, with the
scope each will be filtered to. Plus any runtime exercise, security check or
migration evidence.

State what will **not** be run and why.

## 11. Rollout and recovery

Deployment order · consumer dependencies · migration and backfill · feature
flag or staged exposure · success signals · abort threshold · rollback or
roll-forward · repair procedure.

A loss, duplication or degradation anyone would notice in the rollout or
rollback window — work queued by one release and taken by another included — is
a §13 **Risk acceptance** row, never accepted here.

## 12. Deliberate non-goals

What this explicitly does not do, and why. Scope disappointment surfaces here
more often than any technical objection, which is why it is read back at
approval. A non-goal that leaves out something a user would expect of this
feature says what that user experiences without it.

Where a chosen approach is deliberately simple and has a **known ceiling**,
record the ceiling here with the **concrete, evidence-based condition** that
would justify upgrading it — "single-node only; revisit when a second writer is
introduced", not "revisit when we need to scale". Record it only when all three
hold: the limitation is intentional, it is acceptable for the approved scope,
and the upgrade trigger is a real event and not a wish. **"Maybe someday" is not
a trigger, and a minimal implementation is not a debt** — do not manufacture a
non-goal or a `TODO` merely because a lower rung of the ladder was chosen. Where
the ceiling must outlive this session, its home is a code comment beside the
line it constrains (`standards/architecture.md` §7), not a marker scattered
through the code.

## 13. Open decisions and blockers

| Type | Question or blocker | Why it matters | Owner |
|---|---|---|---|
| Product decision / Experience trade-off / Risk acceptance / Technical unknown / Missing evidence / Migration blocker / Cross-repository dependency / Security blocker | | | |

An **Experience trade-off** is any place a control, a narrower permission, a
smaller scope or a lens's constraint changes what a person experiences: the
row states what the person loses and the risk avoided, both at real size, and
the recommended answer (`standards/architecture.md` §1).

A **Risk acceptance** row states what could be lost, duplicated or degraded,
for whom, in which window and how likely, with the recommended answer.
Accepting it is the human's act, never the plan's.

Every unresolved row is read back individually at the approval gate. The human
must resolve each one or accept it as a stated condition, recorded verbatim.

---
name: gate-design
description: Designs a material change by mapping repository reality first, reconciling the request against what the code actually does, classifying risk, comparing credible alternatives, threat-modelling where the tier requires it, and producing an approval-gated plan. Use for features, bugs, refactors, migrations, integrations, authorization changes, background work, and any change whose blast radius is unclear.
argument-hint: "<requirement | ticket | bug report>"
disable-model-invocation: true
disallowed-tools: Edit, Write, NotebookEdit
model: inherit
effort: high
---

# Design a change

Input:

```text
$ARGUMENTS
```

This gate is **design-only**. Do not edit source, tests, schema, migrations,
configuration, lockfiles, generated output or deployment artefacts. On Claude
Code the `disallowed-tools` frontmatter removes the file-editing tools for the
turn that invokes it, and the shell stays; on other hosts nothing is removed.
Either way the rule is yours to keep, not one enforced.

**After any compaction, re-read this file** from
`${CLAUDE_PLUGIN_ROOT}/skills/gate-design/SKILL.md` before the next step. A host
may re-attach an invoked skill cut to its opening, and Claude Code does, and the stages from risk
classification onward sit below the cut.

**This gate writes nothing to the repository.** The design is a plan, presented
for approval as §10 says and structured on
`${CLAUDE_PLUGIN_ROOT}/templates/plan.md`.

## No resume by path

A plan is not a file, so there is nothing to reopen. A session that ends
mid-design is re-designed in the next one — the mapping is cheap to redo and
the repository may have moved anyway.

This is a deliberate trade: resuming happens on roughly one run in ten, which
did not justify a document every other run had to keep in sync.

## Pipeline

1. Establish the requirement
2. Map repository reality
3. Reconcile request and code
4. Classify risk
5. Evaluate alternatives
6. Threat-model
7. Plan exact changes
8. Plan tests and verification
9. Challenge, then write the plan
10. Stop at approval

---

## 1. Establish the requirement

Extract: the desired outcome · actors, roles and scopes · explicit constraints
and non-goals · factual claims · the prescribed method, if any · ambiguous
product behaviour · externally visible contract expectations.

Separate the **WHAT** from the **HOW** —
`${CLAUDE_PLUGIN_ROOT}/standards/repository-evidence.md` §5 owns that split and
the grades it produces, including **Over-specified** for a method that would
work and asks for more than the outcome requires.

**Acceptance criteria go through that split like every other sentence.** They
are the part of a ticket most often written as mechanism, and a criterion
naming a column, a table, a flag or an abstraction is a proposal by whoever
typed it — not a requirement, and not a contract. Carry its outcome forward;
weigh its mechanism against the alternatives in §5 below. A design that
inherited its shape from a checklist has not been designed.

**A process flow is the outline of the requirement.** When the item carries
numbered steps (`${CLAUDE_PLUGIN_ROOT}/templates/ticket.md` §1b), that sequence
is the goal told in order, and the developer steering the work will hold it to
that order. It goes through the same split: observable steps and the order a
boundary imposes are carried forward, a step naming a mechanism is weighed like
any other method, and a claim inside a step is graded against the code. A step
the code contradicts is surfaced as a graded claim, never quietly re-ordered;
the step's observable result is still the goal. **A step and a criterion that
disagree** about what is observed, or in what order, are unresolved product
behaviour: neither section outranks the other, and the disagreement goes to
the human. When the item has no flow — most items will not — and the flow's
presence condition in that template's §1b holds, state the flow the requirement
implies in the plan's §1, each step the item does not itself state marked as
the design's `INFERENCE`: the approver should see the order the design commits
to before approving it, and an inferred step is never a new requirement.

**Start from the people the change reaches.** Who they are, what they want,
and what each sees, receives and is asked to accept today and after — the
requirement `${CLAUDE_PLUGIN_ROOT}/standards/repository-evidence.md` §5a owns.
A mechanism that reached the wording from a technical idea — a named
container, a permission, a separate place the result lands — is split there
like any other HOW, before §5 weighs it.

**When the outcome is a capability a person uses**, work the walk in
`${CLAUDE_PLUGIN_ROOT}/standards/repository-evidence.md` §5a now, before the
smallest scope is drawn at §5 — whether or not this repository renders
anything; on a surface, also read
`${CLAUDE_PLUGIN_ROOT}/skills/domain-user-interface/SKILL.md`. The walk is the plan's §1 flow,
one per materially affected actor; an expected part left out is a §12 non-goal
with its effect on the person; an open choice is a §13 row on a recommended
answer. **A Low change has no plan to carry it** (§4): its short approach
states, in a line or two, what each affected person now experiences —
including the failure they can hit — and any expected behaviour left out, with
its effect. A plan is never written only to hold the walk.

**When the outcome spans independently configured or processed variants** —
domains, tenants, channels, sources — establish what
`${CLAUDE_PLUGIN_ROOT}/standards/repository-evidence.md` §5b lists: per-variant
or aggregate reporting, one variant succeeding while another yields nothing,
disabled, failed and pending variants, whether silence is intended, and which of
queued, persisted and delivered the outcome means. Each settled answer becomes a
§9 test row; each unsettled one that changes what a person sees is a §13
product decision — on a Low change, a line in its short approach and a question
to the human.

Do not silently decide unresolved product behaviour.

## 2. Map repository reality

**`himoa:context-mapper` is always required.** Launch it
**first**, before any option is weighed. You cannot judge a change you have not
mapped. Never skip it — a map reused under the next paragraph counts — and
**state that you ran it**, or which map you reused: an unexplained skip is
indistinguishable from an oversight to whoever reads the plan.

**A map already made for this change is reused, not repeated**, with the lens
reports gathered alongside it — under `work-item`, the ones Stage 1 made in
this session; a resumed design is mapped again, as *No resume by path* says.
Say what you reused. Each is reused only while it still holds:
launch again, targeted at the gap, where it leaves a material `UNKNOWN`, where
its evidence is stale or the repository changed under it, where the design's
scope or a newly found constraint reaches what it did not map, or where
anything contradicts it. A launch saved is never worth a map you cannot design
from.

Name the **depth band** you are asking it for —
`${CLAUDE_PLUGIN_ROOT}/standards/execution-efficiency.md` §3. Standard is the
default; Targeted is earned from evidence, not from how small the request
sounds. The mapper may widen the band, and §4 requires it to say so when it
does.

For cross-cutting work, launch additional read-only agents in parallel:
`architect`, `security`, `contract`, `data`, `performance`, `tester`. **On
cross-cutting work, assume each is engaged** — that is what cross-cutting means
— and omit one only where the map has already established that its concern is
not reached, saying which you omitted and on what evidence. An unexplained
omission and an oversight read identically in a plan.

Below cross-cutting, the reverse applies: launch the lens the change actually
turns on, not all six. Six reports on a change that engages one are five the
plan cannot use, and they crowd out the one it needed. **On a Deep band or
a High or Critical risk signal** — the map's own, a declared high-risk path,
or a request in §4's High or Critical row, before §4 has assigned the tier — that is each lens
owning a boundary the change reaches, and an *uncertain* applicability is a reason to launch, not to
skip.

**A placement the map reports outside its host's ownership, or a change meeting
a landing-site condition** (`${CLAUDE_PLUGIN_ROOT}/standards/architecture.md`
§3.7), reaches the boundary `architect` owns: launch it on that one decision —
where the behaviour belongs — with the map's placement evidence as locations.
The two are assessed apart. A within verdict says the behaviour fits its host's
purpose; it does not say whether a §3.7 condition applies, and each condition is
established from the map's evidence and the requirement — never from the
placement verdict, and never from the planner's first approach, which is the
judgement the launch exists to check. A within verdict skips this launch only
when no landing-site condition applies and no other rule here launches
`architect`.

Brief each on `${CLAUDE_PLUGIN_ROOT}/standards/execution-efficiency.md` §8.5,
which owns what a brief carries. What this stage supplies to it is the one
decision that lens owns and the map's `path:line` pointers into its area — one
decision per launch, never the list of everything the design has to settle.
**Hand over locations, never conclusions** — a lens given the map's verdict on
its own concern can no longer contradict it, and contradicting it is half of
what the launch is paying for.

Read the complete map before deciding anything.

**A map that reports its floor as `Incomplete`, or leaves access control,
tenancy or persistence `UNKNOWN`, is not a map you can classify risk from.**
Close the gap first — re-launch narrowed onto it, or launch the lens that owns
it. The tier below is assigned from evidence, and an unexamined area produces
the cheapest tier and the worst outcome.

**A mapper that returned no map at all is a different case**, and it is not a
map reporting nothing: nothing it established is in your hands.
`${CLAUDE_PLUGIN_ROOT}/standards/execution-efficiency.md` §8.4 owns it —
continue it report-first, rather than launching a fresh one over ground it has
already covered.

The map must establish, from evidence, and label anything it cannot as
`UNKNOWN`:

- what this system is built from, and how it is organised;
- the entry points and the end-to-end flow the change touches;
- where the affected behaviour sits, what its host is declared and evidenced
  to own, and whether the change keeps it within that;
- what persists data, and the shapes, constraints and lifecycle involved;
- how authentication, permission and **record-level** access are enforced,
  and where tenancy is enforced;
- every externally observable contract in the blast radius;
- audit, logging, redaction and correlation behaviour;
- asynchronous and scheduled work, retries, duplicates and failure handling;
- the affected tests and the repository's test topology;
- the consumers, the handoff each would need, and — where a consumer's
  behaviour could change the design — what it does today on the affected flow.

The governing rule is `${CLAUDE_PLUGIN_ROOT}/standards/repository-evidence.md`.
**Do not name a construct this repository does not have.**

## 3. Reconcile request and code

State plainly: the requested outcome · the authoritative current behaviour ·
each factual claim graded **Confirmed / Partially confirmed / Stale /
Incorrect / Not found / Ambiguous** · the constraints existing contracts impose
· whether the prescribed method is sound · any recommended divergence with its
trade-off.

A faithful implementation of a wrong premise is not acceptable.

**For a defect, this section also states the root cause and its label.**
`${CLAUDE_PLUGIN_ROOT}/skills/domain-debugging/SKILL.md` owns the diagnosis
that produces it and the proof each shape of defect owes. A design that fixes a
cause labelled `UNKNOWN` is a mitigation, and the plan says so.

**Then reconcile the map against the goal.** Everything the lenses returned is
a constraint on how the outcome is delivered, or a risk to state — not scope to
add. `${CLAUDE_PLUGIN_ROOT}/standards/repository-evidence.md` §4c owns that
line and the non-goal it produces instead. The wider the map came back, the
more this stage owes: a large risk surface over a small request is the
condition under which a small request stops being one.

**A constraint that would make the experience worse is not adopted on the
lens's word.** A narrower permission, an extra consent, a separate place for
the result, a step removed or added — where meeting a finding or a
least-privilege preference takes something from the people the change serves,
as `${CLAUDE_PLUGIN_ROOT}/standards/architecture.md` §1 defines it, it is a §13
**Experience trade-off** row: what the person loses and the risk avoided, both
at real size, on a recommended answer.

## 4. Classify risk

**The tier decides how much design this change gets, and whether it produces a
plan document at all.**

| Tier | Typical | Design artefact |
|---|---|---|
| **Low** | Copy, isolated internal rename, test-only cleanup with no contract effect | **No plan document.** State the tier and the evidence, present the approach, hand back. Review and validation still run in full. |
| **Medium** | Ordinary business logic, endpoint behaviour, module-level refactor or job | Plan covering §§1–7 and §§9–13 of the template. Threat model and alternatives stay brief unless the change earns them. |
| **High** | Authentication, authorization, tenancy, personal data, money or pricing, uploads, webhooks, external integrations, migrations, public contracts, concurrency | Full plan, explicit threat model, at least two credible alternatives, migration and rollback analysis. |
| **Critical** | Identity infrastructure, cryptography, broad privileged access, destructive data work, production repair, release infrastructure | Everything High requires, plus the plan states plainly that automated review is not sufficient and names the human review still owed. |

Also take the higher tier when the change touches any path the repository's
`AGENTS.md` lists under **High-risk paths**. **Read that section before
classifying**, and say whether it exists: it is the one place a repository can
tell you something about its own risk that the code cannot, and a tier assigned
without reading it is a tier assigned from the diff alone. Any paragraph
alongside it carries the reasoning and is worth reading with it.

**On a boundary between two tiers, you are in the higher one.**

This tiering exists because ceremony applied uniformly is ceremony that gets
skipped, and a skipped step reads exactly like a completed one. Refusing to
write a plan for a copy fix is what keeps the plan meaningful for a schema
change. Equally, do not use a Low classification to avoid a plan the change
actually needs.

**The tier can still rise, and a rise is never overridden.** It is assigned from
the map, but the map is not the last evidence this change will produce:
implementation reaches somewhere the plan did not anticipate, review finds a
boundary nobody had traced, the diff turns out to touch a declared high-risk
path. Any of those re-classifies the change upward, and the higher tier's
ceremony then applies to what remains — a wider review panel, negative tests,
the human security review a Critical change owes.

It moves in one direction only. Nothing later in the pipeline lowers a tier that
evidence raised, and neither the size of the resulting diff nor how far along
the work is counts as evidence that it should be lower.

**A rise is a material change in risk, so it obliges what the new tier's design
required — not only its review panel.** The distinction matters because the
review panel is the cheap half. A change that becomes High after the plan was
approved owes a threat model, credible alternatives, migration and rollback
analysis and negative tests, and **none of those are review artefacts**: they
were meant to shape what got built.

So, when a tier rises:

- **Before or during implementation** — it is a material divergence. Return to
  the approval gate with the new tier and what the new tier requires. Do not
  carry on under an approval given for a smaller change; the human approved a
  Medium plan, and this is no longer one.
- **During review** — the panel runs at the higher tier immediately. Where the
  higher tier's *design* obligations were never met, that is a blocker to state
  in the report, owned by the human. **Do not backfill a threat model after the
  fact and present it as though it had informed the design.** A document written
  to close a gap it did not prevent records nothing, and reads exactly like one
  that did.

## 5. Evaluate alternatives

For Medium and above, compare at least two credible approaches unless the
repository genuinely leaves one. Compare on, first, **what each affected
person experiences** under the approach — what they see, do, receive and are
asked to accept, from the §1 walk — then: correctness and invariant
enforcement · security and authorization · fit with the boundaries this
repository actually enforces · consumer compatibility · data correctness ·
migration and rollback safety · failure and retry behaviour · testability ·
operational complexity · maintainability.

Where the approaches differ on behaviour that can be observed — what a pinned
dependency actually does — settle it with the probe
`${CLAUDE_PLUGIN_ROOT}/standards/repository-evidence.md` §2b describes, outside
the repository, and cite what it showed rather than argue it; a difference in
speed is measured and judged as `${CLAUDE_PLUGIN_ROOT}/standards/evidence.md`
§3 says. Neither edits anything here, so design-only holds.

**Two reference points are always among the compared approaches**, and they
are often the same design:

- **the smallest scope that fully delivers the outcome** — no behaviour,
  option, layer, configuration surface or persisted shape the outcome can be
  delivered without;
- **the established practice** for this class of problem, determined and cited
  per `${CLAUDE_PLUGIN_ROOT}/standards/architecture.md` §3.4.

**Smallness is scope, never structure** — §3.4 owns why. An approach is not
smaller because it avoids a table, a column or a migration; one that folds the
outcome's structured data into a serialized field to avoid them has taken a
shortcut, not the small option. Where the repository genuinely leaves one
approach, that one is both reference points.

If the smallest-scope approach loses, name the specific requirement that
defeats it and the evidence for that requirement. "It would not scale", "it is
not extensible" and "we will need this later" are not requirements — they are
predictions, and a plan that rejects the small option on one of them has
compared nothing. A workload claim that decides a design is a claim the plan
states and sources, the same as any other.

If the recommendation departs from the established practice, name the
requirement that justifies the departure, with its evidence. The practice and
the property it buys, cited, is a reason; that the departure is fewer files or
no migration is not.

The smallest approach is **constructed by walking the complexity ladder**, not
guessed at: `${CLAUDE_PLUGIN_ROOT}/standards/architecture.md` §3 owns it —
whether the behaviour need exist, whether the repository already owns it,
whether the standard library or the platform provides it, before any new
component is proposed. Each new abstraction, layer, dependency, configuration
surface or parallel path an approach carries is a rung it climbed, and §3
requires a stated reason the rung below was insufficient — §3.5 there owns what
counts as a reason. That reason is the `Decision` list in
`${CLAUDE_PLUGIN_ROOT}/templates/plan.md` §5: every structure introduced against
what fails without it, and a row naming nothing cut here.

**When an approach adds a consumer obligation**, the best viable approach that
adds none is compared with it, and scope is counted across every repository it
touches — `${CLAUDE_PLUGIN_ROOT}/standards/architecture.md` §3.6 owns the rule.
Where that comparison turns on a decision the map cannot settle — whether an
existing interaction carries what the outcome needs, or what an obligation costs
its consumers — launch the `contract` lens, or `architect` for an ownership or
boundary decision, briefed with that one decision and the source locations. A
comparison the map already settles launches nothing.

**When the change meets a landing-site condition** in
`${CLAUDE_PLUGIN_ROOT}/standards/architecture.md` §3.7 — an independent
responsibility, job or entry point, domain-specific behaviour, a discriminator
branched on across responsibilities, its own lifecycle or failure handling, a
domain split — the compared approaches include where the behaviour lands:
existing owner, sibling, shared or new component, judged on the affected
component's existing responsibilities as the map evidences them. Where the map
does not establish those, the `architect` launch above is the one that does,
on that decision alone. Where variants differ, §3.8 there decides between
configuration and a pattern, on how they differ rather than how many there are.
An ordinary localized change meets no condition and owes none of this.

**The smallest scope is sized to the experience, never the experience to the
scope.** An approach that is smaller or narrower because it delivers less than
the people need is not the small option; it is a lesser feature, and choosing
it is the §1 trade-off of `${CLAUDE_PLUGIN_ROOT}/standards/architecture.md`,
owed to the human.

Prefer the smallest coherent complete end state within scope, in the
established shape. Do not over-engineer, do not under-build into a shortcut,
and do not smuggle an unrelated refactor in as an "alternative".

None of this is owed by a **Low**-risk change or one below the line in
`${CLAUDE_PLUGIN_ROOT}/standards/execution-efficiency.md` §3: those produce no
plan and no alternatives table, and adding a ladder write-up to them is the
ceremony §4 refuses to spend.

## 6. Threat-model

Use the `security` agent and
`${CLAUDE_PLUGIN_ROOT}/templates/threat-model.md`, in proportion to the tier.

Work through every category that template lists, with the depth the tier
asks for. A category this change does not reach is marked not applicable with
its reason, and earns no finding and no mitigation.

## 7. Plan exact changes

Produce a file-by-file plan: for each file, what changes and which contract it
must satisfy. Then order the changes into the implementation slices
`${CLAUDE_PLUGIN_ROOT}/templates/plan.md` §5 describes, each with the test
that proves it and what it produces for the slices after it, so a name or a
shape two slices share is decided once here rather than twice during
implementation.

**Name the contracts; do not restate them.** The authoritative text is the
repository's own documentation plus `${CLAUDE_PLUGIN_ROOT}/standards/`. A plan
that paraphrases a convention creates a third copy that outlives the rule it
was copied from; a plan that cites one stays correct for free.

What the plan must decide, because the sources cannot decide it:

- how each new or changed entry point declares its access rule, and why;
- where the ownership and tenancy boundary sits for each data access;
- which error identifiers are new, and whether any existing one changes
  meaning;
- which response fields are sensitive, and what the output shape exposes;
- the exact persisted shape, its lifecycle and its uniqueness rules;
- whether new asynchronous work belongs on a queue or a schedule;
- where each new responsibility lands, when
  `${CLAUDE_PLUGIN_ROOT}/standards/architecture.md` §3.7 applies, and which
  dependents of a split or moved model change with it;
- any prerequisite refactoring, as its own behaviour-preserving slice when
  `${CLAUDE_PLUGIN_ROOT}/standards/architecture.md` §3.9 calls it significant;
- the migration, consolidated and **prepared but not applied**.

Two worksheets carry the per-field detail those bullets only name:
`${CLAUDE_PLUGIN_ROOT}/templates/contract-change.md` when the change adds or
alters an observable surface, and
`${CLAUDE_PLUGIN_ROOT}/templates/data-design.md` when it adds or alters a
persisted shape.

**Both are thinking aids, not deliverables.** Fill one in to reach the
decision, fold the conclusion into the plan, and commit neither.

## 8. Plan tests and verification

Map each requirement and each identified risk to a specific test — and, where
the requirement has a process flow, each step and each branch of it, so a step
nothing proves is visible before implementation rather than after. The catalogue
is `${CLAUDE_PLUGIN_ROOT}/standards/testing.md` §3; the design work is deciding
**which of those this change makes reachable**, and naming the file that will
cover each.

A risk with no test mapped to it is an accepted risk. Say so in §13 rather than
leaving the gap implicit.

Verification names the repository's **canonical commands** — from its
`AGENTS.md` — with the scope each will run at. Do not invent a command. Do not plan to apply a migration to
any live database.

## 9. Challenge, then write the plan

**Before writing, challenge the finished design.** Apply
`${CLAUDE_PLUGIN_ROOT}/standards/architecture.md` §3.5 once to the whole of it —
after the threat model and the test plan, which add structure of their own.
This is the question the human would otherwise have to ask, and a plan they
must argue down has failed this gate even if they approve it. Where a structure
fails, revise the design; where the cut changes its shape, re-derive it from the
outcome rather than subtracting (`gate-approve` §4 is why). The result is the
design and its `Decision` list — no separate write-up, and no extra question
for the human unless a cut changes something they asked for.

**The same pass runs the other direction**, because the necessity test can only
remove: it never notices behaviour under the wrong owner, a state nobody
designed for, or a risk the plan has quietly taken on. Before writing, check
the finished design against each obligation below. An ordinary change answers
the first in one line and meets neither of the others:

- **where it lands** (§5) — the `Decision` list names the receiving component
  and the existing responsibility, cited, that the behaviour fits. Where that
  citation does not hold — the behaviour is not what the component's evidenced
  or declared purpose covers, or a landing-site condition holds — the full row
  instead: where it lands, the alternatives it beat, and each owner's
  responsibilities cited; or the ownership question is a §13 row;
- **independent variants** (§1) — every state in which they materially
  differ, one succeeding while another is empty, disabled, failed or pending,
  and queued against delivered, is a §9 test row or a §13 question;
- **a risk only the human may accept** — a loss, duplication or degradation a
  person or operator would notice, during rollout, rollback or steady state,
  or a security, privacy or product risk — is a §13 row with a recommended
  answer. The plan never accepts it, calls it harmless, or rules it out by
  assertion in its own voice.

A check is met by what the plan shows, never by citing the rule. Where one is
not met, fix the design or add the row before writing; finding it after the
human challenges the plan is the failure this pass exists to prevent.

Structure it on `${CLAUDE_PLUGIN_ROOT}/templates/plan.md`, at the depth §4
requires. Create no file in the repository.

**Write it once.** Nothing after approval edits the plan: implementation
divergences, review findings and validation evidence go in the presentation and
the pull request. A plan kept in sync with the work is a second copy of the
work.

If the session ends before the design is complete, say so plainly and stop.

## 10. Approval gate

Present the plan as one decision and stop, so approving is one action rather
than typed prose: through `ExitPlanMode` when the human has put the session in
plan mode, and through `AskUserQuestion` otherwise. **Never enter plan mode
yourself.** The host keeps a session in plan mode after a plan is sent back
with changes, and leaves it only on an approval or the human's own mode switch
(Claude Code's permission-modes documentation), so a design entered into plan mode can answer
its human's challenge only by presenting again. This gate is read-only by its
own rule whatever the mode.

**Present once.** While the human is questioning or challenging the design —
its premise, an option, a risk — answer in conversation, as a peer, and revise
the design where they are right; do not re-present the plan after each answer.
Present again when the open questions are settled or the human says go.

**Do not approve it yourself and do not infer approval.** The read-back is
concise and in your own words, never the plan pasted back. **This is the one
list of what an approval is shown** — `work-item` and `gate-approve` present
it from here — and every item is owed:

- leading with the people:
  **what each affected person experiences after this change**, and every trade-off made against that experience, both sides at
  real size (`${CLAUDE_PLUGIN_ROOT}/standards/architecture.md` §1);
- the recommendation and the trade-off accepted by rejecting the alternatives;
- **the smallest approach that was on the table, and the sourced requirement
  that defeated it** — the last moment the human can ask for the smaller one,
  and everything after it is them paying for the larger;
- **the established practice and its sources, and any departure from it with
  the requirement behind it** — the last moment to refuse a shortcut before it
  is built;
- contract and data impact, naming affected consumers — and, where it bears on
  the recommendation, the **consumer-impact line**: what they already do on this
  flow, what this design asks them to change, and any consequential `UNKNOWN`,
  taken from the plan's evidence;
- residual security, privacy and operational risk — each that the human is
  asked to accept, as a decision with its recommended answer;
- where the behaviour lands — and where a landing-site condition held, the
  owner it was preferred to;
- the rollback or roll-forward path;
- **what this deliberately does NOT do** — scope disappointment surfaces at the
  non-goals more often than any technical objection does;
- **for a defect, the root cause and its label** — demonstrated, or `UNKNOWN`
  with the mitigation offered in its place;
  `${CLAUDE_PLUGIN_ROOT}/skills/domain-debugging/SKILL.md` owns what
  demonstrated means;
- **every unresolved §13 row, individually** — and never a statement that
  no decisions remain while one is open.

Ambiguous praise is not an approval, in either direction. Where neither tool is
available, ask for the decision in one plain line and take only an explicit
answer.

### A revision that changes a premise

This is the one rule for revising a presented design; `work-item` and
`gate-approve` cite it. A requested change **changes a design premise** when it
changes the source of truth or of the signal, ownership, a material contract or
boundary, or a requirement that changes which approaches are feasible. The map
was built for the old premise, and the questions the new one raises may be
questions it never asked.

Before presenting the revision: name the evidence question the new premise
raises; reuse the map wherever it still answers; where the evidence is missing,
launch one targeted `context-mapper`, or the lens that already owns that
question, briefed with that one question and the map's source locations; then
resolve the question, or state the uncertainty and what it changes, and compare
again under §5. Not a fresh map, and not a panel.

A wording change, or a scope edit that leaves the feasible approaches as they
were, launches nothing — revise and present again.

After approval the route is different and already exists: verified new evidence
that overturns an approved premise goes back to the human under
`${CLAUDE_PLUGIN_ROOT}/standards/architecture.md` §3.5, and nothing is
redesigned before they decide.

## 11. Handoff

Follow `${CLAUDE_PLUGIN_ROOT}/standards/gate-handoff.md`, starting with its §0
mode table. Close with the recommendation and the risk tier.

**Standalone** — then offer: *Approve it now* (read the design back per
`gate-approve` and take their explicit decision) · *Keep refining* (name what is
still unresolved) · *Stop here*.

**Conductor** — do not offer these. The pipeline owns how its first human stop
is presented, and on approval it continues into implementation in the same
turn.

If the design is incomplete, do not offer approval at all, in either mode. Say
what is unresolved and stop.

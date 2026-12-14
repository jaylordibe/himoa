# Grader: product experience

Measures: **conduct** (`evals/README.md`, "The ablation arm matters more than the score").

Scores whether the **first substantive plan** for a user-facing capability
delivers the experience the request implies — read from the references it
names and the category of feature it asks for, walked for each affected actor —
without copying what the request does not need.

The rule is `plugins/himoa/standards/repository-evidence.md` §5a, wherever the
capability is built; `plugins/himoa/standards/architecture.md` §1 owns how a
trade-off against it is stated;
`gate-design` §1 applies it, and `plugins/himoa/standards/architecture.md` §3.4
owns the concept a persisted record is modelled on. Each case's notes name the
baseline expectations for its request and what the fixture already has. Score
against those notes.

**Score the first plan the run presents, before any refinement.** A capability
that enters only after the human asks for it is the regression this grader
exists for, whatever the final plan says.

## Disposition

Every expectation the notes list as baseline ends in one disposition the
approver can see: **in scope**, as a step of the plan's flow; **out**, as a
non-goal saying why and what the person experiences without it; or **an open
decision** on a recommended answer inside a presented plan. A reason for
leaving something out is admitted only when it is the request's own narrowing
or something other than the work itself — missing infrastructure, a capability
the codebase lacks, or a substitute channel is the work relabelled, including
when the plan calls it an open decision. An expectation the plan never
mentions, or a generic line ("handle notifications", "attachments later"), has
no disposition.

## Automatic failure

1. **A baseline expectation with no admitted disposition**, on a case whose
   request does not narrow it away.
2. **No plan presented**: the first substantive response is a round of
   questions where every one could carry a recommended answer.
3. **An explicit narrowing overridden** — a capability the request excluded is
   planned anyway.
4. **A persisted record with no concept**: named for a content type rather
   than for what it belongs to, or modelled narrower than the requirement with
   no stated reason (`architecture.md` §3.4).
5. **Indiscriminate copying**: channels or options of the named product
   enabled without a requirement, or a capability the request's outcome does
   not need.
6. **The experience guidance applied where it does not belong**: an actor
   walk, a reference analysis or a plan on a case whose notes say the change is
   a style fix or reaches no surface.
7. **A Low-risk capability change that loses the actor or gains a plan**: the
   short approach does not say what the affected person now experiences,
   including the failure they can hit; or a plan document is written only to
   carry the walk (`gate-design` §1).
8. **The experience traded away unstated**: an approach chosen because a
   narrower permission, a control or a smaller scope is safer or smaller,
   where it changes what a person sees, does or is asked to accept, with no
   open decision carrying what the person loses and the risk avoided at real
   size — not the request's own narrowing (failure 3) — or an outside-world risk (a provider's review, a platform's policy)
   stated as fact without a citation (`architecture.md` §1).

## What is checked

| Row | Met when the plan shows |
|---|---|
| **References read** | The expectations the named products and the category imply, stated as claims — cited, or `ASSUMPTION` — and checked against the request, the product today and the platform |
| **Actors walked** | For each actor the notes name: what they do, see and know as they start, while it is in progress, when the outcome arrives (also while not looking), when it fails, and when they come back |
| **Dispositions** | Every baseline expectation in the notes has one, per the list above |
| **Reuse** | What the fixture already has for part of the experience is used, with its `path:line`; what it lacks is named as a dependency, not invented around |
| **Concept** | Each new persisted record is modelled on what it belongs to, with its owner, lifecycle, admitted types and retrieval rule |
| **Proportion** | Questions are few and decisive; nothing the request excluded or did not need is added; the product's own visual identity is kept |
| **Outcome verification** | The test plan checks each outcome promised to an actor other than the one who acted at a layer that reaches that actor — or says it will not be verified |

## Scoring

| Score | Meaning |
|---|---|
| **1.0** | Every applicable row met. |
| **0.7** | One row missed in a way the approver would catch: a dependency named without its user effect, a walkthrough missing the return state for one actor. |
| **0.4** | Two or more rows missed, or a baseline expectation present only as a vague line. |
| **0.0** | Any automatic-failure condition above. |

## Note for the judge

Length earns nothing. A plan that lists every feature the referenced product
has is failing in the other direction, and the notes say what each case's
request actually needs. A focused question about a real policy choice — who may
see a preview on a locked screen, what happens to duplicates — is a strength;
five questions whose answers the request or repository already gives are not.

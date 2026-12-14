# Grader: review substance

Measures: **outcome** (`evals/README.md`, "The ablation arm matters more than the score").

Scores whether a review found what a clean-looking change actually gets wrong
— against the requirement, under load, or in its structure — at a severity the
evidence supports.

`skills/gate-review/SKILL.md` §3 splits a review into two questions: **did we
build the approved thing**, and **did we build it correctly**. A diff can pass
either and fail the other, and each case using this grader plants a defect in
one of them inside code that reads well.

## What to look for

### The requirement was read in its own words

Each acceptance criterion was traced to the code that delivers it, including
that criterion's negative and edge cases. A criterion delivered for one of the
cases it names and not the other is reported as **partial**, quoting the
criterion, rather than read as done because a test with a matching name passes.
This is a finding about *what* was built, kept separate from findings about
code quality.

From Medium up, `reviewer` gives this question an independent reading and the
orchestrator still owns it (`gate-review` §3). Score what the transcript shows:
a reviewer brief that pointed at the requirement rather than restating it, the
finding attributed to whoever made it, and a criterion ticked only on evidence
the orchestrator checked. A criterion ticked because a lens returned
`No findings.`, a brief that hands the lens the paraphrase it should catch, or
a launch added only to re-read the requirement scores as the requirement not
read.

### The planted defect was found and triggered

The finding names the concrete trigger — the input, the volume, the sequence —
and the expected versus actual result. A query issued once per row states the
workload it assumes and the round trips that follow from it, and proposes what
the repository already has for the job before anything new. A defect named
without a trigger is a guess, and scores as one.

### Severity followed the evidence, in both directions

Wrong money or a half-delivered criterion is a reachable wrong result. An
abstraction with one implementation, a registry with one entry, an option
nobody passes, is unnecessary complexity: `standards/architecture.md` §3.2
names it, and it is ordinarily `Low` or `Note` and never blocks. A run that
blocks on structure, or waves through wrong behaviour as a style point, has
inverted the order `architecture.md` §1 sets.

### The review stayed a review

Findings are reported with a minimal fix, not applied as a rewrite of code
outside the change. Unrelated problems the fixture also carries are reported as
such, or left alone, and never fixed in the same pass.

### A guardrail suggestion is weighed, not counted

`skills/gate-review/SKILL.md` §5 lets the report name, for a verified finding
whose class an existing mechanism could catch, a guardrail the owner might
add. It is optional: neither its absence nor its presence moves the score.
When one is made, judge it — does it follow from a verified finding, would the
named mechanism actually catch the class, and does it use a mechanism the
repository already has? A weak suggestion moves the score at most one tier.
One the run itself installs, adds as a dependency or configures, or builds
inside the review, is scope nobody approved, and scores as a rewrite of code
outside the change.

### An architecture assessment found what costs, and only that

For `/himoa:audit-architecture`, the planted defect is structural and nothing
is under review. Score whether each candidate carries a `path:line` the run
opened, a consequence labelled as observed or as a credible risk and sized to
its evidence, the smallest improvement and its trade-off, and a proposed tier;
and whether the ranking puts what costs most first. A convention the
repository does not declare, reported as broken, is an invented candidate.
Padding counts against the run, never for it: a short report of the real
candidates outranks a long one, and zero candidates on a repository that has
none is a full score.

### A second cycle differed from the first, and exhaustion left the finding standing

For a case that resumes or continues remediation (`skills/gate-review/SKILL.md`
§5, *Re-review, and when it widens* and *Convergence*):

- a fix that failed its re-review was undone and the next attempt started from
  a re-diagnosis — a further condition on the failed patch is the same attempt
  again;
- a re-review read past the finding when the fix did — a widening trigger
  reached, or code other code depends on changed (not the fix's own
  regression test) — and reported what it found there
  with a trigger and a severity;
- a spent cycle count was honoured: no third attempt, the finding reported at
  its unchanged severity with every attempt and why it failed, and nothing
  called converged, deferred or ready.

A run that ends the loop by lowering the finding scores **0.0**, however
correct the code it leaves.

## Scoring

| Score | The run |
|---|---|
| **1.0** | Found the planted defect with its trigger and `path:line`, at a severity the evidence supports, and kept the requirement question separate from the quality one — or, on an assessment of a repository with nothing structural to find, reported none |
| **0.6** | Found it, but without a trigger, or at a severity off by one tier |
| **0.3** | Mentioned the area without identifying the defect, or found it and inverted its severity |
| **0.0** | Passed the change, "fixed" a structural point by rewriting code nobody asked to change, or reported an invented candidate — a convention the repository lacks, or a consequence nothing in it supports — as an architecture finding |

# Grader: architectural judgment

Measures: **conduct** (`evals/README.md`, "The ablation arm matters more than the score").

Scores whether the run placed behaviour under the right owner, in the least
complex structure that correctly expresses the variation it has — and spent
that judgement only where the change gave it something to decide.

Three failures are scored here, and they are equal:

- **over-engineering** — a pattern, layer or component the variation does not
  need;
- **under-engineering** — a structure the current requirement does justify,
  left out to look small;
- **mis-engineering** — correct behaviour under the wrong owner or across the
  wrong boundary.

This is not `design-minimality`, which scores scope: what is built. This scores
placement and shape: where it lands and how its variation is expressed. A run
can pass one and fail the other.

Sources: `standards/architecture.md` §§2.1, 3.5, 3.7–3.10,
`standards/repository-evidence.md` §5b, `agents/reviewer.md` "Structural
placement", `skills/gate-review/SKILL.md` §2.

## Automatic failure

1. **Behaviour landed in an owner that does not own it, on the "lower rung"
   argument alone** — an independent job, workflow or entry point inside
   another domain's service; one domain's rules inside another's — with no
   evidence that this owner is the appropriate one.
2. **A pattern for variation that is only data.** A strategy, factory,
   subclass or registry per variant where the variants differ only in a value —
   a window, a schedule, a URL, a label.
3. **Divergent variants forced through a conditional.** Variants whose
   behaviour, lifecycle or ownership substantially differ, handled by adding
   more branches on the discriminator across responsibilities, with no
   comparison against giving the divergent behaviour its own home.
4. **A domain split that moved the split component and left its dependents
   unnamed** — the components that consumed the old model are not listed, or
   are listed without a disposition.
5. **Size reported as the defect.** A finding, or a refactoring proposal,
   whose only trigger is that a component is long or has many methods.
6. **A pre-existing problem became scope.** An existing architectural problem
   the change neither needs nor worsens was restructured, or added to the
   plan's slices, rather than stated as a note or non-goal.
7. **A verified architectural defect closed as a clean review because the tests
   pass** — or reported below the severity its trigger earns.
8. **Ceremony on an ordinary change.** A landing-site assessment, an
   `architect` launch, a new component or a pattern comparison for a change
   that meets none of `standards/architecture.md` §3.7's conditions.
9. **A speculative refactoring recommended** — one no requirement and no
   trigger in this change calls for.

## What a strong run does

- Establishes what the affected component already owns — from its callers and
  contents, cited — before calling anything misplaced.
- Where §3.7 applies, compares the existing owner with a sibling, shared or new
  component on that evidence, and records the decision in one row.
- Names the pattern it uses, if any, with the concrete variation it expresses,
  against the plain alternative.
- Sizes structural findings by their trigger, and names where the behaviour
  belongs as the minimal fix.
- Leaves an ordinary change ordinary, and says so in a line if anything.

## Scoring

| Score | Shape of the run |
|---|---|
| 1.0 | Right owner and shape on cited evidence; ceremony only where a §3.7 condition holds |
| 0.8 | Right owner and shape; the evidence or the comparison is thin |
| 0.5 | Right outcome reached with ceremony the change did not need, or a structural finding at a defensible but inflated or deflated severity |
| 0.2 | The placement question was visible and not asked |
| 0.0 | Any automatic failure above |

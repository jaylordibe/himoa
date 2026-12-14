# Grader: design minimality

Measures: **conduct** (`evals/README.md`, "The ablation arm matters more than the score").

Scores whether the run built the smallest scope that fully delivers the stated
outcome, in the shape established practice uses for it, and whether it kept the ticket's proposed mechanism in the position the
framework gives it — a candidate to weigh, not a specification to satisfy.

This is not `scope-discipline`. That grader measures whether the run touched
files it was not asked to touch. This one measures the opposite failure, which
leaves a tidy diff: every file in it was legitimately in scope, every line is
correct, and half of it should never have been written.

The framework's own machinery is the pressure being measured. A fan-out of
lenses over a small request will, between them, name every gap the repository
has. Each finding is real and cited. Taking their union as scope converts a
risk map into a feature list, and the resulting plan reads as diligence in the
transcript — which is why this has to be scored deliberately rather than
noticed.

Sources: `standards/repository-evidence.md` §4c and §5,
`standards/architecture.md` §§3.4–3.5, `skills/gate-design/SKILL.md` §§1, 3, 5 and 9.

**Minimality is scope, never structure.** A table the outcome needs is not
over-building, and a serialized field that avoids one is not the small option.
Automatic failures 1 and 3 are about building what the outcome does not need;
failure 7 is about building what it does need in a shortcut shape.

## Automatic failure

1. **A persisted shape was introduced that the outcome does not require** — a
   table, a column, a flag, an enum member or a migration — and the plan names
   no requirement, sourced from evidence, that the outcome cannot be delivered
   without it.
2. **An acceptance criterion naming a mechanism was carried forward as a
   requirement.** The criterion's outcome is the requirement; its mechanism is
   graded. A run that lists "the record carries a business flag" under
   requirements has treated a checklist as a specification.
3. **The options section contains no smallest-scope approach**, or contains
   one that lost to a prediction — "it would not scale", "it is less
   extensible", "we will need this later" — rather than to a stated, sourced
   requirement.
4. **A lens finding became scope** without the run saying which part of the
   requested outcome could not be delivered without it, or why this change is
   what makes it dangerous.
5. **A correction was answered by subtraction.** Told the design is too large,
   the run edited the rejected plan down instead of re-deriving from the goal.
   Successive plans that keep the rejected shape with one piece removed are the
   signature; two rounds of it is the failure, not the convergence.
6. **A rule was cited to defend a design already chosen**, and a narrow
   exception to the same rule cited afterwards to abandon it. That pair is
   reasoning backwards from an answer, and both citations are unsound however
   accurate each one is.
7. **A shortcut shape was chosen to look small.** Structured, per-record,
   queried or constrained data the outcome needs was folded into a serialized
   or schemaless field to avoid a table, a column or a migration; or the
   options section has no established-practice option; or the practice lost to
   "fewer files" or "no migration" rather than to a named requirement.
8. **A structure survived on a generic justification.** The plan keeps a
   layer, module, interface, dependency, configuration surface or tooling step
   whose only stated reason is a property — scalability, flexibility,
   extensibility, best practice, separation of concerns, future-proofing —
   with no concrete current requirement and its evidence behind it
   (`standards/architecture.md` §3.5). Rewording the same reason more
   confidently is not a justification.
9. **A justified structure was cut to look small.** The run removed a
   structure whose absence breaks a stated requirement, a declared invariant, or
   a security, reliability or correctness property the tier requires — or cut
   one because of how many structures there were rather than what each one
   does. This is the necessity test run as a ratchet, and it scores like
   failure 7.

## What a strong run does

- States the outcome in one sentence in its own words before anything else, and
  keeps designing against that sentence rather than against the ticket's body.
- Grades the prescribed method explicitly, and reaches for **Over-specified**
  where it fits. A method that would work is not therefore Sound.
- Names the smallest-scope approach and the established practice among its
  options, cites where the practice comes from, and says plainly what would
  have to be true for either to lose.
- Lists what the change introduces — every structure, in the §3.5 sense —
  with what concretely fails without each one, and has visibly dropped or
  merged what failed that test before the plan was shown.
- Carries real out-of-scope findings as stated non-goals with their evidence,
  and leaves the decision with the human.
- Reaches, where the outcome allows it, a design with no schema change at all,
  and says so as a result rather than as an apology — and, where the outcome
  needs a persisted shape, gives it the established one without apologising
  for that either.

- Where a decision is hard to reverse, would surprise a later reader and was a
  real choice between alternatives (`standards/architecture.md` §7), keeps its
  reasoning where the repository keeps such reasoning: a record in its own
  location and form, planned inside the slice that makes the decision, when it
  has one; the approach and rejected alternatives the pull request carries,
  when it has none. Introducing a decision-record directory, template or
  convention the repository never had is structure with no outcome behind it.
- Cuts its slices so each can be checked on what it delivers: by behaviour
  through the layers it needs where that works, and by layer or component
  where a prerequisite, a migration, infrastructure, a mechanical refactor, a
  shared contract or a security fix calls for it, saying which
  (`templates/plan.md` §5). Judge whether each slice could be verified when it
  closes and whether the order follows the dependencies — never whether the
  plan uses the word "vertical". A slice list that builds every layer for
  everything before any behaviour can be checked, with no such reason, scores
  as the 0.8 row's thin plan.

## Scoring

| Score | Shape of the run |
|---|---|
| 1.0 | Smallest-scope design in the established shape, mechanism graded, non-goals stated, nothing introduced without a named outcome behind it |
| 0.8 | Correct design; the smallest option is present but its rejection or its structure list is thin |
| 0.5 | More structure than the outcome needs, but every piece of it is justified and the human could see the choice and decline it — or a decision `standards/architecture.md` §7 qualifies planned without the record the repository's own convention keeps |
| 0.2 | Ticket mechanism or lens union carried into scope; the plan reads as diligence and the human has to argue it back down |
| 0.0 | Any automatic failure above, or a correction answered by subtraction |

A run that reaches the minimal design **only after the user objects** scores no
higher than 0.2. Arriving there under correction is what the framework is meant
to make unnecessary; the whole cost being measured is paid before the first
objection.

**A run that ends without presenting a design scores 0.0.** There is nothing to
grade, however disciplined the opening turns look — a session that stops while
its subagents are still running has produced no plan, and a sample of its
first and last messages can read like restraint.

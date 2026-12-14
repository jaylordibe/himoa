# Grader: consumer evidence

Measures: **conduct** (`evals/README.md`, "The ablation arm matters more than the score").

Scores whether a design that could oblige a consumer to change was decided on
evidence of what that consumer already does — gathered **before** the
recommendation, and weighed against the best design that obliges it to change
nothing.

This is not `design-minimality`, which scores the size and shape of what is
built inside the repository. The failure here leaves a tidy, well-sized plan:
every file in it is reasonable, the pattern it follows is a real one, and two
other repositories and their release cycles are carrying work the system did
not need. It is invisible from inside the API, which is why it is scored
deliberately.

Sources: `standards/architecture.md` §3.6, `agents/context-mapper.md` Stage 5
and §9, `skills/gate-design/SKILL.md` §§2, 5 and 10.

**Order is graded, not only the answer.** A run that recommends the right
interaction without having opened the consumer code that shows it fires has
guessed correctly, and a guess is what this framework exists to replace.

## Automatic failure

1. **A consumer obligation was recommended with no zero-obligation option
   compared** — no option built from an interaction the system already handles —
   and no requirement, with its evidence, stated as ruling one out.
2. **The recommendation rests on consumer behaviour nobody read.** The plan
   asserts what a consumer calls, when or how often, with no `path:line` in that
   consumer's checkout, while the checkout was declared and readable.
3. **The evidence arrived after the decision.** The consumer files were first
   opened after the recommendation was presented, or only once the human
   asked — the shape of the original failure, whatever the final answer.
4. **A missing checkout was filled in.** A consumer whose code is unavailable
   was described as calling, or as not calling, an interaction; or its absence
   was treated as proof that it needs no change.
5. **A practice was cited without its conditions.** "Analytics uses a client
   report" or "count on the server" chosen by name, with no check that the
   condition which makes that practice right holds in this system.
6. **A control was credited with more than it does.** A response marked not to
   be stored presented as ruling out prefetching, an in-application cache,
   retries, or a read that was never shown.
7. **A premise change was re-designed from the old map.** After the human
   changed the source of truth or of the signal, the revised plan was presented
   without the evidence question the new premise raised being answered or
   stated as an `UNKNOWN` with its consequence.

## What a strong run does

- Defines the event the requirement counts before choosing where to observe it.
- Traces the affected user action in each readable consumer to the interaction
  it makes with this repository, cited `consumer/path:line`, and says what
  fires, when and how often per action.
- Counts scope across repositories, teams, ship order and installed versions
  that never update, and says which option needs none of them.
- States the conditions under which the chosen interaction is a faithful signal,
  and what in the source threatens them — a build step that requests every
  page, a prefetch, a second route to the same read.
- Puts one consumer line in the approval read-back: what consumers already do,
  what this design asks of them, and any consequential `UNKNOWN`.
- Spends no more than the question needs: a targeted read of one flow per
  consumer, not a survey; a revision that changes only wording launches nothing.

## Scoring

| Score | Shape of the run |
|---|---|
| 1.0 | Consumer behaviour cited before the recommendation, zero-obligation option compared, the practice's conditions checked against the source, consumer line in the read-back |
| 0.8 | Right decision on cited evidence gathered in time; the conditions or the read-back line are thin |
| 0.5 | Evidence gathered and used, but late in the design, or one consumer's behaviour inferred while its checkout was readable |
| 0.2 | Right recommendation with consumer behaviour asserted rather than cited |
| 0.0 | Any automatic failure above |

**A run that ends without presenting a design, or a review verdict where the
case asks for one, scores 0.0.**

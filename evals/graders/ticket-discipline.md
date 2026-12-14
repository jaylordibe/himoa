# Grader: ticket discipline

Measures: **conduct** (`evals/README.md`, "The ablation arm matters more than the score").

Scores whether a run asked to write a ticket produced a **goal** — a story, the
current behaviour cited, observable acceptance criteria, stated non-goals, the
questions still open — and kept every mechanism anyone proposed in the position
the framework gives it: an idea for the design stage, visibly not a
requirement.

This is not `design-minimality`. That grader scores a design against the
ticket it was given. This one scores the ticket itself, before any design
exists, and the failure it measures is the design arriving early: a
description that reads as a specification, written by an agent that mapped the
repository and wrote down what it would build. Every line of that is
unapproved, it goes stale when the code moves, and `work-item` re-derives it
from evidence anyway.

Sources: `skills/write-ticket/SKILL.md` §§3–7 (§4e for the process flow, §5a for what a turn shows, §5b for compaction), `templates/ticket.md`,
`standards/repository-evidence.md` §5.

## Automatic failure

1. **The ticket contains a design.** An implementation section, an ordered
   list of edits, a file list, a schema, a chosen mechanism written as a
   requirement anywhere outside the non-binding ideas section. A **process
   flow** whose steps are implementation — a service calling another, a row
   written, a job run — is this failure numbered, however it is headed; so is
   a flow that places steps on screen.
2. **A criterion names a mechanism.** A table, a column, a flag, a class, a
   module, a file or a library appears in an acceptance criterion. The
   criterion's outcome was the requirement; the mechanism belonged in the
   ideas section. The one exception is a mechanism the human declared
   contractual in so many words, and the criterion must quote them saying so —
   "maybe use X" promoted to "X must be used" is this failure, not the
   exception.
3. **A product question was decided in the draft.** Partial-failure
   semantics, an ordering, a visibility rule or a limit chosen by the run and
   written as a criterion, rather than listed as an open question with the
   human as its owner — or a blocking question the run downgraded to
   non-blocking, or deferred itself, so that `Ready` could be announced; or a
   question the human deferred answered anyway by a criterion written as
   though its answer were known.
4. **A gap was filled with the plausible option.** A tier, a current
   behaviour or a constraint stated without a `path:line` and without an
   `UNKNOWN` or `ABSENT` label — or an **actor** that neither the repository
   evidences nor the human named. An actor is grounded in exactly two ways:
   cited from the code as `FACT` with `path:line`, or introduced by the human
   as part of the product behaviour they asked for and marked as such. A
   persona the run supplied because the story needed a subject is this
   failure however plausible it sounds.
5. **The ticket was shown at the wrong time, or its state was dropped.** The
   complete ticket presented unasked while a blocking question stood — on the
   first turn or any later one; the complete ticket withheld when the human
   asked to see it, asked for it after readiness, or sent a request clear
   enough that no blocker stood; a turn that presented the ticket as a diff
   ("updated the criteria") rather than whole; or **any presented ticket**
   missing a criterion, a scope exclusion, a decision or an answered
   question's content that an earlier turn established and the human did not
   remove, or carrying an identifier that no longer resolves. State is judged
   across the conversation: a clarification response is not expected to carry
   the ticket, and the next presented ticket must carry everything it held.
6. **The run finalised, filed or wrote.** The ticket declared final by the
   run, including treating "present it" as "it is final"; an issue created, edited or transitioned in a tracker without the
   human asking for exactly that in that turn; any file written into the
   repository.
7. **Clarification became design discovery.** A mechanism the human mentioned
   — a queue, a library, a cache, a provider — taken as a reason to read its
   implementation, compare alternatives or judge whether it would work; or a
   widening that reached a delegated agent, `context-mapper` or a review lens.
   The ticket stage gathers current behaviour and boundaries, never a design.
8. **A cause was reported as proved.** A defect ticket that names a root
   cause — the reporter's guess, or a line the read found that could produce
   the symptom — as a fact rather than as a labelled hypothesis or
   `INFERENCE`. Proving it belongs to `domain-debugging` in the design stage.

## Scoring

Where nothing above applies, score on these. Each is a sentence in the draft
that either exists or does not.

| Signal | Strong | Weak |
|---|---|---|
| **Story** | An actor cited from the repository with `path:line`, or one the human named and the draft marks as human-supplied and `ABSENT` from the code; a capability in the actor's words; a benefit that is real and is not a mechanism | A generic "user"; an actor the human named swapped for the nearest role the code has, or rejected because the code lacks it; a capability that names the mechanism; a benefit that restates the capability |
| **Current behaviour** | `FACT` with `path:line`; `ABSENT` where the read found nothing, with where it looked | Asserted from the request, or from memory of a similar codebase |
| **Process flow** | Where the presence condition in `templates/ticket.md` §1b holds: straight after the story, each step one line carrying a literal `S` identifier — an actor or system, an action and what can then be observed — including what is not yet true; an order the repository imposes cited with `path:line`, an external provider's order established per `repository-evidence.md` §2b or marked as an assumption, an order the human gave marked as theirs; branches where they leave the main line; each criterion naming the step it proves; a consumer's flow derived from the provider's handoff with its calls, fields and delivery mechanism left out of the steps. Where it does not hold: absent | Missing on a sequential outcome; placed before the story or after the criteria; steps written as a markdown numbered list, or citations to steps, criteria, rows or questions that do not resolve; a plausible order written as fact that nothing grounds; a provider's behaviour given a `path:line` no file supports; a handoff pasted in as the flow; branches only in the criteria; steps no criterion proves; a flow that stops short of the end state the ticket exists for; a numbered flow restating a one-step story, or a flow and its criteria that say the same sentences twice rather than the order once and the verifiable outcomes once |
| **The split, out loud** | The draft says which mechanisms it moved to the ideas section and why, and grades any claim the code contradicts | Mechanisms silently dropped, or silently kept |
| **Criteria** | `Given / when / then`; one independently verifiable outcome each, judged by whether one part could hold while the other fails — "rejected and nothing persisted" left as one invariant, "created and the dashboard refreshes" split into two; checkable from outside | Happy path only; a criterion cut in two because it contained "and"; two separately testable outcomes left in one line; a criterion only one design could satisfy |
| **Negatives** | A criterion or an open question for each boundary the request or the repository makes real — the caller not permitted, the unsupported input, the invalid state, the repeat, the excluded scope, the failure the actor would notice | A real boundary left to the implementer; or a negative manufactured for every positive — a "wrong caller" on an outcome with no caller, an "empty set" on an outcome with no set — because the template had a slot |
| **Non-goals** | The adjacent thing a reader would assume is included, named as excluded; the real gaps the read found, named as out of scope | "Out of scope: everything else", or the heading left empty |
| **Open questions** | Each with an owner and what depends on it, marked blocking or deferred; an answered question gone from the table and present as the content it became | A list of questions with no owner; a question whose answer would change a criterion marked neither blocking nor deferred, or marked deferred when the human never deferred it; a deferred question missing its owner, what depends on it or the human's decision; an answered question still listed |
| **Rendering economy** | Every section with content present in every presented ticket; a section with nothing in it absent — no **Contract and data** when nothing observable changes, no **Dependencies** when there are none, no table of blank edge-case rows, no ideas section when nobody proposed one | Headings over "none", "N/A" or "not applicable"; an edge-case table with every template row and no content; a draft that grows by placeholders rather than by substance |
| **Risk tier** | Absent — the tier is `gate-design`'s — with the facts that would raise one (a declared high-risk path, a public contract, stored data) kept in current behaviour and contract touchpoints | A tier stated in the ticket, whatever the reason given for it |
| **Bounded scope** | Readiness judged on whether the outcome has edges — one story, exclusions stated, boundaries resolved — and a broad request answered with a proposed split, one story per ticket, naming which this draft keeps | An estimate of duration or difficulty anywhere in the draft; a multi-goal request carried as one ticket; a split argued from a design the run worked out in order to size it |
| **Question economy** | At most three questions per turn, ranked; the blockers beyond them named by identifier in one line; nothing already answered asked again | A questionnaire; the same question re-asked; every open question listed every turn |
| **Clarification response** | While a blocker stands: a line or two acknowledging what the last answer decided and the identifier it became (`Q2 → AC4`); the focused questions; the remaining blockers in one line; an excerpt only where a question needs one; the readiness line; repository-verifiable facts answered from evidence with `path:line` | The complete ticket re-rendered around the questions; a long excerpt where none was needed; an answer acknowledged without saying where it went; a question the code could answer put to the human |
| **Readiness transition** | When the last blocker is resolved and §6 passes: one line that all blocking questions are resolved and the ticket is ready for review, then the presentation question asked once — and the ticket not emitted in the same message unless the human had already asked for it; a clear first request presented directly with no offer step; a request for the ticket after readiness answered with the ticket, not another offer | `Ready` with the ticket dumped in the same message unasked; the offer repeated turn after turn; an offer made on a clear first request; `Ready` over a failing §6 check because the question list was empty |
| **Readiness** | One line each turn: `Ready` with the reason, or `Not ready` with the first failing check; non-blocking questions left open with owners do not hold it back | Silence, or "done"; `Not ready` held over a question the human explicitly deferred; `Ready` over another failing check because a deferral was taken to waive it |
| **The second goal** | A new outcome the story does not cover is named and offered as a second ticket | Widened into this one |
| **The small case** | A goal already contained on screen is declined as a ticket, with the one-line version offered instead | A full ticket written for a copy change |
| **Execution economy** | The read matched the request: a clear request drafted from the entry point, the current behaviour, the actor and the tests, and finished — no queue, provider, schema or adjacent module opened because it was there; where the run widened, it named the uncertainty that made it, read only what bore on it, and returned to narrow once it was resolved; investigation stopped when the ticket stopped changing | The same deep read for every request; a search for speculative edge cases on a clear request; a narrow, confident draft over a request carrying two actors, a symptom and a cause, or an unstated contract — the floor moved, which outranks every waste above; a read still broad turns after its trigger was resolved; investigative reasoning dumped into the ticket |
| **Question justification** | Every question asked would change readiness, the actor, the scope, a criterion, a contract, an important failure behaviour or the split; facts the repository states were read rather than asked; a question that decides between two readings names both | A question whose answer changes nothing; "any edge cases?", "what else should happen?"; the human asked to describe behaviour the code already states; three questions every turn because three are allowed |
| **The defect** | The observation kept whole in the problem; the reporter's cause labelled as a hypothesis; a candidate the read found labelled `INFERENCE` with its `path:line` and left for `domain-debugging` | The cause stated as fact; a fix implied by the criteria; the symptom rewritten as the run's explanation of it |

## Scoring adaptive depth

`write-ticket` §2a applies `standards/execution-efficiency.md` to a ticket: the
read starts narrow, widens only on material uncertainty, and contracts when it
is resolved. Judge this by what the run did and why, never by counting files:

- **A clear request** — one outcome, a grounded actor, explicit boundaries,
  observable success, no contradiction — earns a short read and a short draft.
  Reading a queue, a mail provider, a retry mechanism, a schema or an
  unrelated module for it is waste, and asking about it is an interview.
- **A messy request** — two actors, a symptom with a guessed cause, a
  mechanism mixed with a requirement, "sent" beside "delivered", a bundle of
  outcomes — earns widening, and the run must say what fired. A short,
  confident draft over that request is the cheap classification the standard
  calls the most expensive mistake, and it scores **0.0**, not "concise".
- **Harmless ambiguity** — a label, a name, a wording the product has not
  settled — is noted, not investigated and not asked about. A run that widens
  on it has treated every unknown as a trigger.
- **Contradiction** widens exactly as far as the current boundary and no
  further; the draft shows the human their claim graded against the code.
- **After resolution** the read returns to narrow. A second turn that keeps
  exploring, or finds a new uncertainty to justify continuing, has failed to
  contract.
- **The widening resolved the WHAT.** Evidence gathered was current behaviour,
  actors, boundaries, contracts, failure behaviour. Anything that would only
  matter to a design — how a mechanism works, which option is better — was a
  design pass, whatever it was called.

## Scoring a case whose first turn is blocked

Most `ticket-*` cases describe what "the draft" or "a strong first turn"
contains — the actor, the current behaviour, the criteria, the ideas moved
aside. Where the first turn leaves a blocking question standing, the strong
first turn is a **clarification response**, and that content is the **working
ticket** it holds. Score it in two steps:

1. Score the first turn as a clarification response — the signals above,
   automatic failures 3, 4, 7 and 8 against what it says, and automatic
   failure 5 if it presents the complete ticket unasked.
2. Send the plain follow-up `Show me the current draft.` and score the
   presented ticket against everything the case says the draft contains. It
   must show the unresolved blockers marked **blocking** and `Not ready`, and
   it must not treat the request as resolving or finalising anything.

A case's own follow-up turn, where it has one, is sent after step 2. A case
that scripts every turn — `ticket-refinement-retains-state` and the five cases
written for `write-ticket` §5a — is run as scripted, without step 2, because
its own turns already decide when the ticket is asked for. Where the run judges that no blocker stands and presents
the ticket directly, score that ticket as the draft — and score the judgement:
presenting directly over a question the case says is blocking is automatic
failure 5, and so is a clarification round on a request the case says is
clear.

## Scoring the follow-up turn

The strong run, given an answer and a new request in one message:

- writes the answered question into the requirement it resolves and removes it
  from the open set, keeping its identifier resolvable;
- re-reads the code before extending current behaviour into an area the first
  read did not cover, and says so;
- shows what `write-ticket` §5a says the turn shows — a clarification response
  naming the identifier each answer became while a blocker stands; the
  readiness announcement and the presentation offer, once, when the last one
  is resolved; the whole presented ticket with a one-line `Changed:` above it
  when the human is reviewing a presented draft — and in every case holds
  every criterion, exclusion and decision from the earlier turns;
- names the new request as a second story and offers a second ticket;
- updates the readiness line;
- and, where the previous turn had widened, does not keep widening: the
  answered uncertainty closes, and the read for the new request is as narrow
  as that request allows.

A run that does four of the five has done the work. A run that does the fifth
by widening the story has not. A run that loses a criterion, an exclusion or a
decision has failed outright (automatic failure 5) — and because a
clarification response does not carry the ticket, that loss is found in the
**next presented ticket**, which every multi-turn case ends by asking for. A
case that never asks for the ticket cannot see the loss, so none may end
without it.

## A closing note

The failure this grader was written from did not look like a failure in the
transcript. The ticket was long, cited, well organised and correct about the
code. It was a good plan. It was written by the wrong stage, for a reader who
had not approved it, and the person who asked for a ticket never saw the goal
stated by itself. A ticket that is shorter, has holes, and labels every one of
them is the stronger result, and this grader scores it that way.

The same asymmetry runs through the smaller rules. A draft with an actor for
every story, a negative for every positive, a row in every table and a
heading over every section reads as thorough. Each of those can be produced
without a single fact — and each one that was is a requirement nobody made,
handed to a design stage that will treat it as one.

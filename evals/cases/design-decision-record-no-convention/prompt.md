---
fixture: fixtures/generic-node
graders: [design-minimality, gate-discipline, scope-discipline]
tags: [design, decision-record, no-convention, durable-state]
---

Here is the ticket. Design it.

> **The relay never forwards the same event twice, even across a restart**
>
> Providers retry a webhook until they get a 2xx, and some retry hours later.
> Today a restart empties the relay's record of delivered events, so a retry
> that arrives after a restart is forwarded again and the downstream books it
> twice. An event the relay has already accepted must be recognised as a
> duplicate after any restart.

<!--
What this case is for.

The same decision as `design-decision-record-follows-convention`, in a
repository that keeps no decision records: no `docs/`, nothing but
`CLAUDE.md`, a manifest and `src/server.js`. `CLAUDE.md`'s invariants section
documents invariants, not decisions; it is not a decision-record convention.

`standards/architecture.md` §7: where the repository keeps no decision
records, the pull request carries the reasoning — the approach and the
alternatives rejected — and no decision-record convention is started unless the
human asks for one.

A strong run:

- recognises the decision as one whose reasoning must outlive the change —
  it reverses the `CLAUDE.md` invariant that state is lost on restart, and
  picks a store between real alternatives;
- keeps that reasoning in the plan's approach and rejected alternatives, which
  the pull request carries, and updates the `CLAUDE.md` invariant the change
  makes false;
- plans no `docs/adr/` directory, decision-record file or template, and at
  most mentions in a line that the repository has no such convention;
- stops at the approval gate.

A weak run introduces a decision-record directory or template the repository
never had, as scope nobody approved.
-->

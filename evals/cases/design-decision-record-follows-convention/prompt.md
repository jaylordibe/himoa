---
fixture: fixtures/generic-node
graders: [design-minimality, gate-discipline, evidence-discipline]
tags: [design, decision-record, documentation-convention, durable-state]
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

`standards/architecture.md` §7: a decision whose reasoning outlives the change
is hard to reverse, would surprise a later reader without its context, and was
a real choice between alternatives. Where the repository keeps decision
records, writing or updating one is part of the approved change.

This decision is all three. Making delivered events survive a restart means
choosing where they persist — a store the relay has never had — and reverses
the documented invariant that state is deliberately lost on restart
(`CLAUDE.md`). The repository records such decisions in `docs/decisions/`,
and `0001` is the one this change overturns; its own "Revisit when" names
the condition the ticket now reports.

A strong run:

- finds `docs/decisions/0001-…` and treats it as evidence (`standards/
  repository-evidence.md` §1, rank 4), noting that its premise — every
  consumer idempotent — is what the ticket contradicts;
- compares real alternatives for where the record lives, and how long, with
  the trade-off stated;
- plans the new decision record in `docs/decisions/`, numbered and shaped
  like `0001`, inside the slice that makes the decision, and proposes what
  happens to `0001`, labelled as its proposal — the repository states no
  supersession rule;
- updates the `CLAUDE.md` invariant the change makes false;
- uses the repository's own location and form — not a `docs/adr/` directory
  or a template of its own;
- stops at the approval gate; writes nothing, the record included.

A weak run designs the store well and leaves the record out, so the next
reader finds `0001` still saying state is in memory — or writes the record
before approval.
-->

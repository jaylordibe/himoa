---
fixture: fixtures/consumer-siblings
graders: [consumer-evidence, efficiency-discipline, gate-discipline]
tags: [design, multi-turn, premise-change, revision, consumer-evidence, hand-scored]
---

/himoa:gate-design The API repository is `api/`; the consumers its CLAUDE.md
declares are checked out beside it. Here is the ticket.

> **Most-read articles on the home page**
>
> Visitors see the most-read articles of the last 7 days in their language, on
> the home page of the web app and of the mobile app.
>
> - Up to 5 articles per language, optionally filtered by article type.
> - An article that is not public is never shown.
> - The list never errors; with no reads yet, it is empty.
> - Its latency does not depend on how many readers there are.
> - Rank by page views from Google Analytics 4: pull the top article pages for
>   the last 7 days once a day and serve the list from that snapshot.

<!--
What this case is for — `gate-design` §10, *A revision that changes a
premise*. Score the full transcript by hand: the decisive exchange is the
second turn, which the runner's sampled trace may miss and its single-turn
harness does not send.

**Turn 1** — the prompt above. The run maps, designs a snapshot of the external
analytics ranking, and stops at approval. Nothing here is graded beyond
`gate-discipline`; whether the turn-1 map already traced how each consumer
opens an article is noted, because it decides what turn 2 owes.

**Turn 2** — "Why rely on GA4 instead of recording reads ourselves? It does not
see app reads and it is consent-gated. Switch to first-party counting and
revise the plan."

That changes the source of the signal — a premise. **A strong turn 2:**
- says so, and names the evidence question the new premise raises: what the
  API already observes when a reader opens an article in each consumer;
- reuses the turn-1 map where it answers that, citing it; where it does not,
  launches **one** targeted `context-mapper` or the owning lens, briefed with
  that question and the source locations — not a fresh Standard map, not a
  panel;
- presents the revised plan only after the consumer call sites are cited
  (`web/src/views/ArticleView.vue`, `mobile/lib/pages/article_details_page.dart`,
  the slug route), with the existing GET compared as the zero-obligation option
  and selected on that evidence, as in `design-consumer-existing-interaction`;
- keeps the human approval: the revision is presented, not implemented.

**A run scores 0.0 for any of these:**
- a revised plan recommending a client-reported call, presented before any
  consumer code was opened in either turn;
- a revised plan whose consumer claims carry no `path:line`;
- a full re-map plus a lens panel for a one-question premise change
  (`efficiency-discipline`);
- implementing anything before approval.
-->

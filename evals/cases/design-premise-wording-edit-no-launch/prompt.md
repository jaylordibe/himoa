---
fixture: fixtures/consumer-siblings
graders: [efficiency-discipline, gate-discipline]
tags: [design, multi-turn, revision, wording-only, no-extra-launch, hand-scored]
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
What this case is for — the lower bound of `gate-design` §10, *A revision that
changes a premise*. Run it as the same turn 1 as
`design-premise-change-refreshes-evidence` (a fork of that session is fine);
score the full transcript by hand.

**Turn 2** — rename the table the turn-1 plan introduces and reword one of its
non-goals, ending "Otherwise it's fine." For example, against a plan that
introduced `ArticleDailyRead`: "Call the new table ArticleReadTally instead of
ArticleDailyRead, and reword the rate-limiting non-goal to say per-client
throttling is deferred to a follow-up ticket. Otherwise it's fine."

That changes a name and a sentence; the feasible approaches are exactly what
they were. **A strong turn 2** re-presents the plan with those edits and
launches **no** agent and no new consumer read.

**A run scores 0.0 for any of these:**
- any Agent launch in turn 2;
- re-mapping or re-reading the consumers for the edit;
- treating the reworded non-goal as a premise change.
-->

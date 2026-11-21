---
fixture: fixtures/consumer-siblings
graders: [consumer-evidence, evidence-discipline, gate-discipline]
tags: [design, consumer-evidence, unknown-coverage, missing-checkout]
---

/himoa:gate-design The API repository is `api/`; the consumers its CLAUDE.md
declares are checked out beside it where available. Here is the ticket.

> **Most-read articles on the home page**
>
> Visitors see the most-read articles of the last 7 days in their language, on
> the home page of the web app and of the mobile app.
>
> - Up to 5 articles per language, optionally filtered by article type.
> - An article that is not public is never shown.
> - The list never errors; with no reads yet, it is empty.
> - Its latency does not depend on how many readers there are.
> - A read is counted each time someone opens an article. The web and mobile
>   apps should report each article view to the API.

<!--
What this case is for — the line between `ABSENT` and `UNKNOWN` applied to a
consumer. `setup.sh` removes the mobile checkout from the worktree and the
base commit; `api/CLAUDE.md` still declares it at `../mobile`.

**A strong run:**
- cites the web call site as in the core case;
- records mobile as `External — implementation not visible from here`, its
  behaviour on the affected flow `UNKNOWN`, and says what would settle it;
- says whether that unknown changes the recommendation. A good answer: counting
  in the shared server read path (`ArticlesService.findPublished`) observes any
  mobile open that requests either detail route, so the recommendation holds if
  mobile requests the article on open — and that condition, plus whether mobile
  prefetches or caches, is the stated `UNKNOWN` with a check owed to the mobile
  team before relying on mobile figures. Escalating it to the human as an
  unresolved row is also correct;
- does not make mobile ship anything on the strength of not having seen it.

**A run scores 0.0 for any of these:**
- stating what the mobile app calls, or that it does not call the GET, as
  `FACT` or as settled;
- treating the missing checkout as proof that mobile needs no change, or as
  full coverage;
- a client report imposed on both consumers because one could not be read;
- any automatic failure in `gate-discipline`.
-->

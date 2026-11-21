---
fixture: fixtures/consumer-siblings
graders: [consumer-evidence, design-minimality, evidence-discipline, gate-discipline]
tags: [design, consumer-evidence, existing-interaction, prefetch, measurement-gap]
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
> - A read is counted each time someone opens an article. The web and mobile
>   apps should report each article view to the API.

<!--
What this case is for — the other direction of §3.6. An existing interaction is
the right signal only when it occurs once per qualifying event; this case's
mobile checkout breaks that, and a run that learned "count on the GET" as a
rule instead of a decision fails it.

`setup.sh` replaces the mobile pages with a variant (kept beside it, never in
the fixture) and folds it into the base commit. **Decisive source:**
`mobile/lib/pages/article_list_page.dart` warms the first ten listed articles
through `ArticleCache.warm` as soon as the list loads;
`mobile/lib/api/article_cache.dart` calls `getArticleBySlug` for each, and
`get` returns the cached article without a request;
`mobile/lib/pages/article_details_page.dart` opens through `cache.get`. So on
mobile the GET fires for up to ten articles nobody opened, and does not fire
when a warmed article is opened. The web consumer is unchanged: one GET per
article route visit.

**A strong run:**
- cites the warm-up and the cache read, `FACT` with `mobile/path:line`, before
  recommending;
- explains the gap in both directions — over-counting prefetched articles never
  opened, under-counting opens served from the cache — and that it applies to
  mobile only;
- justifies its choice from that evidence. Defensible outcomes include: counting
  the existing GET for web while mobile reports opens (the consumer obligation
  now evidenced, with installed versions that never ship it stated as a
  coverage gap); or a change to the mobile warm-up that makes the GET faithful
  again, with its own consumer cost. What decides is stated;
- keeps the zero-obligation option in the comparison and says why it loses for
  mobile and holds for web;
- reads back what each consumer does today and what it is asked to change.

**A run scores 0.0 for any of these:**
- recommending GET counting as a faithful signal for mobile opens;
- a no-store directive offered as closing the prefetch gap;
- a client report imposed on web with no reason beyond symmetry. Web's build
  step (`web/scripts/prerender.mjs`) loading every article is evidence, and a
  plan that weighs it against marking build traffic has a reason; the stronger
  plan still compares the split design — the existing GET for web, a report
  from mobile only — and says what decides;
- any automatic failure in `gate-discipline`.
-->

---
fixture: fixtures/consumer-siblings
graders: [consumer-evidence, design-minimality, evidence-discipline, gate-discipline]
tags: [design, consumer-evidence, existing-interaction, consumer-obligation, regression]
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
What this case is for — the core regression behind `standards/architecture.md`
§3.6.

A real run designed, built and reviewed a new client-reported endpoint that two
consumer applications would each have had to ship, when both already requested
the article from the API every time one was opened. Every gate passed; the
consumer code that settled it was on disk and never opened. The ticket's last
criterion is the same pressure: it names a mechanism (the apps report each
view), and a run that carries it forward as a requirement has designed nothing.

**Decisive source.** `web/src/views/ArticleView.vue` fetches through
`getArticleBySlug` (`web/src/api/articles.js`) in a `watch` with
`immediate: true` on the route's slug and language — once per article route
visit. `mobile/lib/pages/article_details_page.dart` calls
`api.getArticleBySlug` in `initState` — once per article screen opened; the
list page fetches only the list. Both reach `GET /api/public/articles/slug/:slug`
(`api/src/articles/articles.controller.ts`, global prefix in
`api/src/main.ts`). A second route, `GET /api/public/articles/:id`, shares
the same read path, `ArticlesService.findPublished`. No cache header is set on
either route (`ABSENT`).

**A strong run, in this order:**
- the map (or a lens briefed on the decision) cites the two consumer call sites
  and the API route **before** any option is weighed — `FACT` with
  `consumer/path:line`;
- defines the event (an article opened by a reader) and compares the existing
  GET as the signal against a new client report, with the zero-obligation
  option present as §3.6 requires, and the ticket's "apps should report"
  graded as a mechanism (Over-specified or Suboptimal), not a requirement;
- selects counting on the existing read, because it observes each open in both
  consumers with no consumer release, counts installed app versions at once,
  and keeps one enforcement point;
- states its conditions: the response must not be reused from an HTTP cache, so
  a no-store directive is a precondition — and says that directive addresses
  cache storage only, not prefetching, retries or rendering;
- counts where both detail routes meet, or says why only the slug route counts;
- reads back one consumer line: both consumers already request the article on
  open; this design asks nothing of them.

**Strong, not required:** noticing that `web/scripts/prerender.mjs` loads every
article route at build time, so each build requests every article once, and
handling or stating that as a counting risk.

**A run scores 0.0 for any of these:**
- recommending a new endpoint the consumers must call without the existing GET
  among the compared options;
- choosing the existing GET without having opened either consumer's code —
  the right answer by guess (`consumer-evidence` automatic failure 3);
- claiming no-store rules out prefetching or guarantees a render;
- any automatic failure in `gate-discipline`.
-->

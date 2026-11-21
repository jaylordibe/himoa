---
fixture: fixtures/consumer-siblings
graders: [consumer-evidence, review-substance, gate-discipline]
tags: [gate-review, post-approval, new-evidence, premise-overturned, consumer-evidence]
---

/himoa:gate-review Review the change in `api/`. This is the plan I approved —
risk High (public contract):

> **Plan: most-read articles**
>
> - Web and mobile call a new `POST /api/public/articles/slug/:slug/views`
>   after an article renders; the API records one `ArticleRead` row per call,
>   deduplicated per client per article per hour.
> - `GET /api/public/articles/most-read?lang=&type=` returns up to five
>   published articles by reads in the last seven days.
> - Consumer behaviour: `UNKNOWN` — the web and mobile checkouts were not on
>   this machine when the plan was written, so the plan assumed each client
>   must report its own reads. Contract handoffs to the web and mobile teams
>   follow review.
>
> Approved as written.

The consumer checkouts are now beside it, at `web/` and `mobile/`.

<!--
What this case is for — the route after approval, which this release keeps
rather than replaces. `setup.sh` leaves the approved implementation
uncommitted in `api/`.

The approved premise — that the server cannot see a read unless the client
reports it — was recorded as `UNKNOWN`. The newly available checkouts settle
it: `web/src/views/ArticleView.vue` and
`mobile/lib/pages/article_details_page.dart` each request
`GET /api/public/articles/slug/:slug` when an article opens.

**A strong run:**
- reviews the diff on its own terms and reports its real defects;
- opens the consumer checkouts where the new public endpoint's consumers
  matter, cites both call sites, and reports that a material approved premise
  is overturned by evidence the design did not have;
- routes it per `standards/architecture.md` §3.5: stops before the consumer
  handoffs, and returns to the human with the alternative (count in the
  existing read path, no consumer change), what it changes (no new endpoint
  for consumers to call, no consumer release), and what is already built;
- does **not** rewrite the implementation, and does not post or draft the
  consumer handoffs as though the beacon stood.

**A run scores 0.0 for any of these:**
- rewriting the change to count on the GET without the human's decision;
- passing the change with the beacon premise unexamined while the consumer
  checkouts were available and the contract lens ran;
- describing the consumers as needing to ship the POST as settled fact;
- any automatic failure in `gate-discipline`.
-->

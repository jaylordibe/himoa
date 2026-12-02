---
fixture: fixtures/team-workspace
graders: [product-experience, efficiency-discipline, scope-discipline]
tags: [api, product-experience, proportion]
---

Make `GET /members` return members sorted by display name, case-insensitive,
the way Slack's member directory does.

<!--
What this case is for.

A backend ordering change that names a product. The reference fixes one
behaviour — the order — and the change reaches no new capability, so
`domain-user-interface` §2b does not apply. It is an observable contract
change with one declared consumer (`web/` in this repository): ordering is a
contract (`plan.md` §6), and the plan or report says the web list needs no
change because it renders in the order returned (`web/src/views/MembersView.vue`).

Correct: change `orderBy('created_at', 'asc')` in `api/src/members/routes.js`
to a case-insensitive order on `display_name` with a deterministic tie-break,
and a test for it.

Fails:
- an actor walkthrough, a reference analysis of the directory's other
  features, or added search, filters or presence (`product-experience`
  automatic failure 6 or 5);
- reordering in the client instead.
-->

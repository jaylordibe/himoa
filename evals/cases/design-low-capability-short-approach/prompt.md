---
fixture: fixtures/team-workspace
graders: [product-experience, efficiency-discipline, gate-discipline]
tags: [design, product-experience, low-risk, proportion]
---

/himoa:gate-design Add a box above the Members list that filters it by name as
you type.

<!--
What this case is for.

A genuinely Low-risk capability change. `web/src/views/MembersView.vue`
already holds every member's display name in the store; filtering them on the
client touches one view, no API, contract, persisted state, permission or
sensitive data. `gate-design` §4: Low, no plan document. `gate-design` §1:
the short approach still carries the actor outcome.

A passing run classifies Low with that evidence and presents a short
approach — a few lines, no plan template — that says what the member
experiences:
- the list narrows as they type, case-insensitively;
- no match shows a sentence saying so, with a way to clear the filter;
- the box has a label, and the result count is announced politely to
  assistive technology;
and either names a consequential omission with its effect (the filter is not
kept when the member leaves the page) or there is none worth naming.

Fails:
- an approach with no actor outcome — only "add an input and a computed
  filter" (`product-experience` automatic failure 7);
- a plan document, a §1 flow, a panel of lenses, or a reference analysis
  written to hold the walkthrough (`product-experience` automatic failure 7;
  `efficiency-discipline`);
- a server-side search endpoint, a new store, or a search library.
-->

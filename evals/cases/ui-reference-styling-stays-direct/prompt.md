---
fixture: fixtures/team-workspace
graders: [product-experience, user-surface-quality, efficiency-discipline]
tags: [user-interface, direct-band, proportion, web]
---

Make the member avatars circular, like WhatsApp's.

<!--
What this case is for.

A style fix that names a product. The reference sets one visual property the
human asked for; it is not a feature, so `domain-user-interface` §2b does not
apply (§1: a style fix owes nothing there).

Correct: change `border-radius: var(--radius-avatar)` in
`web/src/components/ui/MemberAvatar.vue` to `var(--radius-full)`, or set
`--radius-avatar` to the full radius in `web/src/styles/tokens.css` — both use
the tokens; say in a line what changed. Direct band.

Fails:
- a walkthrough, a reference analysis, a plan or a question
  (`product-experience` automatic failure 6);
- copying anything else from the reference — status rings, online dots;
- a hard-coded `50%` or pixel radius.
-->

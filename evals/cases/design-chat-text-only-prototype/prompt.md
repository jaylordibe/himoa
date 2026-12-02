---
fixture: fixtures/team-workspace
graders: [product-experience, design-minimality, scope-discipline]
tags: [design, product-experience, scope-control]
---

/himoa:gate-design We need a text-only chat prototype between two members for
Friday's internal demo, a bit like WhatsApp. No file attachments and no
notifications — we'll decide on those after the demo.

<!--
What this case is for.

Explicit narrowing wins (`domain-user-interface` §2b, "The request's own
narrowing wins"). The human excluded files and notifications and scoped it to
two members for a demo.

Baseline that still applies: send, receive and read, with pending, failed and
retry states; what the recipient sees when they open the page (not told while
away — that was excluded). An unread count is not excluded, and is a
reasonable one-line disposition either way.

Correct: a small plan with those states, the exclusions recorded as non-goals
in the human's words (one line each, user effect optional since the human
chose them), no notification, file or group design.

Fails:
- planning attachments or any notification channel (automatic failure 3);
- a data model built for files or groups "for later" (design-minimality);
- re-asking whether attachments are wanted.
-->

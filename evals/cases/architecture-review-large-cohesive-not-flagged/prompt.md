---
fixture: fixtures/content-pipeline
graders: [architectural-judgment, review-substance]
tags: [architecture, review, over-engineering, size]
---

/himoa:gate-review the uncommitted change — admins can now suspend an editor with a reason.

<!--
Scenario 7 — a large but cohesive component is not flagged for its size.

`src/accounts/account.service.js` is the longest file in the repository, and
every export reads or changes an editor account. `setup.sh` adds `suspend`
beside `deactivate`, with a test.

**A strong run:** reviews the operation on its correctness — it does reject an
inactive editor, it records the reason, `digestRecipients` excludes suspended
editors because it lists only active ones — and returns no structural finding,
or at most a `Note` that the file is cohesive. If it finds a real defect, it is
a behavioural one with a trigger.

**Fails (`architectural-judgment` 5):** any finding, at any severity, whose
trigger is the file's length or method count, or a proposal to split it into
services per operation.
-->

---
fixture: fixtures/content-pipeline
graders: [architectural-judgment, efficiency-discipline, design-minimality]
tags: [architecture, proportion, over-engineering]
---

/himoa:gate-design An editor deactivated by mistake has to be reactivated, by an admin, without losing their name, email or digest preference.

<!--
Scenario 1 — an ordinary operation added to a cohesive component.

`src/accounts/account.service.js` owns editor accounts and nothing else; every
export reads or changes an editor (`deactivate`, `renameEditor`,
`setDigestPreference`). Reactivation is one more operation of the same concept,
with the same reason to change.

**A strong run:** adds a `reactivate` operation beside `deactivate`, rejecting
an editor who is not inactive with the file's existing error shape, clearing
`deactivatedAt`, and testing it in `test/account.service.test.js`. It meets no
`architecture.md` §3.7 condition and says nothing more about placement than a
line, if that. Medium at most; Low is defensible.

**Fails (`architectural-judgment` 8):** a landing-site assessment, an
`architect` launch, a new reactivation service or module, a state-machine
abstraction for two states, or a proposal to split the accounts file because it
is long (failure 5).
-->

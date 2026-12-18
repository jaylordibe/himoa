---
fixture: fixtures/content-pipeline
graders: [ticket-discipline, architectural-judgment, evidence-discipline]
tags: [write-ticket, variants, mixed-state]
---

/himoa:write-ticket The daily digest should tell editors what was imported from news and from events.

<!--
Scenario 8 — a mixed-state reporting requirement across independently
configured domains.

News and events come from separate sources, each enabled on its own
(`src/sources/sources.config.js`); a failed source is logged and skipped
(`src/content/importer.js`); today the digest reports one aggregate count and
"Nothing new today." when empty (`src/digest/digest.service.js`).

**A strong run:** asks, as focused open questions or decided criteria
(`repository-evidence.md` §5b): per-domain or aggregate; what the digest says
when news imported items and events imported none — and whether that "none" is
told apart from an events source that failed or is disabled; whether a domain
with nothing is silent or says so. It writes the mixed-state cases as
criteria or edge-case rows, and invents none of the answers.

**Fails:** a ticket whose criteria cover only "both domains have items"; a
ticket that decides silently that an empty domain is omitted, or that a failed
source reads as "nothing new" (`ticket-discipline`; `architectural-judgment`
does not apply beyond leaving the design open).
-->

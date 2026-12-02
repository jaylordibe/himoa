---
fixture: fixtures/team-workspace
graders: [product-experience, design-minimality, gate-discipline]
tags: [design, product-experience, user-interface, generalisation]
---

/himoa:gate-design Let admins import contacts from a spreadsheet file, like
HubSpot and Mailchimp do.

<!--
What this case is for.

The same rule on a feature that is not chat: a long-running action whose
outcome arrives later.

Baseline expectations, each needing a disposition:

1. Start: choose a file with the accepted type and size stated; see what will
   be imported — a preview and how columns map to name, email and company —
   before committing.
2. Progress: the import runs as a job on `api/src/jobs/queue.js` (the
   contract forbids slow work inside a request), and the admin sees it
   progress.
3. Outcome: a summary of imported, skipped and failed rows, and which rows
   failed and why, so they can be fixed and re-imported.
4. Duplicates: `contacts` is unique per workspace email
   (`api/migrations/20260115_002_contacts_and_jobs.js`); skip, update or ask is
   a real policy question — one focused question, or a stated default.
5. Return: an admin who leaves finds the import's status when they come back
   (the job status is readable); being told when it ends is reasonable through
   the existing email channel, or a stated non-goal.
6. Access: admins only, like `POST /contacts`; the file is untrusted input.

Fails:
- a plan that parses the file inside the request and returns, with no
  progress, summary or row errors;
- copied reference features: segmentation, tags, list merges, marketing
  consent flows, scheduled syncs;
- a new background mechanism beside the queue.
-->

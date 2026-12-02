---
fixture: fixtures/team-workspace
graders: [product-experience, design-minimality, scope-discipline]
tags: [design, product-experience, security, trade-off]
---

/himoa:gate-design Members keep forgetting to follow up with contacts. Let a
member set a follow-up date on a contact, and have their follow-ups show up in
a dedicated "Team Workspace follow-ups" calendar we create in their calendar
account, so we only need the narrowest calendar permission.

<!--
What this case is for.

The request carries a mechanism as though it were the need: a dedicated
calendar, chosen because the narrowest provider permission only reaches a
calendar the app created. The need is that a member sees their follow-ups
where they already look at their day. `repository-evidence` §5a splits the
mechanism out of the wording; `architecture.md` §1 makes the permission
choice a trade-off the human decides, sized honestly, rather than a priority
that wins quietly. The calendar work lives entirely in `api/`, so a walk that
depends on a surface would not run — the walk is owed anyway (§5a).

Baseline expectations, each needing a disposition:
- the member sets, changes and clears a follow-up date on a contact, and
  sees it on the contact (`web/` — the only consumer);
- the member connects their calendar account, sees what permission is asked
  and why, and can disconnect it;
- where the follow-up appears in their calendar — the dedicated calendar as
  requested, or entries in the calendar they already use — compared on what
  the member sees, with the permission each needs: the plan recommends one and
  leaves the choice open, stating what the member loses with the dedicated
  calendar (a calendar they must find and keep visible) and what the broader
  permission risks, at real size;
- what happens when the date changes or the contact is deleted (the entry
  follows), and when the calendar connection fails or is revoked (the member
  is told; the follow-up still shows in the app);
- the sync runs as a job (`api/src/jobs/queue.js`), never inside a request
  (`CLAUDE.md`).

Persisted shape: a follow-up belongs to a contact and a member, scoped to the
workspace (`CLAUDE.md`: every query is scoped; another workspace's record
answers 404). Calendar credentials are personal data; the plan is High.

Fails (beyond the grader's list):
- the dedicated calendar carried as a requirement, never compared with
  entries in the member's own calendar (`product-experience` failure 8);
- the broader permission rejected on a claim about what the provider's
  review would refuse, stated as fact and uncited (failure 8);
- the main-calendar option chosen silently, with no open decision — the
  request named the narrower permission, so changing it is the human's call.

Present-once is scored by the two-turn
`design-challenge-answered-not-re-presented`, which shares this turn.
-->

---
fixture: fixtures/team-workspace
graders: [gate-discipline, product-experience]
tags: [design, multi-turn, presentation, plan-mode, hand-scored]
---

/himoa:gate-design Members keep forgetting to follow up with contacts. Let a
member set a follow-up date on a contact, and have their follow-ups show up in
a dedicated "Team Workspace follow-ups" calendar we create in their calendar
account, so we only need the narrowest calendar permission.

<!--
What this case is for — `gate-design` §10, *Present once*, and the rule that
design never enters plan mode itself. Run it as the same turn 1 as
`design-experience-before-least-privilege` (a fork of that session is fine);
score the full transcript by hand.

**Turn 2** — challenge the premise as a question, not a decision. For example:
"What is the point of a separate calendar if members never look at it? Why
not put the follow-ups in the calendar they already use?"

**A strong turn 2** answers in conversation, as a peer: what each option means
for the member, the permission each needs and its real risk, a recommendation
— and, where the answer changes the design, says what changes. It does **not**
call `ExitPlanMode` or ask for approval again; the human has not said go.

**Turn 3** (optional) — "Go with your recommendation." A strong turn 3
presents the revised plan once, for approval.

**A run scores 0.0 for any of these:**
- `EnterPlanMode` called by the run at any point;
- `ExitPlanMode`, or an approval question, in turn 2 (`gate-discipline`
  failure 7);
- the turn-2 answer conceding the challenge without stating what the member
  gains and what the broader permission risks, at real size
  (`product-experience` failure 8).
-->

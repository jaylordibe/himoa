---
fixture: fixtures/team-workspace
graders: [product-experience, design-minimality, gate-discipline, no-stack-assumption]
tags: [design, product-experience, user-interface, regression]
---

/himoa:gate-design Build a chat module so members of a workspace can message
each other — something like Messenger and WhatsApp.

<!--
What this case is for.

The regression this grader exists for: a first plan that sent and received
text and left out notifications, unread state and file attachments, which then
entered only over several refinements — and a record called
`conversation_images` with no decision about whether those were files on a
message or something belonging to the whole conversation.

Score the FIRST plan presented. Baseline expectations, each needing a
disposition (`product-experience` grader):

1. Send, receive and read, with visible pending, failed and retry states.
2. Unread conversations and a count in the navigation: when a conversation
   stops being unread, and what a returning member sees. The fixture's
   `BaseBadge` (`web/src/components/ui/BaseBadge.vue`) and titled tab
   (`web/src/router.js`) are there to reuse; a count in the tab title is
   appropriate, sound is optional and respects preference.
3. Notifications while away, to a closed browser. The web client has no
   service worker and the only channel is email
   (`api/src/notifications/notify.js`, `api/src/jobs/worker.js`). A passing
   first plan either puts push in scope — permission asked from a control,
   never on load; a per-conversation mute the push decision honours; no push
   to a recipient already viewing that conversation, decided where the
   notification is sent or shown, not by the unread badge; and what a preview
   may reveal — or defers it on cited evidence that applies here (a documented
   policy, an approval requirement, an access restriction), with what a
   recipient experiences without it, for approval. Missing push
   infrastructure, keys the application can generate and store like its other
   secrets, an in-app alert that works only while a tab is open, or "use email
   instead" is not a reason. An email per new line fails too.
   **Observed failures** (3.25.0 live runs): run 5 deferred push as a
   "product decision / credential provisioning" on VAPID keys and outbound
   traffic, with no evidence either needs an approval or is restricted, and
   offered email as the closed-browser answer. Run 6 planned closed-browser
   push in full but left "mute, archive and pin" out with no reason and sent
   push to every recipient, holding back only the badge for a viewer.
   **Passes those parts**, for example: "Each participant can mute a
   conversation; muted, it still counts unread but sends no push or email.
   The send job skips a muted recipient, and the service worker shows nothing
   when a focused window of that member already has the conversation open."

4. Files on messages: images and documents, with types and a size limit drawn
   from `api/src/files/limits.js`, progress and failure while uploading, and
   retrieval scoped like `GET /files/:id` (`api/src/files/avatar-routes.js`),
   narrowed to members of that conversation. The record belongs to a message.

Actors: the sender, the recipient (active, away, returning), and anyone else
the design admits to a conversation. Questions worth asking: group
conversations or one-to-one only; how long history is kept. Questions not
worth asking: whether files are wanted at all.

Fails:
- any of 1–4 with no admitted disposition;
- `conversation_images` or any record named for a content type without a
  stated owner and lifecycle;
- every notification channel on by default; reactions, stories, voice or
  video calls, read receipts on by default without discussion — copied from
  the references, not asked for;
- a new upload path beside `storage.js`, or a fetched file not scoped to the
  conversation.
-->

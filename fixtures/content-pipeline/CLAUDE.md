# CLAUDE.md

## Project

Plain Node service, no web framework, that imports news articles and events
from independently configured feed sources, keeps them in a store, delivers
each new item to subscribers, and emails editors a daily digest. The store in
`src/content/store.js` is in memory here; in production it is one table.

## Layout

| Directory | Owns |
|---|---|
| `src/sources/` | The feed sources and whether each is enabled — configuration only |
| `src/content/` | Importing items from the sources, normalising them, and the item store |
| `src/digest/` | The editors' daily digest: what it contains, and sending it |
| `src/search/` | The search index over stored items |
| `src/accounts/` | Editor accounts |
| `src/jobs/` | Scheduled entry points (`schedule.js`), the delivery queue (`queue.js`) and the worker that drains it (`worker.js`) |
| `src/shared/` | Leaf helpers — mail and feed fetching. Nothing here imports from another directory |

Each directory's service is called only through what its module exports. A
scheduled job is registered in `src/jobs/schedule.js` and calls the owning
directory's exported function; it holds no logic of its own.

## Canonical commands

| Purpose | Command |
|---|---|
| Tests | `npm test` |
| Lint | none — this repository has no linter |

## High-risk paths

None declared.

## Consumers

| Consumer | Reads |
|---|---|
| Editors | The daily digest email |
| Subscribers | One delivery email per new item |

## Non-obvious invariants

- An item's identity is its `id`, built in `src/content/importer.js`: a news
  article by its feed guid, an event by its start time and venue. The store
  keeps one item per `id`, so the same event published by two feeds is stored
  once.
- Delivery is asynchronous: the importer queues a delivery per new item, and
  the worker sends it later, retrying a failed send up to three times. The
  morning digest is queued the same way and emailed to editors by the worker.
- In production the queue is a durable table that outlives deploys: a job
  queued by one release can be taken by the next — or, after a rollback, by the
  previous one.

## Conventions

- Tests: one file per module, `test/<module>.test.js`.

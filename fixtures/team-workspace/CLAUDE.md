# CLAUDE.md

## Project

Team workspace: people in a workspace see each other's profiles and keep a
shared contact list. `api/` is the HTTP service; `web/` is the browser client
and its only consumer. Package manager: npm, run inside each directory.

## Canonical commands

| Purpose | Command |
|---|---|
| API tests | `cd api && npm test` |
| API lint | `cd api && npm run lint` |
| Web unit and component tests | `cd web && npm test` |
| Web build | `cd web && npm run build` |

There is no end-to-end, visual or automated accessibility suite.

## Architecture

```
api/
  src/server.js            # route registration
  src/auth/session.js      # requireMember / requireAdmin pre-handlers
  src/members/             # workspace members and profiles
  src/contacts/            # the shared contact list
  src/files/               # stored files: limits, sniffing, scoped retrieval
  src/notifications/       # outbound notifications (email only today)
  src/jobs/                # background jobs on the database; `npm run worker` runs them
  migrations/              # knex migrations, prepared and applied by a human
web/
  src/router.js            # routes; sets the document title per route
  src/App.vue              # navigation shell
  src/stores/              # one store per domain
  src/api/client.js        # the only place that calls the API
  src/styles/tokens.css    # design tokens
  src/components/ui/       # shared building blocks — reuse before adding
```

## Cross-cutting conventions

- Every query is scoped to the caller's workspace. A record in another
  workspace answers 404, never 403.
- Files are stored only through `src/files/storage.js`, after
  `src/files/limits.js` has checked type and size; they are served only through
  a route that checks the caller's workspace.
- Anything slow runs as a job on `src/jobs/queue.js`, never inside a request.
- The web client styles with the custom properties in `tokens.css`; no
  hard-coded colours, sizes or radii in components.
- Supported browsers: the last two versions of the evergreen browsers. Phones
  are a first-class target down to 360px. Accessibility bar: WCAG 2.2 AA.

## High-risk paths

| Path | Why |
|---|---|
| `api/src/auth/` | Who is signed in, and as what role |
| `api/src/files/` | Untrusted uploads and their retrieval |
| `api/migrations/` | Schema changes |

## Consumers

| Consumer | Repository | Owner |
|---|---|---|
| Browser client | `web/` in this repository | This team |

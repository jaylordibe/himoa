# CLAUDE.md

## Project

Public content API for the magazine. Decorator-based TypeScript HTTP service;
persistence through a generated ORM client against a relational database.
Package manager: npm.

## Canonical commands

| Purpose | Command |
|---|---|
| Build | `npm run build` |
| Lint | `npm run lint` |
| Unit tests | `npm test` |

## Architecture

```
src/
  main.ts                 # bootstrap; global prefix `api`
  articles/               # public article reads
prisma/schema.prisma      # data model
```

## Cross-cutting conventions

- Public routes live under `/public` and need no authentication.
- Only `PUBLISHED` articles are ever returned by a public route.
- Responses are built from a response shape, never a persistence record.

## Consumers

The consumer checkouts sit beside this repository on disk and are read-only
here.

| Consumer | Repository | Audience | Owner |
|---|---|---|---|
| Magazine web app | `../web` | Public | Web team |
| Magazine mobile app | `../mobile` | Public | Mobile team |

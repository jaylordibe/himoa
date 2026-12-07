# 0001 — The record of delivered events is kept in memory

**Decision.** The relay keeps the ids of events it has accepted in an in-memory
map and loses them on restart.

**Why.** The relay runs as a single instance with no disk it owns, and every
downstream consumer was idempotent when this was decided, so a duplicate after
a restart cost nothing. A store would have been the only stateful part of the
service.

**Revisit when** a downstream consumer is not idempotent.

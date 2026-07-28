# ADR 003: Sync algorithm

- Decision: use an outbox plus last-write-wins reconciliation with per-field versioning.
- Options considered: optimistic UI with no queue, full CRDT, and server-authoritative sync.
- Choice: use outbox plus last-write-wins because it is simple to reason about, easy to explain in an interview, and sufficient for read/save state transitions.
- Cost: it does not solve all merge semantics perfectly, so more complex collaborative features would need a stronger model later.

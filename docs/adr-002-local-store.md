# ADR 002: Local store

- Decision: use an embedded local database with a structured schema for articles and outbox entries.
- Options considered: plain JSON files, in-memory storage, and a full relational database.
- Choice: use an embedded database because it supports transactional writes, indexing, and persistence across app restarts without the complexity of a full sync server client.
- Cost: one more dependency and a small amount of schema maintenance.

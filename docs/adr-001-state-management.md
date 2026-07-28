# ADR 001: State management

- Decision: use a normalized client state store with explicit entities and selectors.
- Options considered: one giant component state tree, Redux Toolkit, and a lightweight reactive store.
- Choice: use a normalized store with typed selectors because it keeps the feed smooth and makes offline sync behavior explicit.
- Cost: slightly more initial scaffolding and a bit of boilerplate for reducers and selectors.

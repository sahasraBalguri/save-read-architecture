# Save & Read client architecture

## 1. Architecture layers
- UI layer: React Native for iOS/Android and React for web, sharing presentation components where feasible. The UI is thin and driven by state selectors rather than embedding persistence concerns.
- State layer: a normalized client state store (Redux Toolkit-style or Zustand-style) with entities for articles, read state, saved state, and sync status. The state layer exposes derived selectors for the feed, offline queue, and cached article content.
- Domain layer: use case-oriented services such as `refreshFeed`, `saveArticle`, `downloadArticle`, and `markArticleRead`. These are platform-agnostic and encode business rules (for example, read state is local-first until sync confirms).
- Data layer: a repository abstraction over local persistence and remote APIs. Local persistence is the source of truth for the current device; remote sync is a background reconciliation step.
- Networking layer: HTTP/2 for feed refresh and sync, resumable downloads, and a lightweight websocket or SSE stream for near-real-time feed updates. The app also uses a background sync job when connectivity returns.

## 2. Offline and sync strategy
- Every mutation writes first to a local store and appends an outbox entry. This guarantees the user can continue working offline without waiting for the network.
- The local store is the authoritative source for the active device while the device is offline. Once connectivity returns, the app drains the outbox in order.
- Reconciliation uses a simple conflict policy: if the same article changed on another device, the client prefers the most recently observed mutation from the server or the local device depending on the operation. For read/unread and save/unsave, the app keeps a per-field last-write-wins value with timestamps and a version number.
- The app uses a content-addressed cache for article bodies and images so downloads survive app restarts and are shared across devices and articles.
- For large offline libraries, the client stores only the article payload and metadata needed to render the list; full media is fetched lazily on demand.

## 3. Cross-platform code sharing strategy
- Shared: domain logic, sync engine, persistence schema, and most UI state selectors. These pieces are the highest value to reuse and should be written once.
- Native-specific: platform UI primitives, media rendering, background download handling, and push notification integration. The app should keep those platform adapters thin.
- Web-specific: service worker caching and PWA install experience. The browser runtime is different enough that the offline shell is best handled with a small web adapter layer.

## 4. Live feed updates
- The client opens a long-lived connection for feed updates and also performs periodic polling as a fallback.
- The feed is virtualized and uses cursor-based pagination. Only the visible window is rendered, and the list reuses item components to stay smooth on long feeds.
- New items are appended to a local feed index and the app marks them as stale until the user refreshes or the network confirms the latest cursor.

## 5. Assumptions
- The backend exposes a stable article ID and per-article version field.
- The sync endpoint accepts batched operations and returns a server version per article.
- The product prioritizes correctness over perfect real-time ordering for mutations.

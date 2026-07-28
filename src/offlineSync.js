class OfflineSyncStore {
  constructor({ now = () => new Date().toISOString() } = {}) {
    this.now = now;
    this.localState = new Map();
    this.outbox = [];
    this.serverState = new Map();
  }

  upsertArticle(article) {
    this.localState.set(article.id, { ...article });
  }

  markRead(articleId, read) {
    const current = this.localState.get(articleId) || { id: articleId, read: false, saved: false };
    const next = { ...current, read, updatedAt: this.now() };
    this.localState.set(articleId, next);
    this.outbox.push({
      id: `${articleId}:${this.now()}`,
      articleId,
      type: 'mark_read',
      read,
      createdAt: this.now(),
      status: 'pending'
    });
    return next;
  }

  getPendingOps() {
    return this.outbox.filter((op) => op.status === 'pending');
  }

  reconcileWithServer(serverSnapshot) {
    const merged = new Map(this.serverState);
    const pending = this.getPendingOps();

    for (const op of pending) {
      const serverArticle = serverSnapshot.get(op.articleId) || { id: op.articleId, read: false, saved: false };
      const localArticle = this.localState.get(op.articleId) || { id: op.articleId, read: false, saved: false };
      const base = serverArticle;

      if (op.type === 'mark_read') {
        const nextRead = localArticle.read;
        const remoteRead = base.read;
        const shouldUseLocal = remoteRead !== nextRead && (op.createdAt <= (base.updatedAt || '1970-01-01T00:00:00.000Z'));
        const resolved = shouldUseLocal ? localArticle : base;
        merged.set(op.articleId, { ...resolved, read: nextRead, updatedAt: this.now() });
      }
    }

    this.serverState = merged;
    this.outbox = this.outbox.map((op) => (op.status === 'pending' ? { ...op, status: 'applied' } : op));
    return Array.from(merged.values());
  }
}

module.exports = { OfflineSyncStore };

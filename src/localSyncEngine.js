class LocalSyncEngine {
  constructor() {
    this.localState = new Map();
    this.serverState = new Map();
    this.outbox = [];
  }

  /**
   * Adds or replaces an article in local storage.
   */
  upsertArticle(article) {
    if (!article?.id) {
      throw new Error('Article must have an id');
    }

    this.localState.set(article.id, { ...article });
  }

  /**
   * Returns one article from local storage.
   */
  getArticle(articleId) {
    return this.localState.get(articleId);
  }

  /**
   * Returns a copy of all outbox operations.
   */
  getOutbox() {
    return this.outbox.map((operation) => ({ ...operation }));
  }

  /**
   * Returns operations waiting to be synchronized.
   */
  getPendingOps() {
    return this.outbox
      .filter((operation) => operation.status === 'pending')
      .map((operation) => ({ ...operation }));
  }

  /**
   * Offline-first operation:
   * 1. Update the local article immediately.
   * 2. Add a durable operation to the outbox.
   */
  markRead(articleId, read) {
    const article = this.localState.get(articleId);

    if (!article) {
      throw new Error(`Article ${articleId} was not found`);
    }

    if (typeof read !== 'boolean') {
      throw new TypeError('read must be a boolean');
    }

    const now = new Date().toISOString();

    const updatedArticle = {
      ...article,
      read,
      updatedAt: now,
    };

    this.localState.set(articleId, updatedArticle);

    this.outbox.push({
      id: `${articleId}-${Date.now()}-${this.outbox.length}`,
      type: 'MARK_READ',
      articleId,
      payload: {
        read,
      },
      baseVersion: article.version,
      createdAt: now,
      status: 'pending',
    });

    return { ...updatedArticle };
  }

  /**
   * Reconciles pending local operations with the latest server snapshot.
   *
   * When versions match:
   * - Apply the local operation.
   * - Increment the article version.
   * - Mark the operation as applied.
   *
   * When versions differ:
   * - Use the latest server article for this demonstration.
   * - Mark the operation as conflict.
   */
  reconcileWithServer(serverSnapshot) {
    if (!(serverSnapshot instanceof Map)) {
      throw new TypeError('serverSnapshot must be a Map');
    }

    this.serverState = new Map(
      [...serverSnapshot.entries()].map(([id, article]) => [
        id,
        { ...article },
      ]),
    );

    const pendingOperations = this.outbox.filter(
      (operation) => operation.status === 'pending',
    );

    for (const operation of pendingOperations) {
      const serverArticle = this.serverState.get(operation.articleId);

      if (!serverArticle) {
        continue;
      }

      const hasVersionConflict =
        operation.baseVersion !== serverArticle.version;

      if (hasVersionConflict) {
        this.localState.set(operation.articleId, {
          ...serverArticle,
        });

        this.updateOperationStatus(operation.id, 'conflict');
        continue;
      }

      const reconciledArticle = {
        ...serverArticle,
        ...operation.payload,
        version: serverArticle.version + 1,
        updatedAt: new Date().toISOString(),
      };

      this.serverState.set(operation.articleId, reconciledArticle);
      this.localState.set(operation.articleId, reconciledArticle);

      this.updateOperationStatus(operation.id, 'applied');
    }

    return new Map(
      [...this.serverState.entries()].map(([id, article]) => [
        id,
        { ...article },
      ]),
    );
  }

  /**
   * Updates the status of one outbox operation.
   */
  updateOperationStatus(operationId, status) {
    const operation = this.outbox.find(
      (item) => item.id === operationId,
    );

    if (operation) {
      operation.status = status;
    }
  }
}

module.exports = { LocalSyncEngine };
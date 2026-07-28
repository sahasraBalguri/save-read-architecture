const test = require('node:test');
const assert = require('node:assert/strict');
const { OfflineSyncStore } = require('../src/offlineSync');

test('offline mark-read queues and reconciles with conflict resolution', () => {
  const store = new OfflineSyncStore({ now: () => '2026-07-28T00:00:00.000Z' });
  store.upsertArticle({ id: 'a1', title: 'Hello', read: false, saved: false, updatedAt: '2026-07-27T00:00:00.000Z' });
  store.markRead('a1', true);

  assert.equal(store.getPendingOps().length, 1);

  const serverSnapshot = new Map([
    ['a1', { id: 'a1', title: 'Hello', read: false, saved: false, updatedAt: '2026-07-28T00:00:00.000Z' }]
  ]);

  const merged = store.reconcileWithServer(serverSnapshot);
  const article = merged.find((item) => item.id === 'a1');
  assert.equal(article.read, true);
  assert.equal(store.getPendingOps().length, 0);
});

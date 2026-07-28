const test = require('node:test');
const assert = require('node:assert/strict');
const { LocalSyncEngine } = require('../src/localSyncEngine');

const createArticle = (overrides = {}) => ({
  id: 'a1',
  title: 'Offline-first architecture',
  read: false,
  saved: false,
  version: 1,
  updatedAt: '2026-07-28T00:00:00.000Z',
  ...overrides,
});

test('marks an article as read locally and queues an outbox operation', () => {
  const engine = new LocalSyncEngine();

  engine.upsertArticle(createArticle());

  const updatedArticle = engine.markRead('a1', true);

  assert.equal(updatedArticle.read, true);
  assert.equal(engine.getArticle('a1').read, true);

  const pendingOperations = engine.getPendingOps();

  assert.equal(pendingOperations.length, 1);
  assert.equal(pendingOperations[0].type, 'MARK_READ');
  assert.equal(pendingOperations[0].articleId, 'a1');
  assert.equal(pendingOperations[0].payload.read, true);
  assert.equal(pendingOperations[0].baseVersion, 1);
  assert.equal(pendingOperations[0].status, 'pending');
});

test('applies an offline read operation when server versions match', () => {
  const engine = new LocalSyncEngine();

  engine.upsertArticle(createArticle());
  engine.markRead('a1', true);

  const serverSnapshot = new Map([
    ['a1', createArticle()],
  ]);

  const reconciledServerState =
    engine.reconcileWithServer(serverSnapshot);

  const localArticle = engine.getArticle('a1');
  const serverArticle = reconciledServerState.get('a1');
  const outboxOperation = engine.getOutbox()[0];

  assert.equal(localArticle.read, true);
  assert.equal(localArticle.version, 2);

  assert.equal(serverArticle.read, true);
  assert.equal(serverArticle.version, 2);

  assert.equal(outboxOperation.status, 'applied');
  assert.equal(engine.getPendingOps().length, 0);
});

test('uses the server article when the server version changed', () => {
  const engine = new LocalSyncEngine();

  engine.upsertArticle(createArticle());
  engine.markRead('a1', true);

  const serverSnapshot = new Map([
    [
      'a1',
      createArticle({
        read: false,
        saved: true,
        version: 2,
        updatedAt: '2026-07-28T01:00:00.000Z',
      }),
    ],
  ]);

  engine.reconcileWithServer(serverSnapshot);

  const localArticle = engine.getArticle('a1');
  const outboxOperation = engine.getOutbox()[0];

  assert.equal(localArticle.read, false);
  assert.equal(localArticle.saved, true);
  assert.equal(localArticle.version, 2);
  assert.equal(outboxOperation.status, 'conflict');
});

test('throws an error when the article does not exist', () => {
  const engine = new LocalSyncEngine();

  assert.throws(
    () => engine.markRead('missing-article', true),
    /Article missing-article was not found/,
  );
});

test('throws an error when read is not a boolean', () => {
  const engine = new LocalSyncEngine();

  engine.upsertArticle(createArticle());

  assert.throws(
    () => engine.markRead('a1', 'true'),
    /read must be a boolean/,
  );
});
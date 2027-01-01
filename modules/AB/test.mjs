import assert from "node:assert/strict";
import test from "node:test";
import { createInbox, createFeed } from "./notifications.mjs";

function memory() {
  const values = new Map();
  return {
    writes: 0,
    bytes: 0,
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      this.writes++;
      this.bytes += Buffer.byteLength(String(value));
      values.set(key, String(value));
    },
    removeItem(key) {
      values.delete(key);
    },
  };
}

const notice = (at, topic = "wiki") => ({
  id: "item-" + at, title: "문서 수정 " + at, topic, at,
});

test("subscriptions and mute persist, without deleting earlier notices", () => {
  const storage = memory();
  const open = () => createInbox("alice", storage);
  let box = open();
  box.ingest([notice(1)]);
  assert.deepEqual(box.list(), []);
  box.subscribe("wiki");
  box = open();
  box.ingest([notice(2), notice(3, "mail")]);
  box.mute(true);
  box = open();
  box.ingest([notice(4)]);
  box.mute(false);
  box.ingest([notice(5)]);
  box.unsubscribe("wiki");
  box = open();
  box.ingest([notice(6)]);
  assert.deepEqual(box.list().map(x => x.at), [5, 2]);
  assert.equal(box.unread(), 2);
});

test("duplicate deliveries preserve read state and newest-first order", () => {
  const storage = memory();
  const box = createInbox("alice", storage);
  box.subscribe("wiki");
  box.ingest([notice(2), notice(1), notice(2), notice(3)]);
  assert.equal(box.unread(), 3);
  box.markRead("item-2");
  const next = createInbox("alice", storage);
  next.ingest([notice(2)]);
  assert.equal(next.unread(), 2);
  assert.deepEqual(next.list().map(x => [x.at, x.read]), [
    [3, false], [2, true], [1, false],
  ]);
  next.readAll();
  assert.equal(createInbox("alice", storage).unread(), 0);
});

test("two users sharing one browser have separate subscriptions and read flags", () => {
  const storage = memory();
  const a = createInbox("alice", storage);
  a.subscribe("wiki");
  a.ingest([notice(1)]);
  const b = createInbox("bob", storage);
  b.ingest([notice(2)]);
  assert.deepEqual(b.list(), []);
  b.subscribe("wiki");
  b.ingest([notice(1)]);
  b.readAll();
  assert.equal(createInbox("alice", storage).unread(), 1);
});

test("batch writes once, replay writes nothing", t => {
  const run = batch => {
    const storage = memory();
    const box = createInbox("alice", storage);
    box.subscribe("wiki");
    storage.writes = storage.bytes = 0;
    const items = Array.from({ length: 20 }, (_, i) => notice(i + 1));
    if (batch) box.ingest(items);
    else for (const item of items) box.ingest([item]);
    const { writes, bytes } = storage;
    box.ingest(items);
    assert.equal(storage.writes, writes);
    return { writes, bytes, rows: box.list() };
  };
  const single = run(false), batch = run(true);
  assert.equal(single.rows.length, 20);
  assert.deepEqual(batch.rows, single.rows);
  assert.equal(batch.writes, 1);
  assert.ok(batch.bytes < single.bytes);
  t.diagnostic("Storage writes/bytes: " + single.writes + "/" + single.bytes +
    " -> " + batch.writes + "/" + batch.bytes);
});

test("concurrent refreshes share one request and subsequent fetch uses the cursor", async t => {
  const box = createInbox("alice", memory());
  box.subscribe("wiki");
  const cursors = [];
  const first = { events: [notice(1)], cursor: "after-1" };
  const feed = createFeed(box, async cursor => {
    cursors.push(cursor);
    return cursor ? { events: [notice(2)], cursor: "after-2" } : first;
  });
  await Promise.all(Array.from({ length: 20 }, () => feed.refresh()));
  assert.deepEqual(cursors, [undefined]);
  const bytes = Buffer.byteLength(JSON.stringify(first));
  t.diagnostic("Mock JSON response bytes for 20 callers, independent vs shared: " +
    20 * bytes + " -> " + bytes);
  await feed.refresh();
  assert.deepEqual(cursors, [undefined, "after-1"]);
  assert.equal(box.unread(), 2);
  box.mute(true);
  await feed.refresh();
  box.mute(false);
  feed.stop();
  await feed.refresh();
  assert.equal(cursors.length, 2);
});

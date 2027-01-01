import { test } from "node:test";
import assert from "node:assert/strict";
import { createFeed } from "./notifications.mjs";

test("failed fetch, invalid response and failed storage preserve the last successful cursor", async () => {
  const cursors = [];
  const saved = [];
  const feed = createFeed({
    muted: () => false,
    ingest(events) {
      if (cursors.length === 4) throw Error("quota");
      saved.push(...events);
      return true;
    },
  }, async cursor => {
    cursors.push(cursor);
    switch (cursors.length) {
      case 1: return { events: ["first"], cursor: "A" };
      case 2: throw Error("offline");
      case 3: return { events: null, cursor: "B" };
      case 4:
      case 5: return { events: ["second"], cursor: "B" };
      default: return { events: [], cursor: "C" };
    }
  });

  await feed.refresh();
  await assert.rejects(feed.refresh(), /offline/);
  await assert.rejects(feed.refresh(), TypeError);
  await assert.rejects(feed.refresh(), /quota/);
  await feed.refresh();
  await feed.refresh();
  assert.deepEqual(cursors, [undefined, "A", "A", "A", "A", "B"]);
  assert.deepEqual(saved, ["first", "second"]);
});

test("logout aborts an active read and ignores a late response from a non-cancellable provider", async () => {
  const started = Promise.withResolvers();
  const response = Promise.withResolvers();
  let calls = 0;
  const feed = createFeed({
    muted: () => false,
    ingest: () => assert.fail("late response persisted after logout"),
  }, (_, signal) => {
    calls++;
    started.resolve(signal);
    return response.promise;
  });

  const pending = feed.refresh();
  const signal = await started.promise;
  assert.equal(signal.aborted, false);
  feed.stop();
  assert.equal(signal.aborted, true);
  response.resolve({ events: ["private"], cursor: "A" });
  assert.equal(await pending, false);
  assert.equal(await feed.refresh(), false);
  assert.equal(calls, 1);
});

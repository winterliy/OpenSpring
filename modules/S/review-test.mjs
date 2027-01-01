import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { streamingEnabled } from "../../limits.ts";
import { readState, toggle, rank, mediaURL } from "./model.ts";

test("invalid storage recovers and saved preferences stay bounded", () => {
  const initial = { subscriptions: [], playlist: [], likes: [], schedules: {} };
  for (const raw of [null, "!", "null", "[]", "true"]) {
    assert.deepEqual(readState(raw), initial);
  }
  const loaded = readState(JSON.stringify({
    subscriptions: ["봄", "봄", null, "   ", false],
    likes: "invalid",
    playlist: Array.from({ length: 600 }, (_, i) => String(i)),
    schedules: { a: "2028-01-01T10:00", b: "invalid", "a/b": "2028-01-01T10:00" },
  }));
  assert.deepEqual(loaded.subscriptions, ["봄"]);
  assert.deepEqual(loaded.likes, []);
  assert.equal(loaded.playlist.length, 500);
  assert.deepEqual(loaded.schedules, { a: "2028-01-01T10:00" });
  assert.deepEqual(readState(JSON.stringify(loaded)), loaded);
});

test("subscriptions, playlist and likes toggle independently without mutation", () => {
  const state = readState(null);
  for (const field of ["subscriptions", "playlist", "likes"]) {
    const next = toggle(state, field, "x");
    assert.deepEqual(state[field], []);
    assert.deepEqual(next[field], ["x"]);
    assert.deepEqual(toggle(next, field, "x"), state);
    assert.deepEqual(next[field], ["x"]);
  }
});

test("ranking removes duplicates, keeps first copy and preserves ties", () => {
  const rows = ["other", "liked", "sub", "other", "sub", "liked"]
    .map((author, i) => Object.freeze({ id: String(i), author }));
  rows.push({ id: "0", author: "sub" });
  Object.freeze(rows);
  const state = readState('{"subscriptions":["sub"],"likes":["5"]}');
  assert.deepEqual(rank(rows, state).map(r => r.id), ["2", "4", "1", "5", "0", "3"]);
  assert.deepEqual(rank(rows, readState(null)), rows.slice(0, 6));
});

test("rejects credentials, non-HTTPS and obvious streaming manifests", () => {
  for (const raw of [
    "", "x", "http://example.org/v.mp4", "data:text/plain,hello",
    "https://me:pw@example.org/v.mp4", "https://example.org/m.M3U8?t=2",
    "https://example.org/m%2em3u8#start", "https://example.org/m.mpd",
  ]) assert.equal(mediaURL(raw), "", raw);
  const file = "https://example.org/clip.webm?t=123";
  assert.equal(mediaURL(file), file);
});

test("live stays disabled and checked-in SQL restricts signaling and live resources", () => {
  assert.equal(streamingEnabled, false);
  const sql = readFileSync(new URL(
    "../../supabase/migrations/20270101134623_pause_checkout_and_streaming.sql", import.meta.url
  ), "utf8").replace(/\s+/g, " ");
  for (const op of ["insert", "update"]) {
    assert.match(sql, new RegExp("portal_entries as restrictive for " + op +
      " [^;]*with check \\(kind not in \\('live'[^;]*or resource=''\\)"));
  }
  assert.match(sql, /portal_letters as restrictive for insert [^;]*channel<>'signal'/);
});

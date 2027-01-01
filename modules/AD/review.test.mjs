import assert from "node:assert/strict";
import { test } from "node:test";
import { snapshot, restore, reconcile, report } from "./recovery.mjs";

function fixture() {
  return {
    wiki_current: [
      { title: "봄", source: "첫 줄\n둘째 줄 🌱", revision: 2 },
      { title: "여름", source: "내용", revision: 1 },
    ],
  };
}

test("each restore is isolated from the source and other restores", () => {
  const original = fixture();
  const archive = snapshot(original);
  assert.equal(typeof archive, "string");
  const first = restore(archive);
  const second = restore(archive);
  assert.deepEqual(first, original);
  first.wiki_current[0].source = "편집";
  first.wiki_current.pop();
  assert.deepEqual(original, fixture());
  assert.deepEqual(second, original);
  assert.deepEqual(restore(archive), original);
  const result = reconcile(original, second);
  assert.equal(result.ok, true);
  assert.ok(result.counts);
});

test("invalid and truncated archives are rejected", () => {
  const archive = snapshot(fixture());
  for (const broken of [
    "",
    "null",
    "[]",
    "{}",
    archive.trimEnd().slice(0, -1),
  ]) {
    assert.throws(() => restore(broken));
  }
});

test("missing and extra rows both fail reconciliation", () => {
  const fewer = fixture();
  fewer.wiki_current.pop();
  assert.equal(reconcile(fixture(), fewer).ok, false);
  assert.equal(reconcile(fewer, fixture()).ok, false);
});

test("equal row counts cannot hide duplicated or altered content", () => {
  const duplicate = fixture();
  duplicate.wiki_current[1] = { ...duplicate.wiki_current[0] };
  assert.equal(reconcile(fixture(), duplicate).ok, false);
  const changed = fixture();
  changed.wiki_current[1].source = "변경";
  assert.equal(reconcile(fixture(), changed).ok, false);
});

test("alerts omit private data, unknown keys and raw error details", () => {
  const marker = "private-canary";
  const event = {
    type: "restore_failed",
    title: marker,
    source: marker,
    message: marker + "\nforged-log-line",
    authorization: "Bearer " + marker,
    email: marker + "@example.invalid",
    error: { stack: marker, cause: new Error(marker) },
    untrustedKey: { rows: [marker] },
  };
  const log = report(event);
  assert.ok(log && typeof log === "object");
  const json = JSON.stringify(log);
  assert.doesNotMatch(json, /private-canary|forged-log-line|untrustedKey/);
  assert.deepEqual(JSON.parse(json), log);
});

test("a valid compressed payload from a different snapshot fails verification", () => {
  const archive = JSON.parse(snapshot(fixture()));
  archive.payload = JSON.parse(snapshot({ wiki_current: [] })).payload;
  assert.throws(() => restore(JSON.stringify(archive)));
});

test("missing tables are distinguished from empty tables", () => {
  const result = reconcile({ wiki_current: [] }, {});
  assert.equal(result.ok, false);
  assert.deepEqual(result.counts.wiki_current, { expected: 0, actual: null });
});

test("unrecognized events trigger a generic alert without retaining input", () => {
  const log = report({ type: "private-canary" });
  assert.equal(log.type, "unknown");
  assert.equal(log.alert, true);
  assert.equal(report({ type: "restore_ok" }).alert, false);
});

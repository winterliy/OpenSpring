import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { drill } from "./drill.mjs";
import { snapshot, restore, fromExport } from "./recovery.mjs";

const fixture = {
  wiki_current: [{ title: "봄", source: "a\u0000b", revision: 1 }],
  wiki_archive: [],
};
test("isolated SQLite round trip preserves empty tables and row contents", () => {
  const result = drill(fixture);
  assert.equal(result.ok, true);
  assert.deepEqual(result.counts.wiki_archive, { expected: 0, actual: 0 });
  assert.equal(drill(fixture, snapshot({ wiki_archive: [] })).ok, false);
});
test("checksum mismatch fails closed", () => {
  const envelope = JSON.parse(snapshot(fixture));
  envelope.sha256 = "0".repeat(64);
  assert.throws(() => restore(JSON.stringify(envelope)));
});
test("workspace export accepts metadata and rejects unknown or repeated keys", () => {
  const items = [
    ["draft:a", "본문"],
    ["os:meta:test", '{"more":"[]"}'],
  ];
  const adapt = (items) => fromExport({ format: "os-v1", items });
  assert.equal(drill(adapt(items)).counts.workspace.actual, 2);
  for (const bad of [
    [...items, items[0]],
    [["token", "x"]],
    [["os:meta:a", '{"more":"{}"}']],
  ])
    assert.throws(() => adapt(bad));
});
test("invalid export triggers only a sanitized local alert", () => {
  const cli = fileURLToPath(new URL("drill.mjs", import.meta.url));
  const run = (input) =>
    spawnSync(
      process.execPath,
      ["--disable-warning=ExperimentalWarning", cli],
      { input, encoding: "utf8" },
    );
  const bad = run('{"secret":"private-canary"');
  assert.equal(bad.status, 1);
  assert.equal(JSON.parse(bad.stderr).alert, true);
  assert.doesNotMatch(bad.stdout + bad.stderr, /private-canary/);
  const ok = run(JSON.stringify(fixture));
  assert.equal(ok.status, 0);
  assert.equal(JSON.parse(ok.stdout).alert, false);
  assert.doesNotMatch(ok.stdout, /wiki_current|봄/);
});

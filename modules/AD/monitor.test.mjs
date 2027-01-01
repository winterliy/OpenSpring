import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import test from "node:test";
import { join } from "node:path";

test("monitor preserves the last verified timestamp across events", () => {
  const events = [
    { type: "check", backupAt: Date.now() },
    { type: "restore_failed", secret: "private-canary" },
    { type: "restore_failed" },
    { type: "restore_ok" },
    { type: "check" },
    { type: "check", backupAt: 0 },
  ];
  const run = spawnSync(process.execPath, [join(import.meta.dirname,"monitor.mjs")], {
    input: events.map(e => JSON.stringify(e)).join("\n"),
    encoding: "utf8",
  });
  assert.equal(run.status, 0);
  assert.doesNotMatch(run.stdout + run.stderr, /private-canary/);
  assert.deepEqual(run.stdout.trim().split("\n").map(line => JSON.parse(line).type),
    ["restore_failed", "restore_recovered", "backup_stale"]);
});

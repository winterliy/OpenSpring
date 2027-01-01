import { test } from "node:test";
import assert from "node:assert/strict";
import { createMonitor } from "./alerts.mjs";

const kinds = (records) => records.map(({ type, alert }) => [type, alert]);

test("restore failures emit once per transition, recover and re-arm", () => {
  const monitor = createMonitor();
  assert.deepEqual(monitor({ type: "restore_ok" }, 0), []);
  assert.deepEqual(kinds(monitor({ type: "restore_failed" }, 1)), [
    ["restore_failed", true],
  ]);
  assert.deepEqual(monitor({ type: "restore_failed" }, 2), []);
  assert.deepEqual(kinds(monitor({ type: "mismatch" }, 3)), [
    ["mismatch", true],
  ]);
  assert.deepEqual(kinds(monitor({ type: "restore_ok" }, 4)), [
    ["restore_recovered", false],
  ]);
  assert.deepEqual(monitor({ type: "restore_ok" }, 5), []);
  assert.deepEqual(kinds(monitor({ type: "mismatch" }, 6)), [
    ["mismatch", true],
  ]);
});

test("freshness and restore alarms recover independently", () => {
  const monitor = createMonitor({ maxAgeMs: 10 });
  const check = { type: "check" };
  assert.deepEqual(monitor({ type: "restore_ok", backupAt: 0 }, 9), []);
  assert.deepEqual(kinds(monitor(check, 10)), [["backup_stale", true]]);
  assert.deepEqual(monitor(check, 11), []);
  assert.deepEqual(
    kinds(monitor({ type: "restore_failed", backupAt: 12 }, 12)),
    [["restore_failed", true]],
  );
  assert.deepEqual(kinds(monitor({ type: "restore_ok" }, 13)), [
    ["restore_recovered", false],
  ]);
  assert.deepEqual(kinds(monitor({ ...check, backupAt: 14 }, 14)), [
    ["backup_fresh", false],
  ]);
  assert.deepEqual(monitor(check, 15), []);
});

test("missing or future backup dates fail closed; untrusted labels are not logged", () => {
  const monitor = createMonitor();
  assert.deepEqual(kinds(monitor({ type: "check" }, 1)), [
    ["backup_stale", true],
  ]);
  assert.deepEqual(monitor({ type: "check", backupAt: 5 }, 2), []);
  assert.deepEqual(
    monitor({ type: "private-key", email: "private-email" }, 3),
    [{ type: "unknown", alert: true, time: new Date(3).toISOString() }],
  );
  assert.throws(() => monitor(null, 2), RangeError);
  assert.throws(() => createMonitor({ maxAgeMs: 0 }), RangeError);
});

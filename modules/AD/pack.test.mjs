import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const input = JSON.stringify({
  format: "os-v1",
  items: [["draft:private-title", "봄 private-content"]],
});

function destination(t) {
  const dir = mkdtempSync(join(import.meta.dirname, ".pack-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, "private-path.json");
}

function run(command, file, source = input) {
  const child = spawnSync(
    process.execPath,
    ["--disable-warning=ExperimentalWarning", join(import.meta.dirname, command), file],
    { input: source, encoding: "utf8", timeout: 10000 },
  );
  assert.ifError(child.error);
  assert.equal(child.signal, null);
  assert.doesNotMatch(child.stdout + child.stderr, /private-(title|path|content)|\.pack-test-|["']payload["']/);
  if (command === "pack.mjs") {
    const result = JSON.parse(child.status === 0 ? child.stdout : child.stderr);
    assert.equal(result.alert, child.status !== 0);
    assert.equal(result.type, child.status === 0 ? "backup_saved" : "backup_failed");
  }
  return child;
}

test("pack creates an owner-only archive compatible with the isolated drill", (t) => {
  const file = destination(t);
  assert.equal(run("pack.mjs", file).status, 0);
  if (process.platform !== "win32")
    assert.equal(statSync(file).mode & 0o777, 0o600);
  const drill = run("drill.mjs", file);
  assert.equal(drill.status, 0);
  assert.equal(JSON.parse(drill.stdout).type, "restore_ok");
  const mismatch = run("drill.mjs", file, input.replace("봄", "여름"));
  assert.equal(mismatch.status, 2);
});

test("pack leaves an existing destination untouched", (t) => {
  const file = destination(t);
  writeFileSync(file, "keep");
  assert.notEqual(run("pack.mjs", file).status, 0);
  assert.equal(readFileSync(file, "utf8"), "keep");
});

test("invalid input leaves no partial archive or raw error in logs", (t) => {
  const file = destination(t);
  assert.notEqual(run("pack.mjs", file, '{"private-content":').status, 0);
  assert.equal(existsSync(file), false);
});

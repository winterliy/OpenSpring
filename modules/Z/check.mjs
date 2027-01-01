import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { studioTest } from "../../scripts/studio-test.mjs";
import { runnerTest } from "../../scripts/runner-test.mjs";
import { test } from "node:test";

const source = (file) => readFileSync(new URL("../../" + file, import.meta.url), "utf8");
const labels = Array.from({ length: 42 }, (_, i) => "항목" + i);

test("picker checks each item without reading labels on success", async () => {
  let reads = 0, clicks = 0, bytes = 0;
  const measure = (value) => {
    reads++;
    bytes += Buffer.byteLength(JSON.stringify(value));
    return value;
  };
  const stop = new Error("end picker probe");
  const choices = {
    count: () => measure(labels.length),
    nth: (i) => ({
      click: () => clicks++,
      textContent: () => measure(labels[i]),
    }),
  };
  const page = {
    viewportSize: () => null,
    on() {}, off() {}, evaluate() {}, waitForSelector() {},
    locator: (s) => {
      if (s === ".picker fieldset") return { count: () => 1 };
      if (s === ".picker>div:first-child button") return choices;
      throw stop;
    },
  };
  await assert.rejects(studioTest(page), (e) => e === stop);
  assert.equal(clicks, labels.length);
  console.log({ reads, bytes, clicks });
  assert.equal(reads, 1);
  assert.equal(bytes, 2);
});

test("QA scripts keep local dependencies and documented entry points", () => {
  assert.equal(typeof runnerTest, "function");
  for (const name of ["studio", "runner"]) {
    const code = source("scripts/" + name + "-test.mjs");
    assert.doesNotMatch(code, /(?:github\.com|githubusercontent\.com|github\.io|\bfetch\s*\()/i);
    assert.match(source("test.mjs"), new RegExp("await " + name + "Test\\(page\\)"));
  }
});

test("studio failures remove the listener and restore viewport", async () => {
  const initial = { width: 1280, height: 720 };
  let size = initial, handler;
  const page = {
    viewportSize: () => size,
    setViewportSize: (s) => { size = s; },
    on: (_, fn) => { handler = fn; },
    off: (_, fn) => { assert.equal(fn, handler); handler = null; },
    evaluate() {
      size = { width: 360, height: 820 };
      throw new Error("fixture failure");
    },
  };
  await assert.rejects(studioTest(page), /fixture failure/);
  assert.equal(handler, null);
  assert.deepEqual(size, initial);
});

test("runner reads the completed output once, including SQL tables", async () => {
  const calls = [];
  const stop = new Error("end runner probe");
  const output = {
    innerText: () => { calls.push("read"); return "6500"; },
    waitFor: () => { calls.push("wait"); },
  };
  const root = {
    getByRole: () => ({ click() {} }),
    locator: (selector) => {
      if (selector === "textarea") throw stop;
      assert.match(selector, /^\.execution:has\(pre\)/);
      return output;
    },
  };
  const page = {
    evaluate() {}, waitForSelector() {},
    locator: () => ({ first: () => root, last: () => root }),
  };
  await assert.rejects(runnerTest(page), (e) => e === stop);
  assert.deepEqual(calls, ["read"]);
});

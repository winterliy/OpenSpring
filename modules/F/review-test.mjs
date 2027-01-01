// Node 24. No browser, network, external service or user script is invoked.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const read = (file) => readFileSync(new URL("../../" + file, import.meta.url), "utf8");
const runner = read("runner.ts");
const preview = read("playground.ts");
const compiler = read("compiler.worker.ts");

test("codebox runtime has no GitHub endpoint", () => {
  for (const file of ["runner.ts", "playground.ts", "compiler.worker.ts", "sql.worker.ts", "js.worker.ts"]) {
    assert.doesNotMatch(read(file), /(?:github(?:usercontent)?\.(?:com|io)|cdn\.jsdelivr\.net\/gh\/)/i, file);
  }
});

test("preview permits only sandboxed scripts, blocks remote resources and form posts", () => {
  assert.match(preview, /sandbox\.add\(["']allow-scripts["']\)/);
  assert.doesNotMatch(preview, /allow-(?:same-origin|forms|popups|top-navigation|downloads)/);
  for (const rule of ["default-src 'none'", "base-uri 'none'", "form-action 'none'"]) {
    assert.ok(preview.includes(rule), rule);
  }
  assert.match(preview, /referrerPolicy\s*=\s*"no-referrer"/);
  assert.match(preview, /confirm\(/);
});

test("worker lifecycle has explicit cancellation, timeout and result cleanup", () => {
  assert.match(runner, /\.terminate\(\)/);
  assert.match(runner, /clearTimeout\(/);
  assert.match(runner, /setTimeout\(/);
  assert.match(runner, /실행 시간 초과/);
  assert.match(runner, /실행 중지/);
  assert.match(runner, /confirm\(/);
  const js = read("js.worker.ts");
  for (const guard of ["setMemoryLimit", "setInterruptHandler", "setMaxStackSize"]) {
    assert.ok(js.includes(guard), guard);
  }
});

async function simulate(response) {
  const calls = [], results = [];
  const self = { postMessage: result => results.push(result) };
  const fetch = async (url, init) => {
    calls.push({url, init});
    return response;
  };
  const script = stripTypeScriptTypes(compiler).replace(/export\s*\{\s*\};?/, "");
  runInNewContext(script, { self, fetch, AbortSignal });
  await self.onmessage({
    data: { compiler: "gcc-13.2.0", source: "int main(){}", stdin: "test", expected: "private", rows: ["private"] },
  });
  assert.equal(calls.length, 1);
  assert.equal(results.length, 1);
  const [{url, init}] = calls;
  assert.equal(url, "https://wandbox.org/api/compile.json");
  assert.equal(init.method, "POST");
  assert.equal(init.credentials, "omit");
  assert.equal(init.redirect, "error");
  assert.equal(init.referrerPolicy, "no-referrer");
  assert.ok(init.signal instanceof AbortSignal);
  const body = JSON.parse(init.body);
  assert.equal(body.save, false);
  assert.equal(body.code, "int main(){}");
  assert.equal(body.stdin, "test");
  assert.doesNotMatch(init.body, /private/);
  return results[0];
}

test("one compiler request, no credentials, expected answers or row data", async () => {
  const result = await simulate({ ok: true, json: async () => ({ status: 0, program_message: "hello" }) });
  assert.equal(result.text, "hello");
});

test("compiler failure is reported without automatic retry", async () => {
  const result = await simulate({ ok: false, status: 503 });
  assert.ok(result.error);
});

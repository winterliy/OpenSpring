import { stripTypeScriptTypes } from "node:module";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
const require = createRequire(import.meta.url);
const init = require("sql.js");
const wasm = require.resolve("sql.js/dist/sql-wasm.wasm");
const src = stripTypeScriptTypes(readFileSync("sql.worker.ts", "utf8")).replace(
  /^import .*$/gm,
  "",
);
let result;
const self = {
  postMessage: (value) => {
    result = value;
  },
};
runInNewContext(src, { init, wasm, self, Uint8Array });
async function run(data) {
  result = undefined;
  await self.onmessage({ data: { compare: true, ...data } });
  return result;
}
assert.equal(
  (
    await run({
      source: "select name, ? from items;",
      rows: [{ name: "봄", state: "", day: "" }],
      stdin: "[2]",
    })
  ).text,
  "봄\t2",
);
assert.equal((await run({ stdin: "[3]" })).text, "봄\t3");
assert.ok((await run({ stdin: "{}" })).error);
assert.ok((await run({ source: "select zeroblob(12)" })).error);
assert.equal((await run({ source: "select 1" })).text, "1");
console.log("SQL parameter binding, reuse, invalid input and recovery OK");

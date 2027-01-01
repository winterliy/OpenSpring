import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { group, runtime, blank, validate, equalOutput } from "./suite.ts";
const lock = JSON.parse(readFileSync("package-lock.json", "utf8")).packages;
for (const [pkg, lang] of [
  ["quickjs-emscripten-core", "run-js"],
  ["@jitl/quickjs-singlefile-cjs-release-sync", "run-js"],
  ["skulpt", "python"],
  ["sucrase", "typescript"],
]) {
  assert(runtime(lang).includes(lock["node_modules/" + pkg].version), pkg);
}
const p = {
  source: "",
  runtime: runtime("run-js"),
  language: "run-js",
  files: [{ name: "code.js", text: "print(1)" }],
  cases: [blank()],
};
assert.deepEqual(validate(p), p);
for (const invalid of [
  { cases: [] },
  { cases: Array(11).fill(blank()) },
  { files: p.files.concat(p.files) },
  { runtime: "old" },
  { language: "cpp" },
  { source: "a".repeat(50001) },
]) {
  assert.throws(() => validate({ ...p, ...invalid }));
}
assert.deepEqual(
  group([blank(), { ...blank(), args: "x" }, { ...blank(), expected: "test" }]),
  [[0, 2], [1]],
);
assert(equalOutput("a\r\nb\n", "a\nb"));
assert(!equalOutput(" a", "a"));
console.log(
  "Pinned local dependency versions, input grouping and invalid projects OK",
);
import { combine } from "./suite.ts";
import { runInNewContext } from "node:vm";
assert(runtime("run-sql").includes(lock["node_modules/sql.js"].version));
const files = [
  { name: "a.cjs", text: 'module.exports=require("./b.cjs")+1' },
  { name: "b.cjs", text: "module.exports=3" },
];
assert.equal(runInNewContext(combine(files, 'require("./a.cjs")')), 4);
assert.throws(() =>
  runInNewContext(combine(files, 'require("http://example.invalid")')),
);
assert.throws(() =>
  validate({ ...p, files: [{ name: "../invalid", text: "" }] }),
);
const restored = validate({
  ...p,
  cases: [{ stdin: "x\r\ny", args: "a\r\nb\rc", expected: "z\r\n" }],
}).cases[0];
assert.deepEqual(restored.args.split("\n"), ["a", "b", "c"]);
assert.equal(restored.stdin, "x\ny");
assert.equal(restored.expected, "z\n");

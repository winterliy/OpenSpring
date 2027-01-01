import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { directory } from "./directory.ts";
import { showPage } from "./pages.ts";
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const repos = JSON.parse(read("../../repositories.json"));
assert.equal(repos.length, 20);
for (const key of ["slug", "title"]) {
  assert.equal(
    new Set(repos.map((r) => r[key].toLowerCase())).size,
    repos.length,
  );
}
let comparisons = 0,
  reads = 0;
const docs = repos.map((r) => ({
  get Title() {
    reads++;
    return r.title;
  },
  desc: "설명 " + r.title,
}));
for (let i = 0; i < 10; i++) {
  for (const r of repos) docs.find((d) => (++comparisons, d.Title === r.title));
}
reads = 0;
const search = directory(repos, docs);
const buildReads = reads;
for (let i = 0; i < 10; i++) assert.equal(search("", "").length, repos.length);
assert.equal(reads, buildReads);
assert.equal(search("", "Kotlin").length, 7);
assert.equal(search(" 설명 INAZINA ", "")[0].title, "INAZINA (시뮬레이터)");
assert(!directory(repos, [])("", "").some((r) => r.available));
console.log({ comparisons, buildReads, additionalReads: reads - buildReads });
for (const path of [
  "../../projects.ts",
  "../../about.ts",
  "guide.ts",
  "team.ts",
  "pages.ts",
  "directory.ts",
]) {
  const source = read(path);
  stripTypeScriptTypes(source);
  assert.doesNotMatch(
    source,
    /fetch\s*\(|api\.github\.com|githubusercontent\.com|XMLHttpRequest/,
  );
}
assert.match(read("../../portal.ts"), /href="#about"/);
assert.match(read("team.ts"), /href="#w\/winterliy"/);
assert.match(read("guide.ts"), /INAZINA \(법인\)/);
globalThis.document = { createElement: () => ({ setAttribute() {} }) };
globalThis.location = { hash: "#about" };
const main = {
  replaceChildren(p) {
    if (this.child) this.child.parentNode = null;
    this.child = p;
    p.parentNode = this;
  },
};
let calls = 0;
const late = showPage(main, async () => () => calls++);
location.hash = "#inazina";
await late;
assert.equal(calls, 0);
const first = showPage(main, async () => () => calls++);
await showPage(main, async () => () => calls++);
await first;
assert.equal(calls, 1);
console.log("AI directory, provenance links, lazy render race checks OK");
const sparse = directory(repos, [
  { Title: "OpenSpring", desc: "첫 설명" },
  { Title: "OpenSpring", desc: "후속" },
]);
assert.equal(sparse("", "").filter((row) => !row.available).length, repos.length - 1);
assert.equal(sparse("첫 설명", "")[0].title, "OpenSpring");
assert.equal(sparse("후속", "").length, 0);
assert.equal(directory(repos, [])("openspring", "")[0].available, false);
for (const title of [
  "winterliy",
  "winterliy (프로필 저장소)",
  "INAZINA (법인)",
  "INAZINA (시뮬레이터)",
]) {
  assert.ok(read("team.ts").includes('href="#w/' + title + '"'));
}
const buttons = [{}, {}];
document.createElement = () => ({
  setAttribute() {},
  querySelectorAll: () => buttons,
});
let attempts = 0,
  reloads = 0;
location.reload = () => reloads++;
await showPage(main, async () => {
  if (++attempts === 1) throw Error("Missing chunk");
  return () => calls++;
});
buttons[0].onclick();
await Promise.resolve();
assert.equal(calls, 2);
buttons[1].onclick();
assert.equal(reloads, 0);
console.log("Missing docs, duplicate titles, retry and stale reload OK");

// Node-only contract test. Exercise production routing and mixer closures with
// synthetic result rows, without loading the network adapters or a browser.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import vm from "node:vm";

const source = readFileSync("search.ts", "utf8");
function section(start, end) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from);
  assert(from >= 0 && to > from, "Check search integration at " + start);
  return source.slice(from, to);
}
const tabs = section("const [, , scope", "const outbound =");
const mixer = section("async function external(", "const section = document.createElement");
const exercise = vm.runInNewContext(stripTypeScriptTypes(`
  (async (host, location, q, groups, page, onlyWeb) => {
    const url = encodeURIComponent;
    const document = {createElement: () => host.nav};
    ${tabs}
    ${mixer}
      sources.push(...groups);
      mix();
      more();
      more();
      return {start, per};
    }
    return {active: tab(scope, "현재"), other: tab("youtube", "영상"),
      ...await external(host, q, onlyWeb, page)};
  })
`));

function fixture(mixed) {
  const rows = ["위키1", "위키2", "위키3"];
  const stream = {
    querySelectorAll: () => [...rows],
    insertBefore(item, next) {
      rows.splice(next == null ? rows.length : rows.indexOf(next), 0, item);
    },
  };
  const nav = {
    innerHTML: "",
    querySelectorAll() {
      return [...this.innerHTML.matchAll(/>(이전|다음)</g)].map(m => ({textContent:m[1]}));
    },
    insertAdjacentHTML(_, html) { this.innerHTML += html; },
  };
  const count = {};
  return {rows, nav, count, querySelector(selector) {
    return { ".resultStream": mixed ? stream : null, ".searchPages": nav, ".outsideCount": count }[selector];
  }};
}

const q = "봄/여름";
const prefix = "#search/" + encodeURIComponent(q);
for (const scope of ["all", "web", "external"]) {
  const host = fixture(scope === "all");
  const path = prefix + "/" + scope + "/date/";
  const result = await exercise(host, {hash:path+"2"}, q,
    [["책1", "책2"], ["논문1"]], 2, scope === "web");
  assert.ok(result.active.includes('aria-current="page"'));
  assert.ok(result.active.includes(path+"1"));
  assert.ok(result.other.includes(prefix+"/youtube/date/1"));
  assert.ok(!result.other.includes("aria-current"));
  assert.equal(result.per, scope === "all" ? 3 : 10);
  assert.equal(result.start, result.per);
  assert.ok(host.nav.innerHTML.includes(path+"3"));
  assert.equal(host.nav.innerHTML.match(/>다음</g).length, 1);
  if (scope === "all") {
    assert.deepEqual(host.rows, ["위키1", "책1", "위키2", "논문1", "위키3", "책2"]);
    assert.match(host.count.textContent, /외부 3건/);
  } else assert.ok(host.nav.innerHTML.includes(path+"1"));
}
console.log("tabs, encoded routes, mixed ordering, offsets and next-link deduplication OK");

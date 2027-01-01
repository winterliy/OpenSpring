// Node 24. Run with --baseline on the original checkout, without flags on the optimized one.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { setImmediate as nextTurn } from "node:timers/promises";
import { runInNewContext } from "node:vm";

const baseline = process.argv.includes("--baseline");
const source = readFileSync(
  new URL("../../account.ts", import.meta.url),
  "utf8",
)
  .replace(/^import\s+[\s\S]*?\s+from\s+["'][^"']+["'];?/gm, "")
  .replace(/^export /gm, "");
const calls = [];
const room = {
  id: "88ae7f56-976a-4226-8f08-317d50a01d4a",
  creator: "another",
  title: "테스트 공간",
  kind: "cafe",
};
const results = {
  wiki_admin: {},
  member_alias: "member",
  personal_items: [{ kind: "memo" }],
  space_members: [{ space_id: room.id }],
  community_spaces: [room],
};
let failRooms = true;
function request(name) {
  assert.ok(Object.hasOwn(results, name), name);
  // Like PostgREST, count a request only once its query is awaited.
  let range;
  const query = {
    then(resolve, reject) {
      calls.push(name);
      const fail = name === "community_spaces" && failRooms;
      if (fail) failRooms = false;
      return Promise.resolve(
        fail
          ? { error: { message: "transient error" }, data: null }
          : {
              error: null,
              data: range
                ? results[name].slice(range[0], range[1] + 1)
                : results[name],
              count: results[name].length,
            },
      ).then(resolve, reject);
    },
  };
  for (const op of ["select", "order", "range", "or", "in", "eq", "limit"])
    query[op] = () => query;
  query.range = (a, b) => {
    range = [a, b];
    return query;
  };
  return query;
}

let retry;
const nodes = new Map();
function element() {
  return {
    isConnected: true,
    classList: { add() {}, remove() {}, toggle() {} },
    dataset: {},
    setAttribute() {},
    append() {},
    replaceChildren() {},
    after() {},
    insertAdjacentHTML() {},
    querySelector(key) {
      if (!nodes.has(key)) nodes.set(key, element());
      return nodes.get(key);
    },
  };
}
const member = { id: "test", email: "member@example.invalid" };
const accountPage = runInNewContext(
  stripTypeScriptTypes(source) + "\naccountPage",
  {
    document: { createElement: element },
    localStorage: { getItem: () => null },
    client: { from: request, rpc: request },
    currentMember: () => member,
    btn(label, action) {
      if (label.includes("다시 시도")) retry = action;
      return { ...element(), onclick: action };
    },
    securityPanel() {},
    avatar: () => "",
    spaceTabs: () => "",
    esc: String,
    keepName: "저장",
    openSettings() {},
    toast() {},
    createElement: () => ({ outerHTML: "" }),
    Star: {},
    Bookmark: {},
    CalendarDays: {},
    FolderHeart: {},
    NotebookPen: {},
    PenLine: {},
    Bell: {},
    UserRound: {},
  },
);

await accountPage(element());
await nextTurn();
const first = calls.splice(0);
const expected = Object.keys(results).filter(
  (key) => baseline || key !== "wiki_admin",
);
assert.deepEqual(first.slice().sort(), expected.sort());
assert.equal(typeof retry, "function", "방 조회 실패 후 재시도 버튼 누락");
await retry();
await nextTurn();
assert.deepEqual(
  calls.slice().sort(),
  baseline ? expected : ["community_spaces"],
);
assert.match(nodes.get(".myRooms").innerHTML, /테스트 공간/);
console.log(
  "계정 조회",
  first.length,
  "재시도",
  calls.length,
  "누적",
  first.length + calls.length,
);

if (!baseline) {
  calls.length = 0;
  results.personal_items = Array.from({ length: 1001 }, () => ({
    kind: "memo",
  }));
  await accountPage(element());
  await nextTurn();
  assert.equal(nodes.get('[data-count="memo"]').textContent, "1001");
  assert.equal(calls.filter((x) => x === "personal_items").length, 2);
  console.log("1001 personal rows, 2 pages OK");
}

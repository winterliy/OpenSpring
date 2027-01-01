import assert from "node:assert/strict";
import { historyIndex } from "./history.ts";

const page = (Title, body = "", aliases = []) => ({ Title, body, aliases });
const pages = [
  page("최종", "현재", ["별칭", "중복"]),
  page("중간", "#넘겨주기 [[별칭#2|문단]]", ["중복"]),
  page("처음", "#REDIRECT 중간"),
  page("다른 문서", "#redirect 중복"),
];
const index = historyIndex(pages);
assert.deepEqual(index.resolve("처음"), {
  status: "live",
  title: "최종",
  path: ["처음", "중간", "최종"],
});
assert.deepEqual(index.predecessors("별칭"), ["중간", "처음"]);
assert.equal(index.resolve("다른 문서").status, "ambiguous");
assert.equal(
  historyIndex([...pages, page("중복")]).resolve("다른 문서").title,
  "중복",
);
const move = { title: "이전", destination: "최종", removed: false };
const trash = { title: "최종", destination: null, removed: true };
const deleted = historyIndex([], [move, trash]);
assert.equal(deleted.resolve("이전").status, "removed");
assert.deepEqual(deleted.predecessors("최종"), []);
assert.equal(historyIndex([], [move]).resolve("이전").status, "missing");
assert.deepEqual(historyIndex(pages, [move]).predecessors("최종"), [
  "중간",
  "이전",
  "처음",
]);
const loop = historyIndex([page("a", "#redirect b"), page("b", "#redirect a")]);
assert.equal(loop.resolve("a").status, "cycle");
assert.deepEqual(loop.predecessors("a"), []);
const chain = historyIndex(
  Array.from({ length: 12001 }, (_, i) =>
    page(String(i), i ? "#redirect " + (i - 1) : "끝"),
  ),
);
assert.equal(chain.resolve("12000").path.length, 12001);
assert.equal(chain.predecessors("0").length, 12000);
console.log("history snapshots, cycles and 12000 redirects OK");

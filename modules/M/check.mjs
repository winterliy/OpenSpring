import assert from "node:assert/strict";
import {
  noteDraft,
  relationships,
  resolver,
  missingSections,
  sections,
} from "./knowledge.ts";

const pages = Array.from({ length: 1000 }, (_, i) => ({
  Title: String(i),
  body: "",
  aliases: [],
}));
let reads = 0;
assert.deepEqual(
  relationships(pages, pages[0], {}, () => {
    reads++;
    return {};
  }),
  { linked: [], done: 0 },
);
assert.equal(reads, 999);
assert.equal(
  relationships(pages.slice(0, 2), pages[0], {}, () => ({
    more: '["0"]',
    status: "완료",
  })).done,
  1,
);
console.log("1000 documents, metadata reads:", reads);
const parse = (s) => ({ title: s.match(/^---\ntitle: (.*)/)?.[1] || "" });
const files = new Set(["가"]);
assert.equal(
  noteDraft("가.md".normalize("NFD"), "내용", parse, files),
  undefined,
);
assert.equal(
  noteDraft(
    "노트 " + "a".repeat(32) + "/글.md",
    "\ufeff---\r\ntags: a\r\n---\r\n본문",
    parse,
    files,
  ).draft,
  "---\ntitle: 노트/글\ntags: a\n---\n본문",
);
assert.equal(
  noteDraft("글.csv", '키,값\n1,"a,b"', parse, files).draft,
  '---\ntitle: 글\n---\n```text\n키,값\n1,"a,b"\n```',
);
assert.equal(noteDraft("글.csv", "a\n```", parse, files), undefined);
const doc = {
  Title: "글",
  body: "## 첫째\n```js\n# 가짜\n```\n== 둘째 ==",
  aliases: ["별명"],
};
assert.deepEqual(sections(doc.body), ["첫째", "둘째"]);
const source = "![[별명#첫째]]\n![[글#둘째]]\n```\n![[글#없음]]\n```";
assert.equal(missingSections(source, [doc]).length, 0);
doc.body = "## 첫째";
assert.deepEqual(
  missingSections(source, [doc]).map((m) => m.raw),
  ["![[글#둘째]]"],
);
assert.equal(missingSections(source, []).length, 2);
console.log("Import, heading references and removal OK");

const left = {
  Title: "왼쪽",
  aliases: ["모호", "오른쪽", "단일", "단일"],
  body: "# 하나",
};
const right = { Title: "오른쪽", aliases: ["모호"], body: "# 둘" };
for (const order of [
  [left, right],
  [right, left],
]) {
  const index = resolver(order);
  assert.equal(index.get("모호"), null);
  assert.equal(index.get("단일"), left);
  assert.equal(index.get("오른쪽"), right);
  assert.equal(index.get("삭제됨"), undefined);
}
const pair = relationships(
  [left, right],
  left,
  { relation: "오른쪽", more: '["왼쪽","오른쪽","오른쪽"]' },
  () => ({ relation: "왼쪽", status: "완료" }),
);
assert.deepEqual(pair, { linked: [right], done: 1 });
const invalid = "![[모호#하나]]";
const repeated = ["🌱", invalid, "![[오른쪽#둘]]", invalid].join("\n");
assert.deepEqual(missingSections(repeated, [left, right]), [
  { index: repeated.indexOf(invalid), raw: invalid },
  { index: repeated.lastIndexOf(invalid), raw: invalid },
]);
for (const [name, body] of [
  ["빈.md", " \r\n"],
  ["파일.md", "내용\0문자"],
  ["금지#제목.md", "a"],
  ["a".repeat(101) + ".md", "길이"],
  ["파일.md", "---\ntitle: 가\n---\n충돌"],
])
  assert.equal(noteDraft(name, body, parse, files), undefined);
const existing = "---\ntitle: 문서\ncategory: [개발]\n---\n원문";
assert.deepEqual(noteDraft("별칭.md", existing, parse, files), {
  name: "문서",
  draft: existing,
});
assert.equal(
  noteDraft("a".repeat(100) + ".txt", "본문", parse, files).name.length,
  100,
);
console.log(
  "Alias collisions, reciprocal links, duplicate offsets and import boundaries OK",
);

import { syncedSections } from "./knowledge.ts";
import { csvTable } from "./csv.ts";
const nested = {
  Title: "A",
  aliases: [],
  body: "# Intro\n## Sub\n본문\n# End",
};
assert.equal(
  syncedSections("![[A#Intro]]", [nested])[0].body,
  "# Intro\n## Sub\n본문",
);
assert.equal(
  syncedSections("![[A#Intro]]", [{ ...nested, body: "# Intro\n# Intro" }])[0]
    .body,
  null,
);
assert.throws(() => csvTable('a,b\n"open'));
assert.throws(() => csvTable("a,b\n1"));
assert.ok(csvTable('a,b\n1,"x,y"').includes("x,y"));
console.log("Snapshot and CSV checks OK");

const template = { Title: "문서", aliases: [], body: "# 소개\n@이름=손@님" };
const embeds =
  "![[문서,이름=봄#소개]]\n![[문서, 이름=여름#소개]]\n![[문서#소개]]";
assert.deepEqual(missingSections(embeds, [template]), []);
assert.deepEqual(
  syncedSections(embeds, [template]).map((item) => item.body),
  ["# 소개\n봄님", "# 소개\n여름님", "# 소개\n손님"],
);
console.log("Parameterized section references OK");

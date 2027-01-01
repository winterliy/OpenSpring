import assert from "node:assert/strict";
import { linkStats, queryTokens } from "../relevance.ts";
const pages = [
  {
    Title: "OpenSpring",
    aliases: ["오픈스프링", "공통"],
    body: ["OpenSpring"],
  },
  {
    Title: "문법",
    aliases: ["공통"],
    body: ["OpenSpring", "오픈스프링", "공통"],
  },
  { Title: "문법도", aliases: [], body: ["openspring", "문법"] },
];
const { root, counts } = linkStats(pages, (p) => p.body);
assert.equal(counts.get("OpenSpring"), 2);
assert.equal(counts.get("문법"), 1);
assert.equal(root("오픈스프링에서는"), "오픈스프링");
assert.equal(root("문법도"), "");
assert.equal(root("공통은"), "");
assert.equal(root("미등록은"), "");

// Never let insertion order decide between colliding normalized titles.
const collisions = [
  { Title: "가 나", aliases: ["혼동"], body: ["가 나"] },
  { Title: "가나", aliases: [], body: ["가나"] },
  { Title: "참조", aliases: ["가 나"], body: ["가나"] },
  { Title: "참조2", aliases: [], body: ["가  나"] },
  { Title: "참조3", aliases: [], body: ["혼동", "가 나"] },
];
for (const order of [collisions, collisions.slice().reverse()]) {
  const stats = linkStats(order, (p) => p.body);
  assert.deepEqual(
    stats.counts,
    new Map([
      ["가나", 1],
      ["가 나", 1],
    ]),
  );
  assert.equal(stats.root("가나는"), "");
}

// Operators must not inherit a stem from another occurrence of the same word.
for (const scope of ["all", "title"]) {
  const sample = queryTokens(
    '문법은 +문법은 -문법은 "문법은" -"문법은" 제목:문법은',
    scope,
    root,
  );
  assert.deepEqual(sample.map((t) => t.root), ["문법", "", "", "", "", ""]);
  assert.equal(sample[1].required, true);
  assert.equal(sample[2].negative, true);
  assert.equal(sample[3].phrase, true);
  assert.equal(sample[4].negative && sample[4].phrase, true);
  assert.equal(sample[5].raw, "제목:문법은");
}
assert.equal(queryTokens("문법은", "body", root)[0].root, "");
assert.equal(queryTokens("문법은 ".repeat(31), "all", root).length, 30);
console.log("Korean query and backlink checks OK");

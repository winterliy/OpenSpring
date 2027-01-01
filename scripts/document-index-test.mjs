import assert from "node:assert/strict";
import { documentIndex } from "../document-index.ts";
const posts = Array.from({ length: 1500 }, (_, i) => ({
  Title: "문서" + i,
  aliases: ["별칭" + i],
  cats: ["전체", "분류" + (i % 10)],
  links: ["문서" + (i % 90), "별칭" + (i % 90), "누락", "누락"],
}));
posts[0].aliases.push("문서7", "동명");
posts[1].aliases.push("동명");
const before = performance.now();
const expected = posts.map((p) =>
  posts.filter((s) => [p.Title, ...p.aliases].some((t) => s.links.includes(t))),
);
const middle = performance.now();
let reads = 0;
const index = documentIndex(posts, (p) => {
  reads++;
  return p.links;
});
const actual = posts.map((p) => index.backlinks(p));
const end = performance.now();
assert.deepEqual(actual, expected);
assert.equal(index.lookup("문서7"), posts[7]);
assert.equal(index.lookup("동명"), posts[0]);
assert.equal(index.lookup("누락"), undefined);
assert.deepEqual(index.missing, ["누락"]);
assert.equal(index.incoming.get("누락").length, posts.length);
assert.equal(index.categories.get("전체"), posts.length);
assert.equal(index.categories.get("분류0"), 150);
assert.equal(reads, posts.length);
console.log({
  documents: posts.length,
  beforeMs: middle - before,
  indexAndLookupMs: end - middle,
  reads,
});

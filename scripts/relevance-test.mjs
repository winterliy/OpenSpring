import assert from "node:assert/strict";
import { linkStats } from "../relevance.ts";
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
console.log("Korean query and backlink checks OK");

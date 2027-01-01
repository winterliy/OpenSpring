// Node 24. Read the actual catalog without loading the application or probing links.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  names,
  sections,
  keepName,
  serviceAliases,
  publishingKinds,
} from "../../catalog.ts";

const source = (name) => readFileSync(new URL("../../" + name, import.meta.url), "utf8");
const portal = source("portal.ts");
const directory = source("directory.ts");
const labels = { ...names, keep: keepName };
const routes = Object.values(sections).flatMap((group) => Object.keys(group));
assert.equal(new Set(routes).size, routes.length, "Duplicate service route");
assert.equal(new Set(Object.values(labels)).size, Object.keys(labels).length);
for (const key of publishingKinds) assert.ok(names[key], key);

for (const [key, label] of Object.entries({
  mail: "메일",
  note: "쪽지",
  forms: "폼",
  live: "라이브",
  blog: "블로그",
  cafe: "카페",
  chat: "도란",
  qa: "궁금해",
  expert: "길잡이",
  series: "상영관",
  clip: "찰나",
  encyclopedia: "지식숲",
  works: "INAZINA Workspace",
  keep: "갈피",
})) {
  if (key === "blog" || key === "cafe") {
    assert.ok(portal.includes(`["${label}", "#${key}"`), key);
    assert.ok(directory.includes(`${key}: "${label}"`), key);
  } else assert.equal(labels[key], label, key);
}

for (const [key, [alias, description]] of Object.entries(serviceAliases)) {
  assert.ok(labels[key] && alias.trim() && description.trim(), key);
  assert.ok(!Object.values(labels).includes(alias), key);
}
assert.match(portal, /serviceNames\.clip\s*\+/);
assert.match(portal, /keepName\s*\+/);
assert.match(directory, /keep:\s*keepName/);
assert.match(directory, /Object\.entries\(names\)/);
assert.match(directory, /serviceAliases\[path\]\[1\]/);
console.log("Service labels OK:", routes.length, "catalog routes and", Object.keys(serviceAliases).length, "aliases");

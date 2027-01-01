import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
const code = stripTypeScriptTypes(
  readFileSync(new URL("../../forum.ts", import.meta.url), "utf8"),
);
const setup = code.slice(
  code.indexOf("let supportFlagMissing"),
  code.indexOf("const names"),
);
const calls = [];
let missing = false;
const client = {
  from(table) {
    assert.equal(table, "wiki_posts");
    return {
      select(columns) {
        calls.push(columns);
        return this;
      },
      eq() {
        return this;
      },
      order() {
        return this;
      },
      overrideTypes() {
        return missing && calls.at(-1).includes("support_staff")
          ? { error: { code: "42703" } }
          : { data: [] };
      },
    };
  },
};
const { official, loadReplies } = Function(
  "client",
  setup + ";return {official,loadReplies}",
)(client);
for (const flag of [false, undefined, null, "true", 1])
  assert.equal(official({ author: "운영진", support_staff: flag }), false);
assert.equal(official({ support_staff: true }), true);
await loadReplies("1", false);
assert.equal(calls[0], "author,created_at,body");
await loadReplies("2", true);
assert.equal(calls[1], "author,created_at,body,support_staff");
missing = true;
assert.deepEqual((await loadReplies("3", true)).data, []);
await loadReplies("4", true);
assert.deepEqual(calls.slice(2), [calls[1], calls[0], calls[0]]);
console.log("support reply verification and schema fallback OK");

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  pack,
  unpack,
  sameIds,
  contacts,
  loadFlags,
  mailboxKey,
} from "./model.ts";
import { readFileSync } from "node:fs";
test("text attachments never interpret HTML and respect UTF-8 byte limits", () => {
  const file = { name: "a.txt", text: "<script>1</script>" };
  assert.deepEqual(unpack(pack("hello", file)), { message: "hello", file });
  assert.throws(() => pack("x", { ...file, text: "가".repeat(4097) }));
  assert.equal(unpack("old").message, "old");
});
test("flags are bounded and scoped", () => {
  assert.notEqual(mailboxKey("one", "note"), mailboxKey("two", "note"));
  assert.equal(loadFlags("!").size, 0);
  assert.equal(
    loadFlags(
      JSON.stringify(
        Array.from({ length: 501 }, (_, i) => [String(i), { read: true }]),
      ),
    ).size,
    500,
  );
});
test("dedup import and group preservation", () => {
  assert.deepEqual(
    contacts("회원-a\t친구\n회원-b\t친구\n회원-b\n잘못된 형식", ["회원-a"]),
    {
      rows: [{ kind: "contacts", title: "회원-b", body: "그룹 · 친구" }],
      skipped: 3,
    },
  );
});
test("detect recall and reorder", () => {
  const a = [{ id: "one" }, { id: "two" }];
  assert(sameIds(a, a));
  assert(!sameIds(a, a.slice(1)));
  assert(!sameIds(a, a.toReversed()));
});
test("SQL draft guards (source assertions only)", () => {
  const sql = (file) =>
    readFileSync(new URL(file + ".draft.sql", import.meta.url), "utf8");
  assert.match(sql("mailbox"), /l.recipient=actor/);
  assert.match(sql("mailbox"), /expected_owner is distinct from auth.uid/);
  assert.match(
    sql("groups"),
    /joined_at is not null and left_at is null|left_at is null and joined_at is not null/,
  );
  assert.match(sql("contacts"), /pg_advisory_xact_lock/);
});

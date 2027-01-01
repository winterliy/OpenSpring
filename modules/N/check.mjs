import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { notes, changeStage, saveChanged } from "./reviews.ts";

const key = "osNotes:문서";
const original = JSON.stringify([
  { quote: "문장", text: "검토", replacement: "제안", extra: 1 },
]);
let current = original;
const storage = {
  getItem: () => current,
  setItem: (k, v) => {
    assert.equal(k, key);
    current = v;
  },
};
assert.deepEqual(notes("bad JSON"), []);
assert.equal(changeStage(storage, key, original, 0, "삭제"), null);
assert.equal(changeStage(storage, key, original, 0, "검토 중"), current);
assert.deepEqual(notes(current)[0], {
  ...notes(original)[0],
  review: "검토 중",
});
assert.equal(changeStage(storage, key, original, 0, "반영"), null);
assert.equal(changeStage(storage, "draft:a", current, 0, "반영"), null);
assert.throws(
  () =>
    changeStage(
      {
        ...storage,
        setItem: () => {
          throw Error("quota");
        },
      },
      key,
      current,
      0,
      "반영",
    ),
  /quota/,
);
assert.equal(notes(current)[0].review, "검토 중");
const local = { stars: "[]", "draft:test": "가".repeat(100000) };
const before = Buffer.byteLength(
  JSON.stringify({ task: "save", expected: 1, data: local }),
);
let calls = 0;
const send = async () => {
  calls++;
  return { error: null };
};
assert.equal(
  await saveChanged(
    local,
    { "draft:test": local["draft:test"], stars: "[]" },
    send,
  ),
  "same",
);
assert.equal(calls, 0);
console.log("unchanged backup RPC 1 -> 0, bytes", before, "-> 0");
assert.equal(await saveChanged(local, { stars: "[]" }, send), "saved");
assert.equal(await saveChanged({}, local, send), "saved");
assert.equal(calls, 2);
assert.equal(
  await saveChanged(local, {}, async () => ({ error: "conflict" })),
  "failed",
);
const sql = readFileSync(
  new URL(
    "../../supabase/migrations/20270101133254_line_changes.sql",
    import.meta.url,
  ),
  "utf8",
);
assert.match(
  sql,
  /action='revoke' then update wiki_private.notebooks set guest=null,rev=rev\+1 where id=book and owner_id=uid and rev=version/,
);
assert.match(
  sql,
  /action='save' then update .*where id=book and rev=version and \(owner_id=uid or me=any\(string_to_array\(guest,','\)\)\)/,
);
assert.match(sql, /if entry.id is null then raise exception 'CONFLICT'/);
assert.match(sql, /return public.notebook\('save',book_id,expected,/);
console.log("review, backup, notebook SQL contract OK");
import { startReview } from "./reviews.ts";
current = original;
assert.equal(
  startReview(storage, key, current, () => false),
  null,
);
assert.equal(current, original);
const restore = startReview(storage, key, current, (n) => n === 1);
assert.equal(notes(current)[0].review, "검토 중");
assert.equal(restore(), true);
assert.equal(current, original);
const stale = startReview(storage, key, current, () => true);
assert.equal(restore(), false);
changeStage(storage, key, current, 0, "반영");
assert.equal(stale(), false);
assert.equal(notes(current)[0].review, "반영");
console.log("consent, batch and undo OK");
import { prepareDraft, writeDraft } from "./recipes.ts";
const draft = prepareDraft("제안", "하나\n둘", "{{tasks}}", "2027");
assert.ok(draft.value.endsWith("- [ ] 하나\n- [ ] 둘"));
const cache = new Map();
const store = {
  getItem: (k) => cache.get(k) ?? null,
  setItem: (k, v) => cache.set(k, v),
  removeItem: (k) => cache.delete(k),
};
assert.equal(
  writeDraft(store, draft, () => false),
  null,
);
assert.equal(cache.size, 0);
const undo = writeDraft(store, draft, () => true);
assert.throws(() => writeDraft(store, draft, () => true));
assert.equal(undo(), true);
const undo2 = writeDraft(store, draft, () => true);
cache.set("draft:제안", "수정");
assert.equal(undo2(), false);
assert.throws(() => prepareDraft("제안", "하나", "{{script}}", ""));
console.log("template consent, collisions and rollback OK");

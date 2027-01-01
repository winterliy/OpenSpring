import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lines, operations } from "./operations.ts";
const source = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const sql = (name) => source("../../supabase/migrations/" + name + ".sql");
const topic = sql("20270101120249_member_portal");
const admin = sql("20270101115357_native_admin");
assert.match(
  admin,
  /blocked=\(op='block'\).*user_id<>actor\s+and not exists\(select from wiki_private.admins/,
);
assert.match(topic, /ed.blocked then raise exception 'BLOCKED'/);
assert.match(topic, /topic.closed then raise exception 'CLOSED'/);
assert.match(
  topic,
  /not wiki_private.is_admin\(\)[^;]*;end if;\s+update public.wiki_posts set closed=done where id=topic and parent is null/,
);
assert.match(topic, /when done then 'close' else 'reopen'/);
assert.match(source("../../forum.ts"), /done: !topic.closed/);
assert.match(source("groups.sql"), /e.user_id=auth.uid\(\) and not e.blocked/);
assert.match(source("damage.sql"), /current_no is distinct from expected/);
assert.deepEqual(lines(" a\r\nb\na \n"), ["a", "b"]);
class Element {
  setAttribute() {}
  children = [];
  isConnected = true;
  append(...items) {
    this.children.push(...items);
  }
  replaceChildren(...items) {
    this.children = items;
  }
  remove() {
    this.removed = true;
  }
}
globalThis.document = { createElement: () => new Element() };
const calls = [];
const client = {
  rpc(name, args) {
    calls.push({ name, args });
    return {
      abortSignal: async () => ({
        data:
          args.op === "scan"
            ? [
                {
                  title: "제목",
                  previous: 1,
                  revision: 2,
                  edited_at: "2027-01-01",
                },
              ]
            : args.op === "list"
              ? []
              : { title: "제목", revision: 3 },
      }),
    };
  },
};
const tick = () => new Promise((resolve) => setImmediate(resolve));
const panel = new Element();
operations(panel, client, false);
const root = panel.children[0];
root.children[1].onclick();
await tick();
assert.equal(calls.length, 1);
const restore = root.children[3].children[0].children[2];
globalThis.confirm = () => false;
restore.onclick();
assert.equal(calls.length, 1);
globalThis.confirm = () => true;
restore.onclick();
restore.onclick();
await tick();
assert.deepEqual(calls[1], {
  name: "wiki_damage",
  args: { op: "rollback", item: "제목", expected: 2, restore: 1 },
});
assert.equal(calls.length, 2);
operations(panel, client, true);
await tick();
assert.equal(calls.length, 3);
assert.equal(calls[2].name, "wiki_groups");
console.log(
  "Block and topic contracts OK. Mock scan + duplicate scan + cancel + double restore = 2 RPCs; group list = 1 RPC.",
);

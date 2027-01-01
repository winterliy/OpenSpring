// Independent baseline contract checks only. Live role tests still require an isolated database.
// Keep this fixture pinned to the pre-approval schema so the original permissions stay explicit.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

function migration(file) {
  const path = new URL("../../supabase/migrations/" + file, import.meta.url);
  return readFileSync(path, "utf8").replace(/\s+/g, " ").toLowerCase();
}
const posts = migration("20270101120249_member_portal.sql");
const spaces = migration("20270101120759_community_spaces.sql");
const search = migration("20270101141336_wiki_governance_and_portal_pages.sql");

test("baseline posts are public, with no direct editor delete grant", () => {
  assert.match(posts, /policy read_posts on public\.wiki_posts for select to anon,authenticated using\(true\)/);
  assert.match(posts, /revoke all on public\.wiki_posts from public,anon,authenticated/);
  assert.doesNotMatch(posts + spaces, /grant [^;]*(delete|all)[^;]* on public\.wiki_posts /);
  assert.match(search, /security invoker[^;]+from public\.wiki_posts w/);
});

test("baseline membership is self-service, not an approval gate", () => {
  assert.match(spaces, /grant insert\(space_id\) on public\.space_members to authenticated/);
  assert.match(spaces, /policy memberships [^;]*using\(member=\(select auth.uid\(\)\)\) with check\(member=\(select auth.uid\(\)\)\)/);
  assert.match(spaces, /if room.kind='cafe' and not exists\(select from public\.space_members where space_id=room.id and member=actor\)/);
});

test("baseline blog owner-only rule protects root posts, not all comments", () => {
  assert.match(spaces, /if room.creator<>ed.alias then if room.kind='blog' and new.parent is null then raise exception 'owner_only'/);
  assert.match(posts, /topic.parent is not null or topic.closed then raise exception 'closed'/);
  assert.match(spaces, /select space_id into new.space_id from public\.wiki_posts where id=new.parent/);
});

test("response model measures uncompressed JSON with identical identifiers", () => {
  const bytes = rows => Buffer.byteLength(JSON.stringify(rows));
  const members = Array.from({length: 100}, (_, n) => ({
    space_id: "00000000-0000-0000-0000-" + String(n).padStart(12, "0"),
  }));
  const posts = members.slice(0, 20).map(row => ({ ...row, body: "가".repeat(6000) }));
  const preview = posts.map(row => ({ ...row, body: row.body.slice(0, 200) }));
  assert.equal(bytes(posts) - bytes(preview), 348000);
  assert.equal(bytes(members) - bytes(members.slice(0, 1)), 5148);
  console.log("100 memberships and one matching membership", bytes(members), bytes(members.slice(0, 1)));
  console.log("20 full Korean bodies and 200-character excerpts", bytes(posts), bytes(preview));
});

test("draft migration and UI agree on pagination and public release boundaries", () => {
  const sql=readFileSync(new URL("./community.sql",import.meta.url),"utf8");
  const ui=readFileSync(new URL("./panel.ts",import.meta.url),"utf8");
  assert.equal(sql.match(/limit 51 offset page_start/g)?.length,2);
  assert.match(ui,/const size = 50;/);
  assert.match(ui,/String\(start\)/);
  assert.match(sql,/space_topics with \(security_invoker=true\)/);
  assert.match(sql,/space_feed_preview with \(security_invoker=true\)/);
  assert.match(sql,/visible_after_release[\s\S]*publish_at<=now\(\)/);
  assert.match(sql,/create trigger space_member_guard before insert/);
  assert.match(sql,/author=who and publish_at>clock_timestamp\(\)/);
});

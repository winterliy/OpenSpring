import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  destinations,
  names,
  personalNames,
  publishingKinds,
  sections,
  serviceAliases,
} from "../../catalog.ts";

// Offline contract checks for the catalog and the checked-in schema.
// These do not establish that a deployed DB enforces RLS.
function migration(file) {
  const url = new URL("../../supabase/migrations/" + file, import.meta.url);
  return readFileSync(url, "utf8").replace(/\s+/g, " ").toLowerCase();
}
const member = migration("20270101120249_member_portal.sql");
const hub = migration("20270101124024_service_hub.sql");

function kindsAfter(marker) {
  const start = hub.indexOf(marker);
  assert.notEqual(start, -1, marker);
  const list = hub.slice(start).match(/check\s*\(kind in\s*\(([^)]+)\)/);
  assert.ok(list, marker);
  return Array.from(list[1].matchAll(/'([^']+)'/g), (m) => m[1]).sort();
}

test("section routes are unique and all search aliases resolve", () => {
  const entries = Object.values(sections).flatMap(Object.entries);
  assert.equal(new Set(entries.map(([id]) => id)).size, entries.length);
  assert.deepEqual({ ...names }, Object.fromEntries(entries));
  for (const id of Object.keys(serviceAliases)) {
    // The bookmarks route lives in the personal navigation.
    assert.ok(id === "keep" || Object.hasOwn(names, id), id);
  }
});

test("published, personal and outbound routes stay distinct", () => {
  const personal = ["calendar", "keep", "memo", ...Object.keys(personalNames)];
  const outbound = Object.keys(destinations);
  const combined = [...personal, ...publishingKinds, ...outbound];
  assert.equal(new Set(combined).size, combined.length);
  assert.deepEqual(
    personal.sort(),
    kindsAfter("add constraint personal_items_kind_check"),
  );
  assert.deepEqual(
    [...publishingKinds].sort(),
    kindsAfter("create table public.portal_entries"),
  );
  for (const route of outbound) {
    assert.ok(Object.hasOwn(names, route));
    const target = new URL(destinations[route]);
    assert.equal(target.protocol, "https:");
    assert.equal(target.username + target.password, "");
  }
});

test("personal records require ownership on both read and write in the migration", () => {
  assert.ok(
    member.includes(
      "alter table public.personal_items enable row level security;",
    ),
  );
  assert.match(
    member,
    /create policy own_items on public\.personal_items for all to authenticated using\(owner=\(select auth\.uid\(\)\)\) with check\(owner=\(select auth\.uid\(\)\)\)/,
  );
});

test("mail, notes and chat belong to participant-only letter channels", () => {
  const channels = hub.match(/check\(channel in \(([^)]+)\)/);
  assert.ok(channels);
  for (const id of ["mail", "note", "chat"]) {
    assert.ok(Object.hasOwn(names, id));
    assert.ok(channels[1].includes("'" + id + "'"));
    assert.ok(!publishingKinds.includes(id));
  }
  assert.ok(
    hub.includes(
      "alter table public.portal_letters enable row level security;",
    ),
  );
  assert.ok(hub.includes("for select using(channel='comment');"));
  assert.ok(
    hub.includes(
      "for select to authenticated using((select public.member_alias()) in (sender,recipient));",
    ),
  );
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { termLinks, reputation } from "./knowledge.ts";
import { createClient } from "@supabase/supabase-js";
import { stripTypeScriptTypes } from "node:module";
import { readFileSync } from "node:fs";

test("wiki terms are internal, normalized, deduplicated and bounded", () => {
  const terms = termLinks(
    "[[봄|Spring]] [[봄]] [[https://example.invalid]] [[분류:작품]] [[가/나#제목]]",
  );
  assert.deepEqual(
    terms.map((x) => x.term),
    ["봄", "가/나"],
  );
  assert.equal(terms[1].doc, "#w/" + encodeURIComponent("가/나"));
  assert.equal(
    terms[0].encyclopedia,
    "#encyclopedia/" + encodeURIComponent("봄"),
  );
  assert.equal(
    termLinks(Array.from({ length: 40 }, (_, i) => "[[" + i + "]]").join(""))
      .length,
    10,
  );
});
test("concurrent opens share one request, retries and explicit refresh remain possible", async () => {
  let calls = 0;
  const profile = reputation(async () => {
    if (++calls === 1) throw Error("offline");
    return { count: 2, questions: [] };
  });
  await assert.rejects(profile.get("a"));
  await Promise.all([profile.get("a"), profile.get("a"), profile.get("a")]);
  assert.equal(calls, 2);
  await profile.get("b");
  assert.equal(calls, 3);
  profile.clear();
  await profile.get("a");
  assert.equal(calls, 4);
});
test("profile reads only public accepted question IDs and titles on demand", async () => {
  const requests = [];
  const client = createClient("https://example.invalid", "mock", {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: async (url) => {
        requests.push(new URL(url));
        return new Response(
          JSON.stringify([
            { question: "123", portal_entries: { title: "제목" } },
          ]),
          {
            headers: {
              "Content-Range": "0-0/7",
              "Content-Type": "application/json",
            },
          },
        );
      },
    },
  });
  const src = stripTypeScriptTypes(readFileSync("publish.ts", "utf8"));
  const profile = Function(
    "client",
    "reputation",
    src.slice(
      src.indexOf("const profiles = reputation("),
      src.indexOf(
        'if (kind === "qa" || kind === "expert") {',
        src.indexOf("const profiles = reputation("),
      ),
    ) + ";return profiles",
  )(client, reputation);
  assert.equal(requests.length, 0);
  assert.deepEqual(await profile.get("필명"), {
    count: 7,
    questions: [{ id: "123", title: "제목" }],
  });
  await profile.get("필명");
  assert.equal(requests.length, 1);
  const { searchParams: p, pathname } = requests[0];
  assert.equal(pathname, "/rest/v1/accepted_replies");
  assert.equal(p.get("portal_letters.sender"), "eq.필명");
  assert.equal(p.get("limit"), "5");
  assert.equal(
    p.get("select"),
    "question,portal_letters!inner(),portal_entries(title)",
  );
});

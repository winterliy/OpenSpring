import test from "node:test";
import assert from "node:assert/strict";
import { wikidataPages } from "./wikidata.ts";
function claim(value, rank = "normal") {
  return { rank, mainsnak: { datavalue: { value } } };
}
test("Wikidata entity lookup is opt-in, page-scoped and retryable", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const { hostname, searchParams: q } = new URL(url);
    assert.equal(hostname, "www.wikidata.org");
    assert.equal(options.credentials, "omit");
    assert.equal(options.referrerPolicy, "no-referrer");
    calls.push(q);
    if (calls.length === 1) return new Response("", { status: 429 });
    if (q.get("action") === "query") {
      assert.equal(q.get("srsearch"), "서울 haswbstatement:P856");
      return Response.json({
        query: {
          search: [{ title: "Q4" }, { title: "Q2" }, { title: "Q1|Q8" }],
        },
        continue: { sroffset: 5 },
      });
    }
    assert.equal(q.get("ids"), "Q4|Q2");
    return Response.json({
      entities: {
        Q2: { claims: { P856: [claim("https://example.org/")] } },
        Q4: {
          labels: { ko: { value: "서울" } },
          claims: {
            P856: [
              claim("https://user:password@example.com/"),
              claim("javascript:bad"),
              claim("https://bad.example/", "deprecated"),
              claim("http://example.org/#test"),
            ],
          },
        },
      },
    });
  });
  const request = wikidataPages("서울");
  await assert.rejects(wikidataPages("a@b.kr")(1));
  assert.equal(calls.length, 0);
  await assert.rejects(request(1), /429/);
  const result = request(1);
  assert.equal(result, request(1));
  assert.deepEqual(await result, {
    items: [
      {
        title: "서울 · example.org",
        url: "https://example.org/",
        entity: "Q4",
      },
    ],
    more: true,
  });
  assert.equal((await request(2)).more, false);
  assert.equal(calls[3].get("sroffset"), "5");
  assert.equal(calls.length, 5);
});
test("video search accepts only validated P1651 identifiers", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) =>
    new URL(url).searchParams.get("action") === "query"
      ? Response.json({ query: { search: [{ title: "Q7" }] } })
      : Response.json({
          entities: {
            Q7: {
              labels: { en: { value: "Title" } },
              claims: { P1651: [claim("bad"), claim("abc_ef-1234")] },
            },
          },
        }),
  );
  const result = await wikidataPages("band", true)(1);
  assert.deepEqual(result.items, [
    {
      title: "Title · YouTube",
      url: "https://www.youtube.com/watch?v=abc_ef-1234",
      entity: "Q7",
    },
  ]);
});

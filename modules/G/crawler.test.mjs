import test from "node:test";
import assert from "node:assert/strict";
import { crawl, policy, restore, normalize } from "./crawler.mjs";
const seed = "https://example.org/learn";
const row = { url: seed, title: "Old", summary: "summary" };
const before = { rows: [row], queue: [seed] };
const ok = policy([]);
function html(text = "", status = 200, headers = {}) {
  return new Response(status === 304 ? null : text, {
    status,
    headers: { "content-type": "text/html", ...headers },
  });
}
function mock(page, rules = () => html("User-agent: *\nAllow: /")) {
  return {
    sleep: async () => {},
    now: () => 10000,
    request: async (u, o) => (u.endsWith("/robots.txt") ? rules() : page(u, o)),
  };
}
test("scope and exclusions, restore exact empty results", async () => {
  assert.equal(normalize(seed + "-else", seed), undefined);
  assert.equal(normalize(seed + "/../admin", seed), undefined);
  assert.equal(normalize(seed + "#fragment", seed), seed);
  assert.equal(restore(seed, { rows: [] }, [row], ok).rows.size, 0);
  assert.equal(restore(seed, before, [], policy([seed])).rows.size, 0);
  const data = await crawl(
    seed,
    before,
    [],
    policy([seed]),
    mock(() => html()),
  );
  assert.equal(data.stats.requests, 1);
  assert.deepEqual(data.rows, []);
});
test("robots disallow before long delay and failure inhibits fetch", async () => {
  for (const [rules, count] of [
    [() => html("User-agent: *\nDisallow: /learn\nCrawl-delay: 30"), 0],
    [() => html("", 500), 1],
  ]) {
    const result = await crawl(
      seed,
      before,
      [],
      ok,
      mock(() => html(), rules),
    );
    assert.equal(result.stats.requests, 1);
    assert.equal(result.rows.length, count);
  }
});
test("multiple directives, 304 exclusion, 410 and snippet suppression", async () => {
  const old = { ...before, cache: { [seed]: { body: "old", etag: '"1"' } } };
  for (const response of [
    html(
      '<title>A</title><meta name="robots" content="all"><meta name="OpenSpringBot" content="noindex">',
    ),
    html("", 304, { "x-robots-tag": "noindex" }),
    html("", 410),
  ]) {
    const data = await crawl(
      seed,
      old,
      [],
      ok,
      mock(() => response),
    );
    assert.deepEqual(data.rows, []);
    assert.deepEqual(data.cache, {});
  }
  const hidden = await crawl(
    seed,
    old,
    [],
    ok,
    mock(() => html("", 304, { "x-robots-tag": "nosnippet" })),
  );
  assert.equal(hidden.rows[0].summary, "");
  assert.equal(hidden.stats.bodyBytes, 0);
});
test("HTML body stays local, duplicate fragments fetch once, conditional refresh", async () => {
  const visited = [];
  const first = await crawl(
    seed,
    null,
    [],
    ok,
    mock((u) => {
      visited.push(u);
      return html(
        '<title>Example</title><main><p>text</p><script>ignore()</script></main><a href="/learn/a#x">x</a><a href="/learn/a#y">y</a><a rel="NOFOLLOW" href="/learn/b">b</a><a href="/learn-other">c</a>',
        200,
        { etag: '"2"' },
      );
    }),
  );
  assert.deepEqual(visited, [seed, seed + "/a"]);
  assert.equal(first.stats.bodyBytes, 8);
  assert.deepEqual(Object.keys(first.rows[0]), ["url", "title", "summary"]);
  const second = await crawl(
    seed,
    first,
    [],
    ok,
    mock((u, { headers }) =>
      headers["if-none-match"] === '"2"' ? html("", 304) : html("", 500),
    ),
  );
  assert.equal(second.stats.unchanged, 2);
  assert.deepEqual(first.rows, second.rows);
  const third = await crawl(
    seed,
    second,
    [],
    ok,
    mock(() => html("<title>B</title>")),
  );
  assert.equal(third.rows[0].title, "B");
});
test("transient failures retried next round and Retry-After honored", async () => {
  for (const status of [429, 503, 500]) {
    const result = await crawl(
      seed,
      before,
      [],
      ok,
      mock(() => html("", status, { "retry-after": "120" })),
    );
    assert.equal(result.stats.failed, 1);
    assert.deepEqual(result.queue, [seed]);
    assert.deepEqual(result.rows, [row]);
    if (status !== 500) {
      assert.equal(result.retryAt, 130000);
      assert.equal(
        (
          await crawl(
            seed,
            result,
            [],
            ok,
            mock(() => html()),
          )
        ).stats.requests,
        0,
      );
    }
  }
});

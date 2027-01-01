import assert from "node:assert/strict";
import test from "node:test";
import { crawl, policy } from "./crawler.mjs";

const root = "https://example.invalid/docs/";
const robots = "https://example.invalid/robots.txt";
const saved = {
  rows: [{ url: root, title: "saved", summary: "old" }],
  queue: [root],
  cache: { [root]: { body: "old", etag: '"old"' } },
};
function run(state, get, { now = 0, deny = [] } = {}) {
  return crawl(root, state, [], policy(deny), {
    now: () => now,
    sleep: async () => {},
    request: async (url, options) =>
      url === robots ? new Response("User-agent: *\nAllow: /") : get(url, options),
  });
}

test("Retry-After HTTP date defers network through deadline, then revalidates", async () => {
  const deadline = 180000;
  const first = await run(saved, () => new Response(null, {
    status: 503,
    headers: { "Retry-After": new Date(deadline).toUTCString() },
  }));
  assert.equal(first.retryAt, deadline);
  const idle = await run(first, () => assert.fail(), { now: deadline - 1 });
  assert.equal(idle.stats.requests, 0);
  const latest = await run(idle, (_, opts) => {
    assert.equal(opts.headers["if-none-match"], '"old"');
    return new Response("<title>updated</title>");
  }, { now: deadline });
  assert.equal(latest.rows[0].title, "updated");
});

test("timeout preserves the last good row and retries only in a later run", async () => {
  const failed = await run(saved, () => { throw new DOMException("timeout", "TimeoutError"); });
  assert.equal(failed.stats.failed, 1);
  assert.deepEqual(failed.rows, saved.rows);
  assert.deepEqual(failed.queue, [root]);
  const next = await run(failed, () => new Response(null, { status: 410 }));
  assert.deepEqual(next.rows, []);
  assert.deepEqual(next.cache, {});
});

test("oversized declared and chunked bodies are cancelled without replacing cache", async () => {
  for (const declared of [true, false]) {
    let cancelled = false;
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(1500000));
        controller.enqueue(new Uint8Array(1));
      },
      cancel() { cancelled = true; },
    });
    const headers = { "content-type": "text/html" };
    if (declared) headers["content-length"] = "1500001";
    const result = await run(saved, () => new Response(stream, { headers }));
    assert.equal(cancelled, true);
    assert.equal(result.stats.failed, 1);
    assert.deepEqual(result.rows, saved.rows);
    assert.deepEqual(result.cache, saved.cache);
  }
});

test("withdrawn subtree is removed even during backoff and not rediscovered", async () => {
  const deny = [root + "private/"];
  const withdrawn = deny[0] + "old";
  const state = {
    rows: [...saved.rows, { url: withdrawn, title: "old", summary: "" }],
    queue: [root, withdrawn],
    cache: { ...saved.cache, [withdrawn]: { body: "remove" } },
    retryAt: 1000,
  };
  const idle = await run(state, () => assert.fail(), { deny });
  assert.equal(idle.stats.requests, 0);
  assert.deepEqual(idle.rows, saved.rows);
  assert.deepEqual(idle.queue, [root]);
  assert.deepEqual(idle.cache, saved.cache);
  const seen = [];
  await run(idle, url => {
    seen.push(url);
    return new Response('<title>test</title><a href="private/new">x</a><a href="private-other">y</a>');
  }, { deny, now: 1000 });
  assert.deepEqual(seen, [root, root + "private-other"]);
});

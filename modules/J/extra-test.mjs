import test from "node:test";
import assert from "node:assert/strict";
import { videoPage } from "./video-search.ts";
import { provider, naverPage } from "./providers.ts";
import { normalizeResults } from "./public-results.ts";

test("page cache isolates credentials, tokens and terms, caps entries", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json({ items: [] });
  });
  await videoPage("x", "", "one");
  await videoPage("x", "", "two");
  await videoPage("x", "a", "one");
  await videoPage("x", "", "one");
  assert.equal(calls, 3);
  for (let i = 0; i < 22; i++) await videoPage("term" + i, "", "one");
  await videoPage("x", "", "one");
  assert.equal(calls, 26);
});

test("deduplication never consumes next-page sentinel or changes cached original", () => {
  const data = {
    message: { items: [{ DOI: "A" }, { DOI: "a" }, { DOI: "B" }] },
  };
  let more = 0;
  const result = normalizeResults(
    "https://api.crossref.org/works?rows=3",
    data,
    2,
    () => more++,
  );
  assert.deepEqual(result.message.items, [{ DOI: "A" }]);
  assert.equal(more, 1);
  assert.equal(data.message.items.length, 3);
});

test("provider explicit request, busy lock, safe links, retry failed page", async (t) => {
  class Fake {
    children = [];
    append(...nodes) {
      this.children.push(...nodes);
    }
    replaceChildren(...nodes) {
      this.children = nodes;
    }
    setAttribute() {}
    set textContent(text) {
      this.text = text;
      this.children = [];
    }
  }
  const old = globalThis.document;
  globalThis.document = { createElement: () => new Fake() };
  t.after(() => {
    if (old) globalThis.document = old;
    else delete globalThis.document;
  });
  const host = new Fake(),
    calls = [];
  provider(host, "네이버", async (page) => {
    calls.push(page);
    if (calls.length === 2) throw Error("quota");
    return naverPage({
      items: [
        "javascript:bad",
        "https://example.invalid/",
        "https://example.invalid/#a",
      ].map((link) => ({ link, title: "<b>제목</b>" })),
      hasNext: page === 1,
    });
  });
  const output = host.children[0];
  assert.deepEqual(calls, []);
  const start = output.children[0];
  await Promise.all([start.onclick(), start.onclick()]);
  assert.equal(output.children[1].children.length, 1);
  await output.children.at(-1).onclick();
  assert.match(output.children[0], /한도/);
  await output.children[1].onclick();
  assert.deepEqual(calls, [1, 2, 2]);
});

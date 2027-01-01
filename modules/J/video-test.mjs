import assert from "node:assert/strict";
import { test } from "node:test";
import { localVideos, videoPage } from "./video-search.ts";
import { stripTypeScriptTypes } from "node:module";
import { readFileSync } from "node:fs";

const partial = {
  nextPageToken: "NEXT",
  items: Array.from({ length: 10 }, (_, i) => ({
    id: { videoId: "abcdef1234" + i },
    snippet: { title: "봄날의 새싹 " + i },
  })),
};
const full = {
  ...partial,
  items: partial.items.map((x) => ({
    kind: "youtube#searchResult",
    etag: "test",
    id: { kind: "youtube#video", ...x.id },
    snippet: {
      ...x.snippet,
      description: "a".repeat(120),
      channelTitle: "Spring",
      thumbnails: {
        default: {
          url: "https://example.invalid/thumb",
          width: 120,
          height: 90,
        },
      },
    },
  })),
};
const bytes = (x) => Buffer.byteLength(JSON.stringify(x));

test("direct links retain original caption and document across URL formats", () => {
  const posts = [
    {
      Title: "봄",
      desc: "",
      body: "[youtube(abcdef12340)]|새싹\nhttps://youtu.be/abcdef12340",
    },
  ];
  for (const q of ["봄 새싹", "https://www.youtube.com/watch?v=abcdef12340"])
    assert.deepEqual(localVideos(posts, q), [
      { id: "abcdef12340", doc: "봄", title: "새싹" },
    ]);
  assert.equal(localVideos(posts, "여름").length, 0);
});

test("duplicate requests share a response; scoped fields reduce synthetic bytes", async (t) => {
  let count = 0,
    received = 0;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(new URL(url).hostname, "www.googleapis.com");
    assert.equal(init.credentials, "omit");
    const fields = new URL(url).searchParams.get("fields");
    assert.equal(
      fields,
      "nextPageToken,prevPageToken,items(id/videoId,snippet/title)",
    );
    count++;
    received += bytes(partial);
    return Response.json(partial);
  });
  const load = () => videoPage("봄날", "", "fixture");
  const first = await load();
  assert.equal(first.next, "NEXT");
  assert.equal(first.videos.length, 10);
  assert.equal(await load(), first);
  assert.equal(count, 1);
  assert.equal(received, 774);
  assert.equal(bytes(full) * 2, 7888);
  console.log(
    "mock JSON, two searches:",
    bytes(full) * 2,
    "->",
    received,
    "bytes",
  );
});

test("failed requests are retryable; paging and expiry do not reuse stale pages", async (t) => {
  let now = 1,
    calls = 0;
  t.mock.method(Date, "now", () => now);
  t.mock.method(globalThis, "fetch", async (url) => {
    const params = new URL(url).searchParams;
    assert.equal(params.get("pageToken"), "NEXT+&");
    if (++calls === 1) return new Response("", { status: 503 });
    return Response.json({
      prevPageToken: "prev",
      items: [null, {}, partial.items[0], partial.items[0]],
    });
  });
  const load = () => videoPage("다음", "NEXT+&", "fixture");
  await assert.rejects(load(), /503/);
  const [a, b] = await Promise.all([load(), load()]);
  assert.equal(a, b);
  assert.equal(a.previous, "prev");
  assert.equal(a.videos.length, 1);
  assert.equal(calls, 2);
  now += 91000;
  await load();
  assert.equal(calls, 3);
});

// Run the actual UI function with a minimal offline DOM and explicit dependency doubles.
function ui(key) {
  const source = stripTypeScriptTypes(
    readFileSync(new URL("../../youtube.ts", import.meta.url), "utf8"),
  )
    .replace(/^import .*;$/gm, "")
    .replace("export function youtube", "function youtube")
    .replace("import.meta.env.VITE_YOUTUBE_API_KEY", JSON.stringify(key));
  class Element {
    children = [];
    isConnected = true;
    append(...items) {
      this.children.push(...items);
    }
    set textContent(text) {
      this.text = text;
      this.children = [];
    }
    replaceChildren(...items) {
      this.children = items;
    }
    insertAdjacentHTML(_, html) {
      this.innerHTML += html;
    }
    get childElementCount() {
      return this.children.length;
    }
    scrollIntoView() {}
    setAttribute() {}
  }
  const host = new Element();
  const render = Function(
    "document",
    "esc",
    "url",
    "btn",
    "localVideos",
    "provider",
    "wikidataPages",
    "citationPages",
    "videoPage",
    source + "\nreturn youtube;",
  )(
    { createElement: () => new Element() },
    String,
    encodeURIComponent,
    (name, onclick) => ({ name, onclick }),
    localVideos,
    () => {},
    () => {},
    () => {},
    videoPage,
  );
  render(host, "유튜브 봄날", [], 1);
  return host.children[0];
}

test("no key shows shortcut and notice; previous uses actual cached token", async (t) => {
  const tokens = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    tokens.push(new URL(url).searchParams.get("pageToken"));
    return Response.json(
      tokens.length === 1 ? partial : { items: [], prevPageToken: "OTHER" },
    );
  });
  const offline = ui("");
  assert.match(offline.innerHTML, /youtube.com\/results/);
  assert.match(offline.children.at(-1).text, /API 키/);
  const api = ui("navigation").children.at(-1);
  assert.deepEqual(tokens, []);
  await api.children[0].onclick();
  api.children.find((b) => b.name === "다음 영상").onclick();
  await new Promise((resolve) => setImmediate(resolve));
  await api.children.find((b) => b.name === "이전 영상").onclick();
  assert.deepEqual(tokens, [null, "NEXT"]);
  assert.equal(api.children.length, 11);
});

test("Crossref and World Bank isolate failures, coalesce pending requests and collapse duplicates", async (t) => {
  const { publicResults } = await import("./public-results.ts");
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls++;
    const endpoint = new URL(url);
    assert.equal(options.credentials, "omit");
    if (endpoint.hostname === "api.worldbank.org")
      return Response.json([
        {},
        [
          { date: "2025", value: 1 },
          { date: "2025", value: 1 },
        ],
      ]);
    assert.equal(
      endpoint.searchParams.get("select"),
      "DOI,title,container-title,published",
    );
    if (calls === 1) return new Response("", { status: 429 });
    return Response.json({
      message: { items: [{ DOI: "10.1/Test" }, { DOI: "10.1/test" }] },
    });
  });
  const path = "https://api.crossref.org/works?query=example";
  const fail = publicResults(path);
  assert.equal(fail, publicResults(path));
  const bank = publicResults(
    "https://api.worldbank.org/v2/country/KOR/indicator/SP.POP.TOTL",
  );
  await assert.rejects(fail, /429/);
  assert.equal((await bank)[1].length, 1);
  assert.equal((await publicResults(path)).message.items.length, 1);
  assert.equal(calls, 3);
  assert.throws(() => publicResults("https://example.invalid/works"));
});

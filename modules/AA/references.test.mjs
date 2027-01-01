import { test } from "node:test";
import assert from "node:assert/strict";
import { mediaReferences, indexHistory } from "./references.ts";
import { createAssets } from "./assets.ts";

const origin = "https://storage.invalid";
const path =
  "/storage/v1/object/public/wiki-media/01234567-1234-1234-1234-0123456789ab.png";
const url = origin + path;

test("canonical public references across media, Markdown and HTML", () => {
  const video = url.replace(".png", ".webm");
  const source = [
    "```photo",
    url + " | 설명",
    "```",
    "![](" + url + "?download=1)",
    '<video src="' + video + '#t=30">',
  ].join("\n");
  assert.deepEqual(mediaReferences(source, origin + "/"), [url, video]);
});

test("reject other hosts, credentials, unrelated keys and prefix collisions", () => {
  for (const bad of [
    url + ".exe",
    url + "/thumb",
    url + "x",
    url.replace("public", "private"),
    url.replace("https", "http"),
    origin + ".evil.invalid" + path,
    "https://a@storage.invalid" + path,
    "https://[broken" + path,
    url.replace("wiki-media", "private-media"),
    "x" + url,
  ])
    assert.deepEqual(mediaReferences(bad, origin), []);
  assert.throws(
    () => mediaReferences(url, "http://storage.invalid"),
    /INVALID_PROJECT_ORIGIN/,
  );
});

test("historical mentions persist across deletion and repeated partial loads", () => {
  const store = createAssets({});
  const first = { Hash: "r1", Text: url + " " + url };
  assert.equal(indexHistory(store, origin, "문서", [first, first]), 1);
  indexHistory(store, origin, "문서", [{ Hash: "r2", Text: "삭제됨" }]);
  indexHistory(store, origin, "문서", [first]);
  indexHistory(store, origin, "다른 문서", [first]);
  assert.deepEqual(
    store.referencedBy(url).map((s) => JSON.parse(s)),
    [
      [origin, "문서", "r1"],
      [origin, "다른 문서", "r1"],
    ],
  );
});

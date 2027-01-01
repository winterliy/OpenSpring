import { test } from "node:test";
import assert from "node:assert/strict";
import { isbnQuery } from "./isbn.ts";
import { portalEntry, createLibrary } from "./library.ts";
test("ISBN 표준 검사와 필드 쿼리", () => {
  assert.equal(isbnQuery("0-8044-2957-x"), "isbn:080442957X");
  assert.equal(isbnQuery("978-0-306-40615-7"), "isbn:9780306406157");
  for (const invalid of [
    "9780306406158",
    "0804429571",
    "0000000000000",
    "x OR y",
  ])
    assert.throws(() => isbnQuery(invalid));
});
test("공개 회차 매핑에 이미지와 본문을 구분", () => {
  const entry = {
    kind: "webtoon",
    series: "봄",
    title: "첫 장",
    number: 2,
    body: "https://example.org/image",
  };
  assert.deepEqual(portalEntry(entry), {
    kind: "webtoon",
    title: "봄 · 2화 · 첫 장",
    body: "첫 장",
    resource: entry.body,
  });
  assert.equal(
    portalEntry({ ...entry, kind: "novel", body: "시작" }).resource,
    "",
  );
  assert.throws(() =>
    portalEntry({ ...entry, body: "https://user@example.org/photo" }),
  );
});
test("서재 삭제는 현재 계정에만 적용", () => {
  const map = new Map(),
    storage = {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => map.set(k, v),
    };
  const a = createLibrary(storage, "a"),
    b = createLibrary(storage, "b");
  for (const lib of [a, b])
    lib.saveBook({ id: "1", title: "봄", author: "작가" });
  a.removeBook("1");
  a.removeBook("1");
  assert.equal(a.books().length, 0);
  assert.equal(b.books().length, 1);
});

test("긴 웹툰에서 같은 백분율에 속하는 두 페이지를 구분한다", () => {
  const map = new Map();
  const store = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
  };
  const lib = createLibrary(store, "reader");
  const episode = lib.publish({
    kind: "webtoon",
    series: "장편",
    number: 1,
    title: "첫 화",
    body: Array.from({ length: 201 }, (_, i) => "https://x.kr/" + i).join("\n"),
  });
  for (const page of [1, 2]) {
    lib.resume(episode.id, 1, page);
    assert.equal(
      createLibrary(store, "reader").progress("webtoon", "장편").page,
      page,
    );
  }
  assert.throws(() => lib.resume(episode.id, 1, -1));
});

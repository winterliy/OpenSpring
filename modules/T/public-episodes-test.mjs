import test from "node:test";
import assert from "node:assert/strict";
import { createLibrary, serialTitle } from "./library.ts";
import { episodeBook, savedEpisodes } from "./public-episodes.ts";

test("공개 회차는 작품명이 바뀌어도 계정·장르·게시물별로 진도를 이어간다", () => {
  const map = new Map();
  const storage = {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value),
  };
  const library = createLibrary(storage, "a");
  const id = "d83bff7a-f634-480f-a34a-610e3f555bc1";
  for (const kind of ["webtoon", "novel"]) {
    const row = { id, title: serialTitle("봄", 1, "시작"), author: "가" };
    const book = episodeBook(kind, row);
    library.saveBook(book);
    library.record(book.id, 46);
    library.saveBook(episodeBook(kind, { ...row, title: "수정" }));
    const records = createLibrary(storage, "a").books();
    assert.deepEqual(savedEpisodes(kind, records), [
      { href: "#" + kind + "/" + id, label: "수정 · 가 · 46%" },
    ]);
    assert.deepEqual(
      savedEpisodes(kind, createLibrary(storage, "b").books()),
      [],
    );
    assert.deepEqual(
      savedEpisodes(kind, [{ ...book, id: kind + ":../broken" }]),
      [],
    );
  }
});

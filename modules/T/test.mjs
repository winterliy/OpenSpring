import assert from "node:assert/strict";
import { test } from "node:test";
import { createLibrary } from "./library.ts";

function fixture() {
  const data = new Map();
  const storage = {
    getItem(key) {
      return data.get(key) ?? null;
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
  };
  return { lib: createLibrary(storage), reload: () => createLibrary(storage) };
}

const novel = {
  kind: "novel",
  series: "봄의 기록",
  number: 1,
  title: "첫 장",
  body: "봄이 왔다.",
};
const comic = {
  ...novel,
  kind: "webtoon",
  body: "https://example.org/1.jpg\nhttps://example.org/2.webp",
};
const book = { id: "book-1", title: "Spring 산책", author: "KIM" };

test("회차는 작품·유형별로 분리하고 번호순으로 불러온다", () => {
  const { lib, reload } = fixture();
  for (const number of [10, 2, 1]) lib.publish({ ...novel, number });
  lib.publish({ ...novel, series: "여름의 기록" });
  const cartoon = lib.publish(comic);
  const loaded = reload();
  const episodes = loaded.episodes("novel", novel.series);
  assert.deepEqual(episodes.map((x) => x.number), [1, 2, 10]);
  assert.notEqual(episodes[0].id, cartoon.id);
  assert.equal(loaded.episodes("webtoon", comic.series)[0].body, comic.body);
});

test("중복·잘못된 회차는 기존 원문을 바꾸지 않는다", () => {
  const { lib, reload } = fixture();
  lib.publish(novel);
  assert.throws(() => lib.publish({ ...novel, body: "수정" }));
  for (const number of [0, -2, 1.5, NaN, Infinity]) {
    assert.throws(() => lib.publish({ ...novel, number }));
  }
  for (const field of ["series", "title", "body"]) {
    assert.throws(() => lib.publish({ ...novel, number: 2, [field]: "  " }));
  }
  const saved = reload().episodes("novel", novel.series);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].body, novel.body);
});

test("웹툰은 모든 이미지 주소를 검사한 후에만 저장한다", () => {
  const { lib, reload } = fixture();
  for (const url of ["javascript:void(0)", "http://example.org/x", "잘못된 주소"]) {
    assert.throws(() => lib.publish({ ...comic, body: comic.body + "\n" + url }));
  }
  assert.equal(reload().episodes("webtoon", comic.series).length, 0);
});

test("이어보기는 마지막으로 읽은 회차와 진행률을 유형별로 복원한다", () => {
  const { lib, reload } = fixture();
  const first = lib.publish(novel);
  const second = lib.publish({ ...novel, number: 2 });
  const cartoon = lib.publish(comic);
  assert.equal(lib.progress("novel", novel.series), null);
  lib.resume(cartoon.id, 0);
  lib.resume(first.id, 100);
  assert.equal(reload().progress("novel", novel.series).percent, 100);
  lib.resume(second.id, 42);
  const saved = reload().progress("novel", novel.series);
  assert.equal(saved.id, second.id);
  assert.equal(saved.percent, 42);
  assert.equal(reload().progress("webtoon", comic.series).percent, 0);
});

test("내 서재에서 제목과 저자를 대소문자 구분 없이 찾는다", () => {
  const { lib, reload } = fixture();
  lib.saveBook(book);
  lib.saveBook(book);
  lib.saveBook({ id: "book-2", title: "겨울", author: "Lee" });
  const loaded = reload();
  assert.equal(loaded.books().length, 2);
  for (const term of ["SPRING", "산책", "kim"]) {
    assert.deepEqual(loaded.search(term).map((item) => item.id), [book.id]);
  }
  assert.equal(loaded.search("가을").length, 0);
});

test("평점과 리뷰는 갱신되며 범위 밖의 점수로 덮어쓰지 않는다", () => {
  const { lib, reload } = fixture();
  lib.saveBook(book);
  lib.review(book.id, 1, "처음");
  lib.review(book.id, 5, "다시 읽음");
  for (const score of [0, 6, NaN]) {
    assert.throws(() => lib.review(book.id, score, "잘못된 점수"));
  }
  const [saved] = reload().books();
  assert.equal(saved.rating, 5);
  assert.equal(saved.review, "다시 읽음");
});

test("같은 저장소에서도 계정별 독서 기록을 분리하고 반복 저장을 생략한다", () => {
  const data = new Map();
  let writes = 0;
  const storage = {
    getItem: (key) => data.get(key) ?? null,
    setItem(key, value) {
      writes++;
      data.set(key, value);
    },
  };
  const lib = createLibrary(storage, "reader-a");
  lib.saveBook(book);
  lib.record(book.id, 44);
  const episode = lib.publish(novel);
  lib.resume(episode.id, 26);
  const initial = writes;
  for (let i = 0; i < 100; i++) {
    lib.saveBook(book);
    lib.record(book.id, 44);
    lib.resume(episode.id, 26);
  }
  assert.equal(writes - initial, 0);
  for (const n of [-1, 101, 2.5]) {
    assert.throws(() => lib.record(book.id, n));
    assert.throws(() => lib.resume(episode.id, n));
  }
  assert.equal(lib.books()[0].percent, 44);
  assert.equal(lib.progress(novel.kind, novel.series).percent, 26);
  const other = createLibrary(storage, "reader-b");
  assert.equal(other.books().length, 0);
  assert.equal(other.episodes(novel.kind, novel.series).length, 0);
  assert.equal(other.progress(novel.kind, novel.series), null);
});

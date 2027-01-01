export type Kind = "novel" | "webtoon";
export type Episode = {
  kind: Kind;
  series: string;
  number: number;
  title: string;
  body: string;
};
export type Book = { id: string; title: string; author: string };
type RecordBook = Book & { rating?: number; review?: string; percent?: number };
type Store = Pick<Storage, "getItem" | "setItem">;

function text(value: string, limit: number) {
  if (typeof value !== "string" || !value.trim() || value.length > limit)
    throw Error("내용과 길이를 확인하세요.");
  return value.trim().normalize("NFC");
}
function validPercent(n: number) {
  if (!Number.isInteger(n) || n < 0 || n > 100)
    throw RangeError("진도는 0~100 사이의 정수입니다.");
  return n;
}
export function serialTitle(series: string, n: number, title: string) {
  if (!Number.isSafeInteger(n) || n < 1)
    throw RangeError("회차는 양의 정수입니다.");
  return text(text(series, 80) + " · " + n + "화 · " + text(title, 100), 100);
}
export function portalEntry(e: Episode) {
  if (e.kind !== "novel" && e.kind !== "webtoon")
    throw Error("작품 종류를 확인하세요.");
  const title = serialTitle(e.series, e.number, e.title);
  const comic = e.kind === "webtoon";
  const body = text(e.body, comic ? 4000 : 20000);
  if (comic)
    for (const row of body.split(/\r?\n/)) {
      const u = new URL(row);
      if (!/^https:\/\/\S+$/i.test(row) || u.username || u.password)
        throw Error("한 줄에 HTTPS 이미지 주소 하나를 입력하세요.");
    }
  return {
    kind: e.kind,
    title,
    body: comic ? text(e.title, 100) : body,
    resource: comic ? body : "",
  };
}

// Per-device shelves. Pass a stable account identifier when signed in.
export function createLibrary(storage: Store, owner = "guest") {
  const prefix = "os:reading:v1:" + encodeURIComponent(text(owner, 200)) + ":";
  const read = <T>(key: string, fallback: T): T => {
    const raw = storage.getItem(prefix + key);
    return raw === null ? fallback : JSON.parse(raw);
  };
  const write = (key: string, value: unknown) => {
    const raw = JSON.stringify(value);
    if (storage.getItem(prefix + key) !== raw)
      storage.setItem(prefix + key, raw);
  };
  const seriesKey = (kind: Kind, series: string) =>
    JSON.stringify([kind, text(series, 80)]);
  const books = () => read<RecordBook[]>("books", []);
  function update(id: string, patch: Partial<RecordBook>) {
    const list = books(),
      record = list.find((b) => b.id === id);
    if (!record) throw Error("먼저 서재에 저장하세요.");
    Object.assign(record, patch);
    write("books", list);
  }
  function episodes(kind: Kind, series: string) {
    return read<(Episode & { id: string })[]>(
      "series:" + seriesKey(kind, series),
      [],
    );
  }
  return {
    publish(input: Episode) {
      const entry = portalEntry(input);
      const { kind, number } = input,
        series = text(input.series, 80);
      const key = seriesKey(kind, series);
      const list = episodes(kind, series);
      if (list.some((e) => e.number === number))
        throw Error("이미 등록된 회차입니다.");
      const item = {
        id: JSON.stringify([kind, series, number]),
        kind,
        number,
        series,
        title: text(input.title, 100),
        body: entry.resource || entry.body,
      };
      write(
        "series:" + key,
        [...list, item].sort((a, b) => a.number - b.number),
      );
      return item;
    },
    episodes,
    resume(id: string, percent: number, page?: number) {
      if (page !== undefined && (!Number.isSafeInteger(page) || page < 0))
        throw RangeError("잘못된 페이지입니다.");
      const [kind, series] = JSON.parse(id);
      if (!episodes(kind, series).some((e) => e.id === id))
        throw Error("없는 회차입니다.");
      write("position:" + seriesKey(kind, series), {
        id,
        percent: validPercent(percent),
        page,
      });
    },
    progress(kind: Kind, series: string) {
      return read<{ id: string; percent: number; page?: number } | null>(
        "position:" + seriesKey(kind, series),
        null,
      );
    },
    saveBook(book: Book) {
      const item = {
        id: text(book.id, 200),
        title: text(book.title, 500),
        author: book.author.trim().slice(0, 300),
      };
      const list = books(),
        old = list.find((b) => b.id === item.id);
      if (old) Object.assign(old, item);
      else list.push(item);
      write("books", list);
    },
    books,
    removeBook(id: string) {
      const rows = books();
      const next = rows.filter((b) => b.id !== id);
      if (next.length !== rows.length) write("books", next);
      return next.length !== rows.length;
    },
    search(query: string) {
      const q = query.normalize("NFC").trim().toLowerCase();
      return books().filter((b) =>
        (b.title + " " + b.author).normalize("NFC").toLowerCase().includes(q),
      );
    },
    review(id: string, rating: number, review: string) {
      if (!Number.isInteger(rating) || rating < 1 || rating > 5)
        throw RangeError("별점은 1~5점입니다.");
      update(id, { rating, review: text(review, 2000) });
    },
    record(id: string, percent: number) {
      update(id, { percent: validPercent(percent) });
    },
  };
}

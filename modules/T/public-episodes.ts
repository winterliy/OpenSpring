import type { Book, Kind } from "./library";

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function episodeBook(kind: Kind, row: Book): Book {
  return { id: kind + ":" + row.id, title: row.title, author: row.author };
}

export function savedEpisodes(
  kind: Kind,
  books: (Book & { percent?: number })[],
) {
  const prefix = kind + ":";
  return books.flatMap((book) => {
    if (!book.id.startsWith(prefix)) return [];
    const id = book.id.slice(prefix.length);
    if (!uuid.test(id)) return [];
    return [
      {
        href: "#" + kind + "/" + id,
        label:
          book.title + " · " + book.author + " · " + (book.percent ?? 0) + "%",
      },
    ];
  });
}

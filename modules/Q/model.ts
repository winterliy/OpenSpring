// Only immutable portal_letters are cached. A fresh ID list also detects recalls.
export const letterFields = "id,sender,recipient,subject,body,created_at";
export const chatFields = "id,sender,recipient,body,created_at";
export function sameIds(a: { id: string }[], b: { id: string }[]) {
  return a.length === b.length && a.every((r, i) => r.id === b[i].id);
}

export function mailboxKey(user: string, channel: string) {
  return "os:inbox:v1:" + user + ":" + channel;
}
export type Flags = { read?: boolean; archived?: boolean };
export function loadFlags(raw: string | null): Map<string, Flags> {
  const result = new Map<string, Flags>();
  try {
    const pairs: unknown = JSON.parse(raw || "[]");
    if (Array.isArray(pairs))
      for (const pair of pairs.slice(-500)) {
        if (Array.isArray(pair) && typeof pair[0] === "string" && pair[1]) {
          result.set(pair[0], {
            read: pair[1].read === true,
            archived: pair[1].archived === true,
          });
        }
      }
  } catch {
    /* Ignore damaged local preferences. */
  }
  return result;
}

const marker = "[OpenSpring:mail-text:v1]\n";
export type Attachment = { name: string; text: string };
export function pack(message: string, file?: Attachment) {
  if (!file) return message;
  const body = marker + JSON.stringify({ message, file });
  if (body.length > 32000 || new TextEncoder().encode(file.text).length > 12288)
    throw Error("첨부 파일이 너무 큽니다.");
  return body;
}
export function unpack(body: string): { message: string; file?: Attachment } {
  if (body.startsWith(marker))
    try {
      const { message, file } = JSON.parse(body.slice(marker.length));
      if (
        typeof message === "string" &&
        typeof file?.name === "string" &&
        typeof file.text === "string" &&
        file.name.length <= 120 &&
        new TextEncoder().encode(file.text).length <= 12288
      )
        return { message, file: { name: file.name, text: file.text } };
    } catch {
      /* Plain text from older clients. */
    }
  return { message: body };
}
export function contacts(lines: string, existing: string[]) {
  const normalize = (s: string) => s.trim().normalize("NFC");
  const seen = new Set(existing.map(normalize));
  const rows: { kind: string; title: string; body: string }[] = [];
  let skipped = 0;
  for (const line of lines.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const [title, group = "", ...extra] = line.split("\t").map(normalize);
    if (
      !/^회원-[a-zA-Z0-9]+$/.test(title) ||
      title.length > 60 ||
      group.length > 40 ||
      extra.length ||
      seen.has(title)
    ) {
      skipped++;
      continue;
    }
    seen.add(title);
    rows.push({
      kind: "contacts",
      title,
      body: group ? "그룹 · " + group : "",
    });
  }
  return { rows, skipped };
}

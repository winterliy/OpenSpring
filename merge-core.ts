import { diffArrays } from "diff";

type Edit = { start: number; end: number; lines: string[] };
export function changes(base: string, next: string): Edit[] {
  if (base === next) return [];
  const parts = diffArrays(base.split("\n"), next.split("\n"), {
    timeout: 350,
  });
  if (!parts) throw Error("PATCH_LIMIT");
  let pos = 0,
    edit: Edit | undefined;
  const edits: Edit[] = [];
  for (const part of parts) {
    if (!part.added && !part.removed) {
      pos += part.count;
      edit = undefined;
      continue;
    }
    if (!edit) {
      edit = { start: pos, end: pos, lines: [] };
      edits.push(edit);
    }
    if (part.added) edit.lines = part.value;
    else {
      pos += part.count;
      edit.end = pos;
    }
  }
  if (edits.length > 2048) throw Error("PATCH_LIMIT");
  return edits;
}
type Chunk =
  string[] | { mine: string[]; theirs: string[]; old: string[]; line: number };
export function merge(base: string, mine: string, theirs: string) {
  if (mine === base) return [theirs.split("\n")];
  if (mine === theirs || theirs === base) return [mine.split("\n")];
  const lines = base.split("\n"),
    chunks: Chunk[] = [];
  const edits = [
    ...changes(base, mine).map((h) => ({ ...h, mine: true })),
    ...changes(base, theirs).map((h) => ({ ...h, mine: false })),
  ].sort((a, b) => a.start - b.start || a.end - b.end);
  let pos = 0;
  for (let i = 0; i < edits.length;) {
    const first = edits[i++],
      start = first.start;
    let end = first.end;
    const group = [first];
    while (
      i < edits.length &&
      (edits[i].start < end ||
        (start === end && edits[i].start === start && edits[i].end === end))
    ) {
      end = Math.max(end, edits[i].end);
      group.push(edits[i++]);
    }
    chunks.push(lines.slice(pos, start));
    const side = (local: boolean) => {
      const out: string[] = [];
      let cursor = start;
      for (const h of group)
        if (h.mine === local) {
          for (let j = cursor; j < h.start; j++) out.push(lines[j]);
          for (const line of h.lines) out.push(line);
          cursor = h.end;
        }
      return out.concat(lines.slice(cursor, end));
    };
    if (group.length === 1) chunks.push(first.lines);
    else {
      const a = side(true),
        b = side(false);
      chunks.push(
        a.length === b.length && a.every((line, j) => line === b[j])
          ? a
          : {
              mine: a,
              theirs: b,
              old: lines.slice(start, end),
              line: start + 1,
            },
      );
    }
    pos = end;
  }
  chunks.push(lines.slice(pos));
  return chunks;
}

// Only use a known revision with its matching immutable source.
// The caller owns validation, cancellation, and the document-specific RPC.
type Revision = { revision: number; source: string };
export async function saveEdits(
  base: Revision,
  mine: string,
  io: {
    latest: () => Promise<Revision>;
    reconcile: (
      base: string,
      mine: string,
      theirs: string,
    ) => Promise<string | null>;
    valid: (source: string) => boolean;
    write: (expected: number, edits: Edit[]) => Promise<"saved" | "stale">;
  },
) {
  if (!Number.isSafeInteger(base.revision) || base.revision < 1)
    throw Error("BAD_REVISION");
  if (mine === base.source) return "unchanged";
  let current = base;
  for (let attempt = 0; attempt < 3; attempt++) {
    const next =
      current === base
        ? mine
        : await io.reconcile(base.source, mine, current.source);
    if (next === null || !io.valid(next)) return "cancelled";
    if (next === current.source) return "unchanged";
    const result = await io.write(
      current.revision,
      changes(current.source, next),
    );
    if (result === "saved") return "saved";
    if (attempt === 2) break;
    const fresh = await io.latest();
    if (
      !Number.isSafeInteger(fresh.revision) ||
      fresh.revision <= current.revision
    )
      break;
    current = fresh;
  }
  return "stale";
}

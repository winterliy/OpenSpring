import { diffArrays } from "diff";

type Edit = { start: number; end: number; lines: string[] };
export function changes(base: string, next: string): Edit[] {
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
          out.push(...lines.slice(cursor, h.start), ...h.lines);
          cursor = h.end;
        }
      return out.concat(lines.slice(cursor, end));
    };
    if (group.length === 1) chunks.push(first.lines);
    else {
      const a = side(true),
        b = side(false);
      chunks.push(
        JSON.stringify(a) === JSON.stringify(b)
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

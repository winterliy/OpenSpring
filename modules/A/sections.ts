// Return the first matching heading and its descendants, preserving source offsets.
export function sectionBody(body: string, section: string): string | undefined {
  const wanted = section.trim().normalize("NFC");
  if (!wanted) return;
  let start = -1;
  let depth = 0;
  let fence = "";
  for (const line of body.matchAll(/^[^\r\n]*/gm)) {
    const text = line[0];
    if (fence) {
      const end = /^ {0,3}(`{3,}|~{3,}|\}{3})[ \t]*$/.exec(text);
      if (end?.[1].startsWith(fence)) fence = "";
      continue;
    }
    const open = /^ {0,3}(`{3,}|~{3,})/.exec(text);
    if (open) {
      fence = open[1];
      continue;
    }
    if (/^\{\{\{#!syntax\b/.test(text)) {
      fence = "}}}";
      continue;
    }
    const md = /^ {0,3}(#{1,6})[ \t]+(.*)$/.exec(text);
    const namu = /^(={1,6})(#?)[ \t]+(.+?)[ \t]+\2\1[ \t]*$/.exec(text);
    if (!md && !namu) continue;
    const level = (md || namu)![1].length;
    if (start >= 0) {
      if (level <= depth) return body.slice(start, line.index);
      continue;
    }
    const title = md ? md[2].replace(/[ \t]+#+[ \t]*$/, "") : namu![3];
    if (title.trim().normalize("NFC") === wanted) {
      start = line.index!;
      depth = level;
    }
  }
  return start < 0 ? undefined : body.slice(start);
}

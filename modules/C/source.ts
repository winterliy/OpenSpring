// Textarea values normalize line endings. Keep the file representation separately.
export function readSource(bytes: ArrayBuffer) {
  const raw = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
    bytes,
  );
  const bom = raw.startsWith("\uFEFF") ? "\uFEFF" : "";
  const value = raw.slice(bom.length).replace(/\r\n?/g, "\n");
  const eol = raw.match(/\r\n?|\n/)?.[0] ?? "\n";
  return {
    value,
    serialize: (next: string) =>
      next === value ? raw : bom + next.replace(/\n/g, eol),
  };
}
export function positionLookup(text: string) {
  const starts = [0];
  for (let i = text.indexOf("\n"); i >= 0; i = text.indexOf("\n", i + 1))
    starts.push(i + 1);
  return (at: number) => {
    let l = 0,
      r = starts.length;
    while (l + 1 < r) {
      const mid = (l + r) >> 1;
      if (starts[mid] <= at) l = mid;
      else r = mid;
    }
    return (
      l + 1 + "행 " + (Array.from(text.slice(starts[l], at)).length + 1) + "열"
    );
  };
}

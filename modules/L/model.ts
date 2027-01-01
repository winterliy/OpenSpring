// One formula graph for the whole block. References always target source rows,
// regardless of filtering, grouping or the order in which a view shows them.
export const number = (v: string) =>
  v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : NaN;
const fmt = (n: number) => (Number.isFinite(n) ? String(+n.toFixed(2)) : "—");
const col = (s: string) =>
  s.length === 1
    ? s.charCodeAt(0) - 65
    : (s.charCodeAt(0) - 64) * 26 + s.charCodeAt(1) - 65;
const rollup = /^=ROLLUP\(([A-Z]{1,2}),([A-Z]{1,2}),(SUM|AVG|COUNT|MIN|MAX)\)$/;
const formula =
  /^=(SUM|AVG|MIN|MAX|COUNT|RATIO|PRODUCT|DIFF)\(([A-Z]{1,2}(?:,[A-Z]{1,2})*)\)$/;
const compact = (s: string) => s.replace(/\s+/g, "").toUpperCase();
const key = (s: string) => s.trim().normalize("NFC");

function aggregate(op: string, nums: number[]) {
  if (!nums.every(Number.isFinite)) return NaN;
  switch (op) {
    case "COUNT":
      return nums.length;
    case "SUM":
      return nums.reduce((a, b) => a + b, 0);
    case "AVG":
      return nums.reduce((a, b) => a + b, 0) / nums.length;
    case "MIN":
      return nums.reduce((a, b) => Math.min(a, b), Infinity);
    case "MAX":
      return nums.reduce((a, b) => Math.max(a, b), -Infinity);
    case "PRODUCT":
      return nums.reduce((a, b) => a * b, 1);
    case "DIFF":
      return nums.length === 2 ? nums[0] - nums[1] : NaN;
    case "RATIO":
      return nums.length === 2 && nums[1] !== 0
        ? (nums[0] / nums[1]) * 100
        : NaN;
    default:
      return NaN;
  }
}

export function computeTable(rows: string[][], width: number) {
  if (width < 1 || width > 50 || rows.length > 1000)
    throw Error("표는 최대 50열, 1,000행입니다.");
  const ids = new Map<string, number>();
  const refs = new Map<number, number[]>();
  const memo = new Map<number, number>();
  function linked(r: number, c: number) {
    const address = r * width + c;
    const hit = refs.get(address);
    if (hit) return hit;
    const names = new Set(
      (rows[r][c] || "").split(",").map(key).filter(Boolean),
    );
    const indices = Array.from(names, (name) => ids.get(name) ?? -1);
    refs.set(address, indices);
    return indices;
  }
  type Frame = {
    address: number;
    op: string;
    dependencies: number[];
    cursor: number;
  };
  function resolve(address: number, stack: Frame[]) {
    if (memo.has(address)) return;
    const r = Math.floor(address / width),
      c = address % width;
    const raw = rows[r][c] || "";
    if (!raw.startsWith("=")) {
      memo.set(address, number(raw));
      return;
    }
    // Until the frame completes, a reference back to it is a cycle.
    memo.set(address, NaN);
    const expression = compact(raw);
    const roll = expression.match(rollup);
    if (roll) {
      const refCol = col(roll[1]),
        valueCol = col(roll[2]),
        op = roll[3];
      if (
        refCol >= width ||
        valueCol >= width ||
        rows[r][refCol]?.startsWith("=")
      )
        return;
      const targets = linked(r, refCol);
      if (targets.includes(-1)) return;
      if (op === "COUNT") memo.set(address, targets.length);
      else
        stack.push({
          address,
          op,
          dependencies: targets.map((i) => i * width + valueCol),
          cursor: 0,
        });
      return;
    }
    const fn = expression.match(formula);
    if (!fn) return;
    const columns = fn[2].split(",").map(col);
    if (columns.some((index) => index >= width)) return;
    stack.push({
      address,
      op: fn[1],
      dependencies: columns.map((index) => r * width + index),
      cursor: 0,
    });
  }

  function cell(address: number): number {
    const stack: Frame[] = [];
    resolve(address, stack);
    while (stack.length) {
      const frame = stack[stack.length - 1];
      if (frame.cursor < frame.dependencies.length) {
        resolve(frame.dependencies[frame.cursor++], stack);
      } else {
        memo.set(
          frame.address,
          aggregate(
            frame.op,
            frame.dependencies.map((id) => memo.get(id)!),
          ),
        );
        stack.pop();
      }
    }
    return memo.get(address)!;
  }
  rows.forEach((row, i) => {
    const id = key(row[0] || "");
    if (id && !id.includes(",") && !id.startsWith("="))
      ids.set(id, ids.has(id) ? -1 : i);
  });
  return rows.map((row, r) =>
    Array.from({ length: width }, (_, c) =>
      row[c]?.startsWith("=") ? fmt(cell(r * width + c)) : row[c] || "",
    ),
  );
}

type Options = {
  field: number;
  value: string | null;
  query: string;
  sort: number;
  dir: number;
};
const collator = new Intl.Collator("ko", { numeric: true });
const normalize = (s: string) => s.normalize("NFC").toLowerCase();

// A view owns only indices. Replace this projection when the source changes.
export function projection(data: string[][]) {
  const text = new Map<number, string[]>();
  const order = new Map<number, number[]>();
  const all = data.map((_, i) => i);
  return ({ field, value, query, sort, dir }: Options) => {
    const q = normalize(query.trim());
    if (q && !text.has(field)) {
      text.set(
        field,
        data.map((r) => normalize(field < 0 ? r.join(" ") : r[field])),
      );
    }
    const haystack = text.get(field);
    const sortKey = dir < 0 ? -sort - 1 : sort;
    if (sort >= 0 && !order.has(sortKey)) {
      const values = data.map((r) => r[sort]);
      const parsed = values.map(number);
      order.set(
        sortKey,
        all.slice().sort((i, j) => {
          const a = parsed[i],
            b = parsed[j];
          if (Number.isFinite(a) !== Number.isFinite(b))
            return Number.isFinite(a) ? -1 : 1;
          return (
            (dir < 0 ? -1 : 1) *
            (a - b || collator.compare(values[i], values[j]))
          );
        }),
      );
    }
    return (sort < 0 ? all : order.get(sortKey)!).filter(
      (i) =>
        (field < 0 || value === null || data[i][field] === value) &&
        (!q || haystack![i].includes(q)),
    );
  };
}
export function viewIndices(data: string[][], options: Options) {
  return projection(data)(options);
}

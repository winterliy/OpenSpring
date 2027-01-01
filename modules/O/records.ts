export async function fetchAll<T extends { id: string }>(
  load: (
    offset: number,
    limit: number,
    setTotal: (count: number) => void,
  ) => Promise<T[]>,
) {
  const rows = new Map<string, T>();
  const size = 500;
  // Only the first response needs an exact count. A server may cap the
  // returned page below our requested size, so advance by the actual length.
  let total: number | undefined;
  function setTotal(count: number) {
    if (!Number.isSafeInteger(count) || count < 0)
      throw new Error("Invalid record count");
    if (total !== undefined && total !== count)
      throw new Error("Record count changed during pagination");
    total = count;
  }
  for (let offset = 0; ;) {
    const page = await load(offset, size, setTotal);
    const before = rows.size;
    for (const row of page) rows.set(row.id, row);
    if (total !== undefined) {
      if (rows.size !== offset + page.length || rows.size > total)
        throw new Error("Records changed during pagination");
      if (rows.size === total) return [...rows.values()];
    } else if (page.length < size) return [...rows.values()];
    if (rows.size === before) throw new Error("Repeated page");
    offset += page.length;
  }
}
export type Rule = "daily" | "weekly" | "monthly" | "yearly";
export const rules = {
  daily: "매일",
  weekly: "매주",
  monthly: "매월",
  yearly: "매년",
};
const valid = (s: string) => {
  if (!/^\d{4}-\d\d-\d\d$/.test(s)) return false;
  const t = Date.parse(s);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s;
};
export function occurrences(
  start: string,
  rule: Rule,
  from: string,
  to: string,
  until?: string,
) {
  if (
    !valid(start) ||
    !valid(from) ||
    !valid(to) ||
    (until && !valid(until)) ||
    !Object.hasOwn(rules, rule)
  )
    return [];
  const date = new Date(start);
  const days: string[] = [];
  const end = Date.parse(until && until < to ? until : to);
  for (let t = Math.max(+date, Date.parse(from)); t <= end; t += 86400000) {
    const d = new Date(t);
    if (
      rule === "daily" ||
      (rule === "weekly" && d.getUTCDay() === date.getUTCDay()) ||
      ((rule === "monthly" ||
        (rule === "yearly" && d.getUTCMonth() === date.getUTCMonth())) &&
        d.getUTCDate() === date.getUTCDate())
    )
      days.push(d.toISOString().slice(0, 10));
  }
  return days;
}
export function monthBounds(month: string) {
  const start = month + "-01";
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  return [start, end.toISOString().slice(0, 10)];
}
export function totals(rows: { amount?: number | null }[]) {
  let income = 0n,
    expense = 0n;
  for (const row of rows) {
    const amount = BigInt(row.amount ?? 0);
    if (amount > 0n) income += amount;
    else expense -= amount;
  }
  return { income, expense, balance: income - expense };
}
export const marker = "[OS-cal-v1]";
export type Schedule = {
  rule?: Rule;
  until?: string;
  task?: boolean;
  done?: boolean;
};
export function unpack(body: string): { text: string; meta: Schedule } {
  const text = { text: body, meta: {} };
  if (!body.startsWith(marker)) return text;
  const at = body.indexOf("\n");
  if (at < 0) return text;
  try {
    const m = JSON.parse(body.slice(marker.length, at));
    if (
      !m ||
      typeof m !== "object" ||
      Array.isArray(m) ||
      (m.rule && !Object.hasOwn(rules, m.rule)) ||
      (m.until && !valid(m.until))
    )
      return text;
    return {
      text: body.slice(at + 1),
      meta: {
        rule: m.rule || undefined,
        until: m.until || undefined,
        task: m.task === true,
        done: m.done === true,
      },
    };
  } catch {
    return text;
  }
}
export function pack(text: string, m: Schedule) {
  if (!m.rule && !m.task && !text.startsWith(marker)) return text;
  return marker + JSON.stringify(m) + "\n" + text;
}

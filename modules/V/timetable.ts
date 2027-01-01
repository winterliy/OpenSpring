export const timetableHeader = "mode,from,to,date,departure,arrival,name";
export const maxTimetableBytes = 2 * 1024 * 1024;
type Service = { name: string; departure: string; arrival: string };
export type Timetable = Map<string, Service[]>;

function fields(line: string) {
  const result: string[] = [];
  const cell = /(?:"((?:[^"]|"")*)"|([^",]*))(?:,|$)/y;
  for (let i = 0; i < 7; i++) {
    const match = cell.exec(line);
    if (!match || match[0].endsWith(",") !== (i < 6)) throw Error();
    const value = (match[1]?.replaceAll('""', '"') ?? match[2]).trim();
    if (!value || value.length > 80 || /[\x00-\x1f\x7f]/.test(value)) throw Error();
    result.push(value);
  }
  return result;
}

export function routeKey(mode: string, from: string, to: string, date: string) {
  const stop = (s: string) => s.normalize().trim().replace(/\s+/g, " ").toLowerCase();
  return JSON.stringify([mode, stop(from), stop(to), date]);
}

export function timetable(csv: string): Timetable {
  const lines = csv.replace(/^\uFEFF/, "").trimEnd().split(/\r?\n/);
  if (lines[0] !== timetableHeader || lines.length < 2 || lines.length > 20001)
    throw Error("첫 줄의 열 이름과 운행편 수(1~20,000건)를 확인하세요.");
  const index: Timetable = new Map();
  const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  for (let i = 1; i < lines.length; i++) {
    try {
      const [mode, from, to, date, departure, arrival, name] = fields(lines[i]);
      if (!["train", "flight", "bus", "ship"].includes(mode) ||
          !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
          new Date(date + "T00:00:00Z").toISOString().slice(0, 10) !== date ||
          !time.test(departure) || !time.test(arrival)) throw Error();
      const key = routeKey(mode, from, to, date);
      if (key === routeKey(mode, to, from, date)) throw Error();
      const services = index.get(key) ?? [];
      services.push({ name, departure, arrival });
      index.set(key, services);
    } catch {
      throw Error(i + 1 + "행의 형식, 출발일 또는 시각을 확인하세요.");
    }
  }
  for (const services of index.values())
    services.sort((a, b) => a.departure.localeCompare(b.departure));
  return index;
}

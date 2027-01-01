import init from "sql.js";
import wasm from "sql.js/dist/sql-wasm.wasm?url";

let cachedSource = "";
let cachedRows: { name: string; state: string; day: string }[] | undefined;
let engine: ReturnType<typeof init> | undefined;
self.onmessage = async ({ data: { source, rows, stdin, compare } }) => {
  try {
    if (source !== undefined) {
      cachedSource = source;
      cachedRows = rows;
    }
    const args = stdin?.trim() ? JSON.parse(stdin) : [];
    if (
      !Array.isArray(args) ||
      args.length > 128 ||
      args.some(
        (x) => x !== null && typeof x !== "string" && !Number.isFinite(x),
      )
    )
      throw Error("SQL 인자는 숫자·문자열·null의 JSON 배열로 입력하세요.");
    const SQL = await (engine ??= init({ locateFile: () => wasm }));
    const db = new SQL.Database();
    try {
      db.run(
        "PRAGMA hard_heap_limit=33554432; PRAGMA max_page_count=4096; PRAGMA temp_store=MEMORY;",
      );
      if (cachedRows) {
        db.run("CREATE TABLE items(name TEXT,state TEXT,day TEXT)");
        for (const row of cachedRows)
          db.run("INSERT INTO items VALUES (?,?,?)", [
            row.name,
            row.state,
            row.day,
          ]);
      }
      const tables: { columns: string[]; values: string[][] }[] = [];
      let count = 0,
        size = 0;
      for (const stmt of db.iterateStatements(cachedSource)) {
        if (++count > 40)
          throw Error("한 번에 40개 문장까지 실행할 수 있습니다.");
        if (args.length) stmt.bind(args);
        const columns = stmt.getColumnNames();
        if (columns.length > 32) throw Error("결과는 32열까지 지원합니다.");
        const values: string[][] = [];
        while (stmt.step()) {
          if (values.length >= 200)
            throw Error("결과가 많습니다. LIMIT 200 이하로 조회하세요.");
          const cells = stmt.get();
          size += cells.reduce<number>(
            (n, x) =>
              n +
              1 +
              (x instanceof Uint8Array ? 16 : Math.min(512, String(x).length)),
            0,
          );
          if (size > 250000) throw Error("결과 용량을 줄여 주세요.");
          if (
            compare &&
            cells.some((x) => x instanceof Uint8Array || String(x).length > 512)
          )
            throw Error("채점할 수 없는 BLOB 또는 긴 셀입니다.");
          values.push(
            cells.map((x) =>
              x === null
                ? "NULL"
                : x instanceof Uint8Array
                  ? "BLOB · " + x.length
                  : String(x).slice(0, 512),
            ),
          );
        }
        if (columns.length) tables.push({ columns, values });
        if (tables.length > 8) throw Error("결과 표는 8개까지 지원합니다.");
      }
      const text = compare
        ? tables
            .flatMap((t) => t.values.map((row) => row.join("\t")))
            .join("\n")
        : count + "개 문장 실행 완료";
      if (compare && text.length > 8000)
        throw Error("채점 출력은 8천 자까지 지원합니다.");
      self.postMessage({ tables, text });
    } finally {
      db.close();
    }
  } catch (e) {
    self.postMessage({ error: String(e).slice(0, 2000) });
  }
};

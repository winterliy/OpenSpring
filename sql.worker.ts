import init from "sql.js";
import wasm from "sql.js/dist/sql-wasm.wasm?url";

self.onmessage = async ({ data: { source, rows } }) => {
  try {
    const SQL = await init({ locateFile: () => wasm });
    const db = new SQL.Database();
    db.run(
      "PRAGMA hard_heap_limit=33554432; PRAGMA max_page_count=4096; PRAGMA temp_store=MEMORY;",
    );
    if (rows) {
      db.run("CREATE TABLE items(name TEXT,state TEXT,day TEXT)");
      for (const row of rows)
        db.run("INSERT INTO items VALUES (?,?,?)", [
          row.name,
          row.state,
          row.day,
        ]);
    }
    const tables: { columns: string[]; values: string[][] }[] = [];
    let count = 0;
    for (const stmt of db.iterateStatements(source)) {
      if (++count > 40)
        throw Error("한 번에 40개 문장까지 실행할 수 있습니다.");
      const columns = stmt.getColumnNames();
      if (columns.length > 32) throw Error("결과는 32열까지 지원합니다.");
      const values: string[][] = [];
      while (stmt.step()) {
        if (values.length >= 200)
          throw Error("결과가 많습니다. LIMIT 200 이하로 조회하세요.");
        values.push(
          stmt
            .get()
            .map((x) =>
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
    db.close();
    self.postMessage({ tables, text: count + "개 문장 실행 완료" });
  } catch (e) {
    self.postMessage({ error: String(e).slice(0, 2000) });
  }
};

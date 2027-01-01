import { read } from "./input.mjs";
import { createReadStream } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import {
  parseExport,
  limit,
  reconcile,
  report,
  restore,
  snapshot,
} from "./recovery.mjs";

// Preserve empty tables and row order. Never run SQL supplied by an export.
export function drill(expected, archive = snapshot(expected)) {
  const tables = restore(archive);
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("CREATE TABLE rows_in_order (name TEXT, body TEXT); BEGIN");
    const insert = db.prepare("INSERT INTO rows_in_order VALUES (?,?)");
    const actual = {};
    for (const [name, rows] of Object.entries(tables)) {
      actual[name] = [];
      for (const row of rows) insert.run(name, JSON.stringify(row));
    }
    db.exec("COMMIT");
    for (const { name, body } of db
      .prepare("SELECT name,body FROM rows_in_order ORDER BY rowid")
      .iterate())
      actual[name].push(JSON.parse(body));
    return reconcile(expected, actual);
  } finally {
    db.close();
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    if (process.argv.length > 3 || process.argv[2] === "") throw Error();
    const input = await read(process.stdin, limit);
    const expected = parseExport(input);
    const archive = process.argv[2]
      ? await read(createReadStream(process.argv[2]), limit * 2)
      : undefined;
    const result = drill(expected, archive);
    const counts = Object.values(result.counts);
    console.log(
      JSON.stringify({
        ...report({ type: result.ok ? "restore_ok" : "mismatch" }),
        counts,
      }),
    );
    if (!result.ok) process.exitCode = 2;
  } catch {
    console.error(JSON.stringify(report({ type: "restore_failed" })));
    process.exitCode = 1;
  }
}

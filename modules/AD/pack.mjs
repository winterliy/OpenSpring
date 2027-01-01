// Publish a fully written file without replacing a previous backup.
import { open, link, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join, dirname } from "node:path";
import { read } from "./input.mjs";
import {
  limit,
  parseExport,
  snapshot,
  restore,
  reconcile,
} from "./recovery.mjs";

async function save(path, archive) {
  const temp = join(dirname(path), ".os-" + randomUUID());
  const file = await open(temp, "wx", 0o600);
  try {
    try {
      await file.writeFile(archive);
      await file.sync();
    } finally {
      await file.close();
    }
    await link(temp, path);
  } finally {
    await unlink(temp);
  }
}

try {
  const destination = process.argv[2];
  if (process.argv.length !== 3 || !destination) throw Error();
  const source = parseExport(await read(process.stdin, limit));
  const archive = snapshot(source);
  if (!reconcile(source, restore(archive)).ok) throw Error();
  await save(destination, archive);
  console.log(
    JSON.stringify({
      type: "backup_saved",
      alert: false,
      time: new Date().toISOString(),
    }),
  );
} catch {
  console.error(
    JSON.stringify({
      type: "backup_failed",
      alert: true,
      time: new Date().toISOString(),
    }),
  );
  process.exitCode = 1;
}

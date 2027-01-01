import { createInterface } from "node:readline";
import { createMonitor } from "./alerts.mjs";
const monitor = createMonitor();
const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
for await (const line of lines) {
  let event;
  try {
    const data = JSON.parse(line);
    if (
      !["restore_ok", "restore_failed", "mismatch", "check"].includes(data.type)
    )
      throw Error();
    event = { type: data.type };
    if (Object.hasOwn(data, "backupAt")) event.backupAt = data.backupAt;
  } catch {
    event = { type: "restore_failed" };
  }
  for (const change of monitor(event)) console.log(JSON.stringify(change));
}

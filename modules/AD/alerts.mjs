// One instance per backup stream. Only a changed incident state emits an event.
// A successful restore does not establish when the source backup was made.
export function createMonitor({ maxAgeMs = 86_400_000 } = {}) {
  if (!Number.isSafeInteger(maxAgeMs) || maxAgeMs <= 0)
    throw new RangeError("Invalid backup age limit");
  let failure = null;
  let backupAt = null;
  let stale = false;
  let previousTime = 0;

  return function monitor(event, nowMs = Date.now()) {
    if (
      !Number.isSafeInteger(nowMs) ||
      nowMs < previousTime ||
      nowMs > 8_640_000_000_000_000
    )
      throw new RangeError("Invalid monitor time");
    previousTime = nowMs;
    const time = new Date(nowMs).toISOString();
    const records = [];
    const type = event?.type;
    if (type !== "check") {
      const next =
        type === "restore_ok"
          ? null
          : type === "restore_failed" || type === "mismatch"
            ? type
            : "unknown";
      if (next !== failure) {
        records.push({
          type: next ?? "restore_recovered",
          alert: next !== null,
          time,
        });
        failure = next;
      }
    }

    // Failed verification cannot clear an existing stale-backup alarm.
    if (
      (type === "check" || type === "restore_ok") &&
      Object.hasOwn(event, "backupAt")
    ) {
      const date = event.backupAt;
      backupAt =
        Number.isSafeInteger(date) && date >= 0 && date <= nowMs ? date : null;
    }
    if (
      type === "check" ||
      backupAt !== null ||
      Object.hasOwn(event ?? {}, "backupAt")
    ) {
      const isStale = backupAt === null || nowMs - backupAt >= maxAgeMs;
      if (stale !== isStale) {
        records.push({
          type: isStale ? "backup_stale" : "backup_fresh",
          alert: isStale,
          time,
        });
        stale = isStale;
      }
    }
    return records;
  };
}

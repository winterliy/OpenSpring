// Cache immutable text or binary shards. Call read.clear() when the index changes.
// The byte budget estimates retained payloads, excluding keys and in-flight I/O.
export function memoizedShardReader(
  load,
  capacity = 8,
  maxBytes = 8 * 1024 * 1024,
) {
  if (typeof load !== "function") throw TypeError("load");
  if (!Number.isSafeInteger(capacity) || capacity < 1)
    throw RangeError("capacity");
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 0)
    throw RangeError("maxBytes");
  const ready = new Map();
  const pending = new Map();
  let used = 0;

  function read(path) {
    const cached = ready.get(path);
    if (cached) {
      ready.delete(path);
      ready.set(path, cached);
      return cached.promise;
    }
    if (pending.has(path)) return pending.get(path);
    const promise = Promise.resolve()
      .then(() => load(path))
      .then((value) => {
        // A cleared or evicted request can still complete for its original caller.
        if (pending.get(path) !== promise) return value;
        const bytes =
          typeof value === "string"
            ? value.length * 2
            : ArrayBuffer.isView(value)
              ? value.buffer.byteLength
              : value instanceof ArrayBuffer
                ? value.byteLength
                : Infinity;
        if (maxBytes && bytes <= maxBytes) {
          while (ready.size >= capacity || used + bytes > maxBytes) {
            const oldest = ready.keys().next().value;
            used -= ready.get(oldest).bytes;
            ready.delete(oldest);
          }
          ready.set(path, { promise, bytes });
          used += bytes;
        }
        return value;
      })
      .finally(() => {
        if (pending.get(path) === promise) pending.delete(path);
      });
    pending.set(path, promise);
    if (pending.size > capacity) pending.delete(pending.keys().next().value);
    return promise;
  }

  read.clear = () => {
    pending.clear();
    ready.clear();
    used = 0;
  };
  return read;
}

export type Pin = { coords: string; label: string };
export function pinsFor(owner: string | undefined, store: () => Storage) {
  let guest: Pin[] = [];
  function read(): Pin[] {
    if (!owner) return guest;
    const rows: unknown = JSON.parse(store().getItem("osPins") || "[]");
    if (!Array.isArray(rows)) throw Error();
    return rows;
  }
  return {
    list() {
      try {
        return read().filter(
          (p: Pin & { owner?: string }) =>
            p &&
            p.owner === owner &&
            typeof p.label === "string" &&
            typeof p.coords === "string",
        );
      } catch {
        return [];
      }
    },
    write(pins: Pin[]) {
      if (!owner) {
        guest = pins;
        return true;
      }
      try {
        const rows = read().filter(
          (p: Pin & { owner?: string }) => p?.owner !== owner,
        );
        store().setItem(
          "osPins",
          JSON.stringify([
            ...rows,
            ...pins.map(({ label, coords }) => ({ owner, label, coords })),
          ]),
        );
        return true;
      } catch {
        return false;
      }
    },
  };
}

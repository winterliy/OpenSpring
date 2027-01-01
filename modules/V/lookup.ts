type Hit = {
  geometry: { coordinates: [number, number] };
  properties: Record<string, string>;
};
function parsePlaces(data: unknown): Hit[] {
  if (
    !data ||
    typeof data !== "object" ||
    !("features" in data) ||
    !Array.isArray(data.features)
  )
    throw new TypeError("장소 응답 형식이 올바르지 않습니다.");
  const results: Hit[] = [];
  for (const f of data.features) {
    const pair = f?.geometry?.coordinates;
    const props = f?.properties;
    if (
      !Array.isArray(pair) ||
      pair.length !== 2 ||
      !pair.every(Number.isFinite) ||
      Math.abs(pair[0]) > 180 ||
      Math.abs(pair[1]) > 90 ||
      (f.geometry.type !== undefined && f.geometry.type !== "Point") ||
      !props ||
      typeof props !== "object" ||
      Array.isArray(props)
    )
      continue;
    const properties: Record<string, string> = {};
    for (const field of ["name", "city", "state", "country"]) {
      if (typeof props[field] === "string")
        properties[field] = props[field].trim().slice(0, 240);
    }
    results.push({ geometry: { coordinates: [pair[0], pair[1]] }, properties });
    if (results.length === 6) break;
  }
  if (data.features.length && !results.length)
    throw new TypeError("유효한 장소 좌표가 없습니다.");
  return results;
}
export function createLookup(request = fetch, now = Date.now) {
  const cache = new Map<string, { expires: number; features: Hit[] }>();
  const pending = new Map<string, Promise<Hit[]>>();
  let last = -Infinity;
  return function lookup(
    endpoint: string,
    query: string,
    restaurants: boolean,
  ) {
    const url = new URL(endpoint);
    const term = query.normalize("NFC").trim().replace(/\s+/g, " ");
    if (!term) return Promise.resolve<Hit[]>([]);
    url.searchParams.set("q", term);
    url.searchParams.set("limit", "6");
    if (restaurants) url.searchParams.set("osm_tag", "amenity:restaurant");
    const key = url.href;
    const hit = cache.get(key);
    if (hit && hit.expires > now()) return Promise.resolve(hit.features);
    const current = pending.get(key);
    if (current) return current;
    if (now() - last < 1100) return null;
    last = now();
    const job = request(url, {
      signal: AbortSignal.timeout(8000),
      credentials: "omit",
      referrerPolicy: "no-referrer",
    })
      .then(async (response) => {
        if (!response.ok)
          throw new Error("장소 조회 실패 (" + response.status + ")");
        const features = parsePlaces(await response.json());
        cache.delete(key);
        if (cache.size >= 32) cache.delete(cache.keys().next().value!);
        cache.set(key, { expires: now() + 300000, features });
        return features;
      })
      .finally(() => pending.delete(key));
    pending.set(key, job);
    return job;
  };
}
export function directions(from: string, to: string) {
  for (const pair of [from, to]) {
    const [lat, lng] = pair.split(",").map(Number);
    if (
      !/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(pair) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180
    )
      throw new RangeError("출발지와 도착지의 좌표를 확인하세요.");
  }
  const url = new URL("https://www.openstreetmap.org/directions");
  url.searchParams.set("route", from + ";" + to);
  return url.href;
}

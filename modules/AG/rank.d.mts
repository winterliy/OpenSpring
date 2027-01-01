type Hit = { url: string; title: string };
export function refineWebHits<T extends Hit>(
  hits: readonly T[],
  query: string,
): T[];

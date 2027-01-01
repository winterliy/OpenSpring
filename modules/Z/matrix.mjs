import { createInterface } from "node:readline";

const records = new Map();
for await (const line of createInterface({ input: process.stdin })) {
  if (!line.startsWith("OS-QA ")) continue;
  const row = JSON.parse(line.slice(6));
  const key = row.browser + "/" + row.flow;
  if (records.has(key)) throw Error("한 번에 브라우저별 실행 기록 한 세트만 입력하세요.");
  records.set(key, row);
}
console.log("| 환경 | 결과 | 시간(ms) | 요청 | 전송(B) | 중복(B) | GitHub |");
console.log("|---|---|---|---|---|---|---|");
for (const browser of ["chromium", "firefox", "webkit"]) {
  for (const flow of ["studio", "runner"]) {
    const key = browser + "/" + flow;
    const r = records.get(key);
    const fields = r ? [r.status + (r.incomplete ? " (일부 누락)" : ""), r.elapsedMs,
      r.requests, r.transferBytes, r.duplicateBytes, r.githubRequests] : ["미측정","—","—","—","—","—"];
    console.log("| " + [key,...fields].join(" | ") + " |");
  }
}

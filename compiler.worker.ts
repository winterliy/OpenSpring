export {};
self.onmessage = async ({ data: { compiler, source, stdin } }) => {
  try {
    const r = await fetch("https://wandbox.org/api/compile.json", {
      method: "POST",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ compiler, code: source, stdin, save: false }),
      signal: AbortSignal.timeout(22000),
    });
    if (!r.ok) throw Error(String(r.status));
    const data = await r.json();
    const text = [
      data.compiler_message,
      data.program_message,
      data.signal,
      data.error,
    ]
      .filter(Boolean)
      .join("\n");
    if (text.length > 16000) {
      self.postMessage({ error: "출력 한도 16,000자를 초과했습니다." });
      return;
    }
    self.postMessage(
      String(data.status) === "0" && !data.signal && !data.error
        ? { text }
        : { error: text || "컴파일 또는 실행 실패" },
    );
  } catch {
    self.postMessage({
      error: "외부 컴파일러에 연결할 수 없습니다. 잠시 후 다시 시도하세요.",
    });
  }
};

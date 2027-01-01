// The Google script runs only after an explicit request, in an opaque-origin frame.
export function google(host: HTMLElement, query: string, cx: string): void {
  const q = query.trim();
  if (!q) return;
  const doc = host.ownerDocument;
  const link = doc.createElement("a");
  const target = new URL("https://www.google.com/search");
  target.searchParams.set("q", q);
  link.href = target.href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = "Google에서 검색 ↗";
  host.append(link);
  const engine = (cx || "").trim();
  if (!/^[a-zA-Z0-9_-]{1,64}(:[a-zA-Z0-9_-]{1,64})?$/.test(engine)) return;

  const button = doc.createElement("button");
  button.type = "button";
  button.textContent = "Google에 검색어 보내고 결과 보기";
  host.append(button);
  let frame: HTMLIFrameElement | undefined;
  button.onclick = () => {
    if (frame) {
      frame.remove();
      frame = undefined;
      button.textContent = "Google에 검색어 보내고 결과 보기";
      return;
    }
    frame = doc.createElement("iframe");
    frame.title = "Google 프로그래밍 검색 결과";
    frame.referrerPolicy = "no-referrer";
    frame.setAttribute("sandbox", "allow-scripts allow-popups allow-popups-to-escape-sandbox");
    frame.width = "100%";
    frame.height = "600";
    // srcdoc has no URL parameters. Pass the query as HTML text, never script.
    const escaped = q.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    frame.srcdoc = `<!doctype html><html lang="ko"><meta charset="utf-8">
<meta name="referrer" content="no-referrer"><title>Google 검색 결과</title>
<body><p id="status" role="status">결과가 표시되지 않으면 Google에서 검색 링크를 이용하세요.</p>
<span hidden id="term">${escaped}</span><div id="results"></div>
<script>
window.__gcse = {
  parsetags: "explicit",
  callback: function () {
    const element = google.search.cse.element;
    element.render({ div: "results", tag: "searchresults-only", gname: "openspring" });
    element.getElement("openspring").execute(document.getElementById("term").textContent);
    document.getElementById("status").hidden = true;
  }
};
</script>
<script async src="https://cse.google.com/cse.js?cx=${encodeURIComponent(engine)}"></script>
</body></html>`;
    host.append(frame);
    button.textContent = "Google 결과 닫기";
  };
}

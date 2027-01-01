// Print the live article so canvas charts and blob-backed media stay available.
// Scope all overrides to print media. Presentation state stays intact on cancel.
export function pageStyle(slides: boolean) {
  return `
@media print {
  @page { size: A4 ${slides ? "landscape" : "portrait"}; margin: 14mm; }
  html:has(.osPrintRoot), body:has(.osPrintRoot),
  body :has(.osPrintRoot), article.osPrintRoot {
    display: block !important;
    position: static !important;
    overflow: visible !important;
    height: auto !important;
    max-height: none !important;
    width: auto !important;
    min-width: 0 !important;
    max-width: none !important;
    margin: 0 !important;
    padding: 0 !important;
    box-shadow: none !important;
    border: none !important;
    color: black !important;
    background: white !important;
    color-scheme: light;
    --paper: white;
    --title: black;
    --muted: #444;
  }
  body:has(.osPrintRoot) > :not(.osPrintRoot):not(:has(.osPrintRoot)),
  body :has(.osPrintRoot) > :not(.osPrintRoot):not(:has(.osPrintRoot)),
  .osPrintRoot :is(nav, button, iframe, audio, video, .sectionTools, .myNotes, .selectionAction) {
    display: none !important;
  }
  .osPrintRoot.present > [hidden]:not(nav, button, iframe, audio, video, .sectionTools, .myNotes, .selectionAction) { display: revert !important; }
  article.osPrintRoot { font-size: ${slides ? "16pt" : "11pt"} !important; overflow-wrap: anywhere; }
  .osPrintRoot :is(h1,h2,h3,h4,h5,h6) {
    break-before: auto;
    break-after: avoid;
  }
  ${slides ? ".osPrintRoot > :is(h1,h2) ~ :is(h1,h2) { break-before: page; }" : ""}
  .osPrintRoot :is(img,svg,canvas) {
    max-width: 100% !important;
    max-height: ${slides ? "143mm" : "235mm"} !important;
    object-fit: contain;
  }
  .osPrintRoot :is(figure,tr,img,svg,canvas) { break-inside: avoid; }
  .osPrintRoot :is(.tableScroll, pre) { overflow: visible !important; }
  .osPrintRoot pre { white-space: pre-wrap; }
  .osPrintRoot table { width: 100%; table-layout: fixed; }
  .osPrintRoot thead { display: table-header-group; }
  .osPrintRoot p { orphans: 3; widows: 3; }
}`;
}

let cleanup: (() => void) | undefined;

export function mountPrint(host: HTMLElement, root: HTMLElement): void {
  const mode = document.createElement("select");
  mode.setAttribute("aria-label", "인쇄 방식");
  mode.add(new Option("문서 · A4 세로", "document"));
  mode.add(new Option("슬라이드 · A4 가로", "slides"));
  if (root.querySelector(":scope > h1, :scope > h2")) mode.value = "slides";
  const print = document.createElement("button");
  print.type = "button";
  print.textContent = "인쇄 / PDF";
  print.title = "전체 내용을 인쇄하거나 인쇄 창에서 PDF로 저장하세요.";
  print.onclick = () => {
    if (!root.isConnected) return;
    cleanup?.();
    const style = document.createElement("style");
    style.textContent = pageStyle(mode.value === "slides");
    root.classList.add("osPrintRoot");
    document.head.append(style);
    const clear = () => {
      window.removeEventListener("afterprint", clear);
      window.removeEventListener("hashchange", clear);
      root.classList.remove("osPrintRoot");
      style.remove();
      cleanup = undefined;
    };
    cleanup = clear;
    window.addEventListener("afterprint", clear);
    window.addEventListener("hashchange", clear);
    try {
      window.print();
    } catch (error) {
      clear();
      throw error;
    }
  };
  host.append(mode, print);
}

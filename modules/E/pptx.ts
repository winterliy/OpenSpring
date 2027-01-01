import { unzipSync, zipSync, strToU8 } from "fflate";

const slidePattern = /^ppt\/slides\/slide\d+\.xml$/;
const maxInput = 12_000_000;

// Keep opaque package parts intact. Only slide text is editable.
export function readDeck(bytes: Uint8Array) {
  if (bytes.length > maxInput) throw Error();
  const names = new Set<string>();
  let total = 0,
    xmlBytes = 0;
  const parts = unzipSync(bytes, {
    filter({ name, originalSize }) {
      if (name.endsWith("/") && originalSize === 0) return false;
      if (
        names.size >= 2048 ||
        names.has(name) ||
        /[\\\0]|(?:^|\/)(?:\.{1,2}|__proto__|constructor|prototype)(?:\/|$)|^\//i.test(
          name,
        ) ||
        /vbaProject|_xmlsignatures/i.test(name) ||
        (total += originalSize) > 40_000_000 ||
        (slidePattern.test(name) && (xmlBytes += originalSize) > 5_000_000)
      )
        throw Error();
      names.add(name);
      return true;
    },
  });
  const slides = Object.keys(parts)
    .filter((name) => slidePattern.test(name))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  if (
    !slides.length ||
    !parts["ppt/presentation.xml"] ||
    !parts["[Content_Types].xml"]
  )
    throw Error();
  let count = 0;
  const pages = slides.map((name) => {
    const raw = new TextDecoder("utf-8", { fatal: true }).decode(parts[name]);
    if (/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(raw)) throw Error();
    const doc = new DOMParser().parseFromString(raw, "application/xml");
    if (
      doc.documentElement.localName !== "sld" ||
      doc.querySelector("parsererror")
    )
      throw Error();
    const runs = Array.from(doc.getElementsByTagNameNS("*", "t")).filter(
      (el) =>
        el.namespaceURI?.endsWith("/drawingml/2006/main") ||
        el.namespaceURI?.endsWith("/drawingml/main"),
    );
    if (runs.length > 500 || (count += runs.length) > 5000) throw Error();
    const values = runs.map((node) => node.textContent || "");
    return { name, doc, runs, values };
  });
  return {
    pages,
    save() {
      let size = 0;
      for (const { name, doc, runs, values } of pages) {
        let changed = false;
        runs.forEach((node, i) => {
          if (values[i] !== node.textContent) {
            if (/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(values[i])) throw Error();
            node.textContent = values[i];
            changed = true;
          }
        });
        if (changed)
          parts[name] = strToU8(new XMLSerializer().serializeToString(doc));
        size += parts[name].length;
      }
      if (size > 5_000_000) throw Error();
      return zipSync(parts, { level: 1 });
    },
  };
}

export function mountPptx(host: HTMLElement): void {
  const file = document.createElement("input"),
    editor = document.createElement("div"),
    status = document.createElement("output");
  file.type = "file";
  file.accept = ".pptx";
  file.setAttribute("aria-label", "원본 PPTX 선택");
  host.append(
    "PPTX 서식 유지 편집 · 신뢰하는 12 MB 이하 파일만 선택하세요. 원본의 외부 링크와 첨부 자료도 유지됩니다. 긴 문구는 도형을 벗어날 수 있습니다.",
    file,
    status,
    editor,
  );
  file.onchange = async () => {
    const f = file.files?.[0];
    if (!f) return;
    file.disabled = true;
    editor.replaceChildren();
    status.value = "읽는 중…";
    try {
      if (!/\.pptx$/i.test(f.name) || f.size > maxInput) throw Error();
      const deck = readDeck(new Uint8Array(await f.arrayBuffer()));
      const select = document.createElement("select"),
        fields = document.createElement("div"),
        save = document.createElement("button");
      select.setAttribute("aria-label", "슬라이드 파일");
      deck.pages.forEach(({ name }, i) =>
        select.add(new Option(name.split("/").pop(), String(i))),
      );
      const render = () => {
        const { values } = deck.pages[select.selectedIndex];
        fields.replaceChildren();
        if (!values.length) fields.append("편집할 텍스트가 없습니다.");
        values.forEach((value, i) => {
          const field = document.createElement("textarea");
          field.value = value;
          field.maxLength = Math.max(4096, value.length);
          field.setAttribute("aria-label", "텍스트 조각 " + (i + 1));
          field.oninput = () => {
            values[i] = field.value;
          };
          fields.append(field);
        });
      };
      select.onchange = render;
      render();
      status.value = "슬라이드 파일별로 텍스트 조각을 수정하세요.";
      save.type = "button";
      save.textContent = "수정한 PPTX 다운로드";
      save.onclick = () => {
        try {
          const blob = new Blob([new Uint8Array(deck.save())], {
            type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
          });
          const link = document.createElement("a");
          link.href = URL.createObjectURL(blob);
          link.download = f.name.replace(/\.pptx$/i, "-edited.pptx");
          link.click();
          setTimeout(() => URL.revokeObjectURL(link.href), 60000);
          status.value = "다운로드를 요청했습니다.";
        } catch {
          status.value = "문구 길이와 특수 문자를 확인하세요.";
        }
      };
      editor.append(select, fields, save);
    } catch {
      status.value =
        "지원하지 않는 파일입니다. 파일 형식, 크기, 서명 및 매크로 포함 여부를 확인하세요.";
    } finally {
      file.disabled = false;
      file.value = "";
    }
  };
}

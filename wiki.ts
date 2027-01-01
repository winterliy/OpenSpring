import { media, enhance } from "./media";
import { marked } from "marked";
import clean from "dompurify";
export const esc = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const url = encodeURIComponent;
export function parse(Source: string) {
  const head = Source.match(/^---\n([\s\S]*?)\n---(?:\n|$)/)?.[0] || "";
  const field = (k: string) =>
    head.match(new RegExp("^" + k + ": *(.*)$", "m"))?.[1].trim() || "";
  const list = (k: string) =>
    field(k)
      .replace(/^\[|\]$/g, "")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
  const body = Source.slice(head.length);
  return {
    body,
    title: field("title"),
    aliases: list("aliases"),
    desc: field("description"),
    cats: [
      ...new Set([
        ...list("category"),
        ...Array.from(body.matchAll(/\[\[분류:([^\]]+)\]\]/g), (m) => m[1]),
      ]),
    ],
  };
}
let serial = 0;
export async function render(
  root: HTMLElement,
  source: string,
  lookup: Function,
) {
  const id = String(++serial);
  root.dataset.version = id;
  const notes: string[] = [];
  let budget = 32;
  function expand(s: string, stack: string[] = []): string {
    return s.replace(
      /^```[^\n]*\n[\s\S]*?^```|^\[include\((.+?)\)\]$/gm,
      (full, t) => {
        if (!t) return full;
        const p = lookup(t);
        return !p || stack.includes(t) || --budget < 0
          ? "⚠ 포함 오류 " + esc(t)
          : expand(p.body, [...stack, t]);
      },
    );
  }
  const blocks: string[] = [];
  const s = expand(source)
    .replace(
      /^```[^\n]*\n[\s\S]*?^```/gm,
      (b) => "\n\nOSBLOCK" + (blocks.push(b) - 1) + "END\n\n",
    )
    .replace(
      /^(=+)\s+(.+?)\s+\1$/gm,
      (_, a, t) => "#".repeat(Math.min(6, a.length)) + " " + t,
    )
    .replace(/\[br\]/gi, "<br>")
    .replace(/\[clearfix\]/gi, '<br clear="both">')
    .replace(
      /\[\[파일:([^|\]]+)(?:\|width=(\d+))?\]\]/g,
      (_, file, width) =>
        '<img alt="' +
        esc(file) +
        '" src="./images/' +
        url(file) +
        '" ' +
        (width ? 'width="' + width + '"' : "") +
        ">",
    )
    .replace(/\{\{\{#([a-f\d]{6}) (.*?)\}\}\}/gi, '<font color="#$1">$2</font>')
    .replace(/\{\{\{([^\n]+?)\}\}\}/g, (_, v) => "<code>" + esc(v) + "</code>")
    .replace(/__(.+?)__/g, "<u>$1</u>")
    .replace(/\^\^(.+?)\^\^/g, "<sup>$1</sup>")
    .replace(/,,(.+?),,/g, "<sub>$1</sub>")
    .replace(/^\[목차\]$|\[\[분류:[^\]]+\]\]/gm, "")
    .replace(
      /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,
      (_, t, l) =>
        '<a class="' +
        (lookup(t) ? "wiki" : "missing") +
        '" href="#w/' +
        url(t) +
        '" title="' +
        esc(lookup(t)?.desc || t) +
        '">' +
        esc(l || t) +
        "</a>",
    )
    .replace(
      /\[\*\s*([^\]]+)\]/g,
      (_, n) =>
        '<sup><a title="' +
        esc(n) +
        '" href="#note' +
        notes.push(n) +
        '">[' +
        notes.length +
        "]</a></sup>",
    )
    .replace(/'''(.+?)'''/g, "**$1**")
    .replace(/''(.+?)''/g, "*$1*")
    .replace(
      /\{\{\{#!folding (.*?)\n([\s\S]*?)\n\}\}\}/g,
      "<details><summary>$1</summary>\n\n$2\n\n</details>",
    )
    .replace(
      /^\|\|(.+)\|\|$/gm,
      (_, row) => "<tr><td>" + row.split("||").join("</td><td>") + "</td></tr>",
    )
    .replace(/(?:^<tr>.*<\/tr>\n?)+/gm, "\n<table>$&</table>\n\n")
    .replace(/\[math\((.*?)\)\]/g, '<code class="language-math">$1</code>')
    .replace(/OSBLOCK(\d+)END/g, (_, i) => blocks[i] || "");
  root.innerHTML = clean.sanitize(
    marked.parse(s, { async: false, breaks: true }) as string,
    {
      FORBID_TAGS: [
        "style",
        "form",
        "input",
        "button",
        "svg",
        "math",
        "iframe",
      ],
      FORBID_ATTR: ["style", "id", "name"],
      ALLOW_DATA_ATTR: false,
    },
  );
  enhance(root);
  if (notes.length)
    root.insertAdjacentHTML(
      "beforeend",
      "<hr><ol>" +
        notes
          .map((n, i) => '<li id="note' + (i + 1) + '">' + esc(n) + "</li>")
          .join("") +
        "</ol>",
    );
  const toc = document.createElement("details");
  toc.open = true;
  toc.innerHTML = "<summary>목차</summary>";
  const counts: number[] = [];
  root.querySelectorAll("h1,h2,h3,h4,h5,h6").forEach((h, i) => {
    const depth = Number(h.tagName[1]);
    counts.length = depth;
    counts[depth - 1] = (counts[depth - 1] || 0) + 1;
    const num = counts.filter(Boolean).join(".") + ". ";
    h.id = "section" + i;
    h.prepend(num);
    const a = document.createElement("a");
    a.textContent = h.textContent;
    a.href = "#" + h.id;
    a.style.paddingLeft = (depth - 1) * 12 + "px";
    toc.append(a);
    h.addEventListener("click", () => {
      const hide = h.classList.toggle("closed");
      for (
        let n = h.nextElementSibling;
        n && !/^H[1-6]$/.test(n.tagName);
        n = n.nextElementSibling
      )
        (n as HTMLElement).hidden = hide;
    });
  });
  if (counts.length) root.prepend(toc);
  for (const el of root.querySelectorAll("code[class]")) {
    const kind = el.className.replace("language-", ""),
      data = el.textContent.trim();
    const target = el.parentElement?.tagName === "PRE" ? el.parentElement : el;
    const box = document.createElement("div");
    if (root.dataset.version !== id) return;
    try {
      if (
        ["photo", "gallery", "video", "audio", "youtube", "link"].includes(kind)
      ) {
        media(box, kind, data);
      } else if (kind === "mermaid") {
        if (/%%|^\s*---|\bclick\b|<|javascript:/im.test(data))
          throw Error("허용되지 않는 Mermaid 지시문");
        const m = (await import("mermaid")).default;
        m.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          suppressErrorRendering: true,
        });
        const { svg } = await m.render("diagram" + ++serial, data);
        box.innerHTML = clean.sanitize(svg, {
          USE_PROFILES: { svg: true, svgFilters: true },
          ADD_TAGS: ["foreignObject", "div", "span", "p"],
          FORBID_TAGS: ["a", "image", "use"],
        });
      } else if (kind === "chart" || kind === "graph") {
        const Chart = (await import("chart.js/auto")).default;
        const { type, labels, values, label } = JSON.parse(data);
        if (
          !["line", "bar", "pie", "doughnut", "radar"].includes(type) ||
          !Array.isArray(labels) ||
          !Array.isArray(values) ||
          !values.every(Number.isFinite) ||
          values.length !== labels.length ||
          values.length > 500
        )
          throw Error("차트 데이터 오류");
        const canvas = document.createElement("canvas");
        box.append(canvas);
        target.replaceWith(box);
        new Chart(canvas, {
          type,
          data: {
            labels,
            datasets: [
              {
                label: label || "값",
                data: values,
                borderColor: "#00a875",
                backgroundColor: ["#00bc74", "#4588ef", "#ffb54b", "#9269db"],
              },
            ],
          },
        });
        continue;
      } else if (kind === "math") {
        const katex = (await import("katex")).default;
        katex.render(data, box, { trust: false });
      } else continue;
      target.replaceWith(box);
    } catch (e) {
      target.before("⚠ " + String(e));
    }
  }
}

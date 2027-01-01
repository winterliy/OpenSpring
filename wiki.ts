import { parseInclude } from "./modules/A/arguments";
import { sectionBody } from "./modules/A/sections";
import { addon } from "./addons";
import { media, enhance } from "./media";
import { Marked } from "marked";
import clean from "dompurify";
// Parse --text-- at the Markdown inline stage so code, escapes and link URLs stay literal.
const marked = new Marked({
  extensions: [
    {
      name: "namuStrike",
      level: "inline",
      start(src) {
        return src.indexOf("--");
      },
      tokenizer(src) {
        const match =
          /^--(?![-\s])((?:\\[^\n]|[^\\\n-]|-(?!-))+?)(?<!\s)--(?!-)/.exec(src);
        if (!match) return;
        return {
          type: "namuStrike",
          raw: match[0],
          tokens: this.lexer.inlineTokens(match[1]),
        };
      },
      renderer(token) {
        return "<del>" + this.parser.parseInline(token.tokens!) + "</del>";
      },
    },
  ],
});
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
/** 작성자가 칠한 칸 위에서 글자가 읽히도록 배경이 밝은지 판단한다 */
function brightness(color: string) {
  const hex = color.replace(/^#(.)(.)(.)$/, "#$1$1$2$2$3$3");
  const parts = /^#[\da-f]{6}$/i.test(hex)
    ? [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
    : (color.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
  if (parts.length < 3) return null;
  const [r, g, b] = parts.map((v) => (v / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18;
}
export async function render(
  root: HTMLElement,
  source: string,
  lookup: Function,
) {
  const id = String(++serial);
  root.dataset.version = id;
  const notes: string[] = [];
  const named = new Map<string, number>();
  // A preview can change between renders. Keep both hits and misses local.
  const documents = new Map<
    string,
    { body?: string; desc?: string } | undefined
  >();
  function resolve(title: string) {
    if (!documents.has(title)) documents.set(title, lookup(title));
    return documents.get(title);
  }
  let budget = 32;
  const blocks: string[] = [];
  // Mask fenced code before expanding includes or substituting parameters.
  function protect(text: string) {
    return text.replace(
      /^ {0,3}((`|~)\2{2,})[^\n]*\n[\s\S]*?^ {0,3}\1\2*[ \t]*\r?$|^\{\{\{#!syntax ([a-z0-9_+-]+)\r?\n([\s\S]*?)^\}\}\}\r?$/gim,
      (raw, _, marker, lang, content) =>
        "\n\nOSBLOCK" +
        (blocks.push(lang ? "```" + lang + "\n" + content + "```" : raw) - 1) +
        "END\n\n",
    );
  }
  let remaining = 1_000_000;
  function expand(s: string, stack: string[] = []): string {
    return s.replace(
      /^\[include\((.+?)\)\][ \t]*\r?$|^!\[\[([^\]#|\n]+)(?:#([^\]|\n]+))?\]\][ \t]*\r?$/gim,
      (_, t, embedded, section) => {
        const { name, args } = embedded
          ? { name: embedded.trim(), args: new Map<string, string>() }
          : parseInclude(t);
        if (!name || budget <= 0 || stack.includes(name))
          return "⚠ 포함 오류 " + esc(name);
        const p = resolve(name);
        if (!p) return "⚠ 포함 오류 " + esc(name);
        budget--;
        const body = p.body || "";
        const selected = section ? sectionBody(body, section) : body;
        if (selected === undefined) return "⚠ 문단 없음 " + esc(section);
        remaining -= selected.length;
        if (remaining < 0) return "⚠ 포함 크기 초과";
        const value = protect(selected).replace(
          /`[^`\n]*`|@([^@=\n]+)(?:=([^@\n]*))?@/g,
          (full, k, d, offset, text) => {
            if (!k) return full;
            if (!args.has(k.trim()) && d === undefined && /[.\s]/.test(k))
              return full;
            let arg = args.get(k.trim()) ?? d ?? "";
            if (
              arg.includes(",") &&
              text
                .slice(text.lastIndexOf("\n", offset) + 1, offset)
                .toLowerCase()
                .startsWith("[include(")
            ) {
              arg = arg.replaceAll("\\", "\\\\").replaceAll(",", "\\,");
            }
            remaining -= Math.max(0, arg.length - full.length);
            return remaining < 0 ? "" : arg;
          },
        );
        return remaining < 0
          ? "⚠ 포함 크기 초과"
          : expand(value, [...stack, name]);
      },
    );
  }
  let folding = 0;
  const s = expand(protect(source))
    .replace(/`[^`\n]+`/g, (b) => "OSBLOCK" + (blocks.push(b) - 1) + "END")
    .replace(/^##(?![# ]).*$/gm, "")
    .replace(
      /^\[youtube\(([\w-]{11})(?:,[^\]]*)?\)\]$/gim,
      (_, id) =>
        "\n\nOSBLOCK" +
        (blocks.push("```youtube\nhttps://youtu.be/" + id + "\n```") - 1) +
        "END\n\n",
    )
    .replace(/\[pagecount\]/gi, () =>
      String(document.body.dataset.postCount || 0),
    )
    .replace(/\[lastmodified\]/gi, () => esc(root.dataset.modified || "미게시"))
    .replace(/\[date\]/gi, () => new Date().toLocaleDateString("ko-KR"))
    .replace(/\[(age|dday)\((\d{4}-\d\d-\d\d)\)\]/gi, (all, kind, d) => {
      const today = new Date(),
        start = new Date(d + "T00:00:00Z");
      if (!Number.isFinite(+start)) return all;
      if (kind.toLowerCase() === "dday")
        return String(
          (Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) -
            +start) /
            86400000,
        );
      return String(
        today.getFullYear() -
          start.getUTCFullYear() -
          Number(
            today.getMonth() * 100 + today.getDate() <
              start.getUTCMonth() * 100 + start.getUTCDate(),
          ),
      );
    })
    .replace(
      /\[\[(:?https?:\/\/[^\s\]|]+)(?:\|([^\]]+))?\]\]/gi,
      (_, href, label) =>
        '<a href="' +
        esc(href.replace(/^:/, "")) +
        '">' +
        esc(label || href) +
        " ↗</a>",
    )
    .replace(
      /\[anchor\(([^)]+)\)\]/gi,
      (_, a) => '<span class="anchor-' + url(a) + '"></span>',
    )
    .replace(
      /\[\[#([^|\]]+)(?:\|([^\]]+))?\]\]/g,
      (_, a, l) => '<a href="#anchor/' + url(a) + '">' + esc(l || a) + "</a>",
    )
    .replace(/\{\{\{([+-][1-5]) (.*?)\}\}\}/g, '<font size="$1">$2</font>')
    .replace(/^\[(?:목차|toc|각주|footnote)\]$/gim, "")
    .replace(
      /^(={1,6})# (.+?) #\1$/gm,
      (_, a, t) => "#".repeat(a.length) + ' <span class="osClosed"></span>' + t,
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
      /\[badge\(([^)\n]+)\)\]/gi,
      (_, v) =>
        '<span class="badge ' +
        (/완료|승인/.test(v)
          ? "ok"
          : /중요|주의/.test(v)
            ? "bad"
            : /검토|대기/.test(v)
              ? "pending"
              : "info") +
        '">' +
        esc(v) +
        "</span>",
    )
    .replace(
      /\[\[([^|\]#\n]+)#([^|\]\n]+)(?:\|([^\]]+))?\]\]/g,
      (_, name, section, label) =>
        '<a class="wiki" href="#w/' +
        url(name) +
        "/" +
        (/^\d+$/.test(section)
          ? Math.max(0, Number(section) - 1)
          : url(section)) +
        '" title="' +
        esc(name) +
        '">' +
        esc(label || name + " §" + section) +
        "</a>",
    )
    .replace(
      /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,
      (_, t, l) =>
        '<a class="' +
        (resolve(t) ? "wiki" : "missing") +
        '" href="#w/' +
        url(t) +
        '" title="' +
        esc(resolve(t)?.desc || t) +
        '">' +
        esc(l || t) +
        "</a>",
    )
    .replace(/\[\*([^\s\]]*)\s*([^\]]*)\]/g, (_, name, n) => {
      const index = (name && named.get(name)) || notes.push(n || name);
      if (name) named.set(name, index);
      return (
        '<sup><a title="' +
        esc(notes[index - 1]) +
        '" href="#note' +
        index +
        '">[' +
        index +
        "]</a></sup>"
      );
    })
    .replace(
      /\[ruby\(([^,]+),\s*ruby=([^)]+)\)\]/gi,
      "<ruby>$1<rt>$2</rt></ruby>",
    )
    .replace(/\[datetime\]/gi, () => new Date().toLocaleString("ko-KR"))
    .replace(/'''(.+?)'''/g, "**$1**")
    .replace(/''(.+?)''/g, "*$1*")
    .replace(/^\{\{\{#!folding (.+)$|^\}\}\}$/gm, (line, label) => {
      if (label) {
        folding++;
        return "<details><summary>" + label + "</summary>\n";
      }
      if (!folding) return line;
      folding--;
      return "\n</details>\n";
    })
    .replace(
      /^\|\|(.+)\|\|$/gm,
      (_, row) =>
        "<tr>" +
        row
          .split("||")
          .map((cell: string) => {
            let attrs = "";
            const text = cell.replace(
              /^(?:<(?:-\d+|\|\d+|:|\(|\)|#\w+|(?:table|row|col)?bgcolor=#\w+|(?:table)?width=\d+%?)>)+/,
              (part) => {
                for (const [, tag] of part.matchAll(/<([^>]+)>/g)) {
                  if (/^-\d+$/.test(tag))
                    attrs += ' colspan="' + Math.min(100, +tag.slice(1)) + '"';
                  if (/^\|\d+$/.test(tag))
                    attrs += ' rowspan="' + Math.min(100, +tag.slice(1)) + '"';
                  if (tag === ":" || tag === "(" || tag === ")")
                    attrs +=
                      ' align="' +
                      (tag === ":"
                        ? "center"
                        : tag === "("
                          ? "left"
                          : "right") +
                      '"';
                  if (/^(bgcolor=)?#[0-9a-f]{3,6}$/i.test(tag))
                    attrs += ' bgcolor="' + tag.replace("bgcolor=", "") + '"';
                  if (
                    /^(?:table|row|col)bgcolor=#(?:[a-f0-9]{3}|[a-f0-9]{6})$|^tablewidth=\d{1,4}%?$/i.test(
                      tag,
                    )
                  )
                    attrs +=
                      ' class="os-' +
                      tag
                        .replace("=", "-")
                        .replace("#", "")
                        .replace("%", "pct") +
                      '"';
                  if (tag.startsWith("width="))
                    attrs += ' width="' + tag.slice(6) + '"';
                }
                return "";
              },
            );
            return "<td" + attrs + ">" + text + "</td>";
          })
          .join("") +
        "</tr>",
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
  for (const cell of root.querySelectorAll<HTMLTableCellElement>(
    "td[class^='os-']",
  )) {
    const table = cell.closest("table");
    if (!table) continue;
    const match = /^os-(table|row|col)bgcolor-([a-f0-9]{3}|[a-f0-9]{6})$/i.exec(
      cell.className,
    );
    if (match) {
      const color = "#" + match[2];
      if (match[1] === "table") table.style.backgroundColor = color;
      else if (match[1] === "row")
        cell.parentElement!.style.backgroundColor = color;
      else
        for (const row of table.rows)
          row.cells[cell.cellIndex]?.style.setProperty(
            "background-color",
            color,
          );
    }
    const width = /^os-tablewidth-(\d{1,4})(pct)?$/.exec(cell.className);
    if (width) table.style.width = width[1] + (width[2] ? "%" : "px");
  }
  for (const cell of root.querySelectorAll<HTMLTableCellElement>("td, th")) {
    const own = (el: HTMLElement | null) =>
      el?.style.backgroundColor || el?.getAttribute("bgcolor") || "";
    const light = brightness(
      own(cell) || own(cell.parentElement) || own(cell.closest("table")),
    );
    if (light !== null) cell.classList.add(light ? "onLight" : "onDark");
  }
  enhance(root);
  if (notes.length)
    root.insertAdjacentHTML(
      "beforeend",
      '<hr class="noteBoundary"><ol>' +
        notes
          .map((n, i) => '<li id="note' + (i + 1) + '">' + esc(n) + "</li>")
          .join("") +
        "</ol>",
    );
  function fold(parent: Element) {
    const levels: number[] = [];
    for (const item of Array.from(parent.children) as HTMLElement[]) {
      if (item.matches(".noteBoundary")) levels.length = 0;
      if (item.matches("h1,h2,h3,h4,h5,h6")) {
        const depth = Number(item.tagName[1]);
        while (levels.length && levels[levels.length - 1] >= depth)
          levels.pop();
        item.hidden = !!levels.length;
        item.setAttribute(
          "aria-expanded",
          String(!item.classList.contains("closed")),
        );
        if (item.classList.contains("closed")) levels.push(depth);
      } else if (levels.length || item.hasAttribute("data-folded")) {
        item.hidden = !!levels.length;
        item.toggleAttribute("data-folded", item.hidden);
      }
    }
  }
  const parents = new Set<Element>();
  function reveal(target: Element) {
    for (const parent of parents)
      if (parent.contains(target)) {
        for (
          let n = target.previousElementSibling;
          n;
          n = n.previousElementSibling
        )
          if (n.matches("h1,h2,h3,h4,h5,h6")) n.classList.remove("closed");
        fold(parent);
      }
    target.scrollIntoView();
  }
  root
    .querySelectorAll<HTMLAnchorElement>('sup a[href^="#note"]')
    .forEach((ref, i) => {
      if (!/^#note\d+$/.test(ref.hash)) return;
      const note = root.querySelector(ref.hash);
      if (!note) return;
      ref.id = "ref" + i;
      const back = document.createElement("a");
      back.href = "#" + ref.id;
      back.textContent = " ↩" + (i + 1);
      back.onclick = (e) => {
        e.preventDefault();
        reveal(ref.closest("p,li") || ref);
      };
      ref.onclick = (e) => {
        e.preventDefault();
        reveal(note);
      };
      note.append(back);
    });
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
    h.setAttribute("data-number", "s-" + num.slice(0, -2));
    h.setAttribute("data-title", h.textContent || "");
    if (h.querySelector(".osClosed")) h.classList.add("closed");
    parents.add(h.parentElement!);
    h.addEventListener("reveal", () => reveal(h));
    h.prepend(num);
    const a = document.createElement("a");
    a.textContent = h.textContent;
    a.href = "#" + h.id;
    a.style.paddingLeft = (depth - 1) * 12 + "px";
    toc.append(a);
    a.onclick = (e) => {
      e.preventDefault();
      reveal(h);
    };
    h.addEventListener("click", (e) => {
      if ((e.target as Element).closest("a,button")) return;
      h.classList.toggle("closed");
      fold(h.parentElement!);
    });
  });
  parents.forEach(fold);
  if (counts.length) root.prepend(toc);
  root.querySelectorAll<HTMLAnchorElement>('a[href^="#anchor/"]').forEach(
    (a) =>
      (a.onclick = (e) => {
        e.preventDefault();
        root
          .getElementsByClassName("anchor-" + a.hash.slice(8))[0]
          ?.scrollIntoView();
      }),
  );

  let checklist = 0,
    uiIndex = 0;
  for (const el of root.querySelectorAll("code[class]")) {
    const kind = el.className.replace("language-", ""),
      data = el.textContent.trim();
    const target = el.parentElement?.tagName === "PRE" ? el.parentElement : el;
    const box = document.createElement("div");
    if (root.dataset.version !== id) return;
    try {
      if (
        [
          "photo",
          "gallery",
          "video",
          "audio",
          "youtube",
          "link",
          "embed",
        ].includes(kind)
      ) {
        media(box, kind, data);
      } else if (kind === "web-example") {
        (await import("./playground")).view(box, data);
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
      } else if (
        !(await addon(
          box,
          kind,
          data,
          kind === "ui" && root.dataset.doc
            ? "os:db:" + JSON.stringify([root.dataset.doc, uiIndex++, data])
            : kind === "checklist" && root.dataset.doc
              ? "osChecklist:" +
                JSON.stringify([root.dataset.doc, checklist++, data])
              : "",
        ))
      )
        continue;
      target.replaceWith(box);
    } catch (e) {
      target.before("⚠ " + String(e));
    }
  }
}

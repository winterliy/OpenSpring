import { addon } from "./addons";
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
  const named = new Map<string, number>();
  let budget = 32;
  function expand(s: string, stack: string[] = []): string {
    return s.replace(
      /^```[^\n]*\n[\s\S]*?^```|^\[include\((.+?)\)\]$/gm,
      (full, t) => {
        if (!t) return full;
        const [name, ...params] = t.split(",").map((x: string) => x.trim());
        const p = lookup(name);
        const args = new Map(
          params.map((x: string) => [
            x.split("=")[0],
            x.slice(x.indexOf("=") + 1),
          ]),
        );
        t = name;
        return !p || stack.includes(t) || --budget < 0
          ? "⚠ 포함 오류 " + esc(t)
          : expand(
              p.body.replace(
                /@([^@=\n]+)(?:=([^@\n]*))?@/g,
                (_: string, k: string, d: string) => args.get(k) ?? d ?? "",
              ),
              [...stack, t],
            );
      },
    );
  }
  const blocks: string[] = [];
  let folding = 0;
  const s = expand(source)
    .replace(
      /^\{\{\{#!syntax ([a-z0-9_+-]+)\n([\s\S]*?)^\}\}\}$/gim,
      (_, lang, content) => "```" + lang + "\n" + content + "```",
    )
    .replace(
      /^```[^\n]*\n[\s\S]*?^```/gm,
      (b) => "\n\nOSBLOCK" + (blocks.push(b) - 1) + "END\n\n",
    )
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
      /\[\[([^|\]#\n]+)#(\d+)(?:\|([^\]]+))?\]\]/g,
      (_, name, section, label) =>
        '<a class="wiki" href="#w/' +
        url(name) +
        "/" +
        Math.max(0, Number(section) - 1) +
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
        (lookup(t) ? "wiki" : "missing") +
        '" href="#w/' +
        url(t) +
        '" title="' +
        esc(lookup(t)?.desc || t) +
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
              /^(?:<(?:-\d+|\|\d+|:|\(|\)|#\w+|bgcolor=#\w+|width=\d+%?)>)+/,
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

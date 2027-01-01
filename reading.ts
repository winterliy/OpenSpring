import { esc, url, parse } from "./wiki";
import type { Doc } from "./portal";
const sections = (s: string) =>
  Array.from(
    s.matchAll(/^```[^\n]*\n[\s\S]*?^```|^(#{1,6}|={1,6})#?[ \t]+(.+)$/gm),
  ).filter((m) => m[1]);
export function jumpToSection(area: HTMLTextAreaElement, id: string) {
  if (!/^\d+$/.test(id)) return;
  const body = parse(area.value).body;
  const all = sections(body),
    m = all[Number(id)];
  if (!m) return;
  const start = area.value.length - body.length;
  const end =
    all.slice(Number(id) + 1).find((x) => x[1].length <= m[1].length)?.index ??
    body.length;
  area.focus();
  area.setSelectionRange(start + m.index!, start + end);
}
export function reading(
  root: HTMLElement,
  doc: Doc,
  posts: Doc[],
  refs: Doc[],
  cards: (ps: Doc[]) => string,
) {
  const nav = root.previousElementSibling!;
  const raw = document.createElement("button");
  raw.textContent = "원문";
  raw.onclick = () => {
    const d = document.createElement("dialog");
    d.innerHTML =
      '<button>닫기</button>　<a download="' +
      esc(doc.Path.split("/").pop() || doc.Title + ".ispr") +
      '">.ispr 다운로드</a><pre>' +
      esc(doc.Source) +
      "</pre>";
    const blob = URL.createObjectURL(new Blob([doc.Source]));
    d.querySelector("a")!.href = blob;
    d.onclose = () => {
      URL.revokeObjectURL(blob);
      d.remove();
    };
    d.querySelector("button")!.onclick = () => d.close();
    document.body.append(d);
    d.showModal();
  };
  nav.append(raw);
  const family = posts.filter(
    (x) =>
      x.Title.startsWith(doc.Title + "/") ||
      doc.Title.startsWith(x.Title + "/"),
  );
  if (family.length)
    nav.insertAdjacentHTML(
      "afterend",
      "<div>관련 상하위 문서　" +
        family
          .map(
            (p) => '<a href="#w/' + url(p.Title) + '">' + esc(p.Title) + "</a>",
          )
          .join(" · ") +
        "</div>",
    );
  const nodes = root.querySelectorAll<HTMLElement>("h1,h2,h3,h4,h5,h6");
  const canEdit = nodes.length === sections(doc.body).length;
  nodes.forEach((h, i) => {
    const tools = document.createElement("span");
    tools.className = "sectionTools";
    const permalink = "#w/" + url(doc.Title) + "/" + i;
    tools.innerHTML =
      '<a href="' +
      permalink +
      '">§</a> ' +
      (canEdit
        ? '<a href="#writer/' + url(doc.Title) + "/" + i + '">편집</a>'
        : "");
    tools.onclick = (e) => e.stopPropagation();
    tools.querySelector("a")!.onclick = async (e) => {
      e.preventDefault();
      const address = new URL(permalink, location.href).href;
      try {
        await navigator.clipboard.writeText(address);
        tools.querySelector("a")!.textContent = "복사됨";
      } catch {
        prompt("문단 주소", address);
      }
    };
    h.append(tools);
  });
  const id = location.hash.split("/")[2];
  if (id) {
    let name = id;
    try {
      name = decodeURIComponent(id);
    } catch {}
    const h =
      nodes[Number(id)] ||
      Array.from(nodes).find(
        (x) => x.dataset.number === name || x.dataset.title === name,
      );
    h?.dispatchEvent(new Event("reveal"));
  }
  root.querySelectorAll<HTMLAnchorElement>("a.wiki,sup a").forEach((a) => {
    const tip = document.createElement("span");
    tip.className = "tip";
    tip.textContent = a.title;
    a.removeAttribute("title");
    a.append(tip);
  });
  const h = document.querySelector("#refs")!;
  const results = document.createElement("div");
  h.after(results);
  const select = document.createElement("select");
  select.ariaLabel = "역링크 필터";
  select.innerHTML =
    "<option>전체</option><option>일반 링크</option><option>문서 포함</option><option>넘겨주기</option>";
  h.append(select);
  function draw() {
    results.innerHTML = cards(
      refs.filter(
        (x) =>
          !select.selectedIndex ||
          select.selectedIndex ===
            (/^#(redirect|넘겨주기)/i.test(x.body)
              ? 3
              : [doc.Title, ...doc.aliases].some((t) =>
                    x.body.includes("[include(" + t),
                  )
                ? 2
                : 1),
      ),
    );
  }
  select.onchange = draw;
  draw();
}
export function editTools(area: HTMLTextAreaElement, update: () => void) {
  const bar = document.createElement("div");
  bar.className = "editBar";
  bar.innerHTML =
    '<small></small><input placeholder="찾기" aria-label="찾을 문자열"><input placeholder="바꾸기" aria-label="바꿀 문자열"><button>다음 찾기</button><button>모두 바꾸기</button><button>화면 확장</button>';
  area.parentElement!.before(bar);
  const [q, r] = bar.querySelectorAll("input"),
    [find, replace, full] = bar.querySelectorAll("button");
  const status = () => {
    const before = area.value.slice(0, area.selectionStart).split("\n");
    bar.querySelector("small")!.textContent =
      "줄 " +
      before.length +
      " · 열 " +
      (before.at(-1)!.length + 1) +
      " / 전체 " +
      area.value.split("\n").length +
      "줄 · 공백 제외 " +
      area.value.replace(/\s/g, "").length +
      "자";
  };
  for (const event of ["input", "keyup", "click", "select"])
    area.addEventListener(event, status);
  status();
  find.onclick = () => {
    if (!q.value) return;
    let i = area.value.indexOf(q.value, area.selectionEnd);
    if (i < 0) i = area.value.indexOf(q.value);
    if (i < 0) {
      bar.querySelector("small")!.textContent = "일치하는 문자열 없음";
      return;
    }
    area.focus();
    area.setSelectionRange(i, i + q.value.length);
  };
  replace.onclick = () => {
    if (q.value) {
      area.value = area.value.split(q.value).join(r.value);
      update();
      status();
    }
  };
  full.onclick = () => {
    const state = area.parentElement!.classList.toggle("wide");
    full.textContent = state ? "원래 크기" : "화면 확장";
  };
}

import { findTitles, catalog, bulkNames } from "./bulk";
import { answer } from "./answers";
import { youtube } from "./youtube";
import { vote } from "./topics";
import { names as serviceNames } from "./catalog";
import repositories from "./repositories.json";
import MiniSearch from "minisearch";
import Hangul from "hangul-js";
import { esc, url } from "./wiki";
import { suggestBox } from "./suggest";
import { linkStats } from "./relevance";
import { references, type Doc } from "./portal";

const norm = (s: string) =>
  s.normalize("NFC").toLowerCase().replace(/\s+/g, "");
const initial = (s: string) =>
  s.replace(
    /[가-힣]/g,
    (c) =>
      "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"[
        Math.floor((c.charCodeAt(0) - 44032) / 588)
      ],
  );
const keys = "qwertyuiopasdfghjklzxcvbnmQWERTOP";
const letters =
  "ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔㅁㄴㅇㄹㅎㅗㅓㅏㅣㅋㅌㅊㅍㅠㅜㅡㅃㅉㄸㄲㅆㅒㅖ";
function convert(q: string) {
  if (!/^[a-zA-Z ]+$/.test(q)) return q;
  return Hangul.assemble(
    [...q].map(
      (c) =>
        letters[keys.indexOf(c)] || letters[keys.indexOf(c.toLowerCase())] || c,
    ),
  );
}
export function bestExcerpt(raw: string, description: string, terms: string[]) {
  const text = raw
    .replace(/^`{3}[^]*?^`{3}/gm, " ")
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
    .replace(/[\[\]#*`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const lower = text.toLowerCase();
  const keys = [...new Set(terms.map((s) => s.toLowerCase()).filter(Boolean))];
  let score = 0,
    best = -1;
  for (const k of keys) {
    let pos = lower.indexOf(k);
    for (let i = 0; i < 24 && pos >= 0; i++) {
      const start = Math.max(0, pos - 36);
      const span = lower.slice(start, start + 138);
      const points = keys.reduce((n, t) => n + Number(span.includes(t)), 0);
      if (points > score) {
        score = points;
        best = start;
      }
      pos = lower.indexOf(k, pos + k.length);
    }
  }
  if (best < 0) return description;
  return (
    (best ? "…" : "") +
    text.slice(best, best + 138) +
    (best + 138 < text.length ? "…" : "")
  );
}
function markTerms(s: string, terms: string[]) {
  const parts = terms
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!parts.length) return esc(s);
  return s
    .split(new RegExp("(" + parts.join("|") + ")", "ig"))
    .map((piece, i) => (i % 2 ? "<mark>" + esc(piece) + "</mark>" : esc(piece)))
    .join("");
}
export function searchSetup(posts: Doc[], input: HTMLInputElement) {
  const stats = linkStats(posts, references);
  const index = new MiniSearch({ fields: ["title", "body"], idField: "title" });
  index.addAll(posts.map((p) => ({ title: p.Title, body: p.Source })));
  const docs = posts.map((p) => ({
    p,
    t: [p.Title, ...p.aliases].map(norm),
    b: norm(p.body),
    cats: p.cats.map(norm),
  }));
  const history = () => JSON.parse(localStorage.osQueries || "[]") as string[];
  suggestBox(
    input,
    (text) => {
      const q = norm(text),
        alt = norm(convert(text));
      const hit = (x: string) =>
        x.includes(q) || initial(x).includes(q) || x.includes(alt);
      const past = history().filter((x) => hit(norm(x)));
      const titles = docs
        .filter(({ t }) => t.some(hit))
        .map((d) => d.p.Title)
        .filter((x) => !past.includes(x))
        .sort(
          (a, b) =>
            Number(norm(b).startsWith(q)) - Number(norm(a).startsWith(q)),
        );
      // 입력 전에는 최근 검색어만, 기록이 없으면 문서를 제안
      return [
        ...past.map((text) => ({ text, past: true })),
        ...(q || !past.length ? titles : []).map((text) => ({
          text,
          past: false,
        })),
      ].slice(0, 10);
    },
    (text) => {
      localStorage.osQueries = JSON.stringify(
        text === undefined ? [] : history().filter((x) => x !== text),
      );
    },
  );
  input.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing && e.shiftKey) {
      e.preventDefault();
      const hit = docs.find((d) => d.t.includes(norm(input.value)));
      location.hash = hit
        ? "w/" + url(hit.p.Title)
        : "search/" + url(input.value);
    }
  };
  return async function search(main: HTMLElement, q: string) {
    const host = document.createElement("div");
    main.replaceChildren(host);
    const [, , scope = "all", order = "score", num = "1"] =
      location.hash.split("/");
    const href = (s = scope, o = order, n = 1, text = q) =>
      "#search/" + url(text) + "/" + s + "/" + o + "/" + n;
    const term = url(q);
    const tab = (id: string, label: string) =>
      `<a href="${href(id)}" ${scope === id ? 'class="active" aria-current="page"' : ""}>${label}</a>`;
    const outbound = (label: string, path: string) =>
      `<a target="_blank" rel="noopener noreferrer" href="${esc(path + term)}">${label}<sup aria-label="새 창">↗</sup></a>`;
    const naver = (where: string) =>
      "https://search.naver.com/search.naver?where=" + where + "&query=";
    const opts = [
      ["title", "제목"],
      ["body", "본문"],
      ["cat", "분류"],
      ["media", "미디어"],
      ["repos", "저장소"],
      ["external", "외부 검색"],
    ];
    host.innerHTML = `<nav class="scopes" aria-label="분야별 검색"><div class="scopeRail">
      ${tab("all", "통합")}${tab("web", "웹")}
      ${outbound("AI", "https://chatgpt.com/?q=")}
      <a href="#dictionary/${term}">어학사전</a>
      ${tab("news", "뉴스")}
      ${tab("clip", serviceNames.clip)}
      ${tab("image", "이미지")}${tab("blog", "블로그")}${tab("cafe", "카페")}
      ${tab("qa", serviceNames.qa)}
      ${tab("video", "동영상")}${tab("youtube", "유튜브")}
      ${tab("shop", "쇼핑")}
      ${opts
        .filter(([id]) => id === scope)
        .map(([id, name]) => tab(id, name))
        .join("")}
    </div><details class="scopeMore"><summary aria-label="검색 더보기">•••</summary><div>
      <a href="#places/${term}">지도</a>
      ${outbound("인플루언서", naver("influencer"))}
      <strong>검색옵션</strong>
      ${opts.map(([id, name]) => tab(id, name)).join("")}
    </div></details></nav>`;
    const more = host.querySelector<HTMLDetailsElement>(".scopeMore")!;
    more.onkeydown = (e) => {
      if (e.key === "Escape") {
        more.open = false;
        more.querySelector("summary")!.focus();
      }
    };
    more.addEventListener("focusout", (e) => {
      if (!more.contains(e.relatedTarget as Node)) more.open = false;
    });
    more.onclick = (e) => {
      if ((e.target as Element).closest("a")) more.open = false;
    };
    const rail = host.querySelector<HTMLElement>(".scopeRail")!;
    const active = rail.querySelector<HTMLElement>(".active");
    if (active) rail.scrollLeft = active.offsetLeft - rail.clientWidth / 2;

    if (q && localStorage.osSaveQueries !== "off")
      localStorage.osQueries = JSON.stringify(
        [q, ...history().filter((s) => s !== q)].slice(0, 15),
      );
    const requested = Math.min(1000000, Math.max(1, parseInt(num) || 1));
    if (scope === "youtube") {
      youtube(host, q, posts, requested);
      return;
    }
    if (
      scope === "all" &&
      /^(유튜브|youtube)(\s|$)|youtu\.be\/|youtube\.com\//i.test(q)
    ) {
      youtube(host, q, posts, requested);
      return;
    }
    const offset = (requested - 1) * 10;
    const pager = (el: HTMLElement, more: boolean) => {
      const nav = document.createElement("nav");
      nav.className = "searchPages";
      nav.innerHTML =
        (requested > 1
          ? '<a href="' + href(scope, order, requested - 1) + '">이전</a>'
          : "") +
        requested +
        " 페이지" +
        (more
          ? '<a href="' + href(scope, order, requested + 1) + '">다음</a>'
          : "");
      el.append(nav);
    };
    if (["qa", "shop", "clip", "news", "blog", "cafe"].includes(scope)) {
      const result = document.createElement("section");
      host.append(result);
      result.textContent = "공개 게시물 검색 중…";
      const { client } = await import("./cloud");
      const { data, error } = await client.rpc("portal_find", {
        section_name: scope,
        phrase: q,
        start_at: offset,
      });
      result.replaceChildren();
      const title = document.createElement("a");
      title.href = "#" + scope;
      title.textContent = serviceNames[scope] + " 둘러보기 →";
      result.append(title);
      if (error) {
        result.append("검색 결과를 불러오지 못했습니다.");
        return;
      }
      for (const row of data.slice(0, 10)) {
        const a = document.createElement("a");
        a.className = "card";
        a.href =
          "#" +
          (!row.room && ["blog", "cafe"].includes(scope) ? "thread" : scope) +
          "/" +
          url(row.id);
        a.innerHTML =
          "<small>" +
          esc(row.byline) +
          "</small><h3>" +
          markTerms(row.heading, [q]) +
          "</h3><p>" +
          markTerms(bestExcerpt(row.excerpt, "", [q]), [q]) +
          "</p>";
        result.append(a);
      }
      if (!data.length) result.append("일치하는 공개 결과가 없습니다.");
      pager(result, data.length > 10);
      return;
    }

    if (scope === "web") {
      await external(host, q, true, requested);
      return;
    }
    if (scope === "all" && num === "1" && posts.some((p) => p.Title === q))
      vote(q);

    if (scope === "external") {
      await external(host, q, false, requested);
      return;
    }
    const idx = await index;
    if (!host.isConnected) return;
    const tokens = Array.from(q.matchAll(/(-?)"([^"]+)"|(-?)(\S+)/g), (m) => ({
      negative: !!(m[1] || m[3]),
      phrase: !!m[2],
      raw: m[2] || m[4].replace(/^\+(?=.)/, ""),
      required: !m[2] && m[4].startsWith("+"),
    })).slice(0, 30);
    const query = tokens
      .filter(
        (t) =>
          !t.negative &&
          !/^(분류|제목|본문|category|title|언어|lang):/.test(t.raw),
      )
      .map((t) => t.raw)
      .join(" ");
    const scores = new Map(
      (query
        ? idx?.search(query, {
            prefix: true,
            fuzzy: 0.2,
            boost: { title: 4 },
            combineWith: "AND",
          })
        : []
      )?.map((r) => [r.id, r.score]),
    );
    const corrected = convert(q);
    const alt =
      corrected !== q && docs.some((d) => d.t.includes(norm(corrected)))
        ? corrected
        : "";
    const roots = new Map(
      tokens
        .filter(
          (t) =>
            !t.negative &&
            !t.required &&
            !t.phrase &&
            !t.raw.includes(":") &&
            ["all", "title"].includes(scope),
        )
        .map((t) => [t.raw, stats.root(t.raw)]),
    );
    const ranked = docs
      .map(({ p, t, b, cats }) => {
        const repo = repositories.find((r) => r.title === p.Title);
        const fields =
          scope === "repos"
            ? [...t, b, norm(repo?.slug || ""), norm(repo?.lang || "")]
            : scope === "title"
              ? t
              : scope === "body"
                ? [b]
                : scope === "cat"
                  ? cats
                  : [...t, b, ...cats, norm(p.desc)];
        const matches = tokens.every(({ negative, phrase, raw }) => {
          const f =
            !phrase &&
            raw.match(/^(분류|제목|본문|category|title|언어|lang):(.+)$/);
          const term = f ? f[2] : raw;
          if (f && ["언어", "lang"].includes(f[1]))
            return (norm(repo?.lang || "") === norm(term)) !== negative;
          const group = f
            ? ["분류", "category"].includes(f[1])
              ? cats
              : f[1] === "본문"
                ? [b]
                : t
            : fields;
          const ok = phrase
            ? (scope === "body"
                ? [p.body]
                : scope === "title"
                  ? [p.Title, ...p.aliases]
                  : scope === "cat"
                    ? p.cats
                    : [p.Title, p.body, p.desc, ...p.aliases, ...p.cats]
              ).some((x) => x.toLowerCase().includes(raw.toLowerCase()))
            : group.some(
                (x) =>
                  x.includes(norm(term)) ||
                  (/^[ㄱ-ㅎ]+$/.test(term) && initial(x).includes(term)),
              );
          const root = roots.get(raw);
          return (ok || (!!root && t.includes(root))) !== negative;
        });
        const fuzzy =
          scope === "all" &&
          tokens.length === 1 &&
          !tokens[0].negative &&
          !tokens[0].required &&
          !tokens[0].phrase &&
          query.length >= 3 &&
          scores.has(p.Title);
        const converted =
          !!alt && t.includes(norm(alt)) && ["all", "title"].includes(scope);
        const hasMedia =
          /^```(photo|gallery|video|audio|youtube)|!\[|\[\[파일:|\[youtube\(/m.test(
            p.body,
          );
        const inbound = stats.counts.get(p.Title) || 0;
        const score =
          Math.min(12, 3 * Math.log2(1 + inbound)) +
          (t.includes(roots.get(q) || "") && roots.get(q) ? 250 : 0) +
          (matches ? 100 : 0) +
          (query &&
          t.some((x) => x.startsWith(norm(query))) &&
          !p.Title.includes("/")
            ? 80
            : 0) +
          (t.includes(norm(q))
            ? 500
            : t.some((x) => initial(x) === norm(q))
              ? 420
              : t.some(
                    (x) => x.includes(norm(q)) || initial(x).includes(norm(q)),
                  )
                ? 200
                : 0) +
          (scores.get(p.Title) || 0);
        return {
          p,
          score,
          inbound,
          ok:
            (matches || fuzzy || converted) &&
            (scope !== "image" ||
              /^\x60{3}(photo|gallery)|!\[|\[\[파일:/m.test(p.body)) &&
            (scope !== "video" ||
              /^\x60{3}(video|youtube)|\[youtube\(/m.test(p.body)) &&
            (scope !== "media" || hasMedia) &&
            (scope !== "repos" || !!repo),
        };
      })
      .filter((r) => r.ok)
      .sort((a, b) =>
        order === "date"
          ? b.p.Date.localeCompare(a.p.Date)
          : order === "name"
            ? a.p.Title.localeCompare(b.p.Title, "ko")
            : (order === "links" ? b.inbound - a.inbound : 0) ||
              b.score - a.score,
      );
    const pages = Math.max(1, Math.ceil(ranked.length / 10)),
      page = scope === "all" ? requested : Math.min(requested, pages);
    const terms = tokens
      .filter((t) => !t.negative)
      .flatMap((t) => [t.raw.split(":").pop()!, roots.get(t.raw) || ""])
      .filter(Boolean);
    const highlight = (s: string) => markTerms(s, terms);
    const cards = ranked
      .slice((page - 1) * 10, page * 10)
      .map(({ p, inbound }) => {
        const snippet = bestExcerpt(p.body, p.desc, terms);
        return (
          '<a class="card" href="#w/' +
          url(p.Title) +
          '"><small>OpenSpring · ' +
          esc(p.cats.join(" · ")) +
          "</small><h3>" +
          highlight(p.Title) +
          "</h3><p>" +
          highlight(snippet) +
          "</p><small>" +
          p.Date.slice(0, 10) +
          (order === "links" ? " · 역링크 " + inbound + "개" : "") +
          "</small></a>"
        );
      })
      .join("");
    const link = (term: string) =>
      '<a class="chip" href="' +
      href("all", "score", 1, term) +
      '">' +
      esc(term) +
      "</a>";
    const related = [...new Set(ranked.flatMap((r) => r.p.cats))];
    const exact = docs.find((d) => d.t.includes(norm(q)));
    host.insertAdjacentHTML(
      "beforeend",
      '<div class="columnsOS resultsLayout"><div><h2>' +
        esc(q || "전체 문서") +
        " · 위키 " +
        ranked.length +
        '건<span class="outsideCount"></span></h2><nav>' +
        [
          ["score", "관련도"],
          ["date", "최신순"],
          ["links", "역링크순"],
          ["name", "가나다순"],
        ]
          .map(
            ([o, name]) =>
              '<a href="' +
              href(scope, o) +
              '">' +
              (o === order ? "✓ " : "") +
              name +
              "</a>",
          )
          .join("") +
        (exact
          ? '<a href="#w/' + url(exact.p.Title) + '">문서 바로 이동 ↗</a>'
          : "") +
        "</nav>" +
        (alt ? "한영 변환 " + link(alt) : "") +
        '<div class="resultStream">' +
        (cards || "<p>위키에서 일치하는 문서를 찾지 못했습니다.</p>") +
        "</div>" +
        '<nav class="searchPages">' +
        (page > 1
          ? '<a href="' + href(scope, order, page - 1) + '">이전</a>'
          : "") +
        page +
        (scope === "all" ? " 페이지" : " / " + pages) +
        (page < pages
          ? '<a href="' + href(scope, order, page + 1) + '">다음</a>'
          : "") +
        '</nav></div><details class="panel searchTools"><summary>관련 분류 · 최근 검색</summary><h3>관련 분류</h3>' +
        related
          .map(
            (c) =>
              '<a class="chip" href="' +
              href(scope, order, 1, (q + " 분류:" + c).trim()) +
              '">' +
              esc(c) +
              " (" +
              ranked.filter((r) => r.p.cats.includes(c)).length +
              ")</a>",
          )
          .join("") +
        '<h3>최근 검색</h3><div id="recentQ">' +
        history()
          .map(
            (word, i) =>
              `<span class="recentWord">${link(word)}<button data-remove="${i}" aria-label="${esc(word)} 기록 삭제">×</button></span>`,
          )
          .join("") +
        '</div><button id="forgetQ">검색 기록 지우기</button><hr><p>“정확한 문구”는 큰따옴표(")로 감싸세요. 제외는 -단어, 범위는 분류:문법, 제목:표, 본문:문서로 지정합니다.</p><a href="#writer/' +
        url(q) +
        '">문서 작성하기 ↗</a></details></div>',
    );
    const previousQueries = history();
    host.querySelectorAll<HTMLButtonElement>("[data-remove]").forEach(
      (button) =>
        (button.onclick = () => {
          const word = previousQueries[Number(button.dataset.remove)];
          localStorage.osQueries = JSON.stringify(
            history().filter((w) => w !== word),
          );
          button.parentElement!.remove();
        }),
    );
    if (scope === "all" && page === 1)
      answer(host.querySelector(".columnsOS>div")!, q);
    const tools = host.querySelector<HTMLDetailsElement>(".searchTools")!;
    tools.open = matchMedia("(min-width:1500px)").matches;
    if (scope === "all" && q)
      void external(host.querySelector(".columnsOS>div")!, q, false, page);
    host.querySelector<HTMLButtonElement>("#forgetQ")!.onclick = () => {
      localStorage.removeItem("osQueries");
      host.querySelector("#recentQ")!.replaceChildren();
    };
  };
}
/** 위키백과 발췌문은 태그와 &amp;amp; 같은 문자 참조를 함께 담고 있다 */
const plain = (html: string) =>
  new DOMParser().parseFromString(html, "text/html").body.textContent || "";
async function external(
  host: HTMLElement,
  q: string,
  onlyWeb = false,
  page = 1,
) {
  if (!q) return;
  const stream = host.querySelector<HTMLElement>(".resultStream");
  const per = stream ? 3 : 10,
    start = (page - 1) * per;
  const href = (n: number) =>
    "#search/" +
    url(q) +
    "/" +
    (stream ? "all" : onlyWeb ? "web" : "external") +
    "/" +
    url(location.hash.split("/")[3] || "score") +
    "/" +
    n;
  const nav =
    host.querySelector<HTMLElement>(".searchPages") ||
    document.createElement("nav");
  if (!stream) {
    nav.className = "searchPages";
    nav.innerHTML =
      (page > 1 ? '<a href="' + href(page - 1) + '">이전</a>' : "") +
      page +
      " 페이지";
  }
  function more() {
    if (
      !Array.from(nav.querySelectorAll("a")).some(
        (a) => a.textContent === "다음",
      )
    )
      nav.insertAdjacentHTML(
        "beforeend",
        '<a href="' + href(page + 1) + '">다음</a>',
      );
  }
  const native = Array.from(stream?.querySelectorAll(".card") || []);
  const sources: HTMLElement[][] = [];
  function mix() {
    if (!stream) return;
    const external: HTMLElement[] = [];
    for (let i = 0; i < Math.max(...sources.map((s) => s.length)); i++) {
      for (const group of sources) if (group[i]) external.push(group[i]);
    }
    const count = host.querySelector(".outsideCount")!;
    count.textContent = external.length
      ? " · 외부 " + external.length + "건"
      : "";
    external.forEach((item, i) => {
      const next = native[i + 1] || null;
      if (!item.isConnected || item.nextElementSibling !== next)
        stream.insertBefore(item, next);
    });
  }
  const section = document.createElement("section");
  section.className = "outsideResults";
  host.append(section);
  if (!stream) host.append(nav);
  const link = (target: string, title: string) =>
    `<a target="_blank" rel="noopener noreferrer" href="${esc(target)}">${esc(title)} ↗</a>`;
  void load(
    "OpenSpring 웹",
    "./web-index.json",
    (items: { url: string; title: string; summary: string }[]) => {
      const words = q.trim().toLowerCase().split(/\s+/);
      return items
        .filter(
          (x) =>
            x.url.startsWith("https://") &&
            words.every((w) =>
              (x.title + " " + x.summary + " " + x.url)
                .toLowerCase()
                .includes(w),
            ),
        )
        .sort(
          (a, b) =>
            Number(norm(b.title).includes(norm(q))) -
            Number(norm(a.title).includes(norm(q))),
        )
        .slice(start, start + per + 1)
        .map(
          (x) =>
            "<article>" +
            link(x.url, x.title) +
            "<p>" +
            esc(x.summary) +
            "</p></article>",
        )
        .join("");
    },
  );
  if (onlyWeb || stream) {
    if (onlyWeb) {
      const info = document.createElement("p");
      info.className = "hubNotice";
      info.innerHTML =
        '제목·도메인의 앞부분을 검색합니다. 도메인 출처는 <a href="https://majestic.com/reports/majestic-million">Majestic Million</a> · <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>입니다. 원본에서 도메인만 추출해 정렬했습니다. <a href="https://dumps.wikimedia.org/kowiki/latest/">위키백과</a> · <a href="https://developer.mozilla.org/">MDN</a>';
      section.prepend(info);
      void catalog()
        .then((data) =>
          info.prepend(
            "제목·도메인 " +
              Object.values(data)
                .reduce((n, x) => n + x.count, 0)
                .toLocaleString("ko-KR") +
              "건 · ",
          ),
        )
        .catch(() => {});
    }
    for (const kind of Object.keys(bulkNames) as (keyof typeof bulkNames)[]) {
      void load(
        bulkNames[kind],
        () => findTitles(kind, q, per + 1, start),
        (items) =>
          items
            .map(
              (x: { url: string; title: string }) =>
                "<article>" + link(x.url, x.title) + "</article>",
            )
            .join(""),
      );
    }
  }
  if (onlyWeb || (stream && localStorage.osExternal === "off")) return;
  const term = url(q);
  section.insertAdjacentHTML(
    "afterbegin",
    (stream ? "<nav>" : "<h2>외부 자료</h2><nav>") +
      [
        ["Google", "https://www.google.com/search?q="],
        ["Google 학술검색", "https://scholar.google.com/scholar?q="],
        ["KOSIS", "https://kosis.kr/search/search.do?query="],
        ["네이버", "https://search.naver.com/search.naver?query="],
      ]
        .map(([label, path]) => link(path + term, label))
        .join(" ") +
      "</nav>",
  );
  if (q.length > 100 || /@|\d[\d -]{7,}\d|https?:\/\//i.test(q)) {
    section.append("긴 문장과 연락처, URL은 자동 조회하지 않습니다.");
    return;
  }
  section.insertAdjacentHTML(
    "beforeend",
    "<small>검색어는 Crossref, Open Library와 위키백과에 전송됩니다. 상단 설정에서 자동 조회를 끌 수 있습니다.</small>",
  );
  async function load(
    title: string,
    path: string | (() => Promise<unknown>),
    render: (data: any) => string,
  ) {
    const group: HTMLElement[] = [];
    sources.push(group);
    const block = document.createElement("div");
    block.innerHTML = "<h3>" + title + "</h3><div role='status'>검색 중…</div>";
    section.append(block);
    const out = block.lastElementChild!;
    async function attempt() {
      try {
        const res =
          typeof path === "function"
            ? null
            : await fetch(path, {
                signal: AbortSignal.timeout(9000),
                credentials: "omit",
                referrerPolicy: "no-referrer",
              });
        if (res && !res.ok) throw Error();
        const html = render(
          typeof path === "function" ? await path() : await res!.json(),
        );
        out.innerHTML = html || "결과가 없습니다.";
        if (!title.startsWith("세계은행") && out.childElementCount > per) {
          out.lastElementChild!.remove();
          more();
        }
        if (stream && html) {
          const parts = title.startsWith("세계은행")
            ? [out]
            : Array.from(out.children);
          for (const part of parts) {
            const row = document.createElement("div");
            row.className = "mixedResult";
            const label = document.createElement("small");
            label.textContent = title;
            row.append(label, part);
            group.push(row);
          }
          block.remove();
          mix();
        }
      } catch {
        out.textContent = "자료를 불러오지 못했습니다. ";
        const retry = document.createElement("button");
        retry.type = "button";
        retry.textContent = "다시 시도";
        retry.setAttribute("aria-label", title + " 다시 시도");
        retry.onclick = () => {
          out.textContent = "검색 중…";
          void attempt();
        };
        out.append(retry);
      }
    }
    return attempt();
  }
  void load(
    "Open Library",
    "https://openlibrary.org/search.json?limit=" +
      (per + 1) +
      "&offset=" +
      start +
      "&fields=key,title,first_publish_year&q=" +
      term,
    (data) =>
      data.docs
        .filter((x: any) => /^\/works\/OL\d+W$/.test(x.key))
        .map(
          (x: any) =>
            "<article>" +
            link("https://openlibrary.org" + x.key, x.title) +
            " " +
            esc(String(x.first_publish_year || "")) +
            "</article>",
        )
        .join(""),
  );
  const metrics: [RegExp, string, string][] = [
    [/1인당|per capita/i, "NY.GDP.PCAP.CD", "1인당 GDP (미 달러)"],
    [/인구|population/i, "SP.POP.TOTL", "총인구 (명)"],
    [/GDP|국내총생산/i, "NY.GDP.MKTP.CD", "GDP (미 달러)"],
    [/실업|unemployment/i, "SL.UEM.TOTL.ZS", "실업률 (%)"],
    [/물가|inflation/i, "FP.CPI.TOTL.ZG", "소비자물가 상승률 (%)"],
    [/기대수명|life expectancy/i, "SP.DYN.LE00.IN", "기대수명 (세)"],
    [/출산율|fertility/i, "SP.DYN.TFRT.IN", "합계출산율 (명)"],
  ];
  const metric = metrics.find(([pattern]) => pattern.test(q));
  if (metric && page === 1) {
    const [, code, label] = metric;
    void load(
      "세계은행 · 대한민국 " + label,
      "https://api.worldbank.org/v2/country/KOR/indicator/" +
        code +
        "?format=json&mrnev=3",
      (data) =>
        data[1]
          .filter((r: any) => typeof r.value === "number")
          .map(
            (r: any) =>
              "<p>" +
              esc(String(r.date)) +
              "년　<strong>" +
              r.value.toLocaleString("ko-KR") +
              "</strong></p>",
          )
          .join("") +
        link(
          "https://data.worldbank.org/indicator/" + code + "?locations=KR",
          "원자료",
        ),
    );
  }
  void load(
    "논문 · Crossref",
    "https://api.crossref.org/works?filter=type:journal-article&rows=" +
      (per + 1) +
      "&offset=" +
      start +
      "&query=" +
      term,
    (data) =>
      data.message.items
        .map(
          (r: any) =>
            "<p>" +
            link(
              "https://doi.org/" + String(r.DOI).split("/").map(url).join("/"),
              String(r.title?.[0] || r.DOI).replace(/<[^>]*>/g, ""),
            ) +
            "<br><small>" +
            esc(
              [r["container-title"]?.[0], r.published?.["date-parts"]?.[0]?.[0]]
                .filter(Boolean)
                .join(" · "),
            ) +
            "</small></p>",
        )
        .join(""),
  );
  void load(
    "한국어 위키백과",
    "https://ko.wikipedia.org/w/api.php?action=query&format=json&origin=*&list=search&srlimit=" +
      (per + 1) +
      "&sroffset=" +
      start +
      "&srsearch=" +
      term,
    (data) =>
      data.query.search
        .map(
          (r: any) =>
            "<p>" +
            link("https://ko.wikipedia.org/wiki/" + url(r.title), r.title) +
            "<br>" +
            esc(plain(r.snippet)) +
            "</p>",
        )
        .join(""),
  );
}

import { savedEpisodes } from "./public-episodes";
import { createLibrary, portalEntry, type Kind } from "./library";

export function serial(host: HTMLElement, kind: Kind, owner: string): void {
  if (!owner?.trim()) return;
  const doc = host.ownerDocument;
  const root = doc.createElement("section");
  const comic = kind === "webtoon";
  root.innerHTML = `<h3>내 연재 작업실</h3>
    <p>이 기기에서만 보관합니다. ${comic ? "읽을 때 외부 이미지가 한 장씩 열립니다." : ""}</p>
    <label>저장한 작품 <select></select></label>
    <details><summary>회차 추가</summary>
      <form class="memberFields">
        <label>작품명<input maxlength="80" required></label>
        <label>회차<input type="number" value="1" min="1" step="1" required></label>
        <label>회차 제목<input maxlength="100" required></label>
        <label>${comic ? "이미지 HTTPS 주소 (한 줄에 한 장)" : "소설 본문"}<textarea rows="6" maxlength="${comic ? 4000 : 20000}" required></textarea></label>
        <button type="submit">이 기기에 발행</button>
      </form>
    </details>
    <output role="status"></output><div></div><article></article>`;
  host.append(root);
  const output = root.querySelector("output")!;
  const select = root.querySelector("select")!;
  const details = root.querySelector("details")!;
  const form = root.querySelector("form")!;
  const [series, num, title] = form.querySelectorAll("input");
  const body = form.querySelector("textarea")!;
  const list = root.querySelector("div")!;
  const reader = root.querySelector("article")!;
  function attempt(action: () => void) {
    output.value = "";
    try {
      action();
    } catch (e) {
      output.value =
        e instanceof Error && e.constructor === Error
          ? e.message
          : "입력 형식 또는 기기 저장소를 확인하세요.";
    }
  }
  function button(label: string, action: () => void) {
    const b = doc.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.onclick = () => attempt(action);
    return b;
  }
  function option(name: string) {
    const o = doc.createElement("option");
    o.textContent = name || "새 작품";
    o.value = name;
    select.append(o);
  }
  attempt(() => {
    const store = localStorage;
    const lib = createLibrary(store, owner);
    const savedPublic = savedEpisodes(kind, lib.books());
    if (savedPublic.length) {
      const links = doc.createElement("nav");
      links.setAttribute("aria-label", "공개 회차 이어읽기");
      const heading = doc.createElement("h3");
      heading.textContent = "공개 회차 이어읽기";
      links.append(heading);
      for (const item of savedPublic) {
        const link = doc.createElement("a");
        link.href = item.href;
        link.textContent = item.label;
        links.append(link, doc.createElement("br"));
      }
      root.before(links);
    }
    const prefix =
      "os:reading:v1:" +
      encodeURIComponent(owner.trim().normalize("NFC")) +
      ":series:";
    option("");
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (!key?.startsWith(prefix)) continue;
      try {
        const [type, name] = JSON.parse(key.slice(prefix.length));
        if (type === kind && typeof name === "string" && name) option(name);
      } catch {
        continue;
      }
    }
    function draw() {
      const name = select.value;
      list.replaceChildren();
      reader.replaceChildren();
      series.value = name;
      const items = name ? lib.episodes(kind, name) : [];
      num.value = String((items.at(-1)?.number ?? 0) + 1);
      if (!name) {
        details.open = true;
        return;
      }
      const saved = lib.progress(kind, name);
      function open(index: number, at = 0, page?: number) {
        const item = items[index];
        portalEntry(item);
        const pages = comic
          ? item.body.split(/\r?\n/)
          : Array.from(item.body.matchAll(/.{1,700}/gsu), (m) => m[0]);
        const heading = doc.createElement("h4");
        heading.textContent = item.number + "화 · " + item.title;
        heading.tabIndex = -1;
        const viewport = doc.createElement("div");
        const label = doc.createElement("p");
        function turn(n: number) {
          const percent =
            pages.length === 1
              ? 100
              : Math.round((n * 100) / (pages.length - 1));
          viewport.replaceChildren();
          if (comic) {
            const img = doc.createElement("img");
            img.referrerPolicy = "no-referrer";
            img.alt = item.title + " " + (n + 1) + "장";
            img.style.maxWidth = "100%";
            img.onerror = () => {
              if (img.parentNode === viewport)
                viewport.textContent = "이미지를 불러오지 못했습니다.";
            };
            img.src = pages[n];
            viewport.append(img);
          } else {
            viewport.style.whiteSpace = "pre-wrap";
            viewport.style.overflowWrap = "anywhere";
            viewport.textContent = pages[n];
          }
          label.textContent = n + 1 + " / " + pages.length;
          reader.replaceChildren(heading, viewport, label);
          if (n) reader.append(button("이전 쪽", () => turn(n - 1)));
          else if (index)
            reader.append(button("이전 화", () => open(index - 1)));
          if (n + 1 < pages.length)
            reader.append(button("다음 쪽", () => turn(n + 1)));
          else if (index + 1 < items.length)
            reader.append(button("다음 화", () => open(index + 1)));
          reader.append(
            button("목록으로", () => {
              reader.replaceChildren();
              select.focus();
            }),
          );
          heading.focus();
          lib.resume(item.id, percent, n);
          resume.hidden = false;
          resume.textContent = item.number + "화 이어읽기 · " + percent + "%";
          resume.onclick = () => attempt(() => open(index, percent, n));
        }
        const start = page ?? Math.round((at * (pages.length - 1)) / 100);
        turn(
          Number.isInteger(start) && start >= 0 && start < pages.length
            ? start
            : 0,
        );
      }
      const last = items.findIndex((e) => e.id === saved?.id);
      const resume = button("이어읽기", () =>
        open(last, saved?.percent, saved?.page),
      );
      resume.hidden = last < 0;
      if (last >= 0)
        resume.textContent =
          items[last].number + "화 이어읽기 · " + saved!.percent + "%";
      list.append(resume);
      items.forEach((it, i) =>
        list.append(button(it.number + "화 · " + it.title, () => open(i))),
      );
    }
    select.onchange = () => attempt(draw);
    form.onsubmit = (e) => {
      e.preventDefault();
      attempt(() => {
        const item = lib.publish({
          kind,
          series: series.value,
          title: title.value,
          number: num.valueAsNumber,
          body: body.value,
        });
        if (!Array.from(select.options).some((o) => o.value === item.series))
          option(item.series);
        select.value = item.series;
        title.value = body.value = "";
        details.open = false;
        draw();
        output.value = item.number + "화를 이 기기에 저장했습니다.";
      });
    };
    select.selectedIndex = select.options.length > 1 ? 1 : 0;
    draw();
  });
}

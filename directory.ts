import { classifyService } from "./modules/AJ/routes";
import {
  sections,
  names,
  destinations,
  workspaceLink,
  keepName,
  serviceAliases,
} from "./catalog";
import { btn } from "./blocks";
export function directory(main: HTMLElement, special: string[][]) {
  document.title = "전체서비스 · OpenSpring";
  const topics: Record<string, string[]> = {
    "문서 탐색": [
      "all",
      "cats",
      "map",
      "long",
      "short",
      "popularLinks",
      "random",
      "recent",
    ],
    ...Object.fromEntries(
      Object.entries(sections).map(([title, items]) => [
        title,
        Object.keys(items),
      ]),
    ),
    "내 서비스": [
      "read",
      "watch",
      "stars",
      "space",
      "account",
      "blog",
      "cafe",
      "memo",
      "calendar",
      "keep",
      "qr",
    ],
    "편집과 협업": [
      "writer",
      "components",
      "changes",
      "talk",
      "requests",
      "w/문서 도구",
      "w/기여하기",
      "w/문법 안내",
      "w/실행 코드박스",
      "w/인터랙션 가이드",
    ],
    "문서 관리": ["wanted", "orphan", "uncat", "redirects", "broken", "double"],
    "프로젝트와 생활": ["projects", "inazina", "weather", "help", "about"],
  };
  const services = new Map([
    ...Object.entries(names),
    ...special.map(([name, path]) => [path, name] as const),
    ...Object.entries({
      account: "내 계정",
      blog: "블로그",
      cafe: "카페",
      memo: "메모",
      calendar: "캘린더",
      keep: keepName,
      qr: "QR코드",
      writer: "Spring Writer",
      components: "컴포넌트",
      space: "내 작업공간",
      weather: "날씨",
      help: "고객센터",
      about: "오픈스프링 소개",
      random: "랜덤 문서",
      "w/기여하기": "기여하기",
      "w/문법 안내": "문법 안내",
      "w/실행 코드박스": "실행 코드박스",
      "w/인터랙션 가이드": "인터랙션 가이드",
    }),
  ]);
  const alpha: Record<string, string[]> = {
    ㄱ: [],
    ㄴ: [],
    "ㄷ-ㅂ": [],
    ㅅ: [],
    ㅇ: [],
    "ㅈ-ㅎ": [],
    "A-Z": [],
  };
  for (const [path, name] of services) {
    const n = Math.floor((name.charCodeAt(0) - 44032) / 588);
    const key =
      n < 0 || n > 18
        ? "A-Z"
        : n < 2
          ? "ㄱ"
          : n === 2
            ? "ㄴ"
            : n < 9
              ? "ㄷ-ㅂ"
              : n < 11
                ? "ㅅ"
                : n === 11
                  ? "ㅇ"
                  : "ㅈ-ㅎ";
    alpha[key].push(path);
  }
  // Keep this index scoped to this render. Special routes may change on login.
  const normalize = (text: string) =>
    text.normalize("NFC").toLowerCase().trim();
  const index = new Map<string, string>();
  for (const [path, label] of services) {
    const aliases = Object.hasOwn(serviceAliases, path)
      ? serviceAliases[path]
      : [];
    index.set(path, normalize([label, path, ...aliases].join(" ")));
  }
  const collator = new Intl.Collator("ko");
  for (const groups of [topics, alpha]) {
    for (const [key, paths] of Object.entries(groups)) {
      groups[key] = paths
        .filter((p) => services.has(p))
        .sort((a, b) => collator.compare(services.get(a)!, services.get(b)!));
    }
  }
  main.innerHTML =
    '<div class="directory"><div><h1>전체서비스</h1></div><div class="directoryList"></div></div>';
  const title = main.querySelector(".directory>div")!,
    list = main.querySelector(".directoryList")!;
  const order = btn("가나다순", () => show(alpha)),
    category = btn("주제별", () => show(topics));
  const find = document.createElement("input");
  find.type = "search";
  find.placeholder = "서비스 찾기";
  find.setAttribute("aria-label", "서비스 찾기");
  title.append(order, category, find);
  const guide = document.createElement("a");
  guide.href = "#inazina";
  guide.textContent = "외부 연결이 안 되나요? INAZINA 이용 안내";
  list.after(guide);
  let active: Record<string, string[]> | undefined;
  let lastQuery = "";
  const anchors = new Map<string, HTMLAnchorElement>();
  find.oninput = () => show(active || topics);
  function show(groups: Record<string, string[]>) {
    const query = normalize(find.value);
    if (groups === active && query === lastQuery) return;
    active = groups;
    lastQuery = query;
    order.setAttribute("aria-pressed", String(groups === alpha));
    category.setAttribute("aria-pressed", String(groups === topics));
    list.replaceChildren();
    guide.hidden = true;
    for (const [key, all] of Object.entries(groups)) {
      const paths = query
        ? all.filter((p) => index.get(p)!.includes(query))
        : all;
      if (!paths.length) continue;
      const h = document.createElement("h2"),
        num = document.createElement("span"),
        links = document.createElement("div");
      num.textContent = String(paths.length);
      h.append(key, " ", num);
      for (const path of paths) {
        const cached = anchors.get(path);
        if (cached) {
          if (cached.target === "_blank") guide.hidden = false;
          links.append(cached);
          continue;
        }
        const a = document.createElement("a");
        const kind = classifyService(path);
        a.setAttribute("data-service-kind", kind);
        const external = kind === "external";
        a.href =
          path === "works"
            ? workspaceLink
            : external
              ? destinations[path]
              : "#" + path;
        if (external) {
          guide.hidden = false;
          a.referrerPolicy = "no-referrer";
          a.target = "_blank";
          a.rel = "noopener noreferrer";
        }
        const fallback = external && a.href === destinations.works;
        a.textContent = services.get(path)! + (external ? " ↗" : "");
        if (fallback || Object.hasOwn(serviceAliases, path)) {
          const small = document.createElement("small");
          small.textContent = fallback
            ? " · INAZINA 공식 사이트"
            : " · " + serviceAliases[path][1];
          a.append(small);
        }
        anchors.set(path, a);
        links.append(a);
      }
      list.append(h, links);
    }
  }
  show(topics);
}

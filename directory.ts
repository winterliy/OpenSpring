import {
  sections,
  names,
  destinations,
  workspaceURL,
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
  find.oninput = () =>
    show(category.getAttribute("aria-pressed") === "true" ? topics : alpha);
  function show(groups: Record<string, string[]>) {
    order.setAttribute("aria-pressed", String(groups === alpha));
    category.setAttribute("aria-pressed", String(groups === topics));
    list.replaceChildren();
    for (const [key, all] of Object.entries(groups)) {
      const paths = all.filter((p) =>
        [services.get(p), p, ...(serviceAliases[p] || [])]
          .join(" ")
          .toLowerCase()
          .includes(find.value.trim().toLowerCase()),
      );
      if (!paths.length) continue;
      const h = document.createElement("h2"),
        num = document.createElement("span"),
        links = document.createElement("div");
      num.textContent = String(paths.length);
      h.append(key, " ", num);
      for (const path of paths.sort((a, b) =>
        services.get(a)!.localeCompare(services.get(b)!, "ko"),
      )) {
        const a = document.createElement("a");
        a.href = destinations[path] || "#" + path;
        if (path === "works") {
          a.title =
            "공개 주소 확인 중 · 연결할 수 없으면 INAZINA 공식 사이트로 이동합니다.";
          void workspaceURL().then((url) => {
            a.href = url;
            a.title =
              url === destinations.works
                ? "Workspace 미연결 · INAZINA 공식 사이트로 이동"
                : "INAZINA Workspace 열기";
          });
        }
        a.textContent = services.get(path)! + (destinations[path] ? " ↗" : "");
        if (serviceAliases[path]) {
          const small = document.createElement("small");
          small.textContent = " · " + serviceAliases[path][1];
          a.append(small);
        }
        links.append(a);
      }
      list.append(h, links);
    }
  }
  show(topics);
}

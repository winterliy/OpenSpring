import { createLibrary } from "./library";
import { serial } from "./serial";
import { shelf } from "./shelf";
import { searchBooks } from "./search";
import { isbnQuery } from "./isbn";

export function mount(
  host: HTMLElement,
  ctx: { mode: string; query: string; userId: string | null },
): void | (() => void) {
  const { mode, query, userId } = ctx;
  if (!["novel", "webtoon", "books", "shelf"].includes(mode)) return;
  const box = document.createElement("section");
  box.className = "bookCard";
  host.append(box);
  let active = true;
  const dispose = () => {
    active = false;
    box.remove();
  };
  if (!userId?.trim() || userId === "guest") {
    box.textContent =
      "로그인하면 이 기기에 독서 기록과 연재 원고를 저장할 수 있습니다.";
    return dispose;
  }
  try {
    if (mode === "shelf") shelf(box, userId, query);
    else if (mode === "novel" || mode === "webtoon") serial(box, mode, userId);
    else {
      box.innerHTML = `<h3>ISBN으로 내 기기에 책 추가</h3>
       <form class="memberFields"><label>ISBN<input required maxlength="32" placeholder="978-…"></label>
       <button type="submit">Open Library에서 조회</button><output role="status"></output></form>
       <div></div><a href="#shelf">내 서재 열기</a>`;
      const lib = createLibrary(localStorage, userId);
      const form = box.querySelector("form")!,
        input = form.querySelector("input")!,
        status = form.querySelector("output")!,
        list = box.querySelector("div")!;
      if (/^[\dXx -]{10,32}$/.test(query)) input.value = query;
      let seq = 0;
      input.oninput = () => {
        seq++;
        list.replaceChildren();
        status.value = "";
      };
      form.onsubmit = async (event) => {
        event.preventDefault();
        const ticket = ++seq;
        list.replaceChildren();
        let term;
        try {
          term = isbnQuery(input.value);
        } catch {
          status.value = "ISBN 10자리 또는 13자리와 검증 숫자를 확인하세요.";
          return;
        }
        status.value = "조회 중…";
        try {
          const { docs } = await searchBooks(term);
          if (!active || ticket !== seq) return;
          const saved = new Set(lib.books().map((b) => b.id));
          status.value = docs.length
            ? docs.length + "권을 찾았습니다."
            : "일치하는 책이 없습니다.";
          for (const item of docs) {
            const button = document.createElement("button");
            button.type = "button";
            const author = (item.author_name ?? []).join(", ");
            const title = [item.title, author].filter(Boolean).join(" · ");
            function mark() {
              button.disabled = true;
              button.textContent = title + " · 저장됨";
            }
            button.textContent = title + " · 저장";
            if (saved.has(item.key)) mark();
            button.onclick = () => {
              if (!active) return;
              try {
                lib.saveBook({ id: item.key, title: item.title, author });
                mark();
                status.value = "이 기기의 서재에 저장했습니다.";
              } catch {
                status.value = "기기 저장 공간과 도서 정보를 확인하세요.";
              }
            };
            list.append(button);
          }
        } catch {
          if (active && ticket === seq)
            status.value = "조회를 마치지 못했습니다. 다시 시도하세요.";
        }
      };
    }
  } catch {
    box.textContent = "이 기기의 저장소를 사용할 수 없습니다.";
  }
  return dispose;
}

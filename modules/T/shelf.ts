import { createLibrary } from "./library";

export function shelf(host: HTMLElement, owner: string, query: string): void {
  if (!owner?.trim() || owner === "guest") {
    host.textContent = "로그인 후 이 기기의 독서 기록을 확인하세요.";
    return;
  }
  const section = document.createElement("section");
  section.innerHTML = `<h3>이 기기의 독서 기록</h3>
    <label>서재 검색 <input type="search" placeholder="제목 또는 저자"></label>
    <output role="status"></output><div></div>`;
  host.replaceChildren(section);
  const search = section.querySelector("input")!;
  const count = section.querySelector("output")!;
  const list = section.querySelector("div")!;
  search.value = query;
  const normalize = (s: string) => s.trim().normalize("NFC").toLowerCase();
  const terms = new Map<HTMLElement, string>();
  function filter() {
    const q = normalize(search.value);
    let shown = 0;
    for (const [card, term] of terms) {
      card.hidden = !term.includes(q);
      if (!card.hidden) shown++;
    }
    count.value = !terms.size
      ? "이 기기에 저장한 도서가 없습니다."
      : shown
        ? shown + "권"
        : "검색 결과가 없습니다.";
  }
  search.oninput = filter;
  try {
    const lib = createLibrary(localStorage, owner);
    for (const book of lib.books()) {
      const card = document.createElement("details");
      card.className = "bookCard";
      terms.set(card, normalize(book.title + " " + book.author));
      const summary = document.createElement("summary");
      function sync() {
        summary.textContent = [
          book.title,
          book.author,
          (book.percent ?? 0) + "%",
          book.rating ? "★ " + book.rating : "",
        ]
          .filter(Boolean)
          .join(" · ");
      }
      sync();
      card.append(summary);
      list.append(card);
      card.ontoggle = () => {
        if (!card.open || card.childElementCount > 1) return;
        const editor = document.createElement("div");
        editor.className = "memberFields";
        editor.innerHTML = `<label>읽은 비율 (%)<input type="number" min="0" max="100" required></label>
          <button type="button">진도 저장</button>
          <label>별점<select><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select></label>
          <label>나만의 리뷰<textarea required maxlength="2000"></textarea></label>
          <button type="button">리뷰 저장</button>
          <details><summary>이 기기에서 삭제</summary>
          <button type="button">도서와 독서 기록 모두 삭제</button></details>
          <output role="status"></output>`;
        card.append(editor);
        const percent = editor.querySelector("input")!;
        const rating = editor.querySelector("select")!;
        const note = editor.querySelector("textarea")!;
        const out = editor.querySelector("output")!;
        const [save, review, remove] = editor.querySelectorAll("button");
        percent.value = String(book.percent ?? 0);
        rating.value = String(book.rating ?? 5);
        note.value = book.review ?? "";
        function persist(action: () => void) {
          try {
            action();
            sync();
            out.value = "이 기기에 저장했습니다.";
          } catch {
            out.value = "저장하지 못했습니다. 입력값과 저장 공간을 확인하세요.";
          }
        }
        save.onclick = () => {
          if (!percent.reportValidity()) return;
          persist(() => {
            lib.record(book.id, percent.valueAsNumber);
            book.percent = percent.valueAsNumber;
          });
        };
        review.onclick = () => {
          if (!note.reportValidity()) return;
          persist(() => {
            lib.review(book.id, Number(rating.value), note.value);
            book.rating = Number(rating.value);
            book.review = note.value.trim();
          });
        };
        remove.onclick = () =>
          persist(() => {
            lib.removeBook(book.id);
            terms.delete(card);
            card.remove();
            filter();
            search.focus();
          });
      };
    }
    filter();
  } catch {
    search.disabled = true;
    count.value = "기기 저장소에서 서재를 읽을 수 없습니다.";
  }
}

import { esc } from "./wiki";
export const examples: Record<string, [string, string]> = {
  함수그래프: ["plot", "sin(x) + cos(2*x)"],
  연표: ["timeline", "2025 | 기획\n2026 | 개발\n2027 | 공개"],
  데이터표: ["dataset", "항목 | 수량\n사과 | 10\n포도 | 25"],
  퀴즈: [
    "quiz",
    "태양계에서 가장 큰 행성은?\n화성\n*목성\n지구\n!목성은 태양계에서 가장 큰 행성입니다.",
  ],
  탭: ["tabs", "개요 | 첫 번째 내용\n상세 | 두 번째 내용"],
  정보상자: ["infobox", "이름 | OpenSpring\n유형 | 위키 · 검색엔진"],
  암기카드: ["flashcards", "대한민국의 수도 | 서울\n일본의 수도 | 도쿄"],
  체크목록: ["checklist", "초안 작성\n검토 요청\n게시"],
  QR코드: ["qr", "https://winterliy.github.io/OpenSpring/"],
  코드: ["javascript", 'const message = "OpenSpring";\nconsole.log(message);'],
  진행률: ["progress", "검토 | 70\n작성 | 100"],
  수식블록: ["formula", "\\int_0^1 x^2\\,dx = \\frac13"],
  안내상자: ["callout", "참고 | 본문을 보충하는 내용입니다."],
  PDF: ["pdf", "https://example.org/document.pdf"],
};
function button(label: string, click: () => void) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.onclick = click;
  return b;
}
export async function addon(box: HTMLElement, kind: string, data: string) {
  if (data.length > 50000) throw Error("블록이 너무 깁니다.");
  const lines = data.split("\n").filter((x) => x.trim());
  const rows = lines.map((l) => l.split("|").map((v) => v.trim()));
  box.className = "addon " + kind;
  switch (kind) {
    case "plot": {
      if (
        data.length > 180 ||
        !/^[\d\s+x*/().^-]+$/.test(
          data.replace(/\b(sin|cos|tan|abs|sqrt|log|exp|PI)\b/g, ""),
        )
      )
        throw Error("x와 기본 함수, 사칙연산만 지원합니다.");
      const { Parser } = await import("expr-eval-fork");
      const exp = new Parser({
        allowMemberAccess: false,
        operators: { assignment: false, fndef: false },
      }).parse(data);
      const c = document.createElement("canvas");
      c.width = 900;
      c.height = 400;
      const scale = document.createElement("input");
      scale.type = "range";
      scale.min = "2";
      scale.max = "40";
      scale.value = "10";
      scale.ariaLabel = "그래프 범위";
      const title = document.createElement("b");
      const draw = () => {
        const ctx = c.getContext("2d")!,
          r = +scale.value;
        title.textContent = "y = " + data + "　−" + r + " ≤ x ≤ " + r;
        ctx.fillStyle = "#f5f8fc";
        ctx.fillRect(0, 0, 900, 400);
        for (let i = 0; i <= 20; i++) {
          ctx.strokeStyle = i === 10 ? "#607085" : "#dae3ed";
          ctx.beginPath();
          ctx.moveTo(i * 45, 0);
          ctx.lineTo(i * 45, 400);
          ctx.moveTo(0, i * 20);
          ctx.lineTo(900, i * 20);
          ctx.stroke();
        }
        ctx.strokeStyle = "#007a57";
        ctx.lineWidth = 3;
        ctx.beginPath();
        let prev = NaN;
        for (let i = 0; i <= 900; i++) {
          const x = ((i - 450) * r) / 450,
            y = 200 - (Number(exp.evaluate({ x })) * 200) / r;
          if (Number.isFinite(y)) {
            if (Math.abs(prev - y) < 350) ctx.lineTo(i, y);
            else ctx.moveTo(i, y);
          }
          prev = y;
        }
        ctx.stroke();
      };
      scale.oninput = draw;
      draw();
      box.append(title, c, scale);
      break;
    }
    case "dataset": {
      const [head, ...body] = rows;
      const input = document.createElement("input");
      input.placeholder = "표에서 검색";
      input.ariaLabel = input.placeholder;
      const table = document.createElement("table");
      const row = table.createTHead().insertRow(),
        tbody = table.createTBody();
      let direction = 1;
      function draw() {
        tbody.replaceChildren();
        for (const cells of body.filter((a) =>
          a.join(" ").toLowerCase().includes(input.value.toLowerCase()),
        )) {
          const tr = tbody.insertRow();
          for (const val of cells) tr.insertCell().textContent = val;
        }
      }
      head.forEach((v, i) =>
        row.insertCell().append(
          button(v + " ↕", () => {
            body.sort(
              (a, b) =>
                direction *
                (a[i] || "").localeCompare(b[i] || "", "ko", { numeric: true }),
            );
            direction *= -1;
            draw();
          }),
        ),
      );
      input.oninput = draw;
      draw();
      box.append(input, table);
      break;
    }
    case "timeline":
    case "infobox":
    case "progress":
    case "callout":
      box.innerHTML = rows
        .map(
          ([k, v = ""]) =>
            "<div><b>" +
            esc(k) +
            "</b> " +
            (kind === "progress"
              ? '<progress max="100" value="' +
                Number(v) +
                '"></progress> ' +
                Number(v) +
                "%"
              : esc(v)) +
            "</div>",
        )
        .join("");
      break;
    case "checklist":
      for (const line of lines) {
        const l = document.createElement("label"),
          check = document.createElement("input");
        check.type = "checkbox";
        l.append(check, line);
        box.append(l);
      }
      break;
    case "tabs": {
      const content = document.createElement("p");
      rows.forEach(([k, v]) =>
        box.append(button(k, () => (content.textContent = v))),
      );
      content.textContent = rows[0][1];
      box.append(content);
      break;
    }
    case "quiz": {
      const [q, ...choices] = lines;
      const explanation =
        choices.find((x) => x.startsWith("!"))?.slice(1) || "";
      const out = document.createElement("output");
      box.textContent = q;
      for (const c of choices.filter((x) => !x.startsWith("!")))
        box.append(
          button(
            c.replace(/^\*/, ""),
            () =>
              (out.textContent = c.startsWith("*")
                ? "정답입니다. " + explanation
                : "다시 시도하세요."),
          ),
        );
      box.append(out);
      break;
    }
    case "flashcards": {
      let i = 0,
        flip = false;
      const card = button(rows[0][0], () => {
        flip = !flip;
        card.textContent = rows[i][Number(flip)];
      });
      box.append(
        card,
        button("다음 →", () => {
          i = (i + 1) % rows.length;
          flip = false;
          card.textContent = rows[i][0];
        }),
      );
      break;
    }
    case "formula":
      (await import("katex")).default.render(data, box, {
        displayMode: true,
        trust: false,
      });
      break;
    case "qr": {
      const canvas = document.createElement("canvas");
      await (
        await import("qrcode")
      ).default.toCanvas(canvas, data, { width: 200 });
      box.append(canvas, document.createTextNode(data));
      break;
    }
    case "pdf": {
      const src = new URL(data, location.href);
      if (
        src.protocol !== "https:" ||
        !src.pathname.toLowerCase().endsWith(".pdf")
      )
        throw Error("HTTPS PDF만 지원합니다.");
      const a = document.createElement("a");
      a.textContent = "PDF 열기 ↗";
      a.href = src.href;
      a.target = "_blank";
      a.rel = "noopener";
      const b = button("PDF 미리보기", () => {
        const frame = document.createElement("iframe");
        frame.title = "PDF";
        frame.src = src.href;
        frame.setAttribute("sandbox", "");
        b.replaceWith(frame);
      });
      box.append(a, b);
      break;
    }
    default: {
      const hl = (await import("highlight.js/lib/common")).default;
      if (!hl.getLanguage(kind)) return false;
      const pre = document.createElement("pre");
      pre.innerHTML =
        "<code>" + hl.highlight(data, { language: kind }).value + "</code>";
      const copy = button("복사", async () => {
        try {
          await navigator.clipboard.writeText(data);
          copy.textContent = "복사됨";
        } catch {
          copy.textContent = "직접 선택해 복사하세요";
        }
      });
      box.append(copy, pre);
    }
  }
  return true;
}

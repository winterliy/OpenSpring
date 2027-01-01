import { btn, modal, toast } from "./blocks";
type Files = { html: string; css: string; js: string; react: boolean };
async function loadRuntime() {
  const [r, d, c, s, { transform }] = await Promise.all([
    import("./node_modules/react/cjs/react.production.js?raw"),
    import("./node_modules/react-dom/cjs/react-dom.production.js?raw"),
    import("./node_modules/react-dom/cjs/react-dom-client.production.js?raw"),
    import("./node_modules/scheduler/cjs/scheduler.production.js?raw"),
    import("sucrase"),
  ]);
  const bundle = [
    ["react", r.default],
    ["scheduler", s.default],
    ["react-dom", d.default],
    ["client", c.default],
  ]
    .map(
      ([id, code]) =>
        "modules['" +
        id +
        "']={};(function(exports,require){" +
        code +
        "\n})(modules['" +
        id +
        "'],name=>modules[name]);",
    )
    .join("\n");

  return { bundle, transform };
}
let runtime: ReturnType<typeof loadRuntime> | undefined;
function reactRuntime() {
  return (runtime ??= loadRuntime().catch((error) => {
    runtime = undefined;
    throw error;
  }));
}
const sessions = new WeakMap<
  HTMLElement,
  { timer: number; observer: MutationObserver }
>();
function stop(host: HTMLElement) {
  const session = sessions.get(host);
  if (session) {
    clearTimeout(session.timer);
    session.observer.disconnect();
  }
  sessions.delete(host);
  host.replaceChildren();
}
async function run(host: HTMLElement, files: Files) {
  stop(host);
  if (!host.isConnected) return;
  const observer = new MutationObserver(() => {
    if (!host.isConnected && sessions.get(host) === session) stop(host);
  });
  // Watch only ancestors, avoiding per-keystroke callbacks inside the editor.
  for (let parent = host.parentNode; parent; parent = parent.parentNode)
    observer.observe(parent, { childList: true });
  const timer = window.setTimeout(() => {
    if (sessions.get(host) !== session) return;
    stop(host);
    host.textContent = "미리보기 시간 초과 · 다시 실행할 수 있습니다.";
  }, 60000);
  const session = { timer, observer };
  sessions.set(host, session);
  try {
    const frame = document.createElement("iframe");
    frame.title = "웹 예제 실행 결과";
    frame.sandbox.add("allow-scripts");
    frame.allow =
      "camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'; display-capture 'none'; payment 'none'";
    frame.referrerPolicy = "no-referrer";
    frame.style.cssText =
      "width:100%;height:350px;background:white;border:1px solid #bbb";
    let js = files.js;
    if (files.react) {
      const { bundle, transform } = await reactRuntime();
      if (sessions.get(host) !== session) return;
      js =
        "const modules={};" +
        bundle +
        "const React=modules.react, ReactDOM=modules.client;\n" +
        transform(js, { transforms: ["jsx"], jsxRuntime: "classic" }).code;
    }
    if (sessions.get(host) !== session || !host.isConnected) return;
    frame.srcdoc =
      "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline';img-src data:;worker-src 'none';frame-src 'none';connect-src 'none';base-uri 'none';form-action 'none'\"><style>" +
      files.css +
      "</style>" +
      files.html +
      "<script>window.onerror=m=>document.body.innerText=String(m);<\/script><script>" +
      js.replace(/<\/script/gi, "<\\/script") +
      "</script>";
    host.replaceChildren(frame);
  } catch {
    if (sessions.get(host) !== session) return;
    stop(host);
    toast("예제를 준비하지 못했습니다. 문법을 확인하세요.");
  }
}
export function view(host: HTMLElement, text: string) {
  const files = JSON.parse(text);
  if (!["html", "css", "js"].every((k) => typeof files[k] === "string"))
    throw Error();
  const pre = document.createElement("pre"),
    out = document.createElement("div");
  pre.textContent = [files.html, files.css, files.js].join("\n");
  host.append(
    pre,
    btn("웹 예제 실행", () => {
      if (
        confirm(
          "이 문서의 코드를 격리된 화면에서 실행합니다. 신뢰하는 예제만 실행하세요.",
        )
      )
        void run(out, files);
    }),
    btn("중지", () => stop(out)),
    out,
  );
}
export function playground(insert: (text: string) => void) {
  const d = modal("웹 플레이그라운드", "wideStudio");
  const react = document.createElement("input");
  react.type = "checkbox";
  const out = document.createElement("div");
  d.addEventListener("close", () => stop(out), { once: true });
  const [html, css, js] = ["index.html", "style.css", "app.js / JSX"].map(
    (name, i) => {
      const area = document.createElement("textarea");
      area.rows = 4;
      area.style.width = "100%";
      area.value = [
        '<main id="root">OpenSpring</main>',
        "main {color:seagreen;font-size:30px}",
        "document.getElementById('root').textContent += '!'",
      ][i];
      area.setAttribute("aria-label", name);
      d.append(name, area);
      return area;
    },
  );
  const files = () => ({
    html: html.value,
    css: css.value,
    js: js.value,
    react: react.checked,
  });
  d.append(
    react,
    "React · JSX",
    btn("React 예시", () => {
      react.checked = true;
      js.value =
        'ReactDOM.createRoot(document.getElementById("root")).render(<h2>OpenSpring</h2>)';
    }),
    btn("실행", () => run(out, files())),
    btn("실행 중지", () => stop(out)),
    btn("본문에 예제 삽입", () => {
      insert(
        "\n\x60\x60\x60web-example\n" +
          JSON.stringify(files()).replaceAll("\x60", "\\u0060") +
          "\n\x60\x60\x60\n",
      );
      d.close();
    }),
    out,
  );
}

const files = new Map<string, string>();
function source(raw: string) {
  if (files.has(raw)) return files.get(raw)!;
  const u = new URL(raw, location.href);
  if (u.protocol !== "https:" && u.origin !== location.origin)
    throw Error("HTTPS 주소를 입력하세요");
  return u.href;
}
function button(label: string, action: () => void) {
  const b = document.createElement("button");
  b.textContent = label;
  b.onclick = action;
  return b;
}
function modal(content: HTMLElement) {
  const d = document.createElement("dialog");
  d.append(
    button("닫기 ×", () => d.close()),
    content,
  );
  document.body.append(d);
  d.onclose = () => d.remove();
  d.showModal();
}
function frame(src: string, title: string, player = false) {
  const f = document.createElement("iframe");
  f.title = title;
  f.src = src;
  f.allowFullscreen = true;
  f.referrerPolicy = "strict-origin-when-cross-origin";
  f.sandbox.value = player
    ? "allow-scripts allow-same-origin allow-presentation"
    : "allow-scripts";
  return f;
}
export function media(box: HTMLElement, kind: string, data: string) {
  const items = data.split("\n").filter(Boolean);
  const seen = new Set<string>();
  box.className = kind === "gallery" ? "gallery" : "attachment";
  for (const item of items) {
    const [raw, caption = ""] = item.split("|").map((s) => s.trim());
    const src = source(raw),
      u = new URL(src);
    const key = JSON.stringify([src, caption]);
    if (seen.has(key)) continue;
    seen.add(key);
    const fig = document.createElement("figure");
    function fallback(element: HTMLImageElement | HTMLMediaElement) {
      element.addEventListener(
        "error",
        () => {
          const link = document.createElement("a");
          link.textContent =
            (caption || u.hostname || "첨부 파일") + " 원본 열기 ↗";
          link.href = src;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          element.replaceWith("미리보기를 불러오지 못했습니다. ", link);
        },
        { once: true },
      );
    }
    if (kind === "photo" || kind === "gallery") {
      const img = new Image();
      fallback(img);
      img.alt = caption;
      img.loading = "lazy";
      img.decoding = "async";
      img.src = src;
      fig.append(img);
    } else if (kind === "video" || kind === "audio") {
      const v = document.createElement(kind);
      v.controls = true;
      fallback(v);
      v.preload = "none";
      v.src = src;
      fig.append(v);
    } else {
      const link = document.createElement("a");
      link.href = src;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = (caption || u.hostname) + " ↗";
      fig.append(link);
      if (kind === "embed") {
        let address = src;
        if (!files.has(raw) && u.protocol !== "https:")
          throw Error("HTTPS 임베드만 가능합니다.");
        if (
          ["www.figma.com", "figma.com"].includes(u.hostname) &&
          /^\/(design|file|proto)\//.test(u.pathname)
        ) {
          address =
            "https://embed.figma.com" +
            u.pathname +
            u.search +
            (u.search ? "&" : "?") +
            "embed-host=openspring";
        } else if (
          u.hostname === "docs.google.com" &&
          u.pathname.startsWith("/presentation/d/")
        ) {
          address =
            u.origin +
            u.pathname
              .replace(/\/(?:edit|pub|present|view|embed)\/?$/, "")
              .replace(/\/$/, "") +
            "/embed" +
            u.search;
        } else if (
          ["maps.google.com", "www.google.com"].includes(u.hostname) &&
          u.pathname.startsWith("/maps") &&
          !u.pathname.startsWith("/maps/embed")
        ) {
          u.searchParams.set("output", "embed");
          address = u.href;
        }
        const load = button("문서 안에서 열기", () => {
          const f = frame(address, caption || u.hostname);
          const close = button("접기", () => {
            f.remove();
            close.replaceWith(load);
          });
          load.replaceWith(close, f);
        });
        fig.append(load);
      } else if (kind === "youtube") {
        const id =
          u.hostname === "youtu.be"
            ? u.pathname.slice(1)
            : u.searchParams.get("v") || u.pathname.split("/").pop()!;
        if (
          !/^[\w-]{11}$/.test(id) ||
          !/(^|\.)youtube\.com$|^youtu\.be$/.test(u.hostname)
        )
          throw Error("YouTube 주소를 확인하세요");
        const play = button("▶ 영상 열기", () =>
          play.replaceWith(
            frame(
              "https://www.youtube-nocookie.com/embed/" + id,
              caption || "YouTube",
              true,
            ),
          ),
        );
        fig.append(play);
      } else
        fig.append(
          button("사이트 미리보기", () =>
            modal(frame(src, caption || u.hostname)),
          ),
        );
    }
    if (caption && !["link", "youtube"].includes(kind)) {
      const c = document.createElement("figcaption");
      c.textContent = caption;
      fig.append(c);
    }
    box.append(fig);
  }
}
export function enhance(root: HTMLElement) {
  root.onclick = (e) => {
    const t = e.target as HTMLElement;
    if (t instanceof HTMLImageElement && !t.closest("a"))
      modal(t.cloneNode() as HTMLElement);
  };
}
export function attach(
  tools: HTMLElement,
  area: HTMLTextAreaElement,
  update: () => void,
) {
  tools.append(
    button("시각 블록 편집", async () => {
      const host = document.createElement("section");
      modal(host);
      try {
        (await import("./modules/E/editor")).edit(host, area, update);
      } catch {
        host.textContent =
          "편집기를 열지 못했습니다. 본문에서 직접 편집하세요.";
      }
    }),
    button("PPTX 레이아웃 편집", async () => {
      const host = document.createElement("section");
      modal(host);
      try {
        (await import("./modules/E/pptx")).mountPptx(host);
      } catch {
        host.textContent = "PPTX 도구를 불러오지 못했습니다.";
      }
    }),
  );
  function insert(kind: string, lines: string[]) {
    area.setRangeText(
      "\n```" + kind + "\n" + lines.join("\n") + "\n```\n",
      area.selectionStart,
      area.selectionEnd,
      "end",
    );
    area.focus();
    update();
  }
  for (const [label, kind] of Object.entries({
    사진: "photo",
    동영상: "video",
    오디오: "audio",
    "외부 링크": "link",
    YouTube: "youtube",
  })) {
    tools.append(
      button(label, () => {
        const src = prompt(label + " URL (HTTPS 또는 ./media/파일명)");
        if (!src) return;
        try {
          source(src);
          insert(kind, [src + " | " + (prompt("제목 또는 설명") || "")]);
        } catch (e) {
          alert(e);
        }
      }),
    );
  }
  const file = document.createElement("input");
  file.type = "file";
  file.multiple = true;
  file.accept = "image/*,video/*,audio/*";
  const info = document.createElement("div");
  const pending = new Map<string, File>();
  const status = document.createElement("output");
  const upload = button("첨부 공개 업로드", async () => {
    const { client, currentMember, account } = await import("./cloud");
    if (!currentMember()) return account();
    const batch = [...pending].filter(([path]) => area.value.includes(path));
    if (!batch.length) {
      status.value = "이 탭에서 파일을 첨부하세요.";
      return;
    }
    if (
      !confirm(
        "첨부 " +
          batch.length +
          "개가 게시 전에도 누구나 접근 가능한 공개 파일로 저장됩니다. 계속할까요?",
      )
    )
      return;
    const bucket = client.storage.from("wiki-media");
    const member = currentMember()!.id;
    upload.disabled = true;
    try {
      status.value = "업로드 중…";
      const { writerAssets } = await import("./modules/AA/writer");
      const assets = writerAssets({
        member, current: () => currentMember()?.id ?? null,
        bucket, storage: localStorage,
        rpc: { rpc: async (name) => await client.rpc(name) },
      });
      const { replacements } = await assets.send(batch);
      if (!area.isConnected || currentMember()?.id !== member) return;
      for (const [path, url] of replacements) {
        area.value = area.value.replaceAll(path, url);
        pending.delete(path);
      }
      update();
      status.value = "공개 주소를 본문에 넣었습니다.";
    } catch {
      status.value = "업로드 실패 · 형식, 계정과 일일 한도를 확인하세요.";
    } finally {
      upload.disabled = false;
    }
  });
  info.append(
    upload,
    " 파일당 10MB · 하루 10개 · 업로드 전에는 이 탭에서만 표시됩니다. ",
    status,
  );
  tools.after(info);
  function add(list: FileList) {
    const photos: string[] = [];
    for (const f of Array.from(list)) {
      const type = f.type.split("/")[0];
      if (
        !["image", "video", "audio"].includes(type) ||
        f.type === "image/svg+xml"
      )
        continue;
      const path =
        "./media/" + crypto.randomUUID() + "-" + encodeURIComponent(f.name);
      pending.set(path, f);
      files.set(path, URL.createObjectURL(f));
      const line = path + " | " + f.name.replace(/[\n\r|]/g, " ");
      if (type === "image") photos.push(line);
      else insert(type, [line]);
    }
    if (photos.length) insert(photos.length > 1 ? "gallery" : "photo", photos);
  }
  file.onchange = () => {
    if (file.files) add(file.files);
    file.value = "";
  };
  tools.append(button("＋ 파일 첨부", () => file.click()));
  area.ondragover = (e) => e.preventDefault();
  area.ondrop = (e) => {
    if (e.dataTransfer?.files.length) {
      e.preventDefault();
      add(e.dataTransfer.files);
    }
  };
  area.onpaste = (e) => {
    if (e.clipboardData?.files.length) {
      e.preventDefault();
      add(e.clipboardData.files);
    }
  };
}
export function present(root: HTMLElement) {
  const nodes = Array.from(root.children) as HTMLElement[];
  const starts = nodes.filter((n) => n.matches("h1,h2"));
  const hidden = nodes.map((n) => n.hidden);
  const bar = document.createElement("nav"),
    num = document.createElement("span");
  let page = 0;
  function show() {
    root
      .querySelectorAll("video,audio")
      .forEach((n) => (n as HTMLMediaElement).pause());
    nodes.forEach(
      (n, i) =>
        (n.hidden =
          starts.length > 0 &&
          (i < nodes.indexOf(starts[page]) ||
            (!!starts[page + 1] && i >= nodes.indexOf(starts[page + 1])))),
    );
    num.textContent = page + 1 + " / " + (starts.length || 1);
    root.scrollTop = 0;
  }
  function move(d: number) {
    page = Math.max(0, Math.min(starts.length - 1, page + d));
    show();
  }
  function close() {
    nodes.forEach((n, i) => (n.hidden = hidden[i]));
    root.classList.remove("present");
    bar.remove();
    document.removeEventListener("keydown", key);
  }
  function key(e: KeyboardEvent) {
    if (document.querySelector("dialog[open]")) return;
    if (e.key === "Escape") close();
    if (e.key === "ArrowRight") move(1);
    if (e.key === "ArrowLeft") move(-1);
  }
  bar.append(
    button("← 이전", () => move(-1)),
    num,
    button("다음 →", () => move(1)),
    button("종료", close),
  );
  root.classList.add("present");
  root.prepend(bar);
  void import("./modules/E/print")
    .then(({ mountPrint }) => {
      if (bar.isConnected) mountPrint(bar, root);
    })
    .catch(() => {
      if (bar.isConnected) bar.append("인쇄 도구 로드 실패");
    });
  show();
  document.addEventListener("keydown", key);
  window.addEventListener("hashchange", close, { once: true });
}

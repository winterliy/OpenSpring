// Run after the Vite build, before uploading the Pages artifact.
import { writeIcons } from "./icons.mjs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
export async function packageShell(dir) {
  const output = (file, body) => writeFile(join(dir, file), body);
  const original = await readFile(join(dir, "index.html"), "utf8");
  const boot = `<link rel="apple-touch-icon" href="./openspring-192.png"><link rel="manifest" href="./app.webmanifest"><meta name="theme-color" content="#007f39">
<script>if ("serviceWorker" in navigator) window.addEventListener("load", () => {
  navigator.serviceWorker.register("./openspring-sw.js").catch(() => {});
}, {once:true});</script>`;
  const html = original.includes('href="./app.webmanifest"')
    ? original
    : original.replace("</head>", boot + "</head>");
  if (!html.includes(boot)) throw Error("Missing HTML head");
  const icons = await writeIcons(dir);
  const manifest = JSON.stringify({
    name: "OpenSpring",
    short_name: "OpenSpring",
    lang: "ko",
    id: "./",
    start_url: "./",
    scope: "./",
    display: "standalone",
    theme_color: "#007f39",
    background_color: "#ffffff",
    icons: [
      ...icons,
      {
        src: "./brand/openspring-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  });
  const files = [
    ...new Set([
      "index.html",
      "app.webmanifest",
      "brand/openspring-icon.svg",
      ...icons.map((icon) => icon.src.slice(2)),
      ...Array.from(
        html.matchAll(
          /(?:src|href)="\.\/(assets\/[\w.-]+-[\w-]{8,}\.(?:js|css))"/g,
        ),
        (m) => m[1],
      ),
    ]),
  ];
  if (!files.some((f) => f.endsWith(".js")))
    throw Error("Missing hashed Vite entry");
  const worker = (
    await Promise.all(
      ["worker.js", "../AB/worker.js"].map((path) =>
        readFile(new URL(path, import.meta.url), "utf8"),
      ),
    )
  ).join("\n");
  const hash = createHash("sha256")
    .update(worker)
    .update(html)
    .update(manifest);
  for (const path of files.slice(2))
    hash.update(await readFile(join(dir, path)));
  await output("app.webmanifest", manifest);
  await output("index.html", html);
  await output(
    "openspring-sw.js",
    `const version="${hash.digest("hex")}", files=${JSON.stringify(files)};\n` +
      worker,
  );
}

import { currentMember } from "./cloud";
import { pinsFor } from "./modules/V/pins";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { btn, toast } from "./blocks";

import { createLookup, directions } from "./modules/V/lookup";
export function places(host: HTMLElement, q: string) {
  const owner = currentMember()?.id;
  const pins = pinsFor(owner, () => localStorage);
  const food = q.startsWith("음식점:");
  if (food) q = q.slice(4);
  const lookup = createLookup();
  host.innerHTML = `<div class="geoGrid"><div class="geoPanel"><div class="sbar"><input type="search" aria-label="장소 검색" placeholder="도시 · 장소 검색" maxlength="120"><select aria-label="장소 유형"><option value="all">전체 장소</option><option value="food">음식점</option></select></div><output role="status"></output><h2>저장한 장소</h2><div class="geoRows"></div></div>
 <div><div class="geoView" aria-label="장소 지도"></div><div class="sbar"></div></div></div>
 <small>장소 검색 시 Photon에 검색어를 전송합니다. 지도는 OpenStreetMap 타일을 사용하며 현재 위치는 버튼을 누를 때만 요청합니다. 길찾기 링크를 열면 출발·도착 좌표가 OpenStreetMap으로 전달됩니다. ${owner ? "저장한 핀은 이 브라우저의 현재 계정에서만 표시됩니다." : "비회원 핀은 이 화면을 떠나면 사라집니다."}</small>`;
  const [bar, actions] = host.querySelectorAll(".sbar"),
    heading = host.querySelector("h2")!,
    input = host.querySelector("input")!,
    msg = host.querySelector("output")!,
    list = host.querySelector<HTMLElement>(".geoRows")!;
  if (food) host.querySelector("select")!.value = "food";
  const map = L.map(host.querySelector<HTMLElement>(".geoView")!).setView(
    [37.5665, 126.978],
    12,
  );
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution:
      '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
  const pin = L.circleMarker(map.getCenter(), {
    radius: 9,
    fillColor: "#0b9260",
    color: "#fff",
    fillOpacity: 1,
    weight: 3,
  });
  let label = "",
    coords = "",
    seq = 0;
  function select(lat: number, lng: number, name = "", move = true) {
    if (
      !host.isConnected ||
      !Number.isFinite(lat + lng) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180
    )
      return;
    seq++;
    pin.setLatLng([lat, lng]).addTo(map);
    if (move) map.setView(pin.getLatLng(), 16);
    coords = lat.toFixed(6) + "," + lng.toFixed(6);
    label = name || coords;
    msg.value = label;
    updateRoute();
  }
  map.on("click", (e) => select(e.latlng.lat, e.latlng.wrap().lng, "", false));
  const saved = pins.list;
  function renderSaved() {
    seq++;
    msg.value = label;
    heading.textContent = "저장한 장소";
    list.replaceChildren();
    for (const s of saved()) {
      const row = document.createElement("div");
      row.append(
        btn(s.label, () => jump(s.coords, s.label)),
        btn("삭제", () => {
          if (!pins.write(saved().filter((x) => x.coords !== s.coords)))
            return toast("저장소를 확인하세요.");
          renderSaved();
        }),
      );
      row.lastElementChild!.setAttribute("aria-label", s.label + " 삭제");
      list.append(row);
    }
    if (!list.childElementCount) list.textContent = "저장한 장소가 없습니다.";
  }
  function jump(pair: string, name = "") {
    const [a, b] = pair.split(",").map(Number);
    select(a, b, name);
  }
  async function search() {
    const term = input.value.trim();
    if (!term) return renderSaved();
    const ticket = ++seq;
    try {
      const result = lookup(
        import.meta.env.VITE_GEOCODER || "https://photon.komoot.io/api/",
        term,
        host.querySelector("select")!.value === "food",
      );
      if (!result) {
        msg.value = "잠시 후 다시 검색하세요.";
        return;
      }
      heading.textContent = "검색 결과";
      msg.value = "장소 검색 중…";
      list.replaceChildren();
      const features = await result;
      if (ticket !== seq || !host.isConnected) return;
      msg.value = features.length
        ? "장소를 선택하세요."
        : "일치하는 장소가 없습니다.";
      for (const f of features) {
        const [lng, lat] = f.geometry.coordinates,
          p = f.properties;
        const name =
          [
            ...new Set([p.name, p.city, p.state, p.country].filter(Boolean)),
          ].join(" · ") || [lat, lng].join(",");
        const row = document.createElement("div");
        row.append(btn(name, () => select(lat, lng, name)));
        list.append(row);
      }
      if (features.length) list.querySelector("button")!.click();
    } catch {
      if (ticket !== seq || !host.isConnected) return;
      msg.value = "장소 검색에 실패했습니다. 지도에서 직접 선택하세요.";
    }
  }
  const find = btn("검색", search);
  find.className = "primary";
  bar.append(find);
  input.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) search();
  };
  let origin = "";
  const route = document.createElement("div"),
    start = document.createElement("p"),
    link = document.createElement("a");
  link.hidden = true;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  function updateRoute() {
    link.hidden = !origin || !coords || origin === coords;
    if (link.hidden) {
      link.removeAttribute("href");
      return;
    }
    link.href = directions(origin, coords);
    link.textContent = label + "까지 길찾기 ↗";
  }
  route.append(start, link);
  actions.after(route);
  actions.append(
    btn("출발지 설정", () => {
      if (!coords) return toast("장소를 먼저 선택하세요.");
      origin = coords;
      start.textContent = "출발지 · " + label + " — 도착할 장소를 선택하세요.";
      updateRoute();
    }),
    btn("경로 지우기", () => {
      origin = "";
      start.textContent = "";
      updateRoute();
    }),
    btn("현재 위치", () =>
      navigator.geolocation?.getCurrentPosition(
        (p) => select(p.coords.latitude, p.coords.longitude, "현재 위치"),
        () => toast("위치 권한을 확인하세요."),
      ),
    ),
    btn("핀 저장", () => {
      if (!coords) return toast("지도에서 장소를 선택하세요.");
      const name = prompt("장소 이름", label)?.trim();
      if (name) {
        if (
          !pins.write([
            { coords, label: name },
            ...saved().filter((s) => s.coords !== coords),
          ])
        )
          return toast("저장소를 확인하세요.");
        renderSaved();
      }
    }),
    btn("저장 장소", renderSaved),
    btn("위치 공유", () => {
      if (coords)
        prompt(
          "아래 위치 링크를 복사하세요.",
          location.href.split("#")[0] + "#places/" + coords,
        );
      else toast("장소를 선택하세요.");
    }),
  );
  if (/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(q)) jump(q);
  else if (q) {
    input.value = q;
  }
  renderSaved();
  if (input.value) msg.value = "검색을 누르면 장소를 찾습니다.";
  window.addEventListener("hashchange", () => map.remove(), { once: true });
}

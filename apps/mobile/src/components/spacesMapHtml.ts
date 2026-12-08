import type { Coordinates } from "@/services/location";
import { BRAND_MARKER_URI } from "./brandMarker";

export interface MapSpace {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
}

export interface SpacesMapData {
  spaces: MapSpace[];
  // Onde a pessoa está (ponto azul) e, havendo raio, o círculo da distância escolhida.
  position: Coordinates | null;
  radiusKm: number | null;
  // A área que o mapa mostra (província, município ou bairro): enquadra os espaços dela e,
  // não havendo nenhum, fica no ponto da área com este zoom. A posição da pessoa continua
  // a ver-se, mas não puxa o mapa para fora da área.
  focus?: (Coordinates & { zoom: number }) | null;
  dark: boolean;
  tint: string;
}

// Pedido da app ao mapa (o botão de localização): igual na WebView e no iframe da web.
export const RECENTER_SCRIPT = "window.recenter && window.recenter(); true;";

// Centro de Luanda: onde o mapa abre quando não há posição nem espaços para mostrar.
const DEFAULT_CENTER = [-8.839, 13.2894];

// A página do mapa de pesquisa: Leaflet com os mapas do OpenStreetMap, um marcador por
// espaço (com o ícone da agenda+) e a posição da pessoa. Tocar num marcador avisa a app com o id
// do espaço; tocar no mapa avisa que nada ficou escolhido.
export function spacesMapHtml({ spaces, position, radiusKm, focus = null, dark, tint }: SpacesMapData): string {
  // "<" escapado para um nome ou imagem nunca fechar o <script> onde os dados entram.
  const data = JSON.stringify({ spaces, position, radiusKm, focus }).replace(/</g, "\\u003c");

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<style>
  html, body, #map { height: 100%; margin: 0; background: ${dark ? "#1c1c1e" : "#f2f1ec"}; }
  body { font-family: -apple-system, system-ui, sans-serif; -webkit-tap-highlight-color: transparent; }
  /* Cores mais calmas que as do OpenStreetMap, perto das do Mapas da Apple. */
  .leaflet-tile-pane { filter: ${dark ? "invert(1) hue-rotate(180deg) brightness(0.85) contrast(0.88) saturate(0.6)" : "saturate(0.55) brightness(1.04) contrast(0.92)"}; }
  .leaflet-control-attribution { font-size: 9px; background: transparent !important; color: ${dark ? "#8e8e93" : "#6e6e73"}; }
  .leaflet-control-attribution a { color: inherit; }
  /* Marcador como os do Mapas: um círculo com o ícone e um bico a apontar o sítio. */
  .pin { position: relative; width: 44px; height: 54px; transform-origin: 50% 100%; transition: transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1); }
  .pin .bubble {
    width: 44px; height: 44px; border-radius: 50%; box-sizing: border-box; overflow: hidden;
    border: 2.5px solid #fff; background: ${tint}; box-shadow: 0 4px 12px rgba(0,0,0,0.3);
  }
  .pin .bubble img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .pin .tail {
    position: absolute; left: 50%; top: 40px; width: 12px; height: 12px; margin-left: -6px;
    background: #fff; transform: rotate(45deg); border-radius: 0 0 3px 0; box-shadow: 2px 2px 4px rgba(0,0,0,0.15);
    z-index: -1;
  }
  .pin .label {
    position: absolute; top: 58px; left: 50%; transform: translateX(-50%) scale(0.8); opacity: 0;
    white-space: nowrap; max-width: 180px; overflow: hidden; text-overflow: ellipsis;
    font-size: 13px; font-weight: 600; color: ${dark ? "#fff" : "#1c1c1e"};
    padding: 4px 10px; border-radius: 999px;
    background: ${dark ? "rgba(44,44,46,0.92)" : "rgba(255,255,255,0.94)"}; box-shadow: 0 2px 8px rgba(0,0,0,0.18);
    transition: opacity 200ms ease, transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1); pointer-events: none;
  }
  .pin.selected { transform: scale(1.25); z-index: 1000; }
  .pin.selected .bubble { border-color: ${tint}; box-shadow: 0 6px 18px ${tint}88; }
  .pin.selected .label { opacity: 1; transform: translateX(-50%) scale(0.8); }
  /* A posição da pessoa: o ponto azul com o halo a respirar, como no Mapas. */
  .me {
    width: 18px; height: 18px; border-radius: 50%; background: #0a84ff; box-sizing: border-box;
    border: 3px solid #fff; box-shadow: 0 1px 4px rgba(0,0,0,0.3); position: relative;
  }
  .me::before {
    content: ""; position: absolute; inset: -12px; border-radius: 50%; background: rgba(10,132,255,0.22);
    animation: breathe 2.4s ease-in-out infinite; z-index: -1;
  }
  @keyframes breathe { 0%, 100% { transform: scale(0.7); opacity: 0.9; } 50% { transform: scale(1.15); opacity: 0.35; } }
</style>
</head>
<body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  var data = ${data};
  var BRAND = '<img alt="agenda+" src="${BRAND_MARKER_URI}" />';

  function send(message) {
    var text = JSON.stringify(message);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(text);
    else if (window.parent !== window) window.parent.postMessage(text, "*");
  }

  var map = L.map("map", { zoomControl: false }).setView(${JSON.stringify(DEFAULT_CENTER)}, 12);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19, attribution: "&copy; OpenStreetMap"
  }).addTo(map);

  var bounds = [];
  var selected = null;
  var markers = [];

  data.spaces.forEach(function (space) {
    var element = document.createElement("div");
    element.className = "pin";
    // Todos os espaços levam o ícone da agenda+; o logótipo de cada um vê-se no cartão.
    element.innerHTML = '<div class="tail"></div><div class="bubble">' + BRAND + '</div><div class="label"></div>';
    element.querySelector(".label").textContent = space.name;

    var marker = L.marker([space.latitude, space.longitude], {
      title: space.name,
      icon: L.divIcon({ className: "", iconSize: [44, 54], iconAnchor: [22, 52], html: element })
    }).addTo(map);

    marker.on("click", function (event) {
      L.DomEvent.stopPropagation(event);
      if (selected) selected.classList.remove("selected");
      selected = element;
      element.classList.add("selected");
      send({ type: "space", id: space.id });
    });
    bounds.push([space.latitude, space.longitude]);
    markers.push({ marker: marker, at: L.latLng(space.latitude, space.longitude) });
  });

  // Espaços no mesmo sítio (ou tão perto que, a este zoom, os marcadores ficavam uns por
  // cima dos outros) abrem-se em roda à volta do ponto, para se verem todos de uma vez.
  var SPACING = 52;
  function spread() {
    var zoom = map.getZoom();
    var points = markers.map(function (entry) { return map.project(entry.at, zoom); });
    var group = markers.map(function (_, index) { return index; });
    function root(index) {
      while (group[index] !== index) index = group[index];
      return index;
    }
    for (var a = 0; a < points.length; a++) {
      for (var b = a + 1; b < points.length; b++) {
        if (points[a].distanceTo(points[b]) < SPACING) group[root(a)] = root(b);
      }
    }

    var groups = {};
    markers.forEach(function (_, index) {
      var key = root(index);
      (groups[key] = groups[key] || []).push(index);
    });

    Object.keys(groups).forEach(function (key) {
      var members = groups[key];
      if (members.length === 1) {
        markers[members[0]].marker.setLatLng(markers[members[0]].at);
        return;
      }
      var center = members.reduce(function (sum, index) { return sum.add(points[index]); }, L.point(0, 0)).divideBy(members.length);
      var radius = SPACING / (2 * Math.sin(Math.PI / members.length));
      members.forEach(function (index, order) {
        var angle = (2 * Math.PI * order) / members.length - Math.PI / 2;
        var point = center.add([radius * Math.cos(angle), radius * Math.sin(angle)]);
        markers[index].marker.setLatLng(map.unproject(point, zoom));
      });
    });
  }
  map.on("zoomend", spread);

  map.on("click", function () {
    if (selected) selected.classList.remove("selected");
    selected = null;
    send({ type: "none" });
  });

  if (data.position) {
    var me = [data.position.latitude, data.position.longitude];
    L.marker(me, { interactive: false, icon: L.divIcon({ className: "", iconSize: [18, 18], iconAnchor: [9, 9], html: '<div class="me"></div>' }) }).addTo(map);
    if (!data.focus) bounds.push(me);

    if (data.radiusKm) {
      var circle = L.circle(me, {
        radius: data.radiusKm * 1000, color: "${tint}", weight: 1.5, fillColor: "${tint}", fillOpacity: 0.08, interactive: false
      }).addTo(map);
      // Com raio, o mapa enquadra o círculo todo: é a zona onde se está a procurar.
      bounds = [circle.getBounds().getSouthWest(), circle.getBounds().getNorthEast()];
    }
  }

  if (bounds.length === 0 && data.focus) map.setView([data.focus.latitude, data.focus.longitude], data.focus.zoom);
  else if (bounds.length === 1) map.setView(bounds[0], 15);
  else if (bounds.length > 1) map.fitBounds(bounds, { padding: [48, 48], maxZoom: 16 });
  spread();

  // O botão de localização da app volta a centrar o mapa em quem o está a ver.
  window.recenter = function () {
    if (data.position) map.flyTo([data.position.latitude, data.position.longitude], 15, { duration: 0.6 });
  };
  window.addEventListener("message", function (event) {
    try {
      if (JSON.parse(event.data).type === "recenter") window.recenter();
    } catch (error) {}
  });
</script>
</body>
</html>`;
}

// O que a página do mapa envia: {type: "space", id} ou {type: "none"}. Fica aqui, e não
// em SpacesMap, porque no browser "./SpacesMap" é o próprio SpacesMap.web.
export function selectionFromMessage(text: unknown): string | null | undefined {
  try {
    const message = JSON.parse(String(text)) as { type?: string; id?: string };
    if (message.type === "space" && message.id) return message.id;
    if (message.type === "none") return null;
  } catch {
    // não é uma mensagem do mapa
  }
  return undefined;
}

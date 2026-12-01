// Game library UI. Knows nothing about emulators: it only reads the catalog
// and links to play.html?game=<id>, which owns all runner logic.
import { loadGameCatalog, gameAssetUrl } from "./catalog.js";

const SYSTEM_NAMES = {
  html: "HTML", gb: "Game Boy", gbc: "Game Boy Color", nes: "NES",
  n64: "Nintendo 64", gba: "Game Boy Advance", snes: "Super Nintendo",
  genesis: "Sega Genesis", nds: "Nintendo DS", ps1: "PlayStation",
  psp: "PlayStation Portable", dos: "DOS"
};
const $ = selector => document.querySelector(selector);
const strip = $("#game-strip");
const statusEl = $("#library-status");
const detail = document.querySelector(".detail");
const titleEl = $("#featured-title");
const systemEl = $("#featured-system");
const descEl = $("#featured-description");
const prevButton = $("#scroll-left");
const nextButton = $("#scroll-right");
const openButton = $("#open-game");
const ambient = document.querySelector(".ambient");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let tiles = [];
let games = [];
let selected = -1;
let loadToken = 0;
let followFrame = 0;
let followUntil = 0;
let idleTimer = 0;

function hueFor(text) {
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % 360;
}

/* ---- system status ---- */
function updateClock() {
  $("#system-time").textContent = new Intl.DateTimeFormat([], { hour: "2-digit", minute: "2-digit" }).format(new Date());
}
function updateOnline() {
  $("#sys-online").classList.toggle("offline", !navigator.onLine);
  $("#sys-online-text").textContent = navigator.onLine ? "Online" : "Offline";
}
async function initBattery() {
  if (typeof navigator.getBattery !== "function") return;
  try {
    const battery = await navigator.getBattery();
    const render = () => {
      const level = Math.round(battery.level * 100);
      $("#sys-battery").hidden = false;
      $("#sys-battery-text").textContent = `${level}%`;
      $("#sys-battery-fill").setAttribute("width", String(Math.max(1, Math.round(19 * battery.level))));
    };
    battery.addEventListener("levelchange", render);
    render();
  } catch { /* battery status is optional */ }
}

/* ---- tiles ---- */
function createTile(game, index) {
  const tile = document.createElement("a");
  tile.className = "game-tile";
  tile.href = `./play.html?game=${encodeURIComponent(game.id)}`;
  tile.target = "_blank";
  tile.rel = "noopener";
  tile.tabIndex = -1;
  tile.setAttribute("aria-label", `${game.title}, ${SYSTEM_NAMES[game.system] || game.system}`);
  tile.style.setProperty("--tile-hue", hueFor(game.title));

  const art = document.createElement("span");
  art.className = "game-tile-art";
  art.textContent = game.title.slice(0, 1).toUpperCase();
  if (game.cover) {
    const image = document.createElement("img");
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    image.draggable = false;
    image.addEventListener("error", () => image.remove(), { once: true });
    image.src = gameAssetUrl(game, game.cover).href;
    art.append(image);
  }
  const badge = document.createElement("span");
  badge.className = "game-tile-badge";
  badge.textContent = (SYSTEM_NAMES[game.system] || game.system).toUpperCase();
  tile.append(art, badge);

  tile.addEventListener("click", event => {
    // First tap/click selects; tapping the selected tile opens it.
    if (index !== selected) {
      event.preventDefault();
      select(index);
    }
  });
  return tile;
}

function select(index, { focus = true, center = true } = {}) {
  if (!tiles.length) return;
  index = Math.max(0, Math.min(tiles.length - 1, index));
  const changed = index !== selected;
  tiles.forEach((tile, i) => {
    const on = i === index;
    tile.classList.toggle("selected", on);
    tile.tabIndex = on ? 0 : -1;
    if (on) tile.setAttribute("aria-current", "true"); else tile.removeAttribute("aria-current");
  });
  selected = index;
  const game = games[index];
  if (changed) {
    titleEl.textContent = game.title;
    systemEl.textContent = SYSTEM_NAMES[game.system] || game.system;
    descEl.textContent = game.description || "";
    document.documentElement.style.setProperty("--hue", hueFor(game.title));
    detail.classList.remove("swap");
    void detail.offsetWidth; // restart the fade animation
    detail.classList.add("swap");
  }
  prevButton.disabled = index === 0;
  nextButton.disabled = index === tiles.length - 1;
  openButton.disabled = false;
  if (focus && document.activeElement !== tiles[index] &&
      (document.activeElement === document.body || tiles.includes(document.activeElement))) {
    tiles[index].focus({ preventScroll: true });
  }
  if (center) centerSelected();
}

/* Keep the selected tile centred while tile widths animate. */
function centerSelected() {
  cancelAnimationFrame(followFrame);
  const tile = tiles[selected];
  if (!tile) return;
  const target = () => Math.max(0, tile.offsetLeft + tile.offsetWidth / 2 - strip.clientWidth / 2);
  if (reducedMotion.matches) {
    strip.scrollLeft = target();
    return;
  }
  followUntil = performance.now() + 450;
  const step = () => {
    const goal = target();
    const diff = goal - strip.scrollLeft;
    strip.scrollLeft = Math.abs(diff) < 0.5 ? goal : strip.scrollLeft + diff * 0.22;
    if (performance.now() < followUntil || Math.abs(diff) >= 0.5) followFrame = requestAnimationFrame(step);
  };
  followFrame = requestAnimationFrame(step);
}

function openSelected() {
  if (selected >= 0) tiles[selected].click();
}

/* ---- catalog ---- */
async function showGames() {
  const token = ++loadToken;
  statusEl.textContent = "LOADING GAME COLLECTION";
  openButton.disabled = true;
  try {
    const catalog = await loadGameCatalog();
    if (token !== loadToken) return;
    games = catalog;
    tiles = games.map(createTile);
    strip.replaceChildren(...tiles);
    selected = -1;
    if (games.length) {
      select(0, { focus: false, center: false });
      strip.scrollLeft = 0;
      statusEl.textContent = `${games.length} GAME${games.length === 1 ? "" : "S"} READY`;
    } else {
      titleEl.textContent = "Your library is empty";
      systemEl.textContent = "";
      descEl.textContent = "";
      statusEl.textContent = "ADD A GAME FOLDER TO ASSETS/GAMES";
      prevButton.disabled = nextButton.disabled = true;
    }
  } catch (error) {
    if (token !== loadToken) return;
    console.error("Could not load game library:", error);
    games = []; tiles = []; selected = -1;
    strip.replaceChildren();
    titleEl.textContent = "Library unavailable";
    systemEl.textContent = "";
    descEl.textContent = "";
    statusEl.textContent = error.message;
    prevButton.disabled = nextButton.disabled = true;
  }
}

/* ---- input ---- */
window.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const active = document.activeElement;
  const onControl = active && active !== document.body && !tiles.includes(active);
  switch (event.key) {
    case "ArrowLeft": case "ArrowRight": case "Home": case "End": {
      if (!tiles.length) return;
      event.preventDefault();
      const delta = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
      const next = event.key === "Home" ? 0 : event.key === "End" ? tiles.length - 1 : selected + delta;
      select(next);
      break;
    }
    case "Enter":
      if (onControl) return; // let focused buttons/links handle Enter themselves
      event.preventDefault();
      openSelected();
      break;
    case "r": case "R":
      if (!onControl) showGames();
      break;
    case "Escape":
      location.href = $("#hint-studio").href;
      break;
  }
});

prevButton.addEventListener("click", () => select(selected - 1));
nextButton.addEventListener("click", () => select(selected + 1));
openButton.addEventListener("click", openSelected);
$("#refresh-games").addEventListener("click", showGames);

// After a touch/mouse-wheel scroll settles, select whichever tile is centred.
strip.addEventListener("pointerdown", () => cancelAnimationFrame(followFrame));
strip.addEventListener("wheel", () => cancelAnimationFrame(followFrame), { passive: true });
strip.addEventListener("scroll", () => {
  if (performance.now() < followUntil || !tiles.length) return;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    const mid = strip.scrollLeft + strip.clientWidth / 2;
    let best = selected, bestDistance = Infinity;
    tiles.forEach((tile, i) => {
      const distance = Math.abs(tile.offsetLeft + tile.offsetWidth / 2 - mid);
      if (distance < bestDistance) { best = i; bestDistance = distance; }
    });
    if (best !== selected) select(best, { focus: false });
  }, 140);
}, { passive: true });
window.addEventListener("resize", () => selected >= 0 && centerSelected());
window.addEventListener("online", updateOnline);
window.addEventListener("offline", updateOnline);
// Returning from a game tab: keep the library state, refresh the clock.
document.addEventListener("visibilitychange", () => { if (!document.hidden) updateClock(); });

updateClock();
updateOnline();
initBattery();
window.setInterval(updateClock, 30_000);
showGames();

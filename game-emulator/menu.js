import { loadGameCatalog, gameAssetUrl } from "./catalog.js";
 
const strip = document.querySelector("#game-strip");
const status = document.querySelector("#library-status");
const featuredTitle = document.querySelector("#featured-title");
const leftButton = document.querySelector("#scroll-left");
const rightButton = document.querySelector("#scroll-right");
const themeSelect = document.querySelector("#theme-select");
 
const themeNames = ["xbox", "switch", "playstation"];
 
function applyTheme(theme) {
const selectedTheme = themeNames.includes(theme) ? theme : "xbox";
document.body.dataset.theme = selectedTheme;
 
if (themeSelect) themeSelect.value = selectedTheme;
 
try {
localStorage.setItem("game-library-theme", selectedTheme);
} catch {
// The theme still works until the page is closed.
}
}
 
try {
applyTheme(localStorage.getItem("game-library-theme") || "xbox");
} catch {
applyTheme("xbox");
}
 
themeSelect?.addEventListener("change",()=>
r("change"),()=> {
applyTheme(themeSelect.value);
});
 
const settingsDialog = document.querySelector("#settings-dialog");
document.querySelector("#open-settings")?.addEventListener("click"),()=>
("click",()=> {
settingsDialog?.showModal();
});
 
document.querySelector("#settings-form")?.addEventListener("submit", event => {
event.preventDefault();
settingsDialog?.close();
});
 
function updateClock() {
const clock = document.querySelector("#system-time");
if (!clock) return;
 
clock.textContent = new Intl.DateTimeFormat([], {
hour: "2-digit",
minute: "2-digit"
}).format(new Date());
}
 
function createFeaturedArea() {
const area = document.createElement("section");
area.className = "featured-game";
area.setAttribute("aria-label", "Featured game");
 
area.innerHTML = `
<div class="featured-art" aria-hidden="true"></div>
<div class="featured-info">
<p class="featured-kicker">FEATURED GAME</p>
<h2 class="featured-name">Choose a game</h2>
<p class="featured-system"></p>
<a class="featured-play" href="#game-strip">Browse games</a>
</div>
`;
 
const heading = document.querySelector(".library-heading");
heading?.after(area);
 
return area;
}
 
const featuredArea = createFeaturedArea();
 
function setFeaturedGame(game, tile) {
if (!game || !featuredArea) return;
 
const art = featuredArea.querySelector(".featured-art");
const title = featuredArea.querySelector(".featured-name");
const system = featuredArea.querySelector(".featured-system");
const playLink = featuredArea.querySelector(".featured-play");
 
title.textContent = game.title;
system.textContent = game.system.toUpperCase();
playLink.href = tile.href;
playLink.target = "_blank";
playLink.rel = "noopener";
playLink.textContent = `Play \({game.title}`;
 
art.replaceChildren();
 
if (game.cover) {
const image = document.createElement("img");
image.src = gameAssetUrl(game, game.cover).href;
image.alt = "";
image.addEventListener("error",()=>
r("error",()=> {
image.remove();
art.textContent = game.title.slice(0, 1).toUpperCase();
}, { once: true }));
art.append(image);
} else {
art.textContent = game.title.slice(0, 1).toUpperCase();
}
 
featuredTitle.textContent = game.title;
strip.querySelectorAll(".game-tile").forEach(item => {
item.classList.remove("selected");
});
tile.classList.add("selected");
}

function createTile(game) {
const tile = document.createElement("a");
tile.className = "game-tile";
tile.href = `./play.html?game=\){encodeURIComponent(game.id)}`;
tile.target = "_blank";
tile.rel = "noopener";
tile.setAttribute("aria-label", `Play game.title
  ,
game.title,{game.system.toUpperCase()}`);
 
tile.addEventListener("focus"),()=>
r("focus",()=> setFeaturedGame(game, tile));
tile.addEventListener("mouseenter"),()=>
r("mouseenter",()=> setFeaturedGame(game, tile));
 
const art = document.createElement("span");
art.className = "game-tile-art";
 
if (game.cover) {
const image = document.createElement("img");
image.src = gameAssetUrl(game, game.cover).href;
image.alt = "";
image.addEventListener("error"),()=>
r("error",()=> {
image.remove();
art.textContent = game.title.slice(0, 1).toUpperCase();
}, { once: true });
art.append(image);
} else {
art.textContent = game.title.slice(0, 1).toUpperCase();
}
 
const label = document.createElement("span");
label.className = "game-tile-label";
label.textContent = game.title;
 
const system = document.createElement("span");
system.className = "game-tile-system";
system.textContent = {
html: "HTML",
gb: "GAME BOY",
gbc: "GAME BOY COLOR",
nes: "NES",
n64: "NINTENDO 64",
dos: "DOS"
}[game.system] || game.system.toUpperCase();
 
tile.append(art, label, system);
return tile;
}
 
async function showGames() {
status.textContent = "LOADING GAME COLLECTION";
 
try {
const games = await loadGameCatalog();
const tiles = games.map(createTile);
strip.replaceChildren(...tiles);
 
if (games.length) {
setFeaturedGame(games[0], tiles[0]);
status.textContent = `
g
a
m
e
s
.
l
e
n
g
t
h
G
A
M
E
games.lengthGAME{games.length === 1 ? "" : "S"} READY`;
} else {
featuredTitle.textContent = "Your library is empty";
featuredArea.querySelector(".featured-name").textContent = "No games yet";
featuredArea.querySelector(".featured-system").textContent =
"Add a game folder to your collection.";
status.textContent = "ADD A GAME FOLDER TO ASSETS/GAMES";
}
 
updateScrollControls();
} catch (error) {
console.error("Could not load game library:", error);
featuredTitle.textContent = "Library unavailable";
featuredArea.querySelector(".featured-name").textContent = "Library unavailable";
status.textContent = error.message;
}
}
 
leftButton.addEventListener("click"),()=>
r("click",()=> {
strip.scrollBy({ left: -strip.clientWidth * 0.8, behavior: "smooth" });
});
 
rightButton.addEventListener("click"),()=>
r("click",()=> {
strip.scrollBy({ left: strip.clientWidth * 0.8, behavior: "smooth" });
});
 
strip.addEventListener("scroll", updateScrollControls);
window.addEventListener("resize", updateScrollControls);
document.querySelector("#refresh-games").addEventListener("click", showGames);
 
strip.addEventListener("keydown", event => {
if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
 
const tiles = [...strip.querySelectorAll(".game-tile")];
const currentIndex = tiles.indexOf(document.activeElement);
if (currentIndex < 0) return;
 
event.preventDefault();
 
const direction = event.key === "ArrowRight" ? 1 : -1;
const nextIndex = Math.max(0, Math.min(tiles.length - 1, currentIndex + direction));
 
tiles[nextIndex].focus();
tiles[nextIndex].scrollIntoView({
behavior: "smooth",
block: "nearest",
inline: "center"
});
});
 
function updateScrollControls() {
const canScroll = strip.scrollWidth > strip.clientWidth + 1;
leftButton.disabled = !canScroll || strip.scrollLeft <= 1;
rightButton.disabled =
!canScroll || strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 1;
}
 
updateClock();
window.setInterval(updateClock, 60_000);
showGames();
 

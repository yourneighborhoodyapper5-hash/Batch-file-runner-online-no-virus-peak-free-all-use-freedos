const params = new URLSearchParams(location.search);
const romUrl = params.get("rom");
const title = params.get("title") || "PlayStation Portable";
const fileName = params.get("file") || "game.iso";
document.title = `${title} — FreeDOS Studio`;
document.getElementById("game-title").textContent = title;

window.addEventListener("load", async () => {
  const status = document.getElementById("statusText");
  const input = document.getElementById("gameFile");
  if (!romUrl) {
    status.textContent = "No PSP game was supplied by the library.";
    return;
  }
  try {
    status.textContent = "Loading game file locally…";
    const response = await fetch(romUrl);
    if (!response.ok) throw new Error(`Could not fetch the game file (${response.status}).`);
    const blob = await response.blob();
    const file = new File([blob], fileName, { type: "application/octet-stream" });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    status.textContent = `${fileName} ready · tap LAUNCH PSP`;
  } catch (error) {
    status.textContent = error.message || "Could not load the PSP game.";
  }
});

# Local WebAssembly emulator cores

These are the compiled Rust/WASM core files supplied for this integration. Each
system folder contains its wasm-bindgen JavaScript wrapper and matching `.wasm`
binary. The game player loads them locally; no emulator CDN is used for these
systems.

Integrated systems: NES, Game Boy Color, Game Boy Advance, Super Nintendo,
Sega Genesis, Nintendo DS, and PlayStation.

The existing bundled Game Boy emulator remains in use for `.gb` files. Nintendo
64 remains on the project's existing EmulatorJS fallback. PlayStation game
folders should identify `system: "ps1"` in `game.json`; the `.bin` extension is
ambiguous and is intentionally not auto-detected from the root ROM manifest.
The bundled PS1 OpenBIOS file is loaded by the player.

The supplied archive contained compiled output but not the corresponding Rust
source tree or per-core license files. Keep the original source and license
notices with the project if you distribute these binaries.

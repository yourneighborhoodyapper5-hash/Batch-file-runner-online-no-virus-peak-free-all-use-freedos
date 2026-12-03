# Game library emulator integration

The existing FreeDOS Studio library and player remain the application shell.

- **Local WASM:** NES, GBC, GBA, SNES, Genesis, NDS, and PS1.
- **Local existing emulator:** GB through the bundled Binjgb player.
- **Local PSP:** PPSSPP WebAssembly build, launched in its own minimal full-page player so its required cross-origin isolation service worker can work.
- **Local fallback:** N64 uses the bundled EmulatorJS runtime and Mupen64Plus core assets.
- **Existing runners:** HTML and DOS games are unchanged.

Game folders continue to use `game.json`. Supported `system` values now include
`gba`, `snes`, `genesis`, `nds`, `ps1`, and `psp`. For example:

```json
{
  "id": "mypsp",
  "title": "My PSP game",
  "description": "A PSP game",
  "system": "psp",
  "rom": "game.iso"
}
```

For PS1, use a `.bin` disc image or `.exe` homebrew image and set
`"system": "ps1"` in the game's `game.json`. The PS1 core's wrapper describes
the disc loader as accepting MODE2/2352 `.bin` images; cue sheets and other
disc layouts are not handled by this adapter.

The PSP player includes only the PPSSPP WebAssembly build, its runtime glue,
and the service worker needed to add COOP/COEP headers on static hosting. The
standalone Angular site bundle, its stylesheet, icons, and navigation shell
were not copied. On first PSP launch, the page may reload once while the
service worker enables `SharedArrayBuffer`; press **Launch PSP** again after
that reload.

The WASM adapters and browser integration were assembled from the compiled
artifacts supplied in this conversation. Nintendo 64 runtime, core archives,
and the 7z extractor required to unpack those cores are bundled locally; no
EmulatorJS CDN request is required for N64 playback. Actual gameplay still
needs a browser smoke test with legally obtained ROMs.

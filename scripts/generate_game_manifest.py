#!/usr/bin/env python3
import json
from pathlib import Path

ROOT = Path("assets/games")

ROM_EXTENSIONS = {
    ".gb", ".gbc", ".nes",
    ".n64", ".z64", ".v64",
    ".gba", ".agb",
    ".sfc", ".smc",
    ".md", ".gen",
    ".nds",
    ".iso", ".cso", ".chd", ".pbp", ".elf", ".prx",
}

entries = []

for item in ROOT.iterdir():
    if item.is_file() and item.suffix.lower() in ROM_EXTENSIONS:
        entries.append(item.name)

    elif (
        item.is_dir()
        and item.name.isascii()
        and len(item.name) <= 8
        and item.name.replace("_", "").replace("-", "").isalnum()
        and (item / "game.json").is_file()
    ):
        entries.append(item.name)

entries.sort(key=str.casefold)

if len(entries) > 200:
    raise SystemExit("Error: more than 200 games found.")

manifest = ROOT / "manifest.json"
manifest.write_text(
    json.dumps(entries, indent=2, ensure_ascii=False) + "\n",
    encoding="utf-8"
)

print(f"Generated {manifest} with {len(entries)} games:")
for entry in entries:
    print(" -", entry)

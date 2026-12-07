const CORE_LOADERS = {
  nes: async () => {
    const m = await import("../assets/emulators/nes/nes_core.js");
    return { m, Core: m.WasmNes, stereo: false };
  },
  gbc: async () => {
    const m = await import("../assets/emulators/gbc/gbc_core.js");
    return { m, Core: m.WasmGbc, stereo: true };
  },
  gba: async () => {
    const m = await import("../assets/emulators/gba/gba_core.js");
    return { m, Core: m.WasmGba, stereo: true };
  },
  snes: async () => {
    const m = await import("../assets/emulators/snes/snes_core.js");
    return { m, Core: m.WasmSnes, stereo: false };
  },
  genesis: async () => {
    const m = await import("../assets/emulators/genesis/genesis_core.js");
    return { m, Core: m.WasmGenesis, stereo: false };
  },
  nds: async () => {
    const m = await import("../assets/emulators/nds/nds_core.js");
    return { m, Core: m.WasmNds, stereo: true };
  },
  ps1: async () => {
    const m = await import("../assets/emulators/ps1/ps1_core.js");
    return { m, Core: m.WasmPsx, stereo: true };
  },
};

const KEY_LAYOUTS = {
  nes: {
    KeyX: 0, KeyZ: 1, ShiftLeft: 2, ShiftRight: 2, Enter: 3,
    ArrowUp: 4, ArrowDown: 5, ArrowLeft: 6, ArrowRight: 7,
  },
  gbc: {
    KeyX: 0, KeyZ: 1, ShiftLeft: 2, ShiftRight: 2, Enter: 3,
    ArrowRight: 4, ArrowLeft: 5, ArrowUp: 6, ArrowDown: 7,
  },
  gba: {
    KeyX: 0, KeyZ: 1, ShiftLeft: 2, ShiftRight: 2, Enter: 3,
    ArrowRight: 4, ArrowLeft: 5, ArrowUp: 6, ArrowDown: 7,
    KeyW: 8, KeyQ: 9,
  },
  snes: {
    KeyZ: 0, KeyA: 1, ShiftLeft: 2, ShiftRight: 2, Enter: 3,
    ArrowUp: 4, ArrowDown: 5, ArrowLeft: 6, ArrowRight: 7,
    KeyX: 8, KeyS: 9, KeyQ: 10, KeyW: 11,
  },
  genesis: {
    ArrowUp: 0, ArrowDown: 1, ArrowLeft: 2, ArrowRight: 3,
    KeyX: 4, KeyZ: 5, KeyC: 6, Enter: 7,
    KeyS: 8, KeyA: 9, KeyD: 10, ShiftLeft: 11, ShiftRight: 11,
  },
  nds: {
    KeyX: 0, KeyZ: 1, ShiftLeft: 2, ShiftRight: 2, Enter: 3,
    ArrowRight: 4, ArrowLeft: 5, ArrowUp: 6, ArrowDown: 7,
    KeyW: 8, KeyQ: 9, KeyS: 10, KeyA: 11,
  },
  // PSX SIO digital-pad bit positions; this core's wrapper documents active-high bits.
  ps1: {
    ShiftLeft: 0, ShiftRight: 0, KeyQ: 10, KeyW: 11, Enter: 3,
    ArrowUp: 4, ArrowRight: 5, ArrowDown: 6, ArrowLeft: 7,
    KeyE: 8, KeyR: 9, KeyS: 12, KeyX: 13, KeyZ: 14, KeyA: 15,
  },
};

const TOUCH_KEYS = [
  ["↑", "ArrowUp"], ["←", "ArrowLeft"], ["↓", "ArrowDown"], ["→", "ArrowRight"],
  ["B", "KeyZ"], ["A", "KeyX"], ["SEL", "ShiftLeft"], ["START", "Enter"],
];

function openSaveDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("freedos-studio-emulator-saves", 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("saves")) {
        request.result.createObjectStore("saves");
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readSave(key) {
  try {
    const db = await openSaveDb();
    return await new Promise((resolve, reject) => {
      const request = db.transaction("saves", "readonly").objectStore("saves").get(key);
      request.onsuccess = () => resolve(request.result ? new Uint8Array(request.result) : null);
      request.onerror = () => reject(request.error);
    });
  } catch {
    return null;
  }
}

async function writeSave(key, bytes) {
  const db = await openSaveDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("saves", "readwrite");
    tx.objectStore("saves").put(bytes, key);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
    tx.onabort = () => { db.close(); reject(tx.error); };
  });
}

function makeCanvas(label, className) {
  const wrap = document.createElement("div");
  wrap.className = "wasm-screen-wrap";
  if (label) {
    const caption = document.createElement("span");
    caption.className = "wasm-screen-label";
    caption.textContent = label;
    wrap.append(caption);
  }
  const canvas = document.createElement("canvas");
  canvas.className = className || "wasm-screen";
  canvas.setAttribute("aria-label", label || "Game screen");
  wrap.append(canvas);
  return { wrap, canvas, ctx: canvas.getContext("2d", { alpha: false }) };
}

export async function startWasmGame({ system, bytes, game, container, status }) {
  const load = CORE_LOADERS[system];
  if (!load) throw new Error(`No bundled WASM core is registered for ${system}.`);

  status(`Loading local ${system.toUpperCase()} WebAssembly core…`);
  const { m, Core, stereo } = await load();
  const wasmExports = await m.default();
  const core = new Core();

  try {
    if (system === "ps1") {
      const biosResponse = await fetch(new URL("../assets/emulators/ps1/openbios.bin", import.meta.url));
      if (!biosResponse.ok) throw new Error("The bundled PS1 OpenBIOS file could not be loaded.");
      core.load_bios(new Uint8Array(await biosResponse.arrayBuffer()));
      if (/\.exe$/i.test(game.rom)) core.load_rom(bytes);
      else if (/\.bin$/i.test(game.rom)) core.load_disc(bytes);
      else throw new Error("The bundled PS1 core accepts .bin disc images or PS-X .exe files.");
    } else {
      core.load_rom(bytes);
    }

    if (typeof core.load_save_ram === "function") {
      const save = await readSave(`${system}:${game.id}`);
      if (save?.length) core.load_save_ram(save);
    }
  } catch (error) {
    core.free?.();
    throw error;
  }

  container.replaceChildren();
  container.classList.add("wasm-player");
  container.classList.toggle("wasm-player-nds", system === "nds");
  const screens = system === "nds"
    ? [makeCanvas("TOP SCREEN"), makeCanvas("TOUCH SCREEN")]
    : [makeCanvas("", "wasm-screen")];
  for (const screen of screens) container.append(screen.wrap);

  const buttons = document.createElement("div");
  buttons.className = "wasm-touch-controls";
  for (const [label, code] of TOUCH_KEYS) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.dataset.key = code;
    button.addEventListener("pointerdown", event => {
      event.preventDefault();
      pressed.add(code);
      button.setPointerCapture?.(event.pointerId);
    });
    const release = event => {
      event.preventDefault();
      pressed.delete(code);
    };
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
    buttons.append(button);
  }
  container.append(buttons);

  const pressed = new Set();
  const keyLayout = KEY_LAYOUTS[system] || {};
  const bitMask = () => {
    let mask = 0;
    for (const code of pressed) {
      const bit = keyLayout[code];
      if (bit !== undefined) mask |= (1 << bit);
    }
    return mask >>> 0;
  };

  function updateInput() {
    const mask = bitMask();
    if (system === "nes") core.set_keys(mask);
    else if (system === "nds") {
      let keyinput = 0x03ff;
      let ext = 0x0003;
      for (const code of pressed) {
        const bit = keyLayout[code];
        if (bit === undefined) continue;
        if (bit < 10) keyinput &= ~(1 << bit);
        else ext &= ~(1 << (bit - 10));
      }
      core.set_keys(keyinput, ext);
    } else {
      core.set_keys(mask);
    }
  }

  updateInput();

  const onKeyDown = event => {
    if (keyLayout[event.code] === undefined || event.repeat) return;
    event.preventDefault();
    pressed.add(event.code);
    updateInput();
  };
  const onKeyUp = event => {
    if (keyLayout[event.code] === undefined) return;
    event.preventDefault();
    pressed.delete(event.code);
    updateInput();
  };
  const onBlur = () => {
    pressed.clear();
    updateInput();
  };
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);

  if (system === "nds") {
    const touchCanvas = screens[1].canvas;
    touchCanvas.addEventListener("pointerdown", event => {
      const rect = touchCanvas.getBoundingClientRect();
      const x = Math.max(0, Math.min(255, Math.floor((event.clientX - rect.left) / rect.width * 256)));
      const y = Math.max(0, Math.min(191, Math.floor((event.clientY - rect.top) / rect.height * 192)));
      core.set_touch(true, x, y);
    });
    const releaseTouch = () => core.set_touch(false, 0, 0);
    touchCanvas.addEventListener("pointerup", releaseTouch);
    touchCanvas.addEventListener("pointercancel", releaseTouch);
    touchCanvas.addEventListener("pointerleave", releaseTouch);
  }

  let audioContext = null;
  let audioNode = null;
  const audioCapacity = 131072;
  const audioRing = new Float32Array(audioCapacity * 2);
  let audioRead = 0;
  let audioWrite = 0;
  try {
    audioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 44100 });
  } catch {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  audioContext.resume().catch(() => {});
  const resumeAudio = () => audioContext?.resume().catch(() => {});
  container.addEventListener("pointerdown", resumeAudio);
  audioNode = audioContext.createScriptProcessor(2048, 0, 2);
  audioNode.onaudioprocess = event => {
    const left = event.outputBuffer.getChannelData(0);
    const right = event.outputBuffer.getChannelData(1);
    for (let i = 0; i < left.length; i++) {
      if (audioRead !== audioWrite) {
        const index = audioRead * 2;
        left[i] = audioRing[index];
        right[i] = audioRing[index + 1];
        audioRead = (audioRead + 1) % audioCapacity;
      } else {
        left[i] = 0;
        right[i] = 0;
      }
    }
  };
  audioNode.connect(audioContext.destination);

  function queueAudio() {
    if (typeof core.drain_audio !== "function") return;
    const samples = core.drain_audio();
    if (!samples?.length) return;
    const stride = stereo ? 2 : 1;
    for (let i = 0; i < samples.length; i += stride) {
      const next = (audioWrite + 1) % audioCapacity;
      if (next === audioRead) audioRead = (audioRead + 1) % audioCapacity;
      const index = audioWrite * 2;
      audioRing[index] = samples[i];
      audioRing[index + 1] = stereo ? (samples[i + 1] ?? samples[i]) : samples[i];
      audioWrite = next;
    }
  }

  function present(screen, data, width, height) {
    if (!width || !height) return;
    if (screen.canvas.width !== width || screen.canvas.height !== height) {
      screen.canvas.width = width;
      screen.canvas.height = height;
    }
    if (!screen.imageData || screen.imageData.width !== width || screen.imageData.height !== height) {
      screen.imageData = new ImageData(width, height);
    }

    if (wasmExports?.memory?.buffer) {
      const ptr = core.framebuffer_ptr?.();
      const len = core.framebuffer_len?.();
      if (ptr !== undefined && len) {
        const view = new Uint8Array(wasmExports.memory.buffer, ptr, len);
        screen.imageData.data.set(view);
        screen.ctx.putImageData(screen.imageData, 0, 0);
        return;
      }
    }

    if (!data?.length) return;
    screen.imageData.data.set(data);
    screen.ctx.putImageData(screen.imageData, 0, 0);
  }

  function render() {
    if (system === "nds") {
      present(screens[0], core.top_framebuffer(), 256, 192);
      present(screens[1], core.bottom_framebuffer(), 256, 192);
    } else {
      const width = core.width();
      const height = core.height();
      const data = system === "gba" || system === "gbc" ? null : core.framebuffer();
      present(screens[0], data, width, height);
    }
  }

  let animation = 0;
  let lastTime = 0;
  let accumulator = 0;
  let stopped = false;
  let lastSaveCheck = 0;
  const frameDuration = 1000 / 60;

  async function persistSave() {
    if (typeof core.save_dirty !== "function" || !core.save_dirty()) return;
    const save = core.save_ram?.();
    if (save?.length) {
      await writeSave(`${system}:${game.id}`, save);
      core.clear_save_dirty?.();
    }
  }

  function loop(now) {
    if (stopped) return;
    if (!lastTime) lastTime = now;
    accumulator += Math.min(100, now - lastTime);
    lastTime = now;
    while (accumulator >= frameDuration) {
      core.run_frame();
      updateInput();
      queueAudio();
      accumulator -= frameDuration;
    }
    render();
    if (now - lastSaveCheck > 1000) {
      lastSaveCheck = now;
      persistSave().catch(error => console.warn("Could not persist emulator save:", error));
    }
    animation = requestAnimationFrame(loop);
  }

  animation = requestAnimationFrame(loop);
  status(`${system.toUpperCase()} running locally · arrows + Z/X · enter = start`);

  return function stopWasmGame() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(animation);
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", onBlur);
    container.removeEventListener("pointerdown", resumeAudio);
    pressed.clear();
    persistSave().catch(() => {});
    audioNode?.disconnect();
    audioContext?.close().catch(() => {});
    core.free?.();
  };
}

/* @ts-self-types="./ps1_core.d.ts" */

export class WasmPsx {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        WasmPsxFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_wasmpsx_free(ptr, 0);
    }
    /**
     * Interleaved-stereo f32 samples produced since the last call (44.1 kHz).
     * @returns {Float32Array}
     */
    drain_audio() {
        const ret = wasm.wasmpsx_drain_audio(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    frame_count() {
        const ret = wasm.wasmpsx_frame_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * RGBA8888 framebuffer (copied into a fresh JS `Uint8Array`). Prefer the
     * zero-copy `framebuffer_ptr`/`framebuffer_len` pair on the hot present
     * path; this copying variant is for callers that want an owned buffer.
     * @returns {Uint8Array}
     */
    framebuffer() {
        const ret = wasm.wasmpsx_framebuffer(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * Length in bytes of the framebuffer view (`width * height * 4`).
     * @returns {number}
     */
    framebuffer_len() {
        const ret = wasm.wasmpsx_framebuffer_len(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Address of the framebuffer inside wasm linear memory. The host builds a
     * `Uint8Array(memory.buffer, ptr, len)` view over it — no per-frame copy.
     * Re-read each present: any wasm allocation that grows memory detaches the
     * old `memory.buffer`.
     * @returns {number}
     */
    framebuffer_ptr() {
        const ret = wasm.wasmpsx_framebuffer_ptr(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Current display height in pixels.
     * @returns {number}
     */
    height() {
        const ret = wasm.wasmpsx_height(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Load a 512 KB BIOS ROM the user supplies (the PSX cannot boot a real
     * game without it). Resets the machine to the BIOS entry point.
     * @param {Uint8Array} bytes
     */
    load_bios(bytes) {
        const ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        wasm.wasmpsx_load_bios(this.__wbg_ptr, ptr0, len0);
    }
    /**
     * Mount a disc image (`.bin`, MODE2/2352) — the disc is the game. Takes a
     * `Vec<u8>` (wasm-bindgen moves the copied JS bytes into wasm and we keep
     * ownership), avoiding a second copy of a multi-hundred-MB image.
     * @param {Uint8Array} bytes
     */
    load_disc(bytes) {
        const ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        wasm.wasmpsx_load_disc(this.__wbg_ptr, ptr0, len0);
    }
    /**
     * Load a game image: a PS-X EXE is side-loaded directly (handy for
     * homebrew / no-BIOS), anything else is mounted as a `.bin` disc.
     * @param {Uint8Array} bytes
     */
    load_rom(bytes) {
        const ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        wasm.wasmpsx_load_rom(this.__wbg_ptr, ptr0, len0);
    }
    constructor() {
        const ret = wasm.wasmpsx_new();
        this.__wbg_ptr = ret;
        WasmPsxFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    run_frame() {
        wasm.wasmpsx_run_frame(this.__wbg_ptr);
    }
    /**
     * Digital-pad button bitmask, active-high (bit layout per
     * `crate::sio::Button`).
     * @param {number} bits
     */
    set_keys(bits) {
        wasm.wasmpsx_set_keys(this.__wbg_ptr, bits);
    }
    /**
     * Current display width in pixels (the PSX video mode varies; the host
     * re-reads this each present and sizes its canvas accordingly).
     * @returns {number}
     */
    width() {
        const ret = wasm.wasmpsx_width(this.__wbg_ptr);
        return ret >>> 0;
    }
}
if (Symbol.dispose) WasmPsx.prototype[Symbol.dispose] = WasmPsx.prototype.free;
function __wbg_get_imports() {
    const import0 = {
        __proto__: null,
        __wbg___wbindgen_throw_ea4887a5f8f9a9db: function(arg0, arg1) {
            throw new Error(getStringFromWasm0(arg0, arg1));
        },
        __wbg_error_b7dd2666cd6c6a36: function(arg0, arg1) {
            console.error(getStringFromWasm0(arg0, arg1));
        },
        __wbindgen_init_externref_table: function() {
            const table = wasm.__wbindgen_externrefs;
            const offset = table.grow(4);
            table.set(0, undefined);
            table.set(offset + 0, undefined);
            table.set(offset + 1, null);
            table.set(offset + 2, true);
            table.set(offset + 3, false);
        },
    };
    return {
        __proto__: null,
        "./ps1_core_bg.js": import0,
    };
}

const WasmPsxFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_wasmpsx_free(ptr, 1));

function getArrayF32FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getFloat32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
}

function getArrayU8FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getUint8ArrayMemory0().subarray(ptr / 1, ptr / 1 + len);
}

let cachedFloat32ArrayMemory0 = null;
function getFloat32ArrayMemory0() {
    if (cachedFloat32ArrayMemory0 === null || cachedFloat32ArrayMemory0.byteLength === 0) {
        cachedFloat32ArrayMemory0 = new Float32Array(wasm.memory.buffer);
    }
    return cachedFloat32ArrayMemory0;
}

function getStringFromWasm0(ptr, len) {
    return decodeText(ptr >>> 0, len);
}

let cachedUint8ArrayMemory0 = null;
function getUint8ArrayMemory0() {
    if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
        cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
    }
    return cachedUint8ArrayMemory0;
}

function passArray8ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 1, 1) >>> 0;
    getUint8ArrayMemory0().set(arg, ptr / 1);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

let cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true, fatal: true });
cachedTextDecoder.decode();
const MAX_SAFARI_DECODE_BYTES = 2146435072;
let numBytesDecoded = 0;
function decodeText(ptr, len) {
    numBytesDecoded += len;
    if (numBytesDecoded >= MAX_SAFARI_DECODE_BYTES) {
        cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true, fatal: true });
        cachedTextDecoder.decode();
        numBytesDecoded = len;
    }
    return cachedTextDecoder.decode(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}

let WASM_VECTOR_LEN = 0;

let wasmModule, wasmInstance, wasm;
function __wbg_finalize_init(instance, module) {
    wasmInstance = instance;
    wasm = instance.exports;
    wasmModule = module;
    cachedFloat32ArrayMemory0 = null;
    cachedUint8ArrayMemory0 = null;
    wasm.__wbindgen_start();
    return wasm;
}

async function __wbg_load(module, imports) {
    if (typeof Response === 'function' && module instanceof Response) {
        if (typeof WebAssembly.instantiateStreaming === 'function') {
            try {
                return await WebAssembly.instantiateStreaming(module, imports);
            } catch (e) {
                const validResponse = module.ok && expectedResponseType(module.type);

                if (validResponse && module.headers.get('Content-Type') !== 'application/wasm') {
                    console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n", e);

                } else { throw e; }
            }
        }

        const bytes = await module.arrayBuffer();
        return await WebAssembly.instantiate(bytes, imports);
    } else {
        const instance = await WebAssembly.instantiate(module, imports);

        if (instance instanceof WebAssembly.Instance) {
            return { instance, module };
        } else {
            return instance;
        }
    }

    function expectedResponseType(type) {
        switch (type) {
            case 'basic': case 'cors': case 'default': return true;
        }
        return false;
    }
}

function initSync(module) {
    if (wasm !== undefined) return wasm;


    if (module !== undefined) {
        if (Object.getPrototypeOf(module) === Object.prototype) {
            ({module} = module)
        } else {
            console.warn('using deprecated parameters for `initSync()`; pass a single object instead')
        }
    }

    const imports = __wbg_get_imports();
    if (!(module instanceof WebAssembly.Module)) {
        module = new WebAssembly.Module(module);
    }
    const instance = new WebAssembly.Instance(module, imports);
    return __wbg_finalize_init(instance, module);
}

async function __wbg_init(module_or_path) {
    if (wasm !== undefined) return wasm;


    if (module_or_path !== undefined) {
        if (Object.getPrototypeOf(module_or_path) === Object.prototype) {
            ({module_or_path} = module_or_path)
        } else {
            console.warn('using deprecated parameters for the initialization function; pass a single object instead')
        }
    }

    if (module_or_path === undefined) {
        module_or_path = new URL('ps1_core_bg.wasm', import.meta.url);
    }
    const imports = __wbg_get_imports();

    if (typeof module_or_path === 'string' || (typeof Request === 'function' && module_or_path instanceof Request) || (typeof URL === 'function' && module_or_path instanceof URL)) {
        module_or_path = fetch(module_or_path);
    }

    const { instance, module } = await __wbg_load(await module_or_path, imports);

    return __wbg_finalize_init(instance, module);
}

export { initSync, __wbg_init as default };

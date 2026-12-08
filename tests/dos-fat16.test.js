import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const browserWindow = {};
vm.runInNewContext(await readFile(new URL("../dos-fat16.js", import.meta.url), "utf8"), {
  window: browserWindow,
  Uint8Array,
  DataView,
  ArrayBuffer,
  Date,
  Math,
  String,
  TextEncoder,
  Set,
  Map,
  Error
});
const dosFat16 = browserWindow.DosFat16;

function createFat16Disk() {
  const bytesPerSector = 512;
  const sectorsPerFat = 32;
  const rootEntries = 512;
  const totalSectors = 8192;
  const buffer = new ArrayBuffer(bytesPerSector * totalSectors);
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  view.setUint16(11, bytesPerSector, true);
  bytes[13] = 1;
  view.setUint16(14, 1, true);
  bytes[16] = 2;
  view.setUint16(17, rootEntries, true);
  view.setUint16(19, totalSectors, true);
  bytes[21] = 0xf8;
  view.setUint16(22, sectorsPerFat, true);
  view.setUint16(510, 0xaa55, true);
  for (const fatSector of [1, 1 + sectorsPerFat]) {
    const fatOffset = fatSector * bytesPerSector;
    view.setUint16(fatOffset, 0xfff8, true);
    view.setUint16(fatOffset + 2, 0xffff, true);
  }
  return buffer;
}

test("imports and exports files from a formatted FAT16 root", () => {
  const disk = createFat16Disk();
  const data = Uint8Array.from({ length: 1400 }, (_, index) => index % 251);
  const result = dosFat16.importFiles(disk, [{ name: "notes.txt", data }]);

  assert.deepEqual(Array.from(result.imported, file => file.name), ["NOTES.TXT"]);
  assert.deepEqual(Array.from(dosFat16.list(disk), file => file.name), ["NOTES.TXT"]);
  assert.deepEqual(dosFat16.readFile(disk, "notes.txt"), data);
});

test("converts long names to unique DOS 8.3 names", () => {
  const disk = createFat16Disk();
  const result = dosFat16.importFiles(disk, [
    { name: "A very long report.txt", data: new Uint8Array([1]) },
    { name: "A very long records.txt", data: new Uint8Array([2]) }
  ]);

  assert.deepEqual(Array.from(result.imported, file => file.name), ["A_VERY_L.TXT", "A_VERY~1.TXT"]);
  assert.deepEqual(Array.from(dosFat16.list(disk), file => file.name), ["A_VERY_L.TXT", "A_VERY~1.TXT"]);
});

test("requires confirmation before replacing an existing file", () => {
  const disk = createFat16Disk();
  dosFat16.importFiles(disk, [{ name: "save.dat", data: new Uint8Array([1]) }]);
  const replacement = { name: "save.dat", data: new Uint8Array([2]) };

  assert.deepEqual(dosFat16.importFiles(disk, [replacement]).conflicts, ["SAVE.DAT"]);
  dosFat16.importFiles(disk, [replacement], true);
  assert.deepEqual(dosFat16.readFile(disk, "SAVE.DAT"), new Uint8Array([2]));
});

test("rejects unformatted disks without modifying them", () => {
  const disk = new ArrayBuffer(512 * 32);
  const before = new Uint8Array(disk).slice();

  assert.throws(() => dosFat16.list(disk), /not formatted as FAT16/);
  assert.deepEqual(new Uint8Array(disk), before);
});

test("formats a shared 256 MiB MBR FAT16 disk", () => {
  const buffer = new ArrayBuffer(256 * 1024 * 1024);
  dosFat16.format(buffer);
  assert.deepEqual(Array.from(dosFat16.list(buffer)), []);
  const data = new Uint8Array([65, 66, 67]);
  const result = dosFat16.importFiles(buffer, [{ name: "notes.txt", data }]);
  assert.deepEqual(Array.from(dosFat16.list(buffer), file => file.name), ["NOTES.TXT"]);
  assert.deepEqual(dosFat16.readFile(buffer, "NOTES.TXT"), data);
});

test("reads FAT16 volumes inside MBR partitions", () => {
  const volume = createFat16Disk();
  const startSector = 63;
  const disk = new ArrayBuffer((startSector + volume.byteLength / 512) * 512);
  const bytes = new Uint8Array(disk);
  const view = new DataView(disk);
  bytes.set(new Uint8Array(volume), startSector * 512);
  bytes[446 + 4] = 0x06;
  view.setUint32(446 + 8, startSector, true);
  view.setUint32(446 + 12, volume.byteLength / 512, true);
  view.setUint16(510, 0xaa55, true);

  assert.deepEqual(Array.from(dosFat16.list(disk)), []);
});

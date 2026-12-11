(() => {
  "use strict";

  const SCRIPT_BASE = new URL("./", document.currentScript?.src || document.baseURI);
  const V86_BASE = new URL("assets/v86/", SCRIPT_BASE).href;
  const FREEDOS_IMAGE = new URL("assets/freedos722.img", SCRIPT_BASE).href;
  const WIN95_DISK_SIZE = 256 * 1024 * 1024;
  const WIN95_DISK_CHUNK_SIZE = 64 * 1024;
  const WIN95_DATABASE_NAME = "freedos-studio-disks";
  const WIN95_DISK_STORE = "win95";
  const SHARED_DISK_STORE = "shared-data";
  const FLOPPY_SIZE = 1_474_560;
  const SECTOR_SIZE = 512;
  const DATA_START_SECTOR = 33;
  let emulator;
  let runId = 0;
  let diskDatabasePromise;
  let activeWindows95Disk;
  let windows95Floppies = [];
  let diskSaveStatus;
  let diskSetRestorer;
  let diskSaveTimer = 0;
  let diskSavePromise = Promise.resolve();
  const dirtyDiskChunks = new Set();
  let activeSharedDisk;
  let offlineSharedDisk;
  let offlineSharedDiskPromise;
  let offlineSharedDiskVersion = 0;
  let sharedDiskManagerWriteInProgress = false;
  let sharedDiskSaveStatus;
  let sharedDiskSetRestorer;
  let sharedDiskSaveTimer = 0;
  let sharedDiskSavePromise = Promise.resolve();
  const dirtySharedDiskChunks = new Set();

  function openDiskDatabase() {
    if (!window.indexedDB) {
      return Promise.reject(new Error("This browser does not support persistent virtual disks."));
    }
    if (!diskDatabasePromise) {
      diskDatabasePromise = new Promise((resolve, reject) => {
        const request = window.indexedDB.open(WIN95_DATABASE_NAME, 2);
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains(WIN95_DISK_STORE)) {
            request.result.createObjectStore(WIN95_DISK_STORE);
          }
          if (!request.result.objectStoreNames.contains(SHARED_DISK_STORE)) {
            request.result.createObjectStore(SHARED_DISK_STORE);
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(new Error(`Could not open browser disk storage: ${request.error?.message || "unknown error"}`));
        request.onblocked = () => reject(new Error("Browser disk storage is blocked by another open tab."));
      });
    }
    return diskDatabasePromise;
  }

  async function readWindows95DiskMetadata(database) {
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(WIN95_DISK_STORE, "readonly");
      const request = transaction.objectStore(WIN95_DISK_STORE).get("metadata");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error(`Could not read the Windows 95 disk: ${request.error?.message || "unknown error"}`));
      transaction.onabort = () => reject(new Error("Reading the Windows 95 disk was aborted."));
    });
  }

  async function writeWindows95DiskMetadata(database) {
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(WIN95_DISK_STORE, "readwrite");
      transaction.objectStore(WIN95_DISK_STORE).put({
        version: 1,
        size: WIN95_DISK_SIZE,
        chunkSize: WIN95_DISK_CHUNK_SIZE
      }, "metadata");
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(new Error(`Could not create the Windows 95 disk: ${transaction.error?.message || "unknown error"}`));
      transaction.onabort = () => reject(new Error("Creating the Windows 95 disk was aborted."));
    });
  }

  async function loadWindows95Disk(onStatus) {
    const database = await openDiskDatabase();
    const metadata = await readWindows95DiskMetadata(database);
    if (metadata && (metadata.version !== 1 || metadata.size !== WIN95_DISK_SIZE ||
        metadata.chunkSize !== WIN95_DISK_CHUNK_SIZE)) {
      throw new Error("The saved Windows 95 disk has an unsupported format. Its data was left unchanged.");
    }

    const buffer = new ArrayBuffer(WIN95_DISK_SIZE);
    if (!metadata) {
      await writeWindows95DiskMetadata(database);
      return { buffer, created: true };
    }

    onStatus("Loading your saved Windows 95 disk...");
    await new Promise((resolve, reject) => {
      const transaction = database.transaction(WIN95_DISK_STORE, "readonly");
      const request = transaction.objectStore(WIN95_DISK_STORE).openCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        if (cursor.key !== "metadata") {
          const chunkIndex = cursor.key;
          const chunk = cursor.value;
          if (!(chunk instanceof ArrayBuffer)) {
            reject(new Error("The saved Windows 95 disk contains an invalid data block. Its data was left unchanged."));
            return;
          }
          const offset = chunkIndex * WIN95_DISK_CHUNK_SIZE;
          if (!Number.isInteger(chunkIndex) || chunkIndex < 0 ||
              offset + chunk.byteLength > WIN95_DISK_SIZE ||
              chunk.byteLength !== WIN95_DISK_CHUNK_SIZE) {
            reject(new Error("The saved Windows 95 disk contains an invalid data block. Its data was left unchanged."));
            return;
          }
          new Uint8Array(buffer, offset, chunk.byteLength).set(new Uint8Array(chunk));
        }
        cursor.continue();
      };
      request.onerror = () => reject(new Error(`Could not load a Windows 95 disk block: ${request.error?.message || "unknown error"}`));
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(new Error(`Could not load the Windows 95 disk: ${transaction.error?.message || "unknown error"}`));
      transaction.onabort = () => reject(new Error("Loading the Windows 95 disk was aborted."));
    });
    return { buffer, created: false };
  }

  async function loadSharedDisk(onStatus) {
    const database = await openDiskDatabase();
    const transaction = database.transaction(SHARED_DISK_STORE, "readonly");
    const metadata = await new Promise((resolve, reject) => {
      const request = transaction.objectStore(SHARED_DISK_STORE).get("metadata");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error(`Could not read shared DOS storage: ${request.error?.message || "unknown error"}`));
      transaction.onabort = () => reject(new Error("Reading shared DOS storage was aborted."));
    });
    if (metadata && (metadata.version !== 1 || metadata.size !== WIN95_DISK_SIZE ||
        metadata.chunkSize !== WIN95_DISK_CHUNK_SIZE)) {
      throw new Error("Shared DOS storage has an unsupported format. Its data was left unchanged.");
    }

    const buffer = new ArrayBuffer(WIN95_DISK_SIZE);
    if (!metadata) {
      if (window.DosFat16?.format) window.DosFat16.format(buffer);
      await new Promise((resolve, reject) => {
        const writeTransaction = database.transaction(SHARED_DISK_STORE, "readwrite");
        writeTransaction.objectStore(SHARED_DISK_STORE).put({
          version: 1,
          size: WIN95_DISK_SIZE,
          chunkSize: WIN95_DISK_CHUNK_SIZE
        }, "metadata");
        writeTransaction.oncomplete = resolve;
        writeTransaction.onerror = () => reject(new Error(`Could not create shared DOS storage: ${writeTransaction.error?.message || "unknown error"}`));
        writeTransaction.onabort = () => reject(new Error("Creating shared DOS storage was aborted."));
      });
      return buffer;
    }

    onStatus("Loading your shared 256 MiB DOS data disk...");
    await new Promise((resolve, reject) => {
      const readTransaction = database.transaction(SHARED_DISK_STORE, "readonly");
      const request = readTransaction.objectStore(SHARED_DISK_STORE).openCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        if (cursor.key !== "metadata") {
          const chunkIndex = cursor.key;
          const chunk = cursor.value;
          const offset = chunkIndex * WIN95_DISK_CHUNK_SIZE;
          if (!(chunk instanceof ArrayBuffer) || !Number.isInteger(chunkIndex) || chunkIndex < 0 ||
              offset + chunk.byteLength > WIN95_DISK_SIZE || chunk.byteLength !== WIN95_DISK_CHUNK_SIZE) {
            reject(new Error("Shared DOS storage contains an invalid data block. Its data was left unchanged."));
            return;
          }
          new Uint8Array(buffer, offset, chunk.byteLength).set(new Uint8Array(chunk));
        }
        cursor.continue();
      };
      request.onerror = () => reject(new Error(`Could not load a shared DOS data block: ${request.error?.message || "unknown error"}`));
      readTransaction.oncomplete = resolve;
      readTransaction.onerror = () => reject(new Error(`Could not load shared DOS storage: ${readTransaction.error?.message || "unknown error"}`));
      readTransaction.onabort = () => reject(new Error("Loading shared DOS storage was aborted."));
    });

    if (window.DosFat16?.list) {
      try {
        window.DosFat16.list(buffer);
      } catch {
        window.DosFat16.format?.(buffer);
        await new Promise((resolve, reject) => {
          const writeTransaction = database.transaction(SHARED_DISK_STORE, "readwrite");
          const store = writeTransaction.objectStore(SHARED_DISK_STORE);
          for (let chunkIndex = 0; chunkIndex < WIN95_DISK_SIZE / WIN95_DISK_CHUNK_SIZE; chunkIndex++) {
            const chunk = buffer.slice(chunkIndex * WIN95_DISK_CHUNK_SIZE, (chunkIndex + 1) * WIN95_DISK_CHUNK_SIZE);
            if (new Uint8Array(chunk).some(byte => byte !== 0)) store.put(chunk, chunkIndex);
          }
          writeTransaction.oncomplete = resolve;
          writeTransaction.onerror = () => reject(new Error("Could not save the formatted DOS data disk."));
          writeTransaction.onabort = () => reject(new Error("Formatting the DOS data disk was aborted."));
        });
      }
    }
    return buffer;
  }

  async function writeSharedDiskChunks(chunkIndexes, disk = activeSharedDisk) {
    if (!disk || !chunkIndexes.length) return;
    const database = await openDiskDatabase();
    await new Promise((resolve, reject) => {
      const transaction = database.transaction(SHARED_DISK_STORE, "readwrite");
      const store = transaction.objectStore(SHARED_DISK_STORE);
      for (const chunkIndex of chunkIndexes) {
        const offset = chunkIndex * WIN95_DISK_CHUNK_SIZE;
        const chunk = disk.slice(offset, offset + WIN95_DISK_CHUNK_SIZE);
        if (new Uint8Array(chunk).some(byte => byte !== 0)) store.put(chunk, chunkIndex);
        else store.delete(chunkIndex);
      }
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(new Error(`Could not save shared DOS storage: ${transaction.error?.message || "unknown error"}`));
      transaction.onabort = () => reject(new Error("Saving shared DOS storage was aborted."));
    });
  }

  function scheduleSharedDiskSave(offset, byteLength) {
    if (!activeSharedDisk || byteLength <= 0) return;
    const firstChunk = Math.floor(offset / WIN95_DISK_CHUNK_SIZE);
    const lastChunk = Math.floor((offset + byteLength - 1) / WIN95_DISK_CHUNK_SIZE);
    for (let chunk = firstChunk; chunk <= lastChunk; chunk++) dirtySharedDiskChunks.add(chunk);
    if (sharedDiskSaveTimer) return;
    sharedDiskSaveTimer = window.setTimeout(() => {
      sharedDiskSaveTimer = 0;
      const chunks = [...dirtySharedDiskChunks];
      dirtySharedDiskChunks.clear();
      if (!chunks.length) return;
      sharedDiskSaveStatus?.("Saving DOS data disk...");
      sharedDiskSavePromise = sharedDiskSavePromise
        .then(async () => {
          await writeSharedDiskChunks(chunks);
          sharedDiskSaveStatus?.("DOS data disk saved.");
        })
        .catch(error => {
          for (const chunk of chunks) dirtySharedDiskChunks.add(chunk);
          console.error("Could not save shared DOS storage:", error);
          sharedDiskSaveStatus?.(`Unable to save shared DOS storage: ${error.message}`);
        });
    }, 500);
  }

  async function flushSharedDisk() {
    if (sharedDiskSaveTimer) {
      window.clearTimeout(sharedDiskSaveTimer);
      sharedDiskSaveTimer = 0;
    }
    await sharedDiskSavePromise;
    const chunks = [...dirtySharedDiskChunks];
    dirtySharedDiskChunks.clear();
    if (!chunks.length) return;
    try {
      sharedDiskSaveStatus?.("Saving DOS data disk...");
      await writeSharedDiskChunks(chunks);
      sharedDiskSaveStatus?.("DOS data disk saved.");
    } catch (error) {
      for (const chunk of chunks) dirtySharedDiskChunks.add(chunk);
      sharedDiskSaveStatus?.(`Unable to save shared DOS storage: ${error.message}`);
      throw error;
    }
  }

  function watchSharedDiskWrites(machine) {
    const disk = machine.v86?.cpu?.devices?.ide?.primary?.slave?.buffer;
    if (!disk || typeof disk.set !== "function") {
      throw new Error("The emulator could not attach shared persistent storage.");
    }
    const originalSet = disk.set.bind(disk);
    disk.set = (offset, data, callback) => {
      originalSet(offset, data, callback);
      scheduleSharedDiskSave(offset, data.byteLength);
    };
    return () => {
      disk.set = originalSet;
    };
  }

  async function getOfflineSharedDisk(onStatus) {
    if (emulator) throw new Error("Close the running emulator before managing D: files.");
    if (offlineSharedDisk) return offlineSharedDisk;
    if (!offlineSharedDiskPromise) {
      const version = offlineSharedDiskVersion;
      offlineSharedDiskPromise = loadSharedDisk(onStatus).then(disk => {
        if (version === offlineSharedDiskVersion) offlineSharedDisk = disk;
        return disk;
      }).finally(() => {
        if (version === offlineSharedDiskVersion) offlineSharedDiskPromise = null;
      });
    }
    return offlineSharedDiskPromise;
  }

  function toDosShortName(name) {
    if (typeof name !== "string" || /[\\/]/.test(name)) {
      throw new Error("Only files in the root of D: can be deleted here.");
    }
    const parts = name.toUpperCase().split(".");
    if (parts.length > 2 || !/^[A-Z0-9_$%'-@~`!(){}^#&]{1,8}$/.test(parts[0]) ||
        (parts.length === 2 && !/^[A-Z0-9_$%'-@~`!(){}^#&]{1,3}$/.test(parts[1]))) {
      throw new Error("That file does not have a valid DOS 8.3 filename.");
    }
    return `${parts[0].padEnd(8, " ")}${(parts[1] || "").padEnd(3, " ")}`;
  }

  function findFat16Volume(disk) {
    const view = new DataView(disk);
    const candidates = [0];
    for (let offset = 446; offset < 510; offset += 16) {
      const type = view.getUint8(offset + 4);
      const start = view.getUint32(offset + 8, true);
      if (start && [0x04, 0x06, 0x0e].includes(type)) candidates.push(start * SECTOR_SIZE);
    }
    for (const volumeOffset of candidates) {
      if (volumeOffset + 512 > disk.byteLength) continue;
      const bytesPerSector = view.getUint16(volumeOffset + 11, true);
      const sectorsPerCluster = view.getUint8(volumeOffset + 13);
      const reservedSectors = view.getUint16(volumeOffset + 14, true);
      const fatCount = view.getUint8(volumeOffset + 16);
      const rootEntries = view.getUint16(volumeOffset + 17, true);
      const totalSectors = view.getUint16(volumeOffset + 19, true) || view.getUint32(volumeOffset + 32, true);
      const fatSectors = view.getUint16(volumeOffset + 22, true);
      const rootSectors = Math.ceil(rootEntries * 32 / bytesPerSector);
      const firstDataSector = reservedSectors + fatCount * fatSectors + rootSectors;
      const clusterCount = Math.floor((totalSectors - firstDataSector) / sectorsPerCluster);
      if (bytesPerSector !== SECTOR_SIZE || !sectorsPerCluster ||
          (sectorsPerCluster & (sectorsPerCluster - 1)) !== 0 || !reservedSectors ||
          !fatCount || !rootEntries || !fatSectors || clusterCount < 4085 || clusterCount >= 65525 ||
          volumeOffset + totalSectors * bytesPerSector > disk.byteLength ||
          fatSectors * bytesPerSector < (clusterCount + 2) * 2) continue;
      return { volumeOffset, bytesPerSector, sectorsPerCluster, reservedSectors,
        fatCount, rootEntries, fatSectors, rootSectors, firstDataSector, clusterCount };
    }
    throw new Error("The D: disk is not a supported FAT16 volume; no files were changed.");
  }

  async function deleteSharedDiskFile(name, onStatus) {
    if (sharedDiskManagerWriteInProgress) throw new Error("A D: file operation is already in progress.");
    sharedDiskManagerWriteInProgress = true;
    try {
      const disk = await getOfflineSharedDisk(onStatus);
      const shortName = toDosShortName(name);
      const volume = findFat16Volume(disk);
      const view = new DataView(disk);
      const rootOffset = volume.volumeOffset +
        (volume.reservedSectors + volume.fatCount * volume.fatSectors) * volume.bytesPerSector;
      let entryOffset = -1;
      for (let index = 0; index < volume.rootEntries; index++) {
        const offset = rootOffset + index * 32;
        const firstByte = view.getUint8(offset);
        if (firstByte === 0) break;
        if (firstByte === 0xe5 || view.getUint8(offset + 11) === 0x0f) continue;
        let matches = true;
        for (let char = 0; char < 11; char++) {
          if (view.getUint8(offset + char) !== shortName.charCodeAt(char)) { matches = false; break; }
        }
        if (matches) { entryOffset = offset; break; }
      }
      if (entryOffset < 0) throw new Error(`File not found on D: ${name}.`);
      if (view.getUint8(entryOffset + 11) & 0x10) throw new Error("Folders cannot be deleted from this file list.");

      const modifiedChunks = new Set();
      const markModified = offset => modifiedChunks.add(Math.floor(offset / WIN95_DISK_CHUNK_SIZE));
      const firstCluster = view.getUint16(entryOffset + 26, true);
      const fatOffsets = Array.from({ length: volume.fatCount }, (_, index) =>
        volume.volumeOffset + (volume.reservedSectors + index * volume.fatSectors) * volume.bytesPerSector);
      let cluster = firstCluster;
      let visited = 0;
      while (cluster >= 2 && cluster < 0xfff8) {
        if (cluster >= volume.clusterCount + 2 || visited++ >= volume.clusterCount) {
          throw new Error("The file has an invalid FAT16 cluster chain; no files were changed.");
        }
        const entryOffsets = fatOffsets.map(offset => offset + cluster * 2);
        const nextCluster = view.getUint16(entryOffsets[0], true);
        for (const offset of entryOffsets) {
          view.setUint16(offset, 0, true);
          markModified(offset);
        }
        cluster = nextCluster;
      }
      if (cluster === 1 || cluster === 0xfff7) {
        throw new Error("The file has an invalid FAT16 cluster chain; no files were changed.");
      }
      view.setUint8(entryOffset, 0xe5);
      markModified(entryOffset);
      onStatus(`Saving deleted file ${name} on D:...`);
      await writeSharedDiskChunks([...modifiedChunks], disk);
      return window.DosFat16.list(disk);
    } catch (error) {
      offlineSharedDiskVersion++;
      offlineSharedDisk = null;
      offlineSharedDiskPromise = null;
      throw error;
    } finally {
      sharedDiskManagerWriteInProgress = false;
    }
  }

  async function listSharedDiskFiles(onStatus) {
    return window.DosFat16.list(await getOfflineSharedDisk(onStatus));
  }

  async function getSharedDiskInfo(onStatus) {
    const disk = await getOfflineSharedDisk(onStatus);
    const volume = findFat16Volume(disk);
    const fatOffset = volume.volumeOffset + volume.reservedSectors * volume.bytesPerSector;
    const fat = new DataView(disk);
    let freeClusters = 0;
    for (let cluster = 2; cluster < volume.clusterCount + 2; cluster++) {
      if (fat.getUint16(fatOffset + cluster * 2, true) === 0) freeClusters++;
    }
    const clusterBytes = volume.sectorsPerCluster * volume.bytesPerSector;
    return {
      totalBytes: volume.clusterCount * clusterBytes,
      freeBytes: freeClusters * clusterBytes
    };
  }

  async function readSharedDiskFile(name, onStatus) {
    const disk = await getOfflineSharedDisk(onStatus);
    return { name, bytes: window.DosFat16.readFile(disk, name) };
  }

  async function importSharedDiskFiles(files, overwrite, onStatus) {
    if (sharedDiskManagerWriteInProgress) throw new Error("A D: file import is already in progress.");
    sharedDiskManagerWriteInProgress = true;
    try {
      const disk = await getOfflineSharedDisk(onStatus);
      const result = window.DosFat16.importFiles(disk, files, overwrite);
      if (result.conflicts) return result;

      const dirtyChunks = new Set();
      for (const [offset, byteLength] of result.changedRanges) {
        if (byteLength <= 0) continue;
        const firstChunk = Math.floor(offset / WIN95_DISK_CHUNK_SIZE);
        const lastChunk = Math.floor((offset + byteLength - 1) / WIN95_DISK_CHUNK_SIZE);
        for (let chunk = firstChunk; chunk <= lastChunk; chunk++) dirtyChunks.add(chunk);
      }

      onStatus(`Saving ${result.imported.length} file(s) to D:...`);
      await writeSharedDiskChunks([...dirtyChunks], disk);
      return { imported: result.imported, files: result.files };
    } catch (error) {
      offlineSharedDiskVersion++;
      offlineSharedDisk = null;
      offlineSharedDiskPromise = null;
      throw error;
    } finally {
      sharedDiskManagerWriteInProgress = false;
    }
  }

  async function writeWindows95DiskChunks(chunkIndexes) {
    if (!activeWindows95Disk || !chunkIndexes.length) return;
    const database = await openDiskDatabase();
    await new Promise((resolve, reject) => {
      const transaction = database.transaction(WIN95_DISK_STORE, "readwrite");
      const store = transaction.objectStore(WIN95_DISK_STORE);
      for (const chunkIndex of chunkIndexes) {
        const offset = chunkIndex * WIN95_DISK_CHUNK_SIZE;
        const chunk = activeWindows95Disk.slice(offset, offset + WIN95_DISK_CHUNK_SIZE);
        if (new Uint8Array(chunk).some(byte => byte !== 0)) store.put(chunk, chunkIndex);
        else store.delete(chunkIndex);
      }
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(new Error(`Could not save the Windows 95 disk: ${transaction.error?.message || "unknown error"}`));
      transaction.onabort = () => reject(new Error("Saving the Windows 95 disk was aborted."));
    });
  }

  function reportDiskSaveError(error) {
    console.error("Could not save the Windows 95 disk:", error);
    diskSaveStatus?.(`Unable to save the Windows 95 disk: ${error.message}`);
  }

  function scheduleWindows95DiskSave(offset, byteLength) {
    if (!activeWindows95Disk || byteLength <= 0) return;
    const firstChunk = Math.floor(offset / WIN95_DISK_CHUNK_SIZE);
    const lastChunk = Math.floor((offset + byteLength - 1) / WIN95_DISK_CHUNK_SIZE);
    for (let chunk = firstChunk; chunk <= lastChunk; chunk++) dirtyDiskChunks.add(chunk);
    if (diskSaveTimer) return;
    diskSaveTimer = window.setTimeout(() => {
      diskSaveTimer = 0;
      const chunks = [...dirtyDiskChunks];
      dirtyDiskChunks.clear();
      if (!chunks.length) return;
      diskSavePromise = diskSavePromise.then(() => writeWindows95DiskChunks(chunks)).catch(error => {
        for (const chunk of chunks) dirtyDiskChunks.add(chunk);
        reportDiskSaveError(error);
      });
    }, 500);
  }

  async function flushWindows95Disk() {
    if (diskSaveTimer) {
      window.clearTimeout(diskSaveTimer);
      diskSaveTimer = 0;
    }
    await diskSavePromise;
    const chunks = [...dirtyDiskChunks];
    dirtyDiskChunks.clear();
    if (!chunks.length) return;
    try {
      await writeWindows95DiskChunks(chunks);
    } catch (error) {
      for (const chunk of chunks) dirtyDiskChunks.add(chunk);
      reportDiskSaveError(error);
      throw error;
    }
  }

  function watchWindows95DiskWrites(machine) {
    const disk = machine.v86?.cpu?.devices?.ide?.primary?.master?.buffer;
    if (!disk || typeof disk.set !== "function") {
      throw new Error("The emulator could not attach the persistent Windows 95 disk.");
    }
    const originalSet = disk.set.bind(disk);
    disk.set = (offset, data, callback) => {
      originalSet(offset, data, callback);
      scheduleWindows95DiskSave(offset, data.byteLength);
    };
    return () => {
      disk.set = originalSet;
    };
  }

  function writeFatEntry(fat, cluster, value) {
    const offset = Math.floor(cluster * 3 / 2);
    if (cluster % 2 === 0) {
      fat[offset] = value & 0xff;
      fat[offset + 1] = (fat[offset + 1] & 0xf0) | ((value >> 8) & 0x0f);
    } else {
      fat[offset] = (fat[offset] & 0x0f) | ((value << 4) & 0xf0);
      fat[offset + 1] = (value >> 4) & 0xff;
    }
  }

  function normalizeBatchLineEndings(data) {
    const bytes = new Uint8Array(data);
    let extraBytes = 0;
    for (let index = 0; index < bytes.length; index++) {
      if (bytes[index] === 0x0d) {
        if (bytes[index + 1] !== 0x0a) extraBytes++;
        else index++;
      } else if (bytes[index] === 0x0a) {
        extraBytes++;
      }
    }

    const normalized = new Uint8Array(bytes.length + extraBytes);
    let offset = 0;
    for (let index = 0; index < bytes.length; index++) {
      if (bytes[index] === 0x0d) {
        if (bytes[index + 1] === 0x0a) index++;
        normalized[offset++] = 0x0d;
        normalized[offset++] = 0x0a;
      } else if (bytes[index] === 0x0a) {
        normalized[offset++] = 0x0d;
        normalized[offset++] = 0x0a;
      } else {
        normalized[offset++] = bytes[index];
      }
    }
    return normalized;
  }

  function createBatchFloppy(source) {
    const contents = new TextEncoder().encode(source.replace(/\r\n?/g, "\n").replace(/\n/g, "\r\n"));
    const clustersNeeded = Math.max(1, Math.ceil(contents.length / SECTOR_SIZE));
    const clusterCount = 2880 - DATA_START_SECTOR;
    if (clustersNeeded > clusterCount) {
      throw new Error("This batch file is too large to fit on the temporary DOS floppy.");
    }

    const image = new Uint8Array(FLOPPY_SIZE);
    const view = new DataView(image.buffer);
    image.set([0xeb, 0x3c, 0x90], 0);
    image.set(new TextEncoder().encode("MSDOS5.0"), 3);
    view.setUint16(11, SECTOR_SIZE, true);
    image[13] = 1;
    view.setUint16(14, 1, true);
    image[16] = 2;
    view.setUint16(17, 224, true);
    view.setUint16(19, 2880, true);
    image[21] = 0xf0;
    view.setUint16(22, 9, true);
    view.setUint16(24, 18, true);
    view.setUint16(26, 2, true);
    image.set(new TextEncoder().encode("BATCHRUN"), 43);
    image.set(new TextEncoder().encode("FAT12   "), 54);
    image[510] = 0x55;
    image[511] = 0xaa;

    const firstFatOffset = SECTOR_SIZE;
    const fatSize = 9 * SECTOR_SIZE;
    for (const fatOffset of [firstFatOffset, firstFatOffset + fatSize]) {
      image.set([0xf0, 0xff, 0xff], fatOffset);
      for (let index = 0; index < clustersNeeded; index++) {
        const cluster = index + 2;
        writeFatEntry(image.subarray(fatOffset, fatOffset + fatSize), cluster,
          index === clustersNeeded - 1 ? 0x0fff : cluster + 1);
      }
    }

    const rootOffset = 19 * SECTOR_SIZE;
    image.set(new TextEncoder().encode("RUN     BAT"), rootOffset);
    image[rootOffset + 11] = 0x20;
    view.setUint16(rootOffset + 26, 2, true);
    view.setUint32(rootOffset + 28, contents.length, true);

    const dataOffset = DATA_START_SECTOR * SECTOR_SIZE;
    image.set(contents, dataOffset);
    return image.buffer;
  }

  function createAppsDisk(files) {
    const root = { name: "APPS", directory: true, children: new Map() };
    let fileBytes = 0;
    for (const file of files) {
      const parts = file.path.split("/").filter(part => part && part !== ".");
      if (!parts.length || parts.some(part => part === "..")) continue;
      let directory = root;
      for (const part of parts.slice(0, -1)) {
        if (!directory.children.has(part)) {
          directory.children.set(part, { name: part, directory: true, children: new Map() });
        }
        directory = directory.children.get(part);
        if (!directory.directory) throw new Error(`An app file conflicts with a folder: ${file.path}`);
      }
      const name = parts[parts.length - 1];
      if (directory.children.has(name)) throw new Error(`Duplicate app file: ${file.path}`);
      const data = /\.(BAT|CMD)$/i.test(name)
        ? normalizeBatchLineEndings(file.data)
        : new Uint8Array(file.data);
      directory.children.set(name, { name, directory: false, data });
      fileBytes += data.byteLength;
    }

    function assignNames(directory) {
      const used = new Set();
      for (const child of directory.children.values()) {
        const dot = child.name.lastIndexOf(".");
        const rawBase = dot > 0 ? child.name.slice(0, dot) : child.name;
        const rawExtension = dot > 0 ? child.name.slice(dot + 1) : "";
        const base = rawBase.toUpperCase().replace(/[^A-Z0-9_$%'-@~`!(){}^#&]/g, "_") || "FILE";
        const extension = rawExtension.toUpperCase().replace(/[^A-Z0-9_$%'-@~`!(){}^#&]/g, "_").slice(0, 3);
        let shortBase = base.slice(0, 8);
        let alias = `${shortBase.padEnd(8, " ")}${extension.padEnd(3, " ")}`;
        for (let suffix = 1; used.has(alias); suffix++) {
          const tail = `~${suffix}`;
          shortBase = `${base.slice(0, 8 - tail.length)}${tail}`;
          alias = `${shortBase.padEnd(8, " ")}${extension.padEnd(3, " ")}`;
        }
        used.add(alias);
        child.alias = alias;
        if (child.directory) assignNames(child);
      }
    }
    assignNames(root);

    const bytesPerSector = 512;
    const rootEntries = 512;
    const rootSectors = rootEntries * 32 / bytesPerSector;
    const directories = [];
    function collectDirectories(directory) {
      directories.push(directory);
      for (const child of directory.children.values()) {
        if (child.directory) collectDirectories(child);
      }
    }
    collectDirectories(root);

    const clusterCountForDirectories = directories.reduce((total, directory) => {
      const entryCount = directory.children.size + 2;
      return total + Math.ceil(entryCount * 32 / (bytesPerSector * 4));
    }, 0);
    const requiredBytes = fileBytes + clusterCountForDirectories * bytesPerSector * 4;
    if (requiredBytes > 128 * 1024 * 1024) {
      throw new Error("Files in assets/apps exceed the 128 MB DOS apps disk limit.");
    }

    let sectorsPerCluster = 1;
    let clusterCount;
    while (true) {
      const clusterBytes = bytesPerSector * sectorsPerCluster;
      let requiredClusters = 0;
      for (const directory of directories) {
        const entryCount = directory.children.size + 2;
        requiredClusters += Math.ceil(entryCount * 32 / clusterBytes);
      }
      for (const directory of directories) {
        for (const child of directory.children.values()) {
          if (!child.directory) {
            requiredClusters += Math.ceil((child.data?.byteLength || 0) / clusterBytes);
          }
        }
      }
      clusterCount = Math.max(4_085, requiredClusters);
      if (clusterCount <= 65_524) break;
      sectorsPerCluster *= 2;
    }
    if (clusterCount > 65_524) throw new Error("Files in assets/apps are too large for a DOS FAT16 disk.");
    const fatSectors = Math.ceil((clusterCount + 2) * 2 / bytesPerSector);
    const totalSectors = 1 + fatSectors * 2 + rootSectors + clusterCount * sectorsPerCluster;
    const partitionStart = 63;
    const image = new Uint8Array((partitionStart + totalSectors) * bytesPerSector);
    const view = new DataView(image.buffer);

    const partition = 446;
    image[partition + 1] = 1;
    image[partition + 2] = 1;
    image[partition + 4] = 0x06;
    image[partition + 5] = 0xfe;
    image[partition + 6] = 0xff;
    image[partition + 7] = 0xff;
    view.setUint32(partition + 8, partitionStart, true);
    view.setUint32(partition + 12, totalSectors, true);
    image[510] = 0x55;
    image[511] = 0xaa;

    const volumeOffset = partitionStart * bytesPerSector;
    image.set([0xeb, 0x3c, 0x90], volumeOffset);
    image.set(new TextEncoder().encode("MSDOS5.0"), volumeOffset + 3);
    view.setUint16(volumeOffset + 11, bytesPerSector, true);
    image[volumeOffset + 13] = sectorsPerCluster;
    view.setUint16(volumeOffset + 14, 1, true);
    image[volumeOffset + 16] = 2;
    view.setUint16(volumeOffset + 17, rootEntries, true);
    view.setUint16(volumeOffset + 19, totalSectors <= 0xffff ? totalSectors : 0, true);
    image[volumeOffset + 21] = 0xf8;
    view.setUint16(volumeOffset + 22, fatSectors, true);
    view.setUint16(volumeOffset + 24, 63, true);
    view.setUint16(volumeOffset + 26, 16, true);
    view.setUint32(volumeOffset + 28, partitionStart, true);
    view.setUint32(volumeOffset + 32, totalSectors > 0xffff ? totalSectors : 0, true);
    image[volumeOffset + 36] = 0x80;
    image[volumeOffset + 38] = 0x29;
    view.setUint32(volumeOffset + 39, 0x41505053, true);
    image.set(new TextEncoder().encode("DOS_APPS   "), volumeOffset + 43);
    image.set(new TextEncoder().encode("FAT16   "), volumeOffset + 54);
    image[volumeOffset + 510] = 0x55;
    image[volumeOffset + 511] = 0xaa;

    const fatOffset = volumeOffset + bytesPerSector;
    const fat = new Uint16Array(image.buffer, fatOffset, fatSectors * bytesPerSector / 2);
    fat[0] = 0xfff8;
    fat[1] = 0xffff;
    const clusterBytes = bytesPerSector * sectorsPerCluster;
    const dataOffset = volumeOffset + (1 + fatSectors * 2 + rootSectors) * bytesPerSector;
    let nextCluster = 2;
    function allocate(data, minimumClusters = 0) {
      const count = Math.max(minimumClusters, Math.ceil((data?.byteLength || 0) / clusterBytes));
      if (!count) return 0;
      if (nextCluster + count > clusterCount + 2) throw new Error("Files in assets/apps do not fit on the DOS apps disk.");
      const firstCluster = nextCluster;
      for (let index = 0; index < count; index++) {
        const cluster = nextCluster++;
        fat[cluster] = index === count - 1 ? 0xffff : cluster + 1;
      }
      if (data?.byteLength) {
        const start = dataOffset + (firstCluster - 2) * clusterBytes;
        image.set(data, start);
      }
      return firstCluster;
    }

    for (const directory of directories) {
      const entryCount = directory.children.size + 2;
      directory.firstCluster = allocate(null, Math.ceil(entryCount * 32 / clusterBytes));
    }
    function allocateFiles(directory) {
      for (const child of directory.children.values()) {
        if (child.directory) allocateFiles(child);
        else child.firstCluster = allocate(child.data);
      }
    }
    allocateFiles(root);

    function writeEntry(buffer, offset, alias, attributes, firstCluster, size) {
      for (let index = 0; index < 11; index++) buffer[offset + index] = alias.charCodeAt(index) || 0x20;
      buffer[offset + 11] = attributes;
      const entryView = new DataView(buffer.buffer, buffer.byteOffset + offset, 32);
      entryView.setUint16(26, firstCluster, true);
      entryView.setUint32(28, size, true);
    }
    function writeDirectory(directory) {
      const entryCount = directory.children.size + 2;
      const entries = new Uint8Array(Math.ceil(entryCount * 32 / clusterBytes) * clusterBytes);
      writeEntry(entries, 0, ".          ", 0x10, directory.firstCluster, 0);
      const parentCluster = directory === root ? 0 : directory.parent.firstCluster;
      writeEntry(entries, 32, "..         ", 0x10, parentCluster, 0);
      let offset = 64;
      for (const child of directory.children.values()) {
        writeEntry(entries, offset, child.alias, child.directory ? 0x10 : 0x20,
          child.firstCluster, child.directory ? 0 : child.data.byteLength);
        offset += 32;
        if (child.directory) {
          child.parent = directory;
          writeDirectory(child);
        }
      }
      image.set(entries, dataOffset + (directory.firstCluster - 2) * clusterBytes);
    }
    writeDirectory(root);

    const rootOffset = volumeOffset + (1 + fatSectors * 2) * bytesPerSector;
    writeEntry(image, rootOffset, "APPS       ", 0x10, root.firstCluster, 0);
    const secondFatOffset = fatOffset + fatSectors * bytesPerSector;
    image.copyWithin(secondFatOffset, fatOffset, fatOffset + fatSectors * bytesPerSector);
    return image.buffer;
  }

  function waitForEvent(instance, eventName, timeoutMs, osName) {
    return new Promise((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        cleanup();
        reject(new Error(`Timed out while loading the ${osName} virtual machine.`));
      }, timeoutMs);
      const onEvent = () => {
        cleanup();
        resolve();
      };
      const onError = event => {
        cleanup();
        const url = event.file_name || "an emulator resource";
        reject(new Error(`Could not load ${url}. Check your network connection and try again.`));
      };
      const cleanup = () => {
        window.clearTimeout(timeout);
        instance.remove_listener(eventName, onEvent);
        instance.remove_listener("download-error", onError);
      };
      instance.add_listener(eventName, onEvent);
      instance.add_listener("download-error", onError);
    });
  }

  async function startMachine({ disks, appFiles, memorySize, osName, screen, onStatus, batch = false, startupCommand, persistentWindows95Disk = false, persistentSharedDisk = true, mouseEnabled = true }) {
    if (!window.WebAssembly) throw new Error("This browser does not support WebAssembly.");
    if (!window.V86) throw new Error("The bundled emulator library could not be loaded. Reload the page and try again.");
    if (sharedDiskManagerWriteInProgress) throw new Error("Wait for the D: file import to finish before starting the emulator.");
    if (emulator) await stop();
    offlineSharedDiskVersion++;
    offlineSharedDisk = null;
    offlineSharedDiskPromise = null;
    const activeRunId = ++runId;

    screen.querySelector("canvas").hidden = false;
    if (persistentSharedDisk) {
      activeSharedDisk = await loadSharedDisk(onStatus);
      dirtySharedDiskChunks.clear();
      sharedDiskSaveStatus = onStatus;
    }
    onStatus(`Starting the ${osName} virtual machine...`);
    const machineDisks = { ...disks };
    const appDiskDrive = machineDisks.hda ? "hdb" : "hda";
    machineDisks[appDiskDrive] = { buffer: createAppsDisk(appFiles) };
    if (persistentSharedDisk) {
      if (appDiskDrive !== "hda") throw new Error("This boot image leaves no supported drive slot for shared persistent storage.");
      machineDisks.hdb = { buffer: activeSharedDisk };
    }
    emulator = new window.V86({
      wasm_path: `${V86_BASE}build/v86.wasm`,
      memory_size: memorySize,
      vga_memory_size: 2 * 1024 * 1024,
      screen_container: screen,
      bios: { url: `${V86_BASE}bios/seabios.bin` },
      vga_bios: { url: `${V86_BASE}bios/vgabios.bin` },
      ...machineDisks,
      autostart: true,
      fastboot: true,
      disable_speaker: true
    });
    emulator.mouse_set_status?.(mouseEnabled);

    const runningEmulator = emulator;
    await waitForEvent(runningEmulator, "emulator-loaded", 60_000, osName);
    if (activeRunId !== runId || runningEmulator !== emulator) {
      throw new Error(`${osName} startup was cancelled.`);
    }
    if (persistentWindows95Disk) diskSetRestorer = watchWindows95DiskWrites(runningEmulator);
    if (persistentSharedDisk) sharedDiskSetRestorer = watchSharedDiskWrites(runningEmulator);
    onStatus(`Booting ${osName}...`);
    if (batch) {
      const promptFound = await runningEmulator.wait_until_vga_screen_contains("A:\\>", { timeout_msec: 60_000 });
      if (activeRunId !== runId || runningEmulator !== emulator) return;
      if (!promptFound) {
        throw new Error(`${osName} did not reach its A:\\> prompt. Check that the selected floppy image is bootable.`);
      }
      runningEmulator.keyboard_send_text("B:\\RUN.BAT\r");
      onStatus(`Running your batch file in ${osName}. It is also available as B:\\RUN.BAT. Apps are on C:\\APPS.`);
    } else if (startupCommand) {
      const promptFound = await runningEmulator.wait_until_vga_screen_contains("A:\\>", { timeout_msec: 60_000 });
      if (activeRunId !== runId || runningEmulator !== emulator) return;
      if (!promptFound) {
        throw new Error(`${osName} did not reach its A:\\> prompt. Check that the boot image is valid.`);
      }
      runningEmulator.keyboard_send_text(`${startupCommand}\r`);
      onStatus(`Running ${osName} game. Game files are available on C:\\APPS.`);
    }
  }

  async function run(source, appFiles, screen, onStatus, mouseEnabled = true) {
    const startupSource = mouseEnabled
      ? `@ECHO OFF\r\nC:\\APPS\\CTMOUSE.EXE\r\n${source}`
      : source;
    const floppy = createBatchFloppy(startupSource);
    await startMachine({
      disks: {
        fda: { url: FREEDOS_IMAGE, size: 737280 },
        fdb: { buffer: floppy }
      },
      appFiles,
      memorySize: 16 * 1024 * 1024,
      osName: "FreeDOS",
      screen,
      onStatus,
      batch: true,
      mouseEnabled
    });
  }

  async function runMsDos(source, bootImage, appFiles, screen, onStatus, mouseEnabled = true) {
    if (!(bootImage instanceof ArrayBuffer) || !bootImage.byteLength) {
      throw new Error("Choose a non-empty MS-DOS floppy image.");
    }
    const startupSource = mouseEnabled
      ? `@ECHO OFF\r\nC:\\APPS\\CTMOUSE.EXE\r\n${source}`
      : source;
    const floppy = createBatchFloppy(startupSource);
    await startMachine({
      disks: {
        fda: { buffer: bootImage },
        fdb: { buffer: floppy }
      },
      appFiles,
      memorySize: 16 * 1024 * 1024,
      osName: "MS-DOS",
      screen,
      onStatus,
      batch: true,
      mouseEnabled
    });
  }

  async function runImage(image, drive, appFiles, screen, onStatus, osName, memorySize, persistentSharedDisk = true, mouseEnabled = true) {
    if (!(image instanceof ArrayBuffer) || !image.byteLength) {
      throw new Error("Choose a non-empty bootable disk image.");
    }
    if (!["fda", "hda", "cdrom"].includes(drive)) {
      throw new Error("Choose a supported disk image type.");
    }
    const disks = { [drive]: { buffer: image } };
    await startMachine({ disks, appFiles, memorySize, osName, screen, onStatus, persistentSharedDisk, mouseEnabled });
  }

  function setMouseEnabled(enabled) {
    emulator?.mouse_set_status?.(Boolean(enabled));
  }

  function runDosApp(relativePath) {
    if (!emulator) throw new Error("Start FreeDOS before launching an app.");
    if (typeof relativePath !== "string" ||
        !relativePath.split("/").every(part => /^[A-Za-z0-9_-]{1,8}(?:\.[A-Za-z0-9]{1,3})?$/.test(part)) ||
        !/\.(?:BAT|CMD|COM|EXE)$/i.test(relativePath)) {
      throw new Error("That file cannot be launched from the DOS apps disk.");
    }
    emulator.keyboard_send_text(`C:\\APPS\\${relativePath.replaceAll("/", "\\")}\r`);
  }

  async function runWindows95(floppies, appFiles, screen, onStatus) {
    if (!Array.isArray(floppies) || !floppies.length || floppies.length > 32) {
      throw new Error("Select between 1 and 32 Windows 95 setup floppy images.");
    }
    for (const floppy of floppies) {
      if (!floppy || !(floppy.buffer instanceof ArrayBuffer) ||
          floppy.buffer.byteLength < 160 * 1024 ||
          floppy.buffer.byteLength > 2.88 * 1024 * 1024 ||
          floppy.buffer.byteLength % 512 !== 0) {
        throw new Error("Each Windows 95 setup floppy must be a raw .img file between 160 KB and 2.88 MB.");
      }
    }

    if (emulator) await stop();
    onStatus("Preparing the persistent Windows 95 C: drive...");
    const { buffer, created } = await loadWindows95Disk(onStatus);
    let browserStorageWarning = "";
    if (navigator.storage?.persist) {
      try {
        const persistent = await navigator.storage.persist();
        if (!persistent) browserStorageWarning = " Browser storage may be cleared; do not clear this site's data.";
      } catch (error) {
        console.warn("Could not request persistent browser storage:", error);
        browserStorageWarning = " Browser storage persistence could not be requested; do not clear this site's data.";
      }
    }
    activeWindows95Disk = buffer;
    windows95Floppies = floppies;
    dirtyDiskChunks.clear();
    diskSaveStatus = onStatus;
    try {
      await startMachine({
        disks: {
          fda: { buffer: floppies[0].buffer },
          hda: { buffer }
        },
        appFiles,
        memorySize: 128 * 1024 * 1024,
        osName: "Windows 95",
        screen,
        onStatus,
        persistentWindows95Disk: true,
        persistentSharedDisk: false
      });
    } catch (error) {
      try {
        await stop();
      } catch (saveError) {
        throw new Error(`${error.message} The persistent disk could not be saved: ${saveError.message}`);
      }
      throw error;
    }
    onStatus(created
      ? `Created a persistent 256 MiB C: drive. Start Windows 95 Setup from the A: floppy.${browserStorageWarning}`
      : `Loaded your persistent 256 MiB C: drive. Start Windows 95 Setup from the A: floppy.${browserStorageWarning}`);
  }

  async function insertWindows95Floppy(index) {
    if (!emulator || !Number.isInteger(index) || index < 0 || index >= windows95Floppies.length) {
      throw new Error("Choose a valid Windows 95 setup floppy.");
    }
    await emulator.set_fda({ buffer: windows95Floppies[index].buffer });
  }

  async function runDosGame(startupCommand, appFiles, screen, onStatus) {
    if (typeof startupCommand !== "string" || !/^C:\\APPS\\GAMES\\[A-Z0-9_-]{1,8}\\(?:[A-Z0-9_-]{1,8}\\)*[A-Z0-9_-]{1,8}\.EXE$/i.test(startupCommand)) {
      throw new Error("Choose a DOS executable using a valid C:\\APPS\\GAMES path.");
    }
    await startMachine({
      disks: { fda: { url: FREEDOS_IMAGE, size: 737280 } },
      appFiles,
      memorySize: 16 * 1024 * 1024,
      osName: "FreeDOS",
      screen,
      onStatus,
      startupCommand
    });
  }

  async function stop() {
    runId++;
    if (!emulator) {
      if (activeSharedDisk && dirtySharedDiskChunks.size) await flushSharedDisk();
      activeSharedDisk = null;
      sharedDiskSaveStatus = null;
      if (activeWindows95Disk && dirtyDiskChunks.size) {
        await flushWindows95Disk();
        activeWindows95Disk = null;
        diskSaveStatus = null;
      }
      return;
    }
    const current = emulator;
    emulator = null;
    let saveError;
    try {
      await current.stop();
      if (diskSetRestorer) await flushWindows95Disk();
      if (sharedDiskSetRestorer) await flushSharedDisk();
    } catch (error) {
      saveError = error;
    } finally {
      diskSetRestorer?.();
      diskSetRestorer = null;
      sharedDiskSetRestorer?.();
      sharedDiskSetRestorer = null;
      await current.destroy();
      windows95Floppies = [];
      if (!saveError) {
        activeWindows95Disk = null;
        diskSaveStatus = null;
        activeSharedDisk = null;
        sharedDiskSaveStatus = null;
      }
    }
    if (saveError) throw saveError;
  }

  window.FreeDosRunner = {
    run,
    runMsDos,
    runImage,
    runWindows95,
    insertWindows95Floppy,
    runDosGame,
    runDosApp,
    setMouseEnabled,
    listSharedDiskFiles,
    getSharedDiskInfo,
    readSharedDiskFile,
    deleteSharedDiskFile,
    importSharedDiskFiles,
    stop
  };
})();

(() => {
  "use strict";

  const BYTES_PER_SECTOR = 512;
  const END_OF_CHAIN = 0xfff8;

  function getLayout(buffer) {
    const bytes = new Uint8Array(buffer);
    const view = new DataView(buffer);
    const candidates = [0];
    if (bytes.length >= BYTES_PER_SECTOR && view.getUint16(510, true) === 0xaa55) {
      for (let index = 0; index < 4; index++) {
        const entryOffset = 446 + index * 16;
        const partitionType = bytes[entryOffset + 4];
        if ([0x04, 0x06, 0x0e].includes(partitionType)) {
          candidates.push(view.getUint32(entryOffset + 8, true) * BYTES_PER_SECTOR);
        }
      }
    }

    for (const volumeOffset of candidates) {
      const layout = parseVolume(bytes, view, volumeOffset);
      if (layout) return layout;
    }
    throw new Error("D: is not formatted as FAT16. Format the DOS data disk in FreeDOS, then try again.");
  }

  function parseVolume(bytes, view, volumeOffset) {
    if (volumeOffset + BYTES_PER_SECTOR > bytes.length ||
        view.getUint16(volumeOffset + 510, true) !== 0xaa55) return null;
    const bytesPerSector = view.getUint16(volumeOffset + 11, true);
    const sectorsPerCluster = bytes[volumeOffset + 13];
    const reservedSectors = view.getUint16(volumeOffset + 14, true);
    const fatCount = bytes[volumeOffset + 16];
    const rootEntryCount = view.getUint16(volumeOffset + 17, true);
    const totalSectors = view.getUint16(volumeOffset + 19, true) ||
      view.getUint32(volumeOffset + 32, true);
    const sectorsPerFat = view.getUint16(volumeOffset + 22, true);
    if (bytesPerSector !== BYTES_PER_SECTOR || !sectorsPerCluster ||
        (sectorsPerCluster & (sectorsPerCluster - 1)) !== 0 ||
        !reservedSectors || !fatCount || !rootEntryCount || !totalSectors || !sectorsPerFat) {
      return null;
    }

    const rootDirectorySectors = Math.ceil(rootEntryCount * 32 / bytesPerSector);
    const dataStartSector = reservedSectors + fatCount * sectorsPerFat + rootDirectorySectors;
    const clusterCount = Math.floor((totalSectors - dataStartSector) / sectorsPerCluster);
    const fatBytes = sectorsPerFat * bytesPerSector;
    if (clusterCount < 4085 || clusterCount > 65524 ||
        fatBytes < (clusterCount + 2) * 2 ||
        volumeOffset + totalSectors * bytesPerSector > bytes.length) {
      return null;
    }

    return {
      bytes,
      view,
      volumeOffset,
      bytesPerSector,
      sectorsPerCluster,
      clusterBytes: bytesPerSector * sectorsPerCluster,
      fatOffsets: Array.from({ length: fatCount }, (_, index) =>
        volumeOffset + (reservedSectors + index * sectorsPerFat) * bytesPerSector),
      rootDirectoryOffset: volumeOffset + dataStartSector * bytesPerSector -
        rootDirectorySectors * bytesPerSector,
      rootEntryCount,
      dataStartSector,
      clusterCount,
      maxCluster: clusterCount + 1
    };
  }

  function readDirectory(layout) {
    const entries = [];
    for (let index = 0; index < layout.rootEntryCount; index++) {
      const offset = layout.rootDirectoryOffset + index * 32;
      const firstByte = layout.bytes[offset];
      if (firstByte === 0) break;
      if (firstByte === 0xe5) continue;
      const attributes = layout.bytes[offset + 11];
      if ((attributes & 0x18) !== 0) continue;
      const base = decodeShortName(layout.bytes, offset, 8);
      const extension = decodeShortName(layout.bytes, offset + 8, 3);
      entries.push({
        name: extension ? `${base}.${extension}` : base,
        firstCluster: layout.view.getUint16(offset + 26, true),
        size: layout.view.getUint32(offset + 28, true),
        offset
      });
    }
    return entries;
  }

  function decodeShortName(bytes, offset, length) {
    return String.fromCharCode(...bytes.subarray(offset, offset + length)).trimEnd();
  }

  function list(buffer) {
    const layout = getLayout(buffer);
    return readDirectory(layout).map(({ name, size }) => ({ name, size }));
  }

  function readFile(buffer, name) {
    const layout = getLayout(buffer);
    const entry = readDirectory(layout).find(file => file.name.toUpperCase() === name.toUpperCase());
    if (!entry) throw new Error(`Could not find ${name} on D:.`);
    const output = new Uint8Array(entry.size);
    if (!entry.size) return output;

    let cluster = entry.firstCluster;
    let offset = 0;
    const seen = new Set();
    while (offset < output.length) {
      if (cluster < 2 || cluster > layout.maxCluster || seen.has(cluster)) {
        throw new Error(`The file ${name} has a damaged FAT16 cluster chain.`);
      }
      seen.add(cluster);
      const dataOffset = layout.volumeOffset +
        (layout.dataStartSector + (cluster - 2) * layout.sectorsPerCluster) * layout.bytesPerSector;
      const length = Math.min(layout.clusterBytes, output.length - offset);
      output.set(layout.bytes.subarray(dataOffset, dataOffset + length), offset);
      offset += length;
      if (offset < output.length) {
        cluster = layout.view.getUint16(layout.fatOffsets[0] + cluster * 2, true);
        if (cluster >= END_OF_CHAIN) {
          throw new Error(`The file ${name} has a truncated FAT16 cluster chain.`);
        }
      }
    }
    return output;
  }

  function makeShortName(name, usedNames) {
    const filename = String(name).split(/[\\/]/).pop();
    const dot = filename.lastIndexOf(".");
    const rawBase = dot > 0 ? filename.slice(0, dot) : filename;
    const rawExtension = dot > 0 ? filename.slice(dot + 1) : "";
    const clean = value => value.toUpperCase()
      .replace(/[^A-Z0-9_$%'@~`!(){}^#&-]/g, "_")
      .replace(/^_+|_+$/g, "");
    let base = clean(rawBase) || "FILE";
    if (/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/.test(base)) base = `_${base}`;
    const extension = clean(rawExtension).slice(0, 3);
    let candidate = `${base.slice(0, 8).padEnd(8, " ")}${extension.padEnd(3, " ")}`;
    if (!usedNames.has(candidate)) return candidate;

    for (let suffix = 1; suffix < 10_000; suffix++) {
      const tail = `~${suffix}`;
      candidate = `${base.slice(0, 8 - tail.length)}${tail}${extension.padEnd(3, " ")}`;
      if (!usedNames.has(candidate)) return candidate;
    }
    throw new Error(`Could not create a unique DOS filename for ${filename}.`);
  }

  function formatDisk(buffer) {
    if (!(buffer instanceof ArrayBuffer)) throw new Error("D: storage must be an ArrayBuffer.");

    const bytes = new Uint8Array(buffer);
    bytes.fill(0);
    const view = new DataView(buffer);

    const partitionStart = 63;
    const bytesPerSector = 512;
    const sectorsPerCluster = 8;
    const reservedSectors = 1;
    const fatCount = 2;
    const rootEntries = 512;
    const rootSectors = Math.ceil(rootEntries * 32 / bytesPerSector);
    const totalSectors = Math.floor(bytes.length / bytesPerSector) - partitionStart;
    const clusterCount = Math.floor((totalSectors - reservedSectors - rootSectors) / sectorsPerCluster);
    const sectorsPerFat = Math.ceil((clusterCount + 2) * 2 / bytesPerSector);

    view.setUint16(510, 0xaa55, true);
    const partition = 446;
    bytes[partition + 1] = 1;
    bytes[partition + 2] = 1;
    bytes[partition + 4] = 0x06;
    bytes[partition + 5] = 0xfe;
    bytes[partition + 6] = 0xff;
    bytes[partition + 7] = 0xff;
    view.setUint32(partition + 8, partitionStart, true);
    view.setUint32(partition + 12, totalSectors, true);

    const volumeOffset = partitionStart * bytesPerSector;
    bytes.set([0xeb, 0x3c, 0x90], volumeOffset);
    bytes.set(new TextEncoder().encode("MSDOS5.0"), volumeOffset + 3);
    view.setUint16(volumeOffset + 11, bytesPerSector, true);
    bytes[volumeOffset + 13] = sectorsPerCluster;
    view.setUint16(volumeOffset + 14, reservedSectors, true);
    bytes[volumeOffset + 16] = fatCount;
    view.setUint16(volumeOffset + 17, rootEntries, true);
    view.setUint16(volumeOffset + 19, totalSectors <= 0xffff ? totalSectors : 0, true);
    bytes[volumeOffset + 21] = 0xf8;
    view.setUint16(volumeOffset + 22, sectorsPerFat, true);
    view.setUint16(volumeOffset + 24, 63, true);
    view.setUint16(volumeOffset + 26, 16, true);
    view.setUint32(volumeOffset + 28, partitionStart, true);
    view.setUint32(volumeOffset + 32, totalSectors > 0xffff ? totalSectors : 0, true);
    bytes[volumeOffset + 36] = 0x80;
    bytes[volumeOffset + 38] = 0x29;
    view.setUint32(volumeOffset + 39, 0x44505344, true);
    bytes.set(new TextEncoder().encode("DOS_DATA   "), volumeOffset + 43);
    bytes.set(new TextEncoder().encode("FAT16   "), volumeOffset + 54);
    view.setUint16(volumeOffset + 510, 0xaa55, true);

    for (let fatIndex = 0; fatIndex < fatCount; fatIndex++) {
      const fatOffset = volumeOffset + (reservedSectors + fatIndex * sectorsPerFat) * bytesPerSector;
      view.setUint16(fatOffset, 0xfff8, true);
      view.setUint16(fatOffset + 2, 0xffff, true);
    }

    return buffer;
  }

  function formatShortName(alias) {
    const base = alias.slice(0, 8).trimEnd();
    const extension = alias.slice(8).trimEnd();
    return extension ? `${base}.${extension}` : base;
  }

  function readClusterChain(layout, firstCluster) {
    const clusters = [];
    const seen = new Set();
    let cluster = firstCluster;
    while (cluster >= 2 && cluster <= layout.maxCluster && !seen.has(cluster)) {
      seen.add(cluster);
      clusters.push(cluster);
      const next = layout.view.getUint16(layout.fatOffsets[0] + cluster * 2, true);
      if (next >= END_OF_CHAIN) return clusters;
      cluster = next;
    }
    throw new Error("An existing D: file has a damaged FAT16 cluster chain.");
  }

  function importFiles(buffer, files, overwrite = false) {
    if (!Array.isArray(files) || !files.length) {
      throw new Error("Choose at least one file to import to D:.");
    }
    const layout = getLayout(buffer);
    const existing = readDirectory(layout);
    const existingByName = new Map(existing.map(entry => [entry.name.toUpperCase(), entry]));
    const usedNames = new Set();
    const plans = files.map(file => {
      if (!file || typeof file.name !== "string" ||
          !(file.data instanceof ArrayBuffer || ArrayBuffer.isView(file.data))) {
        throw new Error("Each imported DOS file must have a filename and binary data.");
      }
      const alias = makeShortName(file.name, usedNames);
      usedNames.add(alias);
      const name = formatShortName(alias);
      const bytes = file.data instanceof Uint8Array
        ? file.data
        : ArrayBuffer.isView(file.data)
          ? new Uint8Array(file.data.buffer, file.data.byteOffset, file.data.byteLength)
          : new Uint8Array(file.data);
      return {
        alias,
        name,
        bytes,
        sourceName: file.name,
        oldEntry: existingByName.get(name.toUpperCase())
      };
    });
    const conflicts = plans.filter(plan => plan.oldEntry).map(plan => plan.name);
    if (conflicts.length && !overwrite) return { conflicts };

    const freeRootOffsets = [];
    for (let index = 0; index < layout.rootEntryCount; index++) {
      const offset = layout.rootDirectoryOffset + index * 32;
      if (layout.bytes[offset] === 0 || layout.bytes[offset] === 0xe5) freeRootOffsets.push(offset);
    }
    const newEntries = plans.filter(plan => !plan.oldEntry);
    if (newEntries.length > freeRootOffsets.length) {
      throw new Error("D: has no free root-directory entries.");
    }

    const availableClusters = [];
    for (const plan of plans) {
      if (plan.oldEntry?.firstCluster >= 2) {
        plan.oldClusters = readClusterChain(layout, plan.oldEntry.firstCluster);
        availableClusters.push(...plan.oldClusters);
      } else {
        plan.oldClusters = [];
      }
    }
    const reusableClusters = new Set(availableClusters);
    for (let cluster = 2; cluster <= layout.maxCluster; cluster++) {
      if (layout.view.getUint16(layout.fatOffsets[0] + cluster * 2, true) === 0 &&
          !reusableClusters.has(cluster)) {
        availableClusters.push(cluster);
      }
    }

    const neededClusters = plans.reduce((total, plan) =>
      total + Math.ceil(plan.bytes.byteLength / layout.clusterBytes), 0);
    if (neededClusters > availableClusters.length) {
      throw new Error("D: does not have enough free space for these files.");
    }

    const changedRanges = [];
    let clusterIndex = 0;
    let rootIndex = 0;
    const imported = [];
    for (const plan of plans) {
      const count = Math.ceil(plan.bytes.byteLength / layout.clusterBytes);
      const clusters = availableClusters.slice(clusterIndex, clusterIndex + count);
      clusterIndex += count;
      for (let index = 0; index < plan.oldClusters.length; index++) {
        const cluster = plan.oldClusters[index];
        if (!clusters.includes(cluster)) writeFatValue(layout, cluster, 0, changedRanges);
      }
      for (let index = 0; index < clusters.length; index++) {
        const cluster = clusters[index];
        writeFatValue(layout, cluster,
          index + 1 < clusters.length ? clusters[index + 1] : 0xffff, changedRanges);
        const dataOffset = layout.volumeOffset +
          (layout.dataStartSector + (cluster - 2) * layout.sectorsPerCluster) * layout.bytesPerSector;
        const sourceOffset = index * layout.clusterBytes;
        const length = Math.min(layout.clusterBytes, plan.bytes.byteLength - sourceOffset);
        layout.bytes.fill(0, dataOffset, dataOffset + layout.clusterBytes);
        layout.bytes.set(plan.bytes.subarray(sourceOffset, sourceOffset + length), dataOffset);
        changedRanges.push([dataOffset, layout.clusterBytes]);
      }

      const entryOffset = plan.oldEntry?.offset ?? freeRootOffsets[rootIndex++];
      layout.bytes.fill(0, entryOffset, entryOffset + 32);
      for (let index = 0; index < 11; index++) {
        layout.bytes[entryOffset + index] = plan.alias.charCodeAt(index) || 0x20;
      }
      layout.bytes[entryOffset + 11] = 0x20;
      const now = new Date();
      const date = ((Math.min(2107, Math.max(1980, now.getFullYear())) - 1980) << 9) |
        ((now.getMonth() + 1) << 5) | now.getDate();
      const time = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
      layout.view.setUint16(entryOffset + 14, time, true);
      layout.view.setUint16(entryOffset + 16, date, true);
      layout.view.setUint16(entryOffset + 22, time, true);
      layout.view.setUint16(entryOffset + 24, date, true);
      layout.view.setUint16(entryOffset + 26, clusters[0] || 0, true);
      layout.view.setUint32(entryOffset + 28, plan.bytes.byteLength, true);
      changedRanges.push([entryOffset, 32]);
      imported.push({ sourceName: plan.sourceName, name: plan.name });
    }
    return { imported, changedRanges, files: list(buffer) };
  }

  function writeFatValue(layout, cluster, value, changedRanges) {
    for (const offset of layout.fatOffsets) {
      const position = offset + cluster * 2;
      layout.view.setUint16(position, value, true);
      changedRanges.push([position, 2]);
    }
  }

  window.DosFat16 = { format: formatDisk, list, readFile, importFiles };
})();

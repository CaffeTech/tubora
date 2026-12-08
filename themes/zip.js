/* Zero-dependency ZIP reader (store + deflate-raw) & writer (store) for Tubora Themes */
(() => {
  'use strict';

  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function u16(v, o) { return v.getUint16(o, true); }
  function u32(v, o) { return v.getUint32(o, true); }

  async function inflateRaw(bytes) {
    if (typeof DecompressionStream !== 'function') {
      throw new Error('deflate_unsupported');
    }
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(bytes);
    writer.close();
    const outBuf = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(outBuf);
  }

  async function readZip(arrayBuffer, maxFiles = 15, maxTotalBytes = 4 * 1024 * 1024) {
    const bytes = new Uint8Array(arrayBuffer);
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    // Find End of Central Directory (0x06054b50)
    let eocd = -1;
    const minOff = Math.max(0, bytes.length - 65557);
    for (let i = bytes.length - 22; i >= minOff; i--) {
      if (u32(dv, i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('zip_invalid');

    const totalEntries = u16(dv, eocd + 10);
    const cdOffset = u32(dv, eocd + 16);
    if (totalEntries > maxFiles) throw new Error('zip_too_many_files');

    const files = [];
    let pos = cdOffset;
    let totalSize = 0;

    for (let idx = 0; idx < totalEntries; idx++) {
      if (pos + 46 > bytes.length || u32(dv, pos) !== 0x02014b50) throw new Error('zip_invalid');
      const method = u16(dv, pos + 10);
      const compSize = u32(dv, pos + 20);
      const uncompSize = u32(dv, pos + 24);
      const nameLen = u16(dv, pos + 28);
      const extraLen = u16(dv, pos + 30);
      const commentLen = u16(dv, pos + 32);
      const localOff = u32(dv, pos + 42);

      const rawName = new TextDecoder().decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
      pos += 46 + nameLen + extraLen + commentLen;

      if (rawName.endsWith('/')) continue;
      // Path traversal protection
      if (rawName.startsWith('/') || rawName.includes('..') || rawName.includes('\\')) {
        throw new Error('zip_unsafe_path');
      }
      if (uncompSize > maxTotalBytes || (totalSize + uncompSize) > maxTotalBytes) {
        throw new Error('zip_too_large');
      }
      totalSize += uncompSize;

      if (localOff + 30 > bytes.length || u32(dv, localOff) !== 0x04034b50) throw new Error('zip_invalid');
      const lNameLen = u16(dv, localOff + 26);
      const lExtraLen = u16(dv, localOff + 28);
      const dataStart = localOff + 30 + lNameLen + lExtraLen;
      const compData = bytes.subarray(dataStart, dataStart + compSize);

      let content;
      if (method === 0) content = compData.slice();
      else if (method === 8) content = await inflateRaw(compData);
      else throw new Error('zip_unsupported_method');

      files.push({ name: rawName, data: content });
    }
    return files;
  }

  function writeZip(entries) {
    const enc = new TextEncoder();
    const localParts = [];
    const cdParts = [];
    let offset = 0;

    for (const entry of entries) {
      const nameBytes = enc.encode(entry.name);
      const dataBytes = entry.data instanceof Uint8Array ? entry.data : enc.encode(String(entry.data || ''));
      const crc = crc32(dataBytes);

      const lh = new Uint8Array(30 + nameBytes.length);
      const ldv = new DataView(lh.buffer);
      ldv.setUint32(0, 0x04034b50, true);
      ldv.setUint16(4, 20, true);
      ldv.setUint16(6, 0x0800, true); // UTF-8
      ldv.setUint16(8, 0, true);      // Store
      ldv.setUint32(14, crc, true);
      ldv.setUint32(18, dataBytes.length, true);
      ldv.setUint32(22, dataBytes.length, true);
      ldv.setUint16(26, nameBytes.length, true);
      lh.set(nameBytes, 30);

      const cd = new Uint8Array(46 + nameBytes.length);
      const cdv = new DataView(cd.buffer);
      cdv.setUint32(0, 0x02014b50, true);
      cdv.setUint16(4, 20, true);
      cdv.setUint16(6, 20, true);
      cdv.setUint16(8, 0x0800, true);
      cdv.setUint16(10, 0, true);
      cdv.setUint32(16, crc, true);
      cdv.setUint32(20, dataBytes.length, true);
      cdv.setUint32(24, dataBytes.length, true);
      cdv.setUint16(28, nameBytes.length, true);
      cdv.setUint32(42, offset, true);
      cd.set(nameBytes, 46);

      localParts.push(lh, dataBytes);
      cdParts.push(cd);
      offset += lh.length + dataBytes.length;
    }

    const cdSize = cdParts.reduce((a, b) => a + b.length, 0);
    const eocd = new Uint8Array(22);
    const edv = new DataView(eocd.buffer);
    edv.setUint32(0, 0x06054b50, true);
    edv.setUint16(8, entries.length, true);
    edv.setUint16(10, entries.length, true);
    edv.setUint32(12, cdSize, true);
    edv.setUint32(16, offset, true);

    const totalLen = offset + cdSize + eocd.length;
    const out = new Uint8Array(totalLen);
    let p = 0;
    for (const part of localParts) { out.set(part, p); p += part.length; }
    for (const part of cdParts) { out.set(part, p); p += part.length; }
    out.set(eocd, p);
    return out;
  }

  window.YTX_THEME_ZIP = { readZip, writeZip };
})();

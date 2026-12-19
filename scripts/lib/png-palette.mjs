/* Keg Lords — PNG transparent palette slot cleanup.
 *
 * libvips writes the painted charts as paletted PNGs. The encoder gives the
 * fully transparent palette slot a display colour (often 76,105,113) even
 * though the keyer wrote RGB 0,0,0 before encoding. This helper zeroes RGB
 * only for palette entries whose tRNS alpha is 0. Alpha values, semi-transparent
 * reef/coast fringe entries, palette indices and IDAT pixels stay byte-identical.
 */
import fs from 'node:fs';
import path from 'node:path';

const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
let CRC_TABLE = null;
function crc32(buf) {
  if (!CRC_TABLE) {
    CRC_TABLE = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      CRC_TABLE[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, 'latin1');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

export function cleanTransparentPalettePng(file) {
  const original = fs.readFileSync(file);
  if (original.length < 8 || !original.subarray(0, 8).equals(SIG)) {
    return { file, changed: false, skipped: 'not a PNG', entries: 0 };
  }
  let pos = 8, colorType = null, trns = null, plteIndex = -1;
  const chunks = [];
  while (pos + 12 <= original.length) {
    const len = original.readUInt32BE(pos);
    const type = original.toString('latin1', pos + 4, pos + 8);
    const dataStart = pos + 8;
    const dataEnd = dataStart + len;
    if (dataEnd + 4 > original.length) return { file, changed: false, skipped: 'truncated PNG', entries: 0 };
    const data = original.subarray(dataStart, dataEnd);
    chunks.push({ type, data: Buffer.from(data), raw: original.subarray(pos, dataEnd + 4) });
    if (type === 'IHDR') colorType = data[9];
    else if (type === 'PLTE') plteIndex = chunks.length - 1;
    else if (type === 'tRNS') trns = data;
    pos = dataEnd + 4;
  }
  if (colorType !== 3 || plteIndex < 0) {
    return { file, changed: false, skipped: 'not an indexed palette PNG', entries: 0 };
  }
  if (!trns || !trns.length) {
    return { file, changed: false, skipped: 'no alpha palette entries', entries: 0 };
  }
  const plte = chunks[plteIndex].data;
  const entries = plte.length / 3;
  let patched = 0;
  let transparent = 0;
  for (let i = 0; i < trns.length && i < entries; i++) {
    if (trns[i] !== 0) continue;
    transparent++;
    const p = i * 3;
    if (plte[p] === 0 && plte[p + 1] === 0 && plte[p + 2] === 0) continue;
    plte[p] = 0; plte[p + 1] = 0; plte[p + 2] = 0;
    patched++;
  }
  if (!patched) return { file, changed: false, entries: transparent };
  const parts = [SIG];
  for (const c of chunks) {
    if (c.type === 'PLTE') parts.push(chunk('PLTE', plte));
    else parts.push(c.raw);
  }
  const out = Buffer.concat(parts);
  const tmp = file + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, out);
  try { fs.chmodSync(tmp, fs.statSync(file).mode); } catch (e) { }
  fs.renameSync(tmp, file);
  return { file, changed: true, entries: transparent, patched };
}

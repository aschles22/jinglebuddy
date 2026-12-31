/**
 * Minimal byte-mode QR encoder for short pairing URLs.
 * No network calls and no extra dependency. Versions 1-10, ECC M.
 */

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(() => {
  let value = 1;
  for (let i = 0; i < 255; i += 1) {
    EXP[i] = value;
    LOG[value] = i;
    value <<= 1;
    if (value & 0x100) value ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) EXP[i] = EXP[i - 255];
})();

function gfMul(a: number, b: number) {
  if (!a || !b) return 0;
  return EXP[LOG[a] + LOG[b]];
}

function rsGenerator(degree: number) {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data: number[], degree: number) {
  const gen = rsGenerator(degree);
  const ecc = new Array(degree).fill(0);
  for (const value of data) {
    const factor = value ^ ecc[0];
    ecc.shift();
    ecc.push(0);
    for (let i = 0; i < degree; i += 1) ecc[i] ^= gfMul(gen[i + 1], factor);
  }
  return ecc;
}

const VERSION_INFO: Record<number, { size: number; dataCodewords: number; eccPerBlock: number; blocks: number }> = {
  1: { size: 21, dataCodewords: 16, eccPerBlock: 10, blocks: 1 },
  2: { size: 25, dataCodewords: 28, eccPerBlock: 16, blocks: 1 },
  3: { size: 29, dataCodewords: 44, eccPerBlock: 26, blocks: 1 },
  4: { size: 33, dataCodewords: 64, eccPerBlock: 18, blocks: 2 },
  5: { size: 37, dataCodewords: 86, eccPerBlock: 24, blocks: 2 },
  6: { size: 41, dataCodewords: 108, eccPerBlock: 16, blocks: 4 },
  7: { size: 45, dataCodewords: 124, eccPerBlock: 18, blocks: 4 },
  8: { size: 49, dataCodewords: 154, eccPerBlock: 22, blocks: 4 },
  9: { size: 53, dataCodewords: 182, eccPerBlock: 22, blocks: 5 },
  10: { size: 57, dataCodewords: 216, eccPerBlock: 26, blocks: 5 },
};

function chooseVersion(byteLength: number) {
  for (let version = 1; version <= 10; version += 1) {
    const capacity = VERSION_INFO[version].dataCodewords - 2;
    if (byteLength <= capacity) return version;
  }
  throw new Error("Pairing payload is too long for the local QR encoder.");
}

function alignmentPositions(version: number) {
  if (version === 1) return [];
  const size = VERSION_INFO[version].size;
  return [6, size - 7];
}

function setFinder(modules: (boolean | null)[][], row: number, col: number) {
  for (let r = -1; r <= 7; r += 1) {
    for (let c = -1; c <= 7; c += 1) {
      const rr = row + r;
      const cc = col + c;
      if (rr < 0 || cc < 0 || rr >= modules.length || cc >= modules.length) continue;
      const inFinder = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
      modules[rr][cc] = inFinder;
    }
  }
}

function reserveFormat(modules: (boolean | null)[][]) {
  const size = modules.length;
  for (let i = 0; i < 9; i += 1) {
    if (modules[8][i] === null) modules[8][i] = false;
    if (modules[i][8] === null) modules[i][8] = false;
  }
  for (let i = 0; i < 8; i += 1) {
    if (modules[8][size - 1 - i] === null) modules[8][size - 1 - i] = false;
    if (modules[size - 1 - i][8] === null) modules[size - 1 - i][8] = false;
  }
}

function placeData(modules: (boolean | null)[][], bits: number[]) {
  const size = modules.length;
  let bitIndex = 0;
  let upward = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col -= 1;
    for (let i = 0; i < size; i += 1) {
      const row = upward ? size - 1 - i : i;
      for (const c of [col, col - 1]) {
        if (modules[row][c] !== null) continue;
        const bit = bitIndex < bits.length ? bits[bitIndex] === 1 : false;
        const mask = (row + c) % 2 === 0;
        modules[row][c] = mask ? !bit : bit;
        bitIndex += 1;
      }
    }
    upward = !upward;
  }
}

function formatBits() {
  // ECC M + mask 0, BCH encoded.
  return 0x5412;
}

function applyFormat(modules: (boolean | null)[][]) {
  const size = modules.length;
  const bits = formatBits();
  const get = (i: number) => ((bits >> i) & 1) === 1;
  for (let i = 0; i <= 5; i += 1) modules[8][i] = get(i);
  modules[8][7] = get(6);
  modules[8][8] = get(7);
  modules[7][8] = get(8);
  for (let i = 9; i <= 14; i += 1) modules[14 - i][8] = get(i);
  for (let i = 0; i <= 7; i += 1) modules[size - 1 - i][8] = get(i);
  for (let i = 8; i <= 14; i += 1) modules[8][size - 15 + i] = get(i);
  modules[size - 8][8] = true;
}

export function pairingQrSvg(text: string, sizePx = 196): string {
  const bytes = Array.from(new TextEncoder().encode(text));
  const version = chooseVersion(bytes.length);
  const info = VERSION_INFO[version];
  const bits: number[] = [];
  const push = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i -= 1) bits.push((value >> i) & 1);
  };
  push(0b0100, 4);
  push(bytes.length, 8);
  for (const value of bytes) push(value, 8);
  const capacityBits = info.dataCodewords * 8;
  const terminator = Math.min(4, capacityBits - bits.length);
  for (let i = 0; i < terminator; i += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    data.push(bits.slice(i, i + 8).reduce((sum, bit) => (sum << 1) | bit, 0));
  }
  const pad = [0xec, 0x11];
  let padIndex = 0;
  while (data.length < info.dataCodewords) {
    data.push(pad[padIndex % 2]);
    padIndex += 1;
  }

  const shortBlocks = info.blocks - (info.dataCodewords % info.blocks);
  const shortLen = Math.floor(info.dataCodewords / info.blocks);
  const dataBlocks: number[][] = [];
  const eccBlocks: number[][] = [];
  let offset = 0;
  for (let i = 0; i < info.blocks; i += 1) {
    const len = shortLen + (i < shortBlocks ? 0 : 1);
    const block = data.slice(offset, offset + len);
    offset += len;
    dataBlocks.push(block);
    eccBlocks.push(rsEncode(block, info.eccPerBlock));
  }
  const codewords: number[] = [];
  const maxData = Math.max(...dataBlocks.map((block) => block.length));
  for (let i = 0; i < maxData; i += 1) {
    for (const block of dataBlocks) if (i < block.length) codewords.push(block[i]);
  }
  for (let i = 0; i < info.eccPerBlock; i += 1) {
    for (const block of eccBlocks) codewords.push(block[i]);
  }
  const finalBits: number[] = [];
  for (const value of codewords) {
    for (let i = 7; i >= 0; i -= 1) finalBits.push((value >> i) & 1);
  }

  const modules: (boolean | null)[][] = Array.from({ length: info.size }, () => Array<boolean | null>(info.size).fill(null));
  setFinder(modules, 0, 0);
  setFinder(modules, 0, info.size - 7);
  setFinder(modules, info.size - 7, 0);
  for (let i = 8; i < info.size - 8; i += 1) {
    modules[6][i] = i % 2 === 0;
    modules[i][6] = i % 2 === 0;
  }
  for (const row of alignmentPositions(version)) {
    for (const col of alignmentPositions(version)) {
      if ((row === 6 && col === 6) || (row === 6 && col === info.size - 7) || (row === info.size - 7 && col === 6)) continue;
      for (let r = -2; r <= 2; r += 1) {
        for (let c = -2; c <= 2; c += 1) {
          modules[row + r][col + c] = Math.max(Math.abs(r), Math.abs(c)) !== 1;
        }
      }
    }
  }
  reserveFormat(modules);
  placeData(modules, finalBits);
  applyFormat(modules);

  const cell = sizePx / info.size;
  const rects = modules.flatMap((row, r) => row.map((dark, c) => (
    dark ? `<rect x="${(c * cell).toFixed(2)}" y="${(r * cell).toFixed(2)}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}" />` : ""
  ))).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${sizePx} ${sizePx}" width="${sizePx}" height="${sizePx}" role="img" aria-label="Child device pairing QR code"><rect width="100%" height="100%" fill="#fff"/> <g fill="#1b3a2f">${rects}</g></svg>`;
}

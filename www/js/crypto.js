(function (global) {
  'use strict';

  const K = new Uint32Array([
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ]);

  function utf8ToBytes(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else if (c < 0xd800 || c >= 0xe000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      else {
        i++;
        c = 0x10000 + (((c & 0x3ff) << 10) | (str.charCodeAt(i) & 0x3ff));
        out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 0x3f), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return new Uint8Array(out);
  }

  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

  function sha256Bytes(input) {
    const len = input.length;
    const bitLenHi = Math.floor((len * 8) / 0x100000000);
    const bitLenLo = (len * 8) >>> 0;
    const paddedLen = ((len + 9 + 63) >> 6) << 6;
    const msg = new Uint8Array(paddedLen);
    msg.set(input);
    msg[len] = 0x80;
    const dv = new DataView(msg.buffer);
    dv.setUint32(paddedLen - 8, bitLenHi, false);
    dv.setUint32(paddedLen - 4, bitLenLo, false);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);

    for (let offset = 0; offset < paddedLen; offset += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(offset + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    const out = new Uint8Array(32);
    const outDv = new DataView(out.buffer);
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach((val, idx) => outDv.setUint32(idx * 4, val, false));
    return out;
  }

  function hmacSha256Hex(secretStr, messageStr) {
    let key = utf8ToBytes(secretStr);
    if (key.length > 64) key = sha256Bytes(key);
    const keyBlock = new Uint8Array(64);
    keyBlock.set(key);

    const oPad = new Uint8Array(64);
    const iPad = new Uint8Array(64);
    for (let i = 0; i < 64; i++) {
      oPad[i] = keyBlock[i] ^ 0x5c;
      iPad[i] = keyBlock[i] ^ 0x36;
    }

    const msgBytes = utf8ToBytes(messageStr);
    const inner = new Uint8Array(64 + msgBytes.length);
    inner.set(iPad, 0);
    inner.set(msgBytes, 64);
    const innerHash = sha256Bytes(inner);

    const outer = new Uint8Array(64 + 32);
    outer.set(oPad, 0);
    outer.set(innerHash, 64);
    const finalHash = sha256Bytes(outer);

    let hex = '';
    for (let i = 0; i < finalHash.length; i++) hex += finalHash[i].toString(16).padStart(2, '0');
    return hex;
  }

  function uuidv4() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') return global.crypto.randomUUID();
    const bytes = new Uint8Array(16);
    if (global.crypto && typeof global.crypto.getRandomValues === 'function') global.crypto.getRandomValues(bytes);
    else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const h = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;
  }

  // =========================================================================
  // REAL ISO/IEC 18004 QR Code Generator (Byte Mode, ECC Level M, V1..V10)
  // Supports up to 213 UTF-8 bytes with multi-group RS & V7+ version info bits
  // =========================================================================
  const QR_SPEC_M = {
    1:  { ver: 1,  size: 21, totalData: 16,  eccPerBlk: 10, g1Blks: 1, g1Len: 16, g2Blks: 0, g2Len: 0,  align: [] },
    2:  { ver: 2,  size: 25, totalData: 28,  eccPerBlk: 16, g1Blks: 1, g1Len: 28, g2Blks: 0, g2Len: 0,  align: [6, 18] },
    3:  { ver: 3,  size: 29, totalData: 44,  eccPerBlk: 26, g1Blks: 1, g1Len: 44, g2Blks: 0, g2Len: 0,  align: [6, 22] },
    4:  { ver: 4,  size: 33, totalData: 64,  eccPerBlk: 18, g1Blks: 2, g1Len: 32, g2Blks: 0, g2Len: 0,  align: [6, 26] },
    5:  { ver: 5,  size: 37, totalData: 86,  eccPerBlk: 24, g1Blks: 2, g1Len: 43, g2Blks: 0, g2Len: 0,  align: [6, 30] },
    6:  { ver: 6,  size: 41, totalData: 108, eccPerBlk: 16, g1Blks: 4, g1Len: 27, g2Blks: 0, g2Len: 0,  align: [6, 34] },
    7:  { ver: 7,  size: 45, totalData: 124, eccPerBlk: 18, g1Blks: 4, g1Len: 31, g2Blks: 0, g2Len: 0,  align: [6, 22, 38] },
    8:  { ver: 8,  size: 49, totalData: 154, eccPerBlk: 22, g1Blks: 2, g1Len: 38, g2Blks: 2, g2Len: 39, align: [6, 24, 42] },
    9:  { ver: 9,  size: 53, totalData: 182, eccPerBlk: 22, g1Blks: 3, g1Len: 36, g2Blks: 2, g2Len: 37, align: [6, 26, 46] },
    10: { ver: 10, size: 57, totalData: 216, eccPerBlk: 26, g1Blks: 4, g1Len: 43, g2Blks: 1, g2Len: 44, align: [6, 28, 50] }
  };

  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    return (a === 0 || b === 0) ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGenPoly(deg) {
    let poly = [1];
    for (let i = 0; i < deg; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, eccLen) {
    const gen = rsGenPoly(eccLen);
    const rem = new Array(eccLen).fill(0);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      for (let j = 0; j < eccLen - 1; j++) rem[j] = rem[j + 1];
      rem[eccLen - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < eccLen; j++) rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
    return rem;
  }

  function getVersionInfoBits(ver) {
    let rem = ver;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >> 11) * 0x1f25);
    return (ver << 12) | rem;
  }

  function buildQrMatrix(text) {
    const raw = utf8ToBytes(String(text || 'WEBETU'));
    let spec = null;
    for (let v = 1; v <= 10; v++) {
      const s = QR_SPEC_M[v];
      const maxBytes = s.totalData - (v >= 10 ? 3 : 2);
      if (raw.length <= maxBytes) {
        spec = s;
        break;
      }
    }
    if (!spec) {
      spec = QR_SPEC_M[10];
      if (typeof console !== 'undefined' && console.warn) {
        console.warn(`WebetuCrypto: QR payload (${raw.length} bytes) exceeds V10 ECC-M capacity (213 bytes).`);
      }
    }
    const { ver, size, totalData, eccPerBlk, g1Blks, g1Len, g2Blks, g2Len, align } = spec;
    const countBits = ver >= 10 ? 16 : 8;
    const maxBytes = totalData - (ver >= 10 ? 3 : 2);
    const bytes = raw.length > maxBytes ? raw.slice(0, maxBytes) : raw;

    const bits = [];
    const pushBits = (val, n) => {
      for (let i = n - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0b0100, 4);
    pushBits(bytes.length, countBits);
    for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);
    const term = Math.min(4, totalData * 8 - bits.length);
    pushBits(0, term);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCw = [];
    for (let i = 0; i < bits.length; i += 8) {
      let val = 0;
      for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
      dataCw.push(val);
    }
    const padBytes = [0xec, 0x11];
    let pIdx = 0;
    while (dataCw.length < totalData) dataCw.push(padBytes[(pIdx++) & 1]);

    const dataBlocks = [];
    const eccBlocks = [];
    let cursor = 0;
    for (let i = 0; i < g1Blks; i++) {
      const blk = dataCw.slice(cursor, cursor + g1Len);
      cursor += g1Len;
      dataBlocks.push(blk);
      eccBlocks.push(rsEncode(blk, eccPerBlk));
    }
    for (let i = 0; i < g2Blks; i++) {
      const blk = dataCw.slice(cursor, cursor + g2Len);
      cursor += g2Len;
      dataBlocks.push(blk);
      eccBlocks.push(rsEncode(blk, eccPerBlk));
    }

    const codewords = [];
    const maxBlkLen = Math.max(g1Len, g2Len);
    for (let i = 0; i < maxBlkLen; i++) {
      for (let b = 0; b < dataBlocks.length; b++) {
        if (i < dataBlocks[b].length) codewords.push(dataBlocks[b][i]);
      }
    }
    for (let i = 0; i < eccPerBlk; i++) {
      for (let b = 0; b < eccBlocks.length; b++) codewords.push(eccBlocks[b][i]);
    }

    const mat = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, val) => {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        mat[r][c] = val ? 1 : 0;
        isFunc[r][c] = 1;
      }
    };

    const drawFinder = (sr, sc) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const dark = inside && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setFunc(sr + dr, sc + dc, dark);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    for (const r of align) {
      for (const c of align) {
        if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            setFunc(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
          }
        }
      }
    }

    setFunc(size - 8, 8, true);
    for (let i = 0; i < 9; i++) {
      if (!isFunc[8][i]) setFunc(8, i, false);
      if (!isFunc[i][8]) setFunc(i, 8, false);
    }
    for (let i = 0; i < 8; i++) {
      if (!isFunc[8][size - 1 - i]) setFunc(8, size - 1 - i, false);
      if (!isFunc[size - 1 - i][8]) setFunc(size - 1 - i, 8, false);
    }

    // Reserve and populate Version Information blocks for V7+
    if (ver >= 7) {
      const vb = getVersionInfoBits(ver);
      for (let i = 0; i < 18; i++) {
        const bit = (vb >> i) & 1;
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }

    const cwBits = [];
    for (let i = 0; i < codewords.length; i++) {
      for (let b = 7; b >= 0; b--) cwBits.push((codewords[i] >> b) & 1);
    }

    let bitI = 0;
    let upward = true;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < size; step++) {
        const row = upward ? (size - 1 - step) : step;
        for (let dc = 0; dc >= -1; dc--) {
          const c = col + dc;
          if (!isFunc[row][c]) {
            mat[row][c] = bitI < cwBits.length ? cwBits[bitI++] : 0;
          }
        }
      }
      upward = !upward;
    }

    const getFormatBits = maskId => {
      const d = (0b00 << 3) | maskId; // ECC Level M = 00
      let rem = d;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
      return ((d << 10) | rem) ^ 0x5412;
    };

    const applyMask = maskId => {
      const m = mat.map(row => new Uint8Array(row));
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (isFunc[r][c]) continue;
          let inv = false;
          if (maskId === 0) inv = (r + c) % 2 === 0;
          else if (maskId === 1) inv = r % 2 === 0;
          else if (maskId === 2) inv = c % 3 === 0;
          else if (maskId === 3) inv = (r + c) % 3 === 0;
          else if (maskId === 4) inv = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
          else if (maskId === 5) inv = ((r * c) % 2 + (r * c) % 3) === 0;
          else if (maskId === 6) inv = ((r * c) % 2 + (r * c) % 3) % 2 === 0;
          else inv = ((r + c) % 2 + (r * c) % 3) % 2 === 0;
          if (inv) m[r][c] ^= 1;
        }
      }
      const fb = getFormatBits(maskId);
      for (let i = 0; i < 6; i++) {
        const bit = (fb >> i) & 1;
        m[i][8] = bit;
        m[8][size - 1 - i] = bit;
      }
      m[7][8] = (fb >> 6) & 1; m[8][size - 7] = (fb >> 6) & 1;
      m[8][8] = (fb >> 7) & 1; m[8][size - 8] = (fb >> 7) & 1;
      m[8][7] = (fb >> 8) & 1; m[size - 7][8] = (fb >> 8) & 1;
      for (let i = 9; i < 15; i++) {
        const bit = (fb >> i) & 1;
        m[8][14 - i] = bit;
        m[size - 15 + i][8] = bit;
      }
      return m;
    };

    let bestM = null;
    let bestScore = Infinity;
    for (let mid = 0; mid < 8; mid++) {
      const cand = applyMask(mid);
      let dark = 0, runScore = 0;
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          dark += cand[r][c];
          if (c < size - 1 && cand[r][c] === cand[r][c + 1]) runScore++;
        }
      }
      const score = Math.abs(dark * 2 - size * size) * 2 + runScore;
      if (score < bestScore) { bestScore = score; bestM = cand; }
    }
    return bestM;
  }

  function renderQrSvg(text, fgColor = '#000000', bgColor = '#FFFFFF') {
    const safeFg = /^#[0-9A-Fa-f]{3,8}$/.test(String(fgColor || '')) ? fgColor : '#000000';
    const safeBg = (bgColor === 'transparent' || /^#[0-9A-Fa-f]{3,8}$/.test(String(bgColor || ''))) ? bgColor : '#FFFFFF';
    const m = buildQrMatrix(text);
    const n = m.length;
    const pad = 2;
    const total = n + pad * 2;
    let pathD = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (m[r][c]) pathD += `M${c + pad},${r + pad}h1v1h-1z`;
      }
    }
    const bgRect = safeBg !== 'transparent' ? `<rect width="${total}" height="${total}" fill="${safeBg}"/>` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="100%" height="100%" shape-rendering="crispEdges">${bgRect}<path d="${pathD}" fill="${safeFg}"/></svg>`;
  }

  global.WebetuCrypto = {
    hmacSha256Hex,
    uuidv4,
    buildQrMatrix,
    renderQrSvg,
    renderCodeMatrixSvg: renderQrSvg
  };
})(window);

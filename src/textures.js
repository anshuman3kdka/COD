import * as THREE from 'three';

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function makeHash(seed) {
  return (x, y, periodX, periodY) => {
    const px = ((x % periodX) + periodX) % periodX;
    const py = ((y % periodY) + periodY) % periodY;
    let h = Math.imul(px, 374761393) + Math.imul(py, 668265263) + Math.imul(seed, 1442695041);
    h = (h ^ (h >>> 13)) >>> 0;
    h = Math.imul(h, 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

/**
 * Generates seamless tileable fBm noise in [0, 1] over a grid of size w x h.
 */
function generateTileableFbm(w, h, basePeriodX, basePeriodY, octaves, seed) {
  const hash = makeHash(seed);
  const out = new Float32Array(w * h);
  let amp = 1;
  let norm = 0;

  for (let o = 0; o < octaves; o++) {
    const px = Math.max(1, basePeriodX << o);
    const py = Math.max(1, basePeriodY << o);
    for (let y = 0; y < h; y++) {
      const fy = (y / h) * py;
      const y0 = Math.floor(fy);
      const ty = smoothstep(fy - y0);
      const rowOffset = y * w;
      for (let x = 0; x < w; x++) {
        const fx = (x / w) * px;
        const x0 = Math.floor(fx);
        const tx = smoothstep(fx - x0);
        const v00 = hash(x0, y0, px, py);
        const v10 = hash(x0 + 1, y0, px, py);
        const v01 = hash(x0, y0 + 1, px, py);
        const v11 = hash(x0 + 1, y0 + 1, px, py);
        const top = v00 + (v10 - v00) * tx;
        const bot = v01 + (v11 - v01) * tx;
        out[rowOffset + x] += (top + (bot - top) * ty) * amp;
      }
    }
    norm += amp;
    amp *= 0.5;
  }

  for (let i = 0; i < out.length; i++) {
    out[i] /= norm;
  }
  return out;
}

function createCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function configureTexture(canvas, { isColor = false, repeatX = 1, repeatY = 1, anisotropy = 8 }) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function paintNoiseIntoCanvas(size, writePixel) {
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      writePixel(x, y, y * size + x, data, idx);
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function drawSeamlessStreak(ctx, size, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
  if (x + w > size) ctx.fillRect(x - size, y, w, h);
  if (y + h > size) ctx.fillRect(x, y - size, w, h);
}

function drawCracks(ctx, size, rng, count, color, maxWidth = 1.6) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < count; i++) {
    let x = rng() * size;
    let y = rng() * size;
    let angle = rng() * Math.PI * 2;
    const steps = 6 + Math.floor(rng() * 14);
    ctx.lineWidth = 0.5 + rng() * maxWidth;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < steps; s++) {
      angle += (rng() - 0.5) * 1.1;
      const len = 8 + rng() * 18;
      x += Math.cos(angle) * len;
      y += Math.sin(angle) * len;
      ctx.lineTo(x, y);
      if (rng() < 0.22) {
        const bx = x + Math.cos(angle + (rng() < 0.5 ? 0.7 : -0.7)) * (10 + rng() * 18);
        const by = y + Math.sin(angle + (rng() < 0.5 ? 0.7 : -0.7)) * (10 + rng() * 18);
        ctx.moveTo(x, y);
        ctx.lineTo(bx, by);
        ctx.moveTo(x, y);
      }
    }
    ctx.stroke();
  }
  ctx.restore();
}

function buildConcreteSet(size, seed, palette, options = {}) {
  const rng = createRng(seed);
  const fbm = generateTileableFbm(size, size, 4, 4, 5, seed);
  const fine = generateTileableFbm(size, size, 16, 16, 3, seed + 19);
  const grime = generateTileableFbm(size, size, 6, 2, 4, seed + 47);

  const albedo = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const n = fbm[i];
    const g = fine[i];
    const gr = grime[i];
    const speck = (rng() - 0.5) * (options.speckle ?? 16);
    const tone = (n - 0.5) * 34 + (g - 0.5) * 16 + speck;
    const stain = Math.max(0, gr - 0.54) * (options.grimeStrength ?? 65);
    d[idx] = clampByte(palette[0] + tone - stain * 0.9);
    d[idx + 1] = clampByte(palette[1] + tone - stain * 0.95);
    d[idx + 2] = clampByte(palette[2] + tone - stain * 1.05);
    d[idx + 3] = 255;
  });

  const bump = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const h = clampByte(128 + (fbm[i] - 0.5) * 70 + (fine[i] - 0.5) * 58 + (rng() - 0.5) * 28);
    d[idx] = d[idx + 1] = d[idx + 2] = h;
    d[idx + 3] = 255;
  });

  const rough = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const base = options.baseRough ?? 214;
    const r = clampByte(base + (fbm[i] - 0.5) * 38 + (fine[i] - 0.5) * 24 - Math.max(0, grime[i] - 0.6) * 25);
    d[idx] = d[idx + 1] = d[idx + 2] = r;
    d[idx + 3] = 255;
  });

  const ctxA = albedo.getContext('2d');
  const ctxB = bump.getContext('2d');
  const ctxR = rough.getContext('2d');

  // Panel expansion seams
  const cols = options.panelCols ?? 2;
  const rows = options.panelRows ?? 2;
  const cellW = size / cols;
  const cellH = size / rows;

  for (let c = 0; c < cols; c++) {
    const x = Math.round(c * cellW);
    ctxA.fillStyle = 'rgba(28, 25, 22, 0.55)';
    ctxA.fillRect(x, 0, 3, size);
    ctxA.fillStyle = 'rgba(220, 212, 196, 0.16)';
    ctxA.fillRect(x + 3, 0, 2, size);

    ctxB.fillStyle = '#242424';
    ctxB.fillRect(x, 0, 3, size);
    ctxB.fillStyle = '#a0a0a0';
    ctxB.fillRect(x + 3, 0, 1, size);

    ctxR.fillStyle = '#f2f2f2';
    ctxR.fillRect(x, 0, 4, size);
  }
  for (let r = 0; r < rows; r++) {
    const y = Math.round(r * cellH);
    ctxA.fillStyle = 'rgba(28, 25, 22, 0.52)';
    ctxA.fillRect(0, y, size, 3);
    ctxA.fillStyle = 'rgba(220, 212, 196, 0.14)';
    ctxA.fillRect(0, y + 3, size, 2);

    ctxB.fillStyle = '#262626';
    ctxB.fillRect(0, y, size, 3);

    ctxR.fillStyle = '#f0f0f0';
    ctxR.fillRect(0, y, size, 4);
  }

  // Tie-rod holes per panel
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const px = c * cellW;
      const py = r * cellH;
      const insetX = cellW * 0.18;
      const insetY = cellH * 0.22;
      const pts = [
        [px + insetX, py + insetY],
        [px + cellW - insetX, py + insetY],
        [px + insetX, py + cellH - insetY],
        [px + cellW - insetX, py + cellH - insetY],
      ];
      for (const [hx, hy] of pts) {
        ctxA.fillStyle = 'rgba(32, 29, 25, 0.55)';
        ctxA.beginPath();
        ctxA.arc(hx, hy, 3.2, 0, Math.PI * 2);
        ctxA.fill();
        ctxB.fillStyle = '#1d1d1d';
        ctxB.beginPath();
        ctxB.arc(hx, hy, 3.2, 0, Math.PI * 2);
        ctxB.fill();

        // Rain streak below tie-rod
        const grad = ctxA.createLinearGradient(hx, hy, hx, hy + 42);
        grad.addColorStop(0, 'rgba(42, 37, 30, 0.24)');
        grad.addColorStop(1, 'rgba(42, 37, 30, 0)');
        ctxA.fillStyle = grad;
        ctxA.fillRect(hx - 2.5, hy, 5, 42);
      }
    }
  }

  // Vertical grime streaks from seams
  for (let i = 0; i < 22; i++) {
    const sx = rng() * size;
    const sw = 3 + rng() * 14;
    const sh = 40 + rng() * 160;
    const grad = ctxA.createLinearGradient(0, 0, 0, sh);
    grad.addColorStop(0, `rgba(45, 40, 34, ${0.12 + rng() * 0.14})`);
    grad.addColorStop(1, 'rgba(45, 40, 34, 0)');
    ctxA.fillStyle = grad;
    ctxA.fillRect(sx, 0, sw, sh);
  }

  // Subtle aggregate chips and desert dust mottling
  for (let i = 0; i < 900; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rad = 0.6 + rng() * 2.1;
    const light = rng() > 0.55;
    ctxA.fillStyle = light ? 'rgba(218, 206, 186, 0.16)' : 'rgba(48, 44, 38, 0.18)';
    ctxA.fillRect(cx, cy, rad, rad);
  }

  drawCracks(ctxA, size, rng, options.cracks ?? 4, 'rgba(40, 36, 30, 0.36)', 1.2);
  drawCracks(ctxB, size, rng, options.cracks ?? 4, 'rgba(18, 18, 18, 0.6)', 1.4);

  return { albedo, bump, rough };
}

function buildAsphaltSet(size, seed) {
  const rng = createRng(seed);
  const fbm = generateTileableFbm(size, size, 4, 4, 4, seed);
  const grit = generateTileableFbm(size, size, 32, 32, 3, seed + 11);

  const albedo = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const base = 54 + (fbm[i] - 0.5) * 20 + (grit[i] - 0.5) * 26;
    const spark = rng() > 0.94 ? 22 : rng() < 0.08 ? -16 : (rng() - 0.5) * 14;
    // Slight warm dust tint settled into tarmac pores
    const dust = Math.max(0, fbm[i] - 0.55) * 24;
    d[idx] = clampByte(base + spark + dust * 1.15);
    d[idx + 1] = clampByte(base + spark + dust * 0.9);
    d[idx + 2] = clampByte(base + 3 + spark + dust * 0.55);
    d[idx + 3] = 255;
  });

  const bump = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const v = clampByte(115 + (grit[i] - 0.5) * 95 + (rng() - 0.5) * 70);
    d[idx] = d[idx + 1] = d[idx + 2] = v;
    d[idx + 3] = 255;
  });

  const rough = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    // Tire polished lanes slightly smoother in vertical bands
    const lane = Math.sin((x / size) * Math.PI * 4) * 12;
    const v = clampByte(226 + (fbm[i] - 0.5) * 28 + (grit[i] - 0.5) * 24 - lane);
    d[idx] = d[idx + 1] = d[idx + 2] = v;
    d[idx + 3] = 255;
  });

  const ctxA = albedo.getContext('2d');
  const ctxB = bump.getContext('2d');
  const ctxR = rough.getContext('2d');

  // Subtle oil & dust patches
  for (let i = 0; i < 16; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const pr = 18 + rng() * 52;
    const grad = ctxA.createRadialGradient(px, py, 2, px, py, pr);
    const isDust = rng() > 0.45;
    grad.addColorStop(0, isDust ? 'rgba(138, 120, 92, 0.16)' : 'rgba(22, 22, 25, 0.25)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctxA.fillStyle = grad;
    ctxA.beginPath();
    ctxA.arc(px, py, pr, 0, Math.PI * 2);
    ctxA.fill();
  }

  // Tar-sealed hairline cracks
  const crackRng = createRng(seed + 99);
  drawCracks(ctxA, size, crackRng, 9, 'rgba(18, 18, 20, 0.72)', 1.8);
  const crackRng2 = createRng(seed + 99);
  drawCracks(ctxR, size, crackRng2, 9, 'rgba(120, 120, 120, 0.65)', 2.4);
  const crackRng3 = createRng(seed + 99);
  drawCracks(ctxB, size, crackRng3, 9, 'rgba(18, 18, 18, 0.8)', 1.7);

  return { albedo, bump, rough };
}

function buildBrickSet(size, seed) {
  const rng = createRng(seed);
  const fbm = generateTileableFbm(size, size, 6, 6, 4, seed);
  const rows = 16;
  const cols = 8;
  const brickH = size / rows;
  const brickW = size / cols;
  const mortar = 3.5;

  const albedo = createCanvas(size);
  const bump = createCanvas(size);
  const rough = createCanvas(size);
  const ctxA = albedo.getContext('2d');
  const ctxB = bump.getContext('2d');
  const ctxR = rough.getContext('2d');

  // Mortar base
  ctxA.fillStyle = '#9c907b';
  ctxA.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#2d2d2d';
  ctxB.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#f2f2f2';
  ctxR.fillRect(0, 0, size, size);

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (brickW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * brickW + offset + mortar * 0.5;
      const by = r * brickH + mortar * 0.5;
      const bw = brickW - mortar;
      const bh = brickH - mortar;

      const v = rng();
      const toneR = Math.round(136 + (v - 0.5) * 44 + (rng() - 0.5) * 14);
      const toneG = Math.round(80 + (v - 0.5) * 28 + (rng() - 0.5) * 12);
      const toneB = Math.round(60 + (v - 0.5) * 22 + (rng() - 0.5) * 10);

      ctxA.fillStyle = `rgb(${clampByte(toneR)}, ${clampByte(toneG)}, ${clampByte(toneB)})`;
      ctxA.fillRect(bx, by, bw, bh);

      // Slight dusty highlight on upper face
      ctxA.fillStyle = 'rgba(218, 198, 168, 0.14)';
      ctxA.fillRect(bx, by, bw, 3);
      ctxA.fillStyle = 'rgba(38, 22, 16, 0.22)';
      ctxA.fillRect(bx, by + bh - 3, bw, 3);

      // Brick speckles
      for (let s = 0; s < 14; s++) {
        ctxA.fillStyle = rng() > 0.5 ? 'rgba(55, 34, 24, 0.24)' : 'rgba(205, 178, 145, 0.14)';
        ctxA.fillRect(bx + rng() * bw, by + rng() * bh, 2 + rng() * 3, 1.5 + rng() * 2);
      }

      const bVal = clampByte(178 + (rng() - 0.5) * 48);
      ctxB.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      ctxB.fillRect(bx, by, bw, bh);

      const rVal = clampByte(205 + (rng() - 0.5) * 35);
      ctxR.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      ctxR.fillRect(bx, by, bw, bh);
    }
  }

  // Subtle grime & dust overlay using fBm
  const img = ctxA.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < fbm.length; i++) {
    const idx = i * 4;
    const dust = Math.max(0, fbm[i] - 0.52) * 58;
    const soot = Math.max(0, 0.42 - fbm[i]) * 52;
    d[idx] = clampByte(d[idx] + dust * 0.8 - soot);
    d[idx + 1] = clampByte(d[idx + 1] + dust * 0.72 - soot);
    d[idx + 2] = clampByte(d[idx + 2] + dust * 0.55 - soot);
  }
  ctxA.putImageData(img, 0, 0);

  return { albedo, bump, rough };
}

function buildPlasterSet(size, seed) {
  const rng = createRng(seed);
  const fbm = generateTileableFbm(size, size, 4, 4, 5, seed);
  const fine = generateTileableFbm(size, size, 16, 16, 3, seed + 23);

  const albedo = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const n = fbm[i];
    const f = fine[i];
    // Warm sun-bleached desert stucco
    const baseR = 204;
    const baseG = 183;
    const baseB = 148;
    const varTone = (n - 0.5) * 36 + (f - 0.5) * 14 + (rng() - 0.5) * 8;
    // Lower damp/dust band
    const lowerGrad = Math.pow(y / size, 2.2) * 24;
    d[idx] = clampByte(baseR + varTone - lowerGrad * 0.75);
    d[idx + 1] = clampByte(baseG + varTone - lowerGrad * 0.9);
    d[idx + 2] = clampByte(baseB + varTone - lowerGrad * 1.15);
    d[idx + 3] = 255;
  });

  const bump = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const h = clampByte(132 + (fbm[i] - 0.5) * 60 + (fine[i] - 0.5) * 52 + (rng() - 0.5) * 18);
    d[idx] = d[idx + 1] = d[idx + 2] = h;
    d[idx + 3] = 255;
  });

  const rough = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const r = clampByte(224 + (fbm[i] - 0.5) * 26 + (fine[i] - 0.5) * 18);
    d[idx] = d[idx + 1] = d[idx + 2] = r;
    d[idx + 3] = 255;
  });

  const ctxA = albedo.getContext('2d');
  const ctxB = bump.getContext('2d');

  // Subtle spalled stucco patches exposing darker undercoat
  for (let i = 0; i < 6; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const rx = 14 + rng() * 34;
    const ry = 10 + rng() * 24;
    ctxA.save();
    ctxA.fillStyle = 'rgba(130, 114, 92, 0.42)';
    ctxA.beginPath();
    ctxA.ellipse(px, py, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
    ctxA.fill();
    ctxA.restore();

    ctxB.save();
    ctxB.fillStyle = 'rgba(65, 65, 65, 0.6)';
    ctxB.beginPath();
    ctxB.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctxB.fill();
    ctxB.restore();
  }

  // Hairline desert weathering cracks
  const cRng1 = createRng(seed + 71);
  drawCracks(ctxA, size, cRng1, 8, 'rgba(72, 60, 44, 0.42)', 1.3);
  const cRng2 = createRng(seed + 71);
  drawCracks(ctxB, size, cRng2, 8, 'rgba(20, 20, 20, 0.72)', 1.4);

  return { albedo, bump, rough };
}

function buildCorrugatedSet(size, seed, baseRgb, options = {}) {
  const rng = createRng(seed);
  const fbm = generateTileableFbm(size, size, 6, 4, 4, seed);
  const rust = generateTileableFbm(size, size, 8, 8, 4, seed + 33);
  const ribs = options.ribs ?? 16;

  const albedo = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const u = (x / size) * ribs * Math.PI * 2;
    const wave = Math.sin(u);
    const bevel = Math.sign(wave) * Math.pow(Math.abs(wave), 0.7);
    const shade = bevel * 24;
    const n = (fbm[i] - 0.5) * 24;
    const edgeWear = options.isContainer && (y < 24 || y > size - 24) ? -14 : 0;
    const rustMask = Math.max(0, rust[i] - (options.rustThreshold ?? 0.64)) * 2.8;
    const rustR = 112 + (rng() - 0.5) * 18;
    const rustG = 56 + (rng() - 0.5) * 12;
    const rustB = 34 + (rng() - 0.5) * 10;

    let r = baseRgb[0] + shade + n + edgeWear;
    let g = baseRgb[1] + shade + n + edgeWear;
    let b = baseRgb[2] + shade + n + edgeWear;

    const rm = Math.min(0.85, rustMask);
    r = r * (1 - rm) + rustR * rm;
    g = g * (1 - rm) + rustG * rm;
    b = b * (1 - rm) + rustB * rm;

    d[idx] = clampByte(r);
    d[idx + 1] = clampByte(g);
    d[idx + 2] = clampByte(b);
    d[idx + 3] = 255;
  });

  const bump = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const u = (x / size) * ribs * Math.PI * 2;
    const wave = Math.sin(u);
    const h = clampByte(128 + wave * 96 + (fbm[i] - 0.5) * 20);
    d[idx] = d[idx + 1] = d[idx + 2] = h;
    d[idx + 3] = 255;
  });

  const rough = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const rustMask = Math.max(0, rust[i] - (options.rustThreshold ?? 0.64)) * 2.8;
    const baseR = options.baseRough ?? 138;
    const r = clampByte(baseR + (fbm[i] - 0.5) * 34 + Math.min(1, rustMask) * 95);
    d[idx] = d[idx + 1] = d[idx + 2] = r;
    d[idx + 3] = 255;
  });

  const ctxA = albedo.getContext('2d');
  const ctxB = bump.getContext('2d');

  // Horizontal steel frame bars / overlap seams
  if (options.isContainer) {
    const barColor = 'rgba(22, 22, 22, 0.35)';
    ctxA.fillStyle = barColor;
    ctxA.fillRect(0, 0, size, 18);
    ctxA.fillRect(0, size - 18, size, 18);
    ctxA.fillStyle = 'rgba(225, 218, 200, 0.14)';
    ctxA.fillRect(0, 18, size, 3);
    ctxA.fillRect(0, size - 21, size, 3);

    // Subtle edge scratches along rib crests
    const ribW = size / ribs;
    ctxA.fillStyle = 'rgba(205, 200, 190, 0.16)';
    for (let r = 0; r < ribs; r++) {
      const cx = r * ribW + ribW * 0.24;
      for (let s = 0; s < 5; s++) {
        ctxA.fillRect(cx, rng() * size, 1.5, 4 + rng() * 14);
      }
    }

    // Subtle rust drip streaks
    for (let i = 0; i < 18; i++) {
      drawSeamlessStreak(
        ctxA,
        size,
        rng() * size,
        rng() * size * 0.85,
        2 + rng() * 4,
        18 + rng() * 68,
        'rgba(104, 48, 26, 0.26)',
      );
    }

    // Faded military container stencil stripe + code
    if (options.stencil) {
      ctxA.save();
      ctxA.fillStyle = 'rgba(232, 226, 210, 0.42)';
      ctxA.font = 'bold 28px monospace';
      ctxA.fillText(options.stencil, size * 0.14, size * 0.28);
      ctxA.fillRect(size * 0.14, size * 0.31, 92, 4);
      ctxA.font = 'bold 16px monospace';
      ctxA.fillText('TACTICAL CARGO', size * 0.14, size * 0.36);
      ctxA.restore();
    }
  } else {
    // Hangar corrugated horizontal overlap seams with rivets
    for (const y of [size * 0.5, 0]) {
      ctxA.fillStyle = 'rgba(20, 22, 24, 0.45)';
      ctxA.fillRect(0, y, size, 4);
      ctxB.fillStyle = '#383838';
      ctxB.fillRect(0, y, size, 4);
      for (let x = 8; x < size; x += 24) {
        ctxA.fillStyle = 'rgba(40, 40, 42, 0.65)';
        ctxA.beginPath();
        ctxA.arc(x, y + 7, 2.2, 0, Math.PI * 2);
        ctxA.fill();
        ctxB.fillStyle = '#e5e5e5';
        ctxB.beginPath();
        ctxB.arc(x, y + 7, 2.2, 0, Math.PI * 2);
        ctxB.fill();
      }
    }
  }

  return { albedo, bump, rough };
}

function buildMetalDarkSet(size, seed, baseRgb = [56, 64, 76]) {
  const rng = createRng(seed);
  const fbm = generateTileableFbm(size, size, 6, 6, 4, seed);
  const albedo = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const n = (fbm[i] - 0.5) * 28 + (rng() - 0.5) * 8;
    d[idx] = clampByte(baseRgb[0] + n);
    d[idx + 1] = clampByte(baseRgb[1] + n);
    d[idx + 2] = clampByte(baseRgb[2] + n);
    d[idx + 3] = 255;
  });
  const bump = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const h = clampByte(128 + (fbm[i] - 0.5) * 44);
    d[idx] = d[idx + 1] = d[idx + 2] = h;
    d[idx + 3] = 255;
  });
  const rough = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const r = clampByte(218 + (fbm[i] - 0.5) * 48);
    d[idx] = d[idx + 1] = d[idx + 2] = r;
    d[idx + 3] = 255;
  });

  const ctxA = albedo.getContext('2d');
  const ctxB = bump.getContext('2d');
  const ctxR = rough.getContext('2d');

  // Panel seam & bolts
  ctxA.strokeStyle = 'rgba(18, 20, 24, 0.65)';
  ctxA.lineWidth = 3;
  ctxA.strokeRect(4, 4, size - 8, size - 8);
  ctxB.strokeStyle = '#202020';
  ctxB.lineWidth = 3;
  ctxB.strokeRect(4, 4, size - 8, size - 8);

  // Scratches
  for (let i = 0; i < 65; i++) {
    const sx = rng() * size;
    const sy = rng() * size;
    const ang = rng() * Math.PI * 2;
    const len = 8 + rng() * 38;
    ctxA.strokeStyle = `rgba(170, 178, 186, ${0.08 + rng() * 0.14})`;
    ctxA.lineWidth = 0.8;
    ctxA.beginPath();
    ctxA.moveTo(sx, sy);
    ctxA.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    ctxA.stroke();

    ctxR.strokeStyle = 'rgba(65, 65, 65, 0.45)';
    ctxR.beginPath();
    ctxR.moveTo(sx, sy);
    ctxR.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    ctxR.stroke();
  }

  // Corner rivets
  const inset = 22;
  for (let x = inset; x <= size - inset; x += 64) {
    for (const y of [inset, size - inset]) {
      ctxA.fillStyle = 'rgba(130, 136, 144, 0.5)';
      ctxA.beginPath();
      ctxA.arc(x, y, 4, 0, Math.PI * 2);
      ctxA.fill();
      ctxA.fillStyle = 'rgba(20, 22, 26, 0.55)';
      ctxA.beginPath();
      ctxA.arc(x + 1, y + 1, 2.2, 0, Math.PI * 2);
      ctxA.fill();
      ctxB.fillStyle = '#efefef';
      ctxB.beginPath();
      ctxB.arc(x, y, 4, 0, Math.PI * 2);
      ctxB.fill();
    }
  }

  return { albedo, bump, rough };
}

function buildSandbagSet(size, seed) {
  const rng = createRng(seed);
  const fbm = generateTileableFbm(size, size, 8, 8, 4, seed);
  const rows = 6;
  const cols = 3;
  const bagH = size / rows;
  const bagW = size / cols;

  const albedo = createCanvas(size);
  const bump = createCanvas(size);
  const rough = createCanvas(size);
  const ctxA = albedo.getContext('2d');
  const ctxB = bump.getContext('2d');
  const ctxR = rough.getContext('2d');

  ctxA.fillStyle = '#5a4e39';
  ctxA.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#181818';
  ctxB.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#f6f6f6';
  ctxR.fillRect(0, 0, size, size);

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bagW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const cx = c * bagW + offset + bagW * 0.5;
      const cy = r * bagH + bagH * 0.5;
      const rx = bagW * 0.49;
      const ry = bagH * 0.46;

      const tint = (rng() - 0.5) * 20;
      const gradA = ctxA.createRadialGradient(cx - rx * 0.15, cy - ry * 0.25, rx * 0.08, cx, cy, rx);
      gradA.addColorStop(0, `rgb(${clampByte(192 + tint)}, ${clampByte(171 + tint)}, ${clampByte(132 + tint)})`);
      gradA.addColorStop(0.75, `rgb(${clampByte(160 + tint)}, ${clampByte(139 + tint)}, ${clampByte(102 + tint)})`);
      gradA.addColorStop(1, `rgb(${clampByte(108 + tint)}, ${clampByte(92 + tint)}, ${clampByte(66 + tint)})`);
      ctxA.fillStyle = gradA;
      ctxA.beginPath();
      ctxA.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctxA.fill();

      const gradB = ctxB.createRadialGradient(cx, cy - ry * 0.1, rx * 0.1, cx, cy, rx);
      gradB.addColorStop(0, '#f0f0f0');
      gradB.addColorStop(0.7, '#b4b4b4');
      gradB.addColorStop(1, '#262626');
      ctxB.fillStyle = gradB;
      ctxB.beginPath();
      ctxB.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctxB.fill();

      // Stitch line across bag ends
      ctxA.strokeStyle = 'rgba(72, 60, 40, 0.35)';
      ctxA.lineWidth = 2;
      ctxA.beginPath();
      ctxA.moveTo(cx - rx * 0.78, cy);
      ctxA.lineTo(cx - rx * 0.45, cy);
      ctxA.moveTo(cx + rx * 0.45, cy);
      ctxA.lineTo(cx + rx * 0.78, cy);
      ctxA.stroke();
    }
  }

  // Burlap cross-hatch weave & fine dust
  const imgA = ctxA.getImageData(0, 0, size, size);
  const imgB = ctxB.getImageData(0, 0, size, size);
  const da = imgA.data;
  const db = imgB.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const idx = i * 4;
      const weave = ((x % 4 < 2 ? 1 : -1) * (y % 4 < 2 ? 1 : -1)) * 7 + Math.sin(x * 0.78) * 3;
      const n = (fbm[i] - 0.5) * 18;
      da[idx] = clampByte(da[idx] + weave + n);
      da[idx + 1] = clampByte(da[idx + 1] + weave * 0.9 + n);
      da[idx + 2] = clampByte(da[idx + 2] + weave * 0.75 + n);
      db[idx] = db[idx + 1] = db[idx + 2] = clampByte(db[idx] + weave * 2.2);
    }
  }
  ctxA.putImageData(imgA, 0, 0);
  ctxB.putImageData(imgB, 0, 0);

  return { albedo, bump, rough };
}

function buildWoodCrateSet(size, seed) {
  const rng = createRng(seed);
  const grain = generateTileableFbm(size, size, 3, 24, 4, seed);

  const albedo = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const g = grain[i];
    const plank = Math.floor((y / size) * 6);
    const plankTone = ((plank * 37) % 19) - 9;
    const fiber = Math.sin(y * 0.55 + g * 11) * 7 + (g - 0.5) * 28;
    d[idx] = clampByte(150 + plankTone + fiber);
    d[idx + 1] = clampByte(114 + plankTone * 0.8 + fiber * 0.82);
    d[idx + 2] = clampByte(74 + plankTone * 0.6 + fiber * 0.55);
    d[idx + 3] = 255;
  });

  const bump = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const g = grain[i];
    const h = clampByte(138 + Math.sin(y * 0.55 + g * 11) * 22 + (g - 0.5) * 32);
    d[idx] = d[idx + 1] = d[idx + 2] = h;
    d[idx + 3] = 255;
  });

  const rough = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const r = clampByte(208 + (grain[i] - 0.5) * 36);
    d[idx] = d[idx + 1] = d[idx + 2] = r;
    d[idx + 3] = 255;
  });

  const ctxA = albedo.getContext('2d');
  const ctxB = bump.getContext('2d');

  // Horizontal slat grooves
  const slats = 6;
  const slatH = size / slats;
  for (let s = 0; s < slats; s++) {
    const y = Math.round(s * slatH);
    ctxA.fillStyle = 'rgba(48, 34, 20, 0.72)';
    ctxA.fillRect(0, y, size, 3);
    ctxB.fillStyle = '#242424';
    ctxB.fillRect(0, y, size, 3);
  }

  // Timber frame border + diagonal brace
  const frame = 36;
  ctxA.fillStyle = 'rgba(138, 102, 64, 0.85)';
  ctxA.fillRect(0, 0, size, frame);
  ctxA.fillRect(0, size - frame, size, frame);
  ctxA.fillRect(0, 0, frame, size);
  ctxA.fillRect(size - frame, 0, frame, size);

  ctxA.strokeStyle = 'rgba(46, 32, 18, 0.65)';
  ctxA.lineWidth = 4;
  ctxA.strokeRect(frame, frame, size - frame * 2, size - frame * 2);

  // Diagonal wooden brace
  ctxA.save();
  ctxA.strokeStyle = 'rgba(132, 97, 60, 0.92)';
  ctxA.lineWidth = 34;
  ctxA.beginPath();
  ctxA.moveTo(frame * 0.8, size - frame * 0.8);
  ctxA.lineTo(size - frame * 0.8, frame * 0.8);
  ctxA.stroke();
  ctxA.strokeStyle = 'rgba(48, 34, 20, 0.55)';
  ctxA.lineWidth = 2;
  ctxA.beginPath();
  ctxA.moveTo(frame * 0.8 - 14, size - frame * 0.8 - 10);
  ctxA.lineTo(size - frame * 0.8 - 14, frame * 0.8 - 10);
  ctxA.moveTo(frame * 0.8 + 14, size - frame * 0.8 + 10);
  ctxA.lineTo(size - frame * 0.8 + 14, frame * 0.8 + 10);
  ctxA.stroke();
  ctxA.restore();

  // Raised frame in bump map
  ctxB.strokeStyle = '#efefef';
  ctxB.lineWidth = frame;
  ctxB.strokeRect(frame * 0.5, frame * 0.5, size - frame, size - frame);

  // Nails on frame corners
  const nailPts = [
    [18, 18], [size - 18, 18], [18, size - 18], [size - 18, size - 18],
    [size * 0.5, 18], [size * 0.5, size - 18], [18, size * 0.5], [size - 18, size * 0.5],
  ];
  for (const [nx, ny] of nailPts) {
    ctxA.fillStyle = 'rgba(38, 34, 30, 0.85)';
    ctxA.beginPath();
    ctxA.arc(nx, ny, 3.8, 0, Math.PI * 2);
    ctxA.fill();
  }

  // Military stencil markings
  ctxA.save();
  ctxA.fillStyle = 'rgba(34, 42, 28, 0.62)';
  ctxA.font = 'bold 34px monospace';
  ctxA.fillText('ORDNANCE', 68, 128);
  ctxA.font = 'bold 20px monospace';
  ctxA.fillText('7.62 NATO // 1200 RD', 68, 160);
  ctxA.fillText('US-MIL SPEC 84-C', 68, size - 78);
  // Subtle hazard bars
  for (let i = 0; i < 4; i++) {
    ctxA.fillRect(size - 150 + i * 22, size - 118, 12, 28);
  }
  ctxA.restore();

  // Edge scuffing
  for (let i = 0; i < 120; i++) {
    ctxA.fillStyle = rng() > 0.5 ? 'rgba(60, 44, 28, 0.2)' : 'rgba(202, 168, 120, 0.16)';
    ctxA.fillRect(rng() * size, rng() * size, 3 + rng() * 14, 1.5 + rng() * 3);
  }

  return { albedo, bump, rough };
}

function buildDirtSet(size, seed) {
  const rng = createRng(seed);
  const fbm = generateTileableFbm(size, size, 4, 4, 5, seed);
  const fine = generateTileableFbm(size, size, 24, 24, 3, seed + 53);

  const albedo = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const ripple = Math.sin((y / size) * Math.PI * 10 + fbm[i] * 5.2) * 0.5 + 0.5;
    const n = fbm[i];
    const f = fine[i];
    const shade = (n - 0.5) * 42 + (f - 0.5) * 24 + (ripple - 0.5) * 14 + (rng() - 0.5) * 14;
    d[idx] = clampByte(168 + shade);
    d[idx + 1] = clampByte(138 + shade * 0.88);
    d[idx + 2] = clampByte(96 + shade * 0.68);
    d[idx + 3] = 255;
  });

  const bump = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const ripple = Math.sin((y / size) * Math.PI * 10 + fbm[i] * 5.2) * 24;
    const h = clampByte(126 + ripple + (fine[i] - 0.5) * 68 + (rng() - 0.5) * 32);
    d[idx] = d[idx + 1] = d[idx + 2] = h;
    d[idx + 3] = 255;
  });

  const rough = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const r = clampByte(236 + (fine[i] - 0.5) * 20);
    d[idx] = d[idx + 1] = d[idx + 2] = r;
    d[idx + 3] = 255;
  });

  const ctxA = albedo.getContext('2d');
  const ctxB = bump.getContext('2d');

  // Scattered small desert pebbles
  for (let i = 0; i < 420; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const pr = 1 + rng() * 3.8;
    const light = rng() > 0.45;
    ctxA.fillStyle = light ? 'rgba(202, 178, 138, 0.55)' : 'rgba(104, 82, 54, 0.58)';
    ctxA.beginPath();
    ctxA.ellipse(px, py, pr, pr * (0.65 + rng() * 0.35), rng() * Math.PI, 0, Math.PI * 2);
    ctxA.fill();

    ctxB.fillStyle = '#dcdcdc';
    ctxB.beginPath();
    ctxB.arc(px, py, pr, 0, Math.PI * 2);
    ctxB.fill();
  }

  return { albedo, bump, rough };
}

function buildTarmacMarkingSet(size, seed) {
  const rng = createRng(seed);
  const fbm = generateTileableFbm(size, size, 8, 8, 4, seed);

  const albedo = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const wear = fbm[i];
    const chipped = wear < 0.33;
    if (chipped) {
      // Exposed tarmac underneath chipped paint
      const a = 54 + (rng() - 0.5) * 18;
      d[idx] = clampByte(a);
      d[idx + 1] = clampByte(a);
      d[idx + 2] = clampByte(a + 2);
    } else {
      const tone = (wear - 0.5) * 34 + (rng() - 0.5) * 14;
      d[idx] = clampByte(218 + tone);
      d[idx + 1] = clampByte(184 + tone * 0.9);
      d[idx + 2] = clampByte(78 + tone * 0.45);
    }
    d[idx + 3] = 255;
  });

  const bump = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const v = fbm[i] < 0.33 ? 72 : 168 + (rng() - 0.5) * 34;
    d[idx] = d[idx + 1] = d[idx + 2] = clampByte(v);
    d[idx + 3] = 255;
  });

  return { albedo, bump };
}

function buildGunmetalSet(size, seed, baseRgb = [70, 78, 90]) {
  const rng = createRng(seed);
  const fbm = generateTileableFbm(size, size, 8, 8, 4, seed);

  const albedo = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const brushed = (rng() - 0.5) * 12 + (fbm[i] - 0.5) * 20;
    d[idx] = clampByte(baseRgb[0] + brushed);
    d[idx + 1] = clampByte(baseRgb[1] + brushed);
    d[idx + 2] = clampByte(baseRgb[2] + brushed);
    d[idx + 3] = 255;
  });

  const bump = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const h = clampByte(128 + (fbm[i] - 0.5) * 28);
    d[idx] = d[idx + 1] = d[idx + 2] = h;
    d[idx + 3] = 255;
  });

  const rough = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    // Centered near ~215 so material.roughness directly sets effective PBR roughness
    const r = clampByte(216 + (fbm[i] - 0.5) * 48);
    d[idx] = d[idx + 1] = d[idx + 2] = r;
    d[idx + 3] = 255;
  });

  const ctxA = albedo.getContext('2d');
  const ctxR = rough.getContext('2d');
  // Micro brushed machining lines & subtle wear scratches
  for (let y = 0; y < size; y += 2) {
    ctxA.fillStyle = `rgba(170, 182, 198, ${0.03 + rng() * 0.05})`;
    ctxA.fillRect(0, y, size, 1);
  }
  for (let i = 0; i < 42; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 10 + rng() * 44;
    ctxA.strokeStyle = 'rgba(188, 198, 210, 0.22)';
    ctxA.lineWidth = 0.7;
    ctxA.beginPath();
    ctxA.moveTo(x, y);
    ctxA.lineTo(x + len, y + (rng() - 0.5) * 5);
    ctxA.stroke();

    ctxR.strokeStyle = 'rgba(110, 110, 110, 0.65)';
    ctxR.beginPath();
    ctxR.moveTo(x, y);
    ctxR.lineTo(x + len, y + (rng() - 0.5) * 5);
    ctxR.stroke();
  }

  return { albedo, bump, rough };
}

function buildPolymerSet(size, seed) {
  const rng = createRng(seed);
  const fine = generateTileableFbm(size, size, 24, 24, 3, seed);
  const albedo = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const stipple = ((x % 4 === 0 && y % 4 === 0) ? -6 : (rng() - 0.5) * 8) + (fine[i] - 0.5) * 14;
    d[idx] = clampByte(37 + stipple);
    d[idx + 1] = clampByte(41 + stipple);
    d[idx + 2] = clampByte(48 + stipple);
    d[idx + 3] = 255;
  });
  const bump = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const stip = (x % 4 < 2 && y % 4 < 2 ? 165 : 95) + (rng() - 0.5) * 32;
    d[idx] = d[idx + 1] = d[idx + 2] = clampByte(stip);
    d[idx + 3] = 255;
  });
  return { albedo, bump };
}

function buildCamoSet(size, seed, palette) {
  const rng = createRng(seed);
  const f1 = generateTileableFbm(size, size, 5, 5, 4, seed);
  const f2 = generateTileableFbm(size, size, 9, 9, 3, seed + 29);

  const albedo = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const v = f1[i] * 0.65 + f2[i] * 0.35;
    let c = palette[0];
    if (v > 0.64) c = palette[3];
    else if (v > 0.52) c = palette[2];
    else if (v > 0.40) c = palette[1];
    // Ripstop tactical fabric micro-grid
    const rip = x % 10 === 0 || y % 10 === 0 ? -8 : 0;
    const grain = (rng() - 0.5) * 10 + rip;
    d[idx] = clampByte(c[0] + grain);
    d[idx + 1] = clampByte(c[1] + grain);
    d[idx + 2] = clampByte(c[2] + grain);
    d[idx + 3] = 255;
  });

  const bump = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const rip = x % 10 === 0 || y % 10 === 0 ? 168 : 116;
    const v = clampByte(rip + (rng() - 0.5) * 20);
    d[idx] = d[idx + 1] = d[idx + 2] = v;
    d[idx + 3] = 255;
  });

  return { albedo, bump };
}

function buildWeaponTanSet(size, seed) {
  const rng = createRng(seed);
  const fbm = generateTileableFbm(size, size, 8, 8, 4, seed);
  const albedo = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const n = (fbm[i] - 0.5) * 18 + (rng() - 0.5) * 8;
    d[idx] = clampByte(152 + n);
    d[idx + 1] = clampByte(132 + n * 0.9);
    d[idx + 2] = clampByte(98 + n * 0.75);
    d[idx + 3] = 255;
  });
  const bump = paintNoiseIntoCanvas(size, (x, y, i, d, idx) => {
    const h = clampByte(128 + (fbm[i] - 0.5) * 28 + (rng() - 0.5) * 14);
    d[idx] = d[idx + 1] = d[idx + 2] = h;
    d[idx + 3] = 255;
  });
  return { albedo, bump };
}

function createGoldenHourEnvMap(renderer) {
  if (!renderer || typeof THREE.PMREMGenerator !== 'function') return null;
  let pmrem = null;
  const tempGeos = [];
  const tempMats = [];
  try {
    pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();

    // Golden-hour desert sky dome: cool zenith, warm amber horizon, sunlit ochre ground bounce
    const skyGeo = new THREE.SphereGeometry(24, 32, 20);
    tempGeos.push(skyGeo);
    const sunDir = new THREE.Vector3(0.58, 0.38, -0.72).normalize();
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uSunDir: { value: sunDir },
        uZenith: { value: new THREE.Color(0x416b98) },
        uMidSky: { value: new THREE.Color(0x8fb0cc) },
        uHorizon: { value: new THREE.Color(0xf4c27f) },
        uGround: { value: new THREE.Color(0x8f7150) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDir;
        uniform vec3 uZenith;
        uniform vec3 uMidSky;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        varying vec3 vWorldDir;
        void main() {
          vec3 d = normalize(vWorldDir);
          float h = d.y;
          vec3 col;
          if (h >= 0.0) {
            float t1 = smoothstep(0.0, 0.28, h);
            float t2 = smoothstep(0.22, 0.9, h);
            col = mix(uHorizon, uMidSky, t1);
            col = mix(col, uZenith, t2);
          } else {
            col = mix(uHorizon * 0.86, uGround, smoothstep(0.0, -0.45, h));
          }
          float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
          col += vec3(1.0, 0.78, 0.45) * pow(sunAmt, 12.0) * 0.65;
          col += vec3(2.8, 2.3, 1.6) * pow(sunAmt, 180.0);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    tempMats.push(skyMat);
    envScene.add(new THREE.Mesh(skyGeo, skyMat));

    // Soft sunlit desert-building & cool-sky specular bounce cards for crisp weapon/metal bevels
    const cardGeo = new THREE.PlaneGeometry(10, 6);
    tempGeos.push(cardGeo);

    const warmBounceMat = new THREE.MeshBasicMaterial({ color: 0xffd79e, side: THREE.DoubleSide });
    const coolBounceMat = new THREE.MeshBasicMaterial({ color: 0x9ec4eb, side: THREE.DoubleSide });
    const sandBounceMat = new THREE.MeshBasicMaterial({ color: 0xc8a97e, side: THREE.DoubleSide });
    tempMats.push(warmBounceMat, coolBounceMat, sandBounceMat);

    const warmCard = new THREE.Mesh(cardGeo, warmBounceMat);
    warmCard.position.set(11, 5, -9);
    warmCard.lookAt(0, 0, 0);
    envScene.add(warmCard);

    const coolCard = new THREE.Mesh(cardGeo, coolBounceMat);
    coolCard.position.set(-10, 7, 8);
    coolCard.lookAt(0, 0, 0);
    envScene.add(coolCard);

    const sandCard = new THREE.Mesh(cardGeo, sandBounceMat);
    sandCard.position.set(0, -8, -4);
    sandCard.lookAt(0, 0, 0);
    envScene.add(sandCard);

    const envRT = pmrem.fromScene(envScene, 0.035);
    return envRT;
  } catch {
    return null;
  } finally {
    for (const g of tempGeos) g.dispose();
    for (const m of tempMats) m.dispose();
    if (pmrem) pmrem.dispose();
  }
}

export function createTextureLibrary(renderer) {
  const maxAniso = renderer?.capabilities?.getMaxAnisotropy
    ? Math.min(renderer.capabilities.getMaxAnisotropy(), 16)
    : 4;

  const textures = [];
  const matList = [];

  const trackTex = (canvas, opts = {}) => {
    const tex = configureTexture(canvas, { ...opts, anisotropy: maxAniso });
    textures.push(tex);
    return tex;
  };

  const trackMat = (mat) => {
    matList.push(mat);
    return mat;
  };

  const buildStandard = (maps, params = {}) => {
    const matParams = { ...params };
    if (maps.albedo) matParams.map = trackTex(maps.albedo, { isColor: true, ...params._uv });
    if (maps.bump) matParams.bumpMap = trackTex(maps.bump, { isColor: false, ...params._uv });
    if (maps.rough) matParams.roughnessMap = trackTex(maps.rough, { isColor: false, ...params._uv });
    delete matParams._uv;
    return trackMat(new THREE.MeshStandardMaterial(matParams));
  };

  const envRT = createGoldenHourEnvMap(renderer);
  const envMap = envRT ? envRT.texture : null;

  const materials = {
    concrete: buildStandard(
      buildConcreteSet(512, 101, [168, 160, 146], { cracks: 5, grimeStrength: 58, baseRough: 222 }),
      { roughness: 0.92, metalness: 0.04, bumpScale: 0.055 },
    ),
    concreteDark: buildStandard(
      buildConcreteSet(512, 202, [104, 100, 94], { cracks: 8, grimeStrength: 74, baseRough: 218 }),
      { roughness: 0.9, metalness: 0.06, bumpScale: 0.065 },
    ),
    asphalt: buildStandard(
      buildAsphaltSet(512, 303),
      { roughness: 0.94, metalness: 0.04, bumpScale: 0.05, _uv: { repeatX: 2, repeatY: 2 } },
    ),
    brick: buildStandard(
      buildBrickSet(512, 404),
      { roughness: 0.9, metalness: 0.02, bumpScale: 0.08 },
    ),
    plaster: buildStandard(
      buildPlasterSet(512, 505),
      { roughness: 0.95, metalness: 0.02, bumpScale: 0.055 },
    ),
    containerRed: buildStandard(
      buildCorrugatedSet(512, 606, [142, 56, 44], { isContainer: true, stencil: 'D-04', ribs: 16, baseRough: 210 }),
      { roughness: 0.56, metalness: 0.48, bumpScale: 0.1 },
    ),
    containerBlue: buildStandard(
      buildCorrugatedSet(512, 707, [54, 84, 114], { isContainer: true, stencil: 'M-12', ribs: 16, baseRough: 210 }),
      { roughness: 0.54, metalness: 0.48, bumpScale: 0.1 },
    ),
    containerOlive: buildStandard(
      buildCorrugatedSet(512, 808, [78, 88, 62], { isContainer: true, stencil: 'A-09', ribs: 16, baseRough: 215 }),
      { roughness: 0.6, metalness: 0.44, bumpScale: 0.1 },
    ),
    metalDark: buildStandard(
      buildMetalDarkSet(256, 909, [56, 64, 76]),
      { roughness: 0.46, metalness: 0.62, bumpScale: 0.04 },
    ),
    metalCorrugated: buildStandard(
      buildCorrugatedSet(512, 1010, [68, 76, 86], {
        isContainer: false,
        ribs: 18,
        rustThreshold: 0.68,
        baseRough: 214,
      }),
      { roughness: 0.48, metalness: 0.55, bumpScale: 0.095 },
    ),
    sandbag: buildStandard(
      buildSandbagSet(512, 1111),
      { roughness: 0.96, metalness: 0.02, bumpScale: 0.09 },
    ),
    woodCrate: buildStandard(
      buildWoodCrateSet(512, 1212),
      { roughness: 0.85, metalness: 0.04, bumpScale: 0.065 },
    ),
    dirt: buildStandard(
      buildDirtSet(512, 1313),
      { roughness: 0.98, metalness: 0.01, bumpScale: 0.075, _uv: { repeatX: 2, repeatY: 2 } },
    ),
    tarmacMarking: buildStandard(
      buildTarmacMarkingSet(256, 1414),
      { roughness: 0.88, metalness: 0.02, bumpScale: 0.03 },
    ),
    glassDark: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e2e3b,
        roughness: 0.12,
        metalness: 0.88,
        transparent: true,
        opacity: 0.72,
      }),
    ),
    emissiveRed: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff2a20,
        emissive: 0xff2218,
        emissiveIntensity: 3.0,
        roughness: 0.25,
        metalness: 0.1,
      }),
    ),
    emissiveWarm: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffe4b2,
        emissive: 0xffb347,
        emissiveIntensity: 2.2,
        roughness: 0.3,
        metalness: 0.05,
      }),
    ),
    gunmetal: buildStandard(
      buildGunmetalSet(256, 1515, [70, 78, 90]),
      { roughness: 0.34, metalness: 0.78, bumpScale: 0.016 },
    ),
    polymer: buildStandard(
      buildPolymerSet(256, 1616),
      { roughness: 0.72, metalness: 0.14, bumpScale: 0.024 },
    ),
    weaponTan: buildStandard(
      buildWeaponTanSet(256, 1717),
      { roughness: 0.62, metalness: 0.26, bumpScale: 0.018 },
    ),
    chrome: buildStandard(
      buildGunmetalSet(256, 1818, [210, 216, 224]),
      { color: 0xd8dfe6, roughness: 0.18, metalness: 0.94, bumpScale: 0.006 },
    ),
    camoOlive: buildStandard(
      buildCamoSet(256, 1919, [
        [64, 72, 48],
        [78, 86, 58],
        [52, 58, 39],
        [94, 96, 68],
      ]),
      { roughness: 0.9, metalness: 0.04, bumpScale: 0.025 },
    ),
    camoDesert: buildStandard(
      buildCamoSet(256, 2020, [
        [156, 134, 100],
        [124, 104, 74],
        [182, 164, 128],
        [88, 74, 52],
      ]),
      { roughness: 0.92, metalness: 0.03, bumpScale: 0.025 },
    ),
    camoDark: buildStandard(
      buildCamoSet(256, 2121, [
        [44, 48, 54],
        [60, 65, 72],
        [30, 34, 38],
        [76, 80, 86],
      ]),
      { roughness: 0.86, metalness: 0.08, bumpScale: 0.025 },
    ),
  };

  const dispose = () => {
    for (const tex of textures) {
      tex.dispose();
    }
    for (const mat of matList) {
      mat.dispose();
    }
    if (envRT) {
      envRT.dispose();
    }
    textures.length = 0;
    matList.length = 0;
  };

  return { materials, envMap, dispose };
}

import * as THREE from 'three';

// -----------------------------------------------------------------------------
// Lazy Cached Procedural CanvasTextures (zero external files, Node-safe)
// -----------------------------------------------------------------------------
const _texCache = new Map();

function makeCanvasTex(key, w, h, drawFn) {
  if (_texCache.has(key)) return _texCache.get(key);
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _texCache.set(key, tex);
  return tex;
}

function drawSpokedReel(ctx, cx, cy, r, rimColor, hubColor, spokeColor) {
  ctx.fillStyle = '#1b1815';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = rimColor;
  ctx.lineWidth = r * 0.14;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = spokeColor;
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 - Math.PI / 6;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r * 0.48, cy + Math.sin(a) * r * 0.48, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = hubColor;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
}

function getCassetteDeckTex() {
  return makeCanvasTex('cassetteDeck', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d3c2a3';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#5f4632';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    // Upper reel window
    ctx.fillStyle = '#3c3128';
    ctx.fillRect(26, 24, w - 52, 86);
    drawSpokedReel(ctx, 82, 67, 30, '#e3d6bc', '#261f1a', '#cbb896');
    drawSpokedReel(ctx, 174, 67, 30, '#e3d6bc', '#261f1a', '#cbb896');

    // Tape strip + transport bar
    ctx.fillStyle = '#241e19';
    ctx.fillRect(36, 122, w - 72, 26);
    const btnColors = ['#c95b31', '#d9a426', '#8d806a', '#8d806a', '#8d806a'];
    for (let i = 0; i < btnColors.length; i++) {
      ctx.fillStyle = btnColors[i];
      ctx.fillRect(46 + i * 32, 127, 22, 16);
    }

    // Lower brown speaker grille & dials
    ctx.fillStyle = '#624532';
    ctx.fillRect(26, 160, w - 52, 74);
    ctx.fillStyle = '#f5a623';
    ctx.beginPath();
    ctx.arc(52, 180, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9d2c0';
    ctx.beginPath();
    ctx.arc(82, 180, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff6b2b';
    ctx.fillRect(108, 173, 48, 12);

    ctx.fillStyle = '#241812';
    for (let row = 0; row < 4; row++) {
      ctx.fillRect(38, 200 + row * 8, w - 76, 4);
    }
  });
}

function getMasterReelTex() {
  return makeCanvasTex('masterReel', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#cda14f';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#5c4119';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = '#1e1c18';
    ctx.fillRect(24, 24, w - 48, 118);
    drawSpokedReel(ctx, 78, 82, 40, '#e3ba66', '#1e1c18', '#b88b3a');
    drawSpokedReel(ctx, 178, 82, 40, '#e3ba66', '#1e1c18', '#b88b3a');

    // Gold faceplate controls
    ctx.fillStyle = '#9a732a';
    ctx.fillRect(24, 158, w - 48, 72);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i === 0 ? '#ff2e3a' : '#26221d';
      ctx.fillRect(38 + i * 28, 172, 18, 14);
    }
    ctx.fillStyle = '#26221d';
    ctx.beginPath();
    ctx.arc(178, 180, 14, 0, Math.PI * 2);
    ctx.arc(214, 180, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e6c273';
    ctx.fillRect(38, 202, 148, 10);
  });
}

function getAnalogDialTex() {
  return makeCanvasTex('analogDial', 128, 128, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    ctx.fillStyle = '#2d241c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ece5d4';
    ctx.beginPath();
    ctx.arc(cx, cy, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6c5842';
    ctx.lineWidth = 8;
    ctx.stroke();

    // Gauge ticks
    ctx.strokeStyle = '#2b241d';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34);
      ctx.lineTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44);
      ctx.stroke();
    }
    // Red danger arc
    ctx.strokeStyle = '#c83e2b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, Math.PI * 1.85, Math.PI * 2.25);
    ctx.stroke();
    // Needle
    ctx.strokeStyle = '#c83e2b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 24, cy - 22);
    ctx.stroke();
    ctx.fillStyle = '#1f1a15';
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
  });
}

function getHazardStripeTex() {
  return makeCanvasTex('hazardStripe', 128, 64, (ctx, w, h) => {
    ctx.fillStyle = '#d9a536';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#241e18';
    for (let x = -h; x < w + h; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 14, 0);
      ctx.lineTo(x - 10, h);
      ctx.lineTo(x - 24, h);
      ctx.closePath();
      ctx.fill();
    }
  });
}

function getCosmoPanelTex() {
  return makeCanvasTex('cosmoPanel', 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#e0d9c8';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#8b816e';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, w - 10, h - 10);

    // 3 colored buttons
    const colors = ['#d94230', '#48b85a', '#f2b82e'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = colors[i];
      ctx.beginPath();
      ctx.arc(28 + i * 24, 34, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    // Small pressure dial
    ctx.fillStyle = '#f5f1e6';
    ctx.beginPath();
    ctx.arc(96, 40, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#403b33';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(96, 40);
    ctx.lineTo(106, 30);
    ctx.stroke();

    // Lower switch slot & vents
    ctx.fillStyle = '#4b463d';
    ctx.fillRect(18, 68, 54, 42);
    ctx.fillStyle = '#c29b45';
    ctx.fillRect(24, 74, 18, 30);
    ctx.fillStyle = '#2d2a25';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(82, 74 + i * 9, 28, 4);
    }
  });
}

function getSilverGrilleTex() {
  return makeCanvasTex('silverGrille', 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#8c939b';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#494f56';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#2d3237';
    for (let y = 20; y <= 96; y += 16) {
      ctx.fillRect(18, y, w - 36, 9);
    }
  });
}

function getDirectorChevronTex() {
  return makeCanvasTex('directorChevron', 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#8f2b2e';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d4a648';
    ctx.lineWidth = 10;
    for (let i = 0; i < 3; i++) {
      const y = 28 + i * 28;
      ctx.beginPath();
      ctx.moveTo(22, y + 18);
      ctx.lineTo(64, y);
      ctx.lineTo(106, y + 18);
      ctx.stroke();
    }
  });
}

// -----------------------------------------------------------------------------
// Small Mesh Helpers (clean readable geometry builders)
// -----------------------------------------------------------------------------
function makeMat(color, roughness = 0.65, metalness = 0.14, extra = null) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...(extra || {}),
  });
}

function makeGlowMat(color, intensity = 1.6) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.2,
    metalness: 0.25,
  });
}

function addBox(parent, w, h, d, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

function addCyl(parent, rt, rb, h, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, segs = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

function addSphere(parent, r, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, segs = 12) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, segs, Math.max(8, segs - 2)), mat);
  m.position.set(x, y, z);
  if (sx !== 1 || sy !== 1 || sz !== 1) m.scale.set(sx, sy, sz);
  parent.add(m);
  return m;
}

function addBracer(parent, color, trimColor, h = 0.2) {
  const g = new THREE.Group();
  const main = makeMat(color, 0.36, 0.32);
  addBox(g, 0.115, h, 0.115, main, 0, 0, 0.005);
  if (trimColor !== undefined) {
    const trim = makeMat(trimColor, 0.34, 0.55);
    addBox(g, 0.122, 0.028, 0.122, trim, 0, h * 0.35, 0.005);
    addBox(g, 0.122, 0.022, 0.122, trim, 0, -h * 0.36, 0.005);
  }
  parent.add(g);
  return g;
}

function addShinGreave(color, trimColor) {
  const g = new THREE.Group();
  const main = makeMat(color, 0.36, 0.34);
  addBox(g, 0.122, 0.28, 0.068, main, 0, 0, 0.032);
  if (trimColor !== undefined) {
    const trim = makeMat(trimColor, 0.32, 0.55);
    addBox(g, 0.128, 0.03, 0.072, trim, 0, 0.11, 0.032);
    addBox(g, 0.128, 0.026, 0.072, trim, 0, -0.11, 0.032);
  }
  return g;
}

function addBeltPouches(color, count = 4) {
  const g = new THREE.Group();
  const mat = makeMat(color, 0.72, 0.12);
  const xs = count === 4 ? [-0.155, -0.075, 0.075, 0.155] : [-0.145, 0.145];
  for (const x of xs) {
    addBox(g, 0.062, 0.11, 0.075, mat, x, -0.01, Math.abs(x) > 0.12 ? 0.01 : 0.105);
  }
  return g;
}

// -----------------------------------------------------------------------------
// 10 Cassette-Futurism Operator Skins (faithful to 01..10 turnaround sheets)
// -----------------------------------------------------------------------------
export const SKIN_CATALOG = [
  {
    id: 'cassette_tech',
    name: 'CASSETTE TECH',
    roleLabel: 'RIFLEMAN / SUPPORT',
    tagline: 'Field signal ops. Always carries a spare mixtape.',
    cost: 0,
    unlockRule: 'free',
    swatch: [0xdcd1b8, 0x526d75, 0xffaa22],
    fpArms: { sleeve: 0xdcd1b8, cuff: 0x526d75, glove: 0x5c4230, knuckle: 0x3b2a1e },
    skinDef: {
      id: 'cassette_tech',
      colors: {
        uniform: 0xdcd1b8,
        armor: 0x526d75,
        helmet: 0x526d75,
        gear: 0x5e4331,
        knee: 0x526d75,
        glove: 0x5c4230,
        boot: 0x6e4e35,
        visor: 0x26292c,
        visorGlow: 0xffaa22,
        accent: 0xc97b38,
      },
      materialProps: {
        armor: { roughness: 0.48, metalness: 0.28 },
        helmet: { roughness: 0.45, metalness: 0.3 },
      },
      hideParts: ['pack', 'nvgMount', 'visorFrame', 'visorGlow'],
      attachments: {
        head: () => {
          const g = new THREE.Group();
          // Boxy amber CRT visor bezel + bright unobstructed screen + respirator snout
          addBox(g, 0.22, 0.084, 0.056, makeMat(0x3a4a50, 0.48, 0.35), 0, -0.012, 0.132);
          addBox(g, 0.168, 0.054, 0.022, makeGlowMat(0xffaa22, 2.1), 0, -0.012, 0.162);
          addCyl(g, 0.044, 0.048, 0.068, makeMat(0x3a464b, 0.52, 0.3), 0, -0.105, 0.13, Math.PI / 2, 0, 0);
          addCyl(g, 0.026, 0.028, 0.034, makeMat(0x2d363b, 0.6, 0.25), -0.048, -0.105, 0.136, Math.PI / 2, 0, 0);
          addCyl(g, 0.026, 0.028, 0.034, makeMat(0x2d363b, 0.6, 0.25), 0.048, -0.105, 0.136, Math.PI / 2, 0, 0);
          return g;
        },
        back: () => {
          const g = new THREE.Group();
          const deckTex = getCassetteDeckTex();
          const bodyMat = makeMat(0xd1c1a2, 0.68, 0.12);
          const faceMat = deckTex ? makeMat(0xffffff, 0.55, 0.12, { map: deckTex }) : makeMat(0x624532, 0.6, 0.15);
          addBox(g, 0.28, 0.35, 0.14, bodyMat, 0, 0.01, -0.075);
          // Rear tape deck faceplate
          const face = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.31), faceMat);
          face.position.set(0, 0.01, -0.147);
          face.rotation.y = Math.PI;
          g.add(face);
          // Tall whip antenna on left shoulder side
          addCyl(g, 0.014, 0.018, 0.07, makeMat(0x3c342e, 0.5, 0.4), 0.11, 0.21, -0.06, 0, 0, 0, 8);
          addCyl(g, 0.0055, 0.0085, 0.56, makeMat(0x2b2825, 0.4, 0.7), 0.11, 0.51, -0.06, 0, 0, 0, 6);
          return g;
        },
        pelvis: () => addBeltPouches(0x694832, 4),
      },
    },
  },
  {
    id: 'reel_breacher',
    name: 'REEL BREACHER',
    roleLabel: 'BREACHER / RUSHER',
    tagline: 'Doors are just temporary suggestions.',
    cost: 120,
    unlockRule: 'credits',
    swatch: [0x3e464e, 0xd66235, 0xff3e24],
    fpArms: { sleeve: 0x3e464e, cuff: 0xd66235, glove: 0x382e28, knuckle: 0xd66235 },
    skinDef: {
      id: 'reel_breacher',
      colors: {
        uniform: 0x3e464e,
        armor: 0xd66235,
        helmet: 0x424950,
        gear: 0x4d3c30,
        knee: 0xd66235,
        glove: 0x382e28,
        boot: 0x45352b,
        visor: 0x262626,
        visorGlow: 0xff3e24,
        accent: 0xd66235,
      },
      materialProps: {
        armor: { roughness: 0.48, metalness: 0.22 },
      },
      hideParts: ['nvgMount', 'pack', 'visorGlow'],
      attachments: {
        head: () => {
          const g = new THREE.Group();
          const rim = makeMat(0x2c3136, 0.48, 0.42);
          const lens = makeGlowMat(0xff3e24, 1.9);
          // Twin round glowing red-orange goggles
          for (const sx of [-0.056, 0.056]) {
            addCyl(g, 0.039, 0.042, 0.055, rim, sx, -0.01, 0.135, Math.PI / 2, 0, 0, 12);
            addCyl(g, 0.029, 0.029, 0.015, lens, sx, -0.01, 0.16, Math.PI / 2, 0, 0, 12);
          }
          // Respirator canisters
          addCyl(g, 0.038, 0.042, 0.06, rim, 0, -0.10, 0.125, Math.PI / 2, 0, 0);
          return g;
        },
        chest: () => {
          const g = new THREE.Group();
          const pMat = makeMat(0xd66235, 0.54, 0.18);
          for (let i = 0; i < 4; i++) {
            addBox(g, 0.062, 0.12, 0.06, pMat, -0.11 + i * 0.073, -0.07, 0.045);
          }
          return g;
        },
        back: () => {
          const g = new THREE.Group();
          const steel = makeMat(0x70777e, 0.36, 0.62);
          const band = makeMat(0xd66235, 0.5, 0.18);
          addBox(g, 0.24, 0.26, 0.05, band, 0, 0.02, -0.025);
          for (const sx of [-0.068, 0.068]) {
            addCyl(g, 0.05, 0.05, 0.29, steel, sx, 0.02, -0.085, 0, 0, 0, 12);
            addCyl(g, 0.054, 0.054, 0.032, band, sx, 0.1, -0.085, 0, 0, 0, 12);
            addCyl(g, 0.054, 0.054, 0.032, band, sx, -0.06, -0.085, 0, 0, 0, 12);
          }
          return g;
        },
        leftForearm: () => {
          const g = new THREE.Group();
          const orange = makeMat(0xd66235, 0.5, 0.16);
          addBox(g, 0.105, 0.024, 0.105, orange, 0, 0.03, 0, 0.3, 0, 0);
          addBox(g, 0.105, 0.024, 0.105, orange, 0, -0.025, 0, 0.3, 0, 0);
          return g;
        },
        rightForearm: () => {
          const g = new THREE.Group();
          const orange = makeMat(0xd66235, 0.5, 0.16);
          addBox(g, 0.105, 0.024, 0.105, orange, 0, 0.03, 0, 0.3, 0, 0);
          addBox(g, 0.105, 0.024, 0.105, orange, 0, -0.025, 0, 0.3, 0, 0);
          return g;
        },
        pelvis: () => addBeltPouches(0x523f32, 4),
      },
    },
  },
  {
    id: 'radar_ghost',
    name: 'RADAR GHOST',
    roleLabel: 'FLANKER / RECON',
    tagline: 'Dead zone specialist. You only catch the ping.',
    cost: 160,
    unlockRule: 'credits',
    swatch: [0x6e7262, 0xb89f78, 0x2ef2e8],
    fpArms: { sleeve: 0x6e7262, cuff: 0xb89f78, glove: 0x383430, knuckle: 0x2ef2e8 },
    skinDef: {
      id: 'radar_ghost',
      colors: {
        uniform: 0x6e7262,
        armor: 0x828775,
        helmet: 0xb89f78,
        gear: 0x3d3833,
        knee: 0x767a69,
        glove: 0x383430,
        boot: 0xb29870,
        visor: 0x26282a,
        visorGlow: 0x2ef2e8,
        accent: 0x2ef2e8,
      },
      materialProps: {
        accent: { emissive: 0x2ef2e8, emissiveIntensity: 0.9 },
      },
      hideParts: ['helmet', 'pack', 'nvgMount', 'plateFront', 'plateBack', 'visorFrame', 'visorGlow'],
      attachments: {
        head: () => {
          const g = new THREE.Group();
          const hoodMat = makeMat(0xb89f78, 0.85, 0.04);
          const darkMat = makeMat(0x2f3133, 0.62, 0.25);
          // Structured desert-tan radio hood & wrapped neck scarf
          addSphere(g, 0.168, hoodMat, 0, -0.015, -0.02, 1.02, 1.05, 1.08, 12);
          addCyl(g, 0.14, 0.175, 0.14, hoodMat, 0, -0.17, 0.0, 0, 0, 0, 10);
          // Visor recess + bright cyan horizontal slit
          addBox(g, 0.18, 0.068, 0.06, darkMat, 0, -0.005, 0.12);
          addBox(g, 0.145, 0.02, 0.018, makeGlowMat(0x2ef2e8, 2.0), 0, -0.005, 0.148);
          // Over-ear headset cups + headband + right stub antenna
          for (const sx of [-0.165, 0.165]) {
            addBox(g, 0.045, 0.11, 0.095, makeMat(0x4a453f, 0.55, 0.28), sx, -0.02, 0);
          }
          addCyl(g, 0.005, 0.007, 0.24, makeMat(0x2a2926, 0.4, 0.6), -0.175, 0.12, -0.02, 0, 0, 0, 6);
          addCyl(g, 0.005, 0.007, 0.22, makeMat(0x2a2926, 0.4, 0.6), 0.175, 0.10, -0.02, 0, 0, 0, 6);
          return g;
        },
        chest: () => {
          const g = new THREE.Group();
          const strap = makeMat(0x4a4035, 0.72, 0.1);
          addBox(g, 0.042, 0.34, 0.032, strap, -0.11, 0.01, -0.01);
          addBox(g, 0.042, 0.34, 0.032, strap, 0.11, 0.01, -0.01);
          addBox(g, 0.26, 0.036, 0.036, strap, 0, 0.04, 0.002);
          // Small chest radio box on left side
          addBox(g, 0.068, 0.105, 0.048, makeMat(0x4a4e48, 0.5, 0.3), 0.11, 0.05, 0.018);
          addBox(g, 0.036, 0.018, 0.01, makeGlowMat(0x2ef2e8, 1.8), 0.11, 0.075, 0.043);
          return g;
        },
        back: () => {
          const g = new THREE.Group();
          addBox(g, 0.22, 0.25, 0.09, makeMat(0x4e524d, 0.55, 0.3), 0, 0.02, -0.05);
          addBox(g, 0.075, 0.028, 0.014, makeGlowMat(0x2ef2e8, 2.0), -0.04, 0.08, -0.098);
          addCyl(g, 0.006, 0.008, 0.22, makeMat(0x282826, 0.4, 0.65), 0.08, 0.24, -0.05, 0, 0, 0, 6);
          return g;
        },
      },
    },
  },
  {
    id: 'survey_marksman',
    name: 'SURVEY MARKSMAN',
    roleLabel: 'MARKSMAN / SNIPER',
    tagline: 'Measures twice. Sends the signal once.',
    cost: 200,
    unlockRule: 'credits',
    swatch: [0xcdb58c, 0x74795d, 0xffb42e],
    fpArms: { sleeve: 0xcdb58c, cuff: 0x74795d, glove: 0x8f7b5b, knuckle: 0x6b4b34 },
    skinDef: {
      id: 'survey_marksman',
      colors: {
        uniform: 0xcdb58c,
        armor: 0x74795d,
        helmet: 0x74795d,
        gear: 0x6b4b34,
        knee: 0x6e7358,
        glove: 0x8f7b5b,
        boot: 0xa9926c,
        visor: 0x26282a,
        visorGlow: 0xffb42e,
        accent: 0xc96b2b,
      },
      hideParts: ['pack', 'nvgMount', 'plateFront', 'plateBack', 'shoulderPads', 'visorGlow'],
      attachments: {
        head: () => {
          const g = new THREE.Group();
          const brimMat = makeMat(0x74795d, 0.68, 0.14);
          const clothMat = makeMat(0xd4c39e, 0.86, 0.04);
          // Wide-brimmed retro desert sun helmet
          addCyl(g, 0.17, 0.235, 0.036, brimMat, 0, 0.015, -0.01, 0.06, 0, 0, 14);
          // Brow goggles perched above brim
          addBox(g, 0.17, 0.055, 0.055, makeMat(0x523f30, 0.55, 0.22), 0, 0.078, 0.135);
          // Rear beige cloth neck drape
          addBox(g, 0.23, 0.24, 0.045, clothMat, 0, -0.105, -0.155, 0.22, 0, 0);
          // Distinctive protruding glowing amber cylindrical telephoto monocle on right eye (-X)
          const monoHousing = makeMat(0x4b4338, 0.45, 0.42);
          addCyl(g, 0.038, 0.034, 0.145, monoHousing, -0.055, -0.015, 0.175, Math.PI / 2, 0, 0, 12);
          addCyl(g, 0.03, 0.03, 0.02, makeGlowMat(0xffb42e, 2.2), -0.055, -0.015, 0.245, Math.PI / 2, 0, 0, 12);
          return g;
        },
        chest: () => {
          const g = new THREE.Group();
          const ponchoMat = makeMat(0x74795d, 0.84, 0.06);
          const trimMat = makeMat(0xc96b2b, 0.72, 0.08);
          // Draped contoured desert poncho over shoulders & upper chest
          const cape = addCyl(g, 0.175, 0.34, 0.24, ponchoMat, 0, 0.085, -0.135, 0, 0, 0, 12);
          cape.scale.set(1.08, 1.0, 0.76);
          const hem = addCyl(g, 0.335, 0.348, 0.032, trimMat, 0, -0.035, -0.135, 0, 0, 0, 12);
          hem.scale.set(1.08, 1.0, 0.76);
          // Small chest rangefinder unit
          addBox(g, 0.09, 0.13, 0.055, makeMat(0x8e8368, 0.58, 0.2), -0.10, -0.12, 0.035);
          return g;
        },
        back: () => {
          const g = new THREE.Group();
          const legMat = makeMat(0x3a3e42, 0.42, 0.58);
          // Diagonal folded 3-leg black tripod
          const tripod = new THREE.Group();
          tripod.position.set(0.02, 0.04, -0.05);
          tripod.rotation.z = -0.62;
          addCyl(tripod, 0.018, 0.018, 0.54, legMat, -0.022, 0, 0, 0, 0, 0, 8);
          addCyl(tripod, 0.018, 0.018, 0.54, legMat, 0.022, 0, 0, 0, 0, 0, 8);
          addCyl(tripod, 0.018, 0.018, 0.54, legMat, 0, 0, -0.028, 0, 0, 0, 8);
          addBox(tripod, 0.068, 0.06, 0.05, makeMat(0x282b2e, 0.5, 0.5), 0, 0.27, -0.01);
          g.add(tripod);
          return g;
        },
        pelvis: () => {
          const g = new THREE.Group();
          // Leather field satchel on left hip
          addBox(g, 0.11, 0.15, 0.13, makeMat(0x6b4b34, 0.68, 0.12), 0.18, -0.05, -0.02, 0, 0, 0.12);
          return g;
        },
      },
    },
  },
  {
    id: 'bakelite_heavy',
    name: 'BAKELITE HEAVY',
    roleLabel: 'JUGGERNAUT / ANCHOR',
    tagline: 'Over-engineered in 1979. Still not dented.',
    cost: 260,
    unlockRule: 'credits',
    swatch: [0x596045, 0x6a422c, 0xd9a536],
    fpArms: { sleeve: 0x596045, cuff: 0x6a422c, glove: 0x42352c, knuckle: 0x6a422c },
    skinDef: {
      id: 'bakelite_heavy',
      buildScale: 1.06,
      colors: {
        uniform: 0x596045,
        armor: 0x6a422c,
        helmet: 0x596045,
        gear: 0x4d3a2c,
        knee: 0x6a422c,
        glove: 0x3b3028,
        boot: 0x44362c,
        visor: 0x26201b,
        visorGlow: 0xffaa22,
        accent: 0xd9a536,
      },
      materialProps: {
        armor: { roughness: 0.34, metalness: 0.25 },
        knee: { roughness: 0.34, metalness: 0.25 },
        helmet: { roughness: 0.44, metalness: 0.3 },
      },
      hideParts: ['pack', 'nvgMount', 'visorFrame', 'visorGlow'],
      attachments: {
        head: () => {
          const g = new THREE.Group();
          const visorMat = makeMat(0x2b2018, 0.42, 0.32);
          addBox(g, 0.215, 0.068, 0.06, visorMat, 0, -0.012, 0.13);
          addBox(g, 0.165, 0.034, 0.022, makeGlowMat(0xffaa22, 2.2), 0, -0.012, 0.162);
          return g;
        },
        chest: () => {
          const g = new THREE.Group();
          const collarMat = makeMat(0xd9a536, 0.56, 0.2);
          const dialTex = getAnalogDialTex();
          const dialMat = dialTex ? makeMat(0xffffff, 0.45, 0.2, { map: dialTex }) : makeMat(0xebe4d2, 0.45, 0.1);
          // Thick rounded mustard blast collar
          addCyl(g, 0.195, 0.225, 0.11, collarMat, 0, 0.22, -0.14, 0, 0, 0, 12);
          // Twin recessed white analog chest dial gauges
          for (const sx of [-0.088, 0.088]) {
            addCyl(g, 0.044, 0.044, 0.025, dialMat, sx, 0.035, 0.012, Math.PI / 2, 0, 0, 12);
          }
          return g;
        },
        leftShoulder: () => {
          const g = new THREE.Group();
          const tex = getHazardStripeTex();
          if (tex) {
            addBox(g, 0.02, 0.055, 0.13, makeMat(0xffffff, 0.55, 0.15, { map: tex }), 0.10, -0.055, 0);
          }
          return g;
        },
        rightShoulder: () => {
          const g = new THREE.Group();
          const tex = getHazardStripeTex();
          if (tex) {
            addBox(g, 0.02, 0.055, 0.13, makeMat(0xffffff, 0.55, 0.15, { map: tex }), -0.10, -0.055, 0);
          }
          return g;
        },
        back: () => {
          const g = new THREE.Group();
          const tankMat = makeMat(0x6b6f4a, 0.48, 0.34);
          const brass = makeMat(0xc49c48, 0.36, 0.58);
          const hazTex = getHazardStripeTex();
          const hazMat = hazTex ? makeMat(0xffffff, 0.55, 0.15, { map: hazTex }) : makeMat(0xd9a536, 0.55, 0.15);
          const dialTex = getAnalogDialTex();
          const dialMat = dialTex ? makeMat(0xffffff, 0.45, 0.18, { map: dialTex }) : makeMat(0xebe4d2, 0.45, 0.1);
          for (const sx of [-0.088, 0.088]) {
            addCyl(g, 0.074, 0.074, 0.35, tankMat, sx, 0.02, -0.095, 0, 0, 0, 12);
            addSphere(g, 0.072, brass, sx, 0.195, -0.095, 1, 0.65, 1, 10);
            addCyl(g, 0.076, 0.076, 0.08, hazMat, sx, 0.01, -0.095, 0, 0, 0, 12);
          }
          // Center manifold + pressure dial
          addBox(g, 0.095, 0.16, 0.09, makeMat(0x4c443c, 0.5, 0.42), 0, 0.05, -0.115);
          const dial = new THREE.Mesh(new THREE.PlaneGeometry(0.072, 0.072), dialMat);
          dial.position.set(0, 0.075, -0.162);
          dial.rotation.y = Math.PI;
          g.add(dial);
          addCyl(g, 0.018, 0.018, 0.14, brass, 0, 0.245, -0.095, 0, 0, Math.PI / 2, 8);
          return g;
        },
        leftForearm: () => addBracer(new THREE.Group(), 0x6a422c, 0x3b261c, 0.22),
        rightForearm: () => addBracer(new THREE.Group(), 0x6a422c, 0x3b261c, 0.22),
        leftShin: () => addShinGreave(0x6a422c, 0x3b261c),
        rightShin: () => addShinGreave(0x6a422c, 0x3b261c),
      },
    },
  },
  {
    id: 'station_director',
    name: 'STATION DIRECTOR',
    roleLabel: 'WARLORD / BOSS',
    tagline: 'Broadcasting termination notices since ’79.',
    cost: 420,
    unlockRule: 'credits',
    swatch: [0xe0d7c2, 0x8f2b2e, 0xcca04a],
    fpArms: { sleeve: 0xe0d7c2, cuff: 0x8f2b2e, glove: 0x4f3828, knuckle: 0xcca04a },
    skinDef: {
      id: 'station_director',
      colors: {
        uniform: 0xe0d7c2,
        armor: 0x8f2b2e,
        helmet: 0xe0d7c2,
        gear: 0x5c4330,
        knee: 0x8f2b2e,
        glove: 0x4f3828,
        boot: 0x523c2b,
        visor: 0x261f1a,
        visorGlow: 0xffc43d,
        accent: 0xcca04a,
      },
      materialProps: {
        armor: { roughness: 0.38, metalness: 0.34 },
        accent: { roughness: 0.3, metalness: 0.65 },
        helmet: { roughness: 0.4, metalness: 0.22 },
      },
      hideParts: ['pack', 'nvgMount', 'visorFrame', 'visorGlow'],
      attachments: {
        head: () => {
          const g = new THREE.Group();
          const crimson = makeMat(0x8f2b2e, 0.4, 0.32);
          const gold = makeMat(0xcca04a, 0.28, 0.68);
          // Helmet center crimson ridge crest + gold trim band
          addBox(g, 0.068, 0.14, 0.24, crimson, 0, 0.105, -0.005);
          addCyl(g, 0.172, 0.176, 0.026, gold, 0, 0.015, -0.008, 0, 0, 0, 14);
          // Twin brass mini radio antennas on sides
          for (const sx of [-0.15, 0.15]) {
            addCyl(g, 0.006, 0.009, 0.28, gold, sx, 0.11, -0.04, 0, 0, 0, 6);
          }
          // Sweeping gold-rimmed aviator visor (unobstructed glow)
          addBox(g, 0.222, 0.076, 0.056, gold, 0, -0.012, 0.132);
          addBox(g, 0.188, 0.048, 0.024, makeGlowMat(0xffc43d, 2.1), 0, -0.012, 0.162);
          return g;
        },
        leftShoulder: () => {
          const g = new THREE.Group();
          const tex = getDirectorChevronTex();
          const mat = tex ? makeMat(0xffffff, 0.4, 0.32, { map: tex }) : makeMat(0x8f2b2e, 0.4, 0.32);
          addBox(g, 0.025, 0.11, 0.17, mat, 0.095, -0.04, 0);
          return g;
        },
        rightShoulder: () => {
          const g = new THREE.Group();
          const tex = getDirectorChevronTex();
          const mat = tex ? makeMat(0xffffff, 0.4, 0.32, { map: tex }) : makeMat(0x8f2b2e, 0.4, 0.32);
          addBox(g, 0.025, 0.11, 0.17, mat, -0.095, -0.04, 0);
          return g;
        },
        pelvis: () => {
          const g = new THREE.Group();
          const cream = makeMat(0xe0d7c2, 0.72, 0.08);
          const crimson = makeMat(0x8f2b2e, 0.45, 0.22);
          // Flared split trench-coat tails (clear of moving thighs)
          addBox(g, 0.36, 0.42, 0.036, cream, 0, -0.24, -0.175, 0.22, 0, 0);
          addBox(g, 0.04, 0.42, 0.042, crimson, 0, -0.24, -0.176, 0.22, 0, 0);
          addBox(g, 0.042, 0.38, 0.26, cream, 0.20, -0.22, -0.02, 0, 0, 0.18);
          addBox(g, 0.042, 0.38, 0.26, cream, -0.20, -0.22, -0.02, 0, 0, -0.18);
          addBox(g, 0.048, 0.38, 0.03, crimson, 0.202, -0.22, 0.105, 0, 0, 0.18);
          addBox(g, 0.048, 0.38, 0.03, crimson, -0.202, -0.22, 0.105, 0, 0, -0.18);
          return g;
        },
        back: () => {
          const g = new THREE.Group();
          const brass = makeMat(0xb89040, 0.36, 0.56);
          const dishMat = makeMat(0xd5c4a1, 0.42, 0.36);
          addBox(g, 0.27, 0.32, 0.12, brass, 0, 0.01, -0.06);
          // Miniature parabolic broadcast dish (left side)
          const dish = addCyl(g, 0.115, 0.035, 0.06, dishMat, 0.075, 0.11, -0.145, -Math.PI * 0.42, 0, -0.18, 14);
          addCyl(dish, 0.008, 0.008, 0.09, brass, 0, 0.055, 0, 0, 0, 0, 6);
          // Glowing amber vacuum-tube lantern cylinder (right side)
          addCyl(g, 0.05, 0.05, 0.16, makeGlowMat(0xffc042, 2.1), -0.08, 0.06, -0.135, 0, 0, 0, 10);
          addCyl(g, 0.056, 0.056, 0.025, brass, -0.08, 0.15, -0.135, 0, 0, 0, 10);
          addCyl(g, 0.056, 0.056, 0.025, brass, -0.08, -0.03, -0.135, 0, 0, 0, 10);
          // Tall brass antenna
          addCyl(g, 0.006, 0.009, 0.48, brass, -0.09, 0.38, -0.06, 0, 0, 0, 6);
          return g;
        },
        leftForearm: () => addBracer(new THREE.Group(), 0x8f2b2e, 0xcca04a, 0.21),
        rightForearm: () => addBracer(new THREE.Group(), 0x8f2b2e, 0xcca04a, 0.21),
        leftShin: () => addShinGreave(0xb58d3e, 0x5c4330),
        rightShin: () => addShinGreave(0xb58d3e, 0x5c4330),
      },
    },
  },
  {
    id: 'desert_cosmonaut',
    name: 'DESERT COSMONAUT',
    roleLabel: 'HERO / SHOP ICON',
    tagline: 'Wrong planet. Still on the clock.',
    cost: 320,
    unlockRule: 'credits',
    swatch: [0xd8632d, 0xdfd8c8, 0xe09a24],
    fpArms: { sleeve: 0xd8632d, cuff: 0xdfd8c8, glove: 0xdfd8c8, knuckle: 0xc29b45 },
    skinDef: {
      id: 'desert_cosmonaut',
      buildScale: 1.04,
      colors: {
        uniform: 0xd8632d,
        armor: 0xdfd8c8,
        helmet: 0xdfd8c8,
        gear: 0x45413b,
        knee: 0xdfd8c8,
        glove: 0xdfd8c8,
        boot: 0xd8632d,
        visor: 0xc29b45,
        visorGlow: 0xe09a24,
        accent: 0xc29b45,
      },
      hideParts: ['helmet', 'nvgMount', 'jawMask', 'plateFront', 'plateBack', 'pack', 'shoulderPads', 'visorFrame', 'visorGlow'],
      attachments: {
        head: () => {
          const g = new THREE.Group();
          const white = makeMat(0xdfd8c8, 0.36, 0.16);
          const brass = makeMat(0xc29b45, 0.28, 0.65);
          const goldVisor = makeMat(0xe6a128, 0.14, 0.85, { emissive: 0x8a4e08, emissiveIntensity: 0.6 });
          // Full bubble-dome helmet shell + brass neck ring + large reflective gold faceplate
          addSphere(g, 0.188, white, 0, -0.005, -0.015, 1.0, 1.02, 1.02, 16);
          addSphere(g, 0.148, goldVisor, 0, -0.008, 0.095, 1.0, 0.92, 0.85, 14);
          addCyl(g, 0.155, 0.175, 0.068, brass, 0, -0.155, 0.0, 0, 0, 0, 14);
          for (const sx of [-0.185, 0.185]) {
            addCyl(g, 0.048, 0.048, 0.036, brass, sx, -0.005, 0, 0, 0, Math.PI / 2, 12);
          }
          return g;
        },
        chest: () => {
          const g = new THREE.Group();
          const white = makeMat(0xdfd8c8, 0.42, 0.14);
          const tex = getCosmoPanelTex();
          const panelMat = tex ? makeMat(0xffffff, 0.4, 0.18, { map: tex }) : white;
          // Off-white shoulder yoke + rounded joint caps + chunky chest control unit
          addBox(g, 0.42, 0.115, 0.26, white, 0, 0.17, -0.12);
          addSphere(g, 0.078, white, -0.225, 0.11, -0.12, 1.0, 0.9, 1.1, 10);
          addSphere(g, 0.078, white, 0.225, 0.11, -0.12, 1.0, 0.9, 1.1, 10);
          addBox(g, 0.22, 0.20, 0.10, white, 0, 0.02, 0.02);
          const face = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.17), panelMat);
          face.position.set(0, 0.02, 0.072);
          g.add(face);
          return g;
        },
        back: () => {
          const g = new THREE.Group();
          const white = makeMat(0xdfd8c8, 0.44, 0.12);
          const brass = makeMat(0xc29b45, 0.3, 0.65);
          addBox(g, 0.29, 0.34, 0.10, white, 0, 0.01, -0.045);
          for (const sx of [-0.072, 0.072]) {
            addCyl(g, 0.056, 0.056, 0.31, brass, sx, 0.01, -0.105, 0, 0, 0, 12);
            addSphere(g, 0.055, brass, sx, 0.165, -0.105, 1, 0.7, 1, 10);
          }
          return g;
        },
      },
    },
  },
  {
    id: 'midnight_signal',
    name: 'MIDNIGHT SIGNAL',
    roleLabel: 'NIGHT RAID UNLOCK',
    tagline: 'If you hear static, stop moving.',
    cost: 280,
    unlockRule: 'midnight',
    swatch: [0x2a2e33, 0x8b929a, 0x3dff7f],
    fpArms: { sleeve: 0x2a2e33, cuff: 0x8b929a, glove: 0x222528, knuckle: 0x3dff7f },
    skinDef: {
      id: 'midnight_signal',
      colors: {
        uniform: 0x2a2e33,
        armor: 0x8b929a,
        helmet: 0x2e3237,
        gear: 0x242629,
        knee: 0x8b929a,
        glove: 0x222528,
        boot: 0x202326,
        visor: 0x1b1e20,
        visorGlow: 0x3dff7f,
        accent: 0x3dff7f,
      },
      materialProps: {
        armor: { roughness: 0.36, metalness: 0.65 },
        knee: { roughness: 0.36, metalness: 0.65 },
        accent: { emissive: 0x3dff7f, emissiveIntensity: 0.9 },
      },
      hideParts: ['pack', 'visorGlow'],
      attachments: {
        head: () => {
          const g = new THREE.Group();
          const body = makeMat(0x282c30, 0.44, 0.55);
          const lens = makeGlowMat(0x3dff7f, 2.3);
          // Protruding twin-tube 1979 phosphor-green NVG rig
          addBox(g, 0.145, 0.042, 0.055, body, 0, 0.042, 0.14);
          for (const sx of [-0.046, 0.046]) {
            addCyl(g, 0.032, 0.036, 0.12, body, sx, -0.005, 0.175, Math.PI / 2, 0, 0, 12);
            addCyl(g, 0.024, 0.024, 0.015, lens, sx, -0.005, 0.232, Math.PI / 2, 0, 0, 12);
          }
          return g;
        },
        chest: () => {
          const g = new THREE.Group();
          const tex = getSilverGrilleTex();
          const mat = tex ? makeMat(0xffffff, 0.35, 0.65, { map: tex }) : makeMat(0x8b929a, 0.36, 0.65);
          addBox(g, 0.21, 0.17, 0.036, mat, 0, 0.03, 0.015);
          return g;
        },
        back: () => {
          const g = new THREE.Group();
          addBox(g, 0.24, 0.29, 0.11, makeMat(0x32363b, 0.48, 0.5), 0, 0.01, -0.055);
          addBox(g, 0.18, 0.075, 0.025, makeMat(0x7c848c, 0.38, 0.62), 0, 0.08, -0.112);
          addBox(g, 0.105, 0.022, 0.014, makeGlowMat(0x3dff7f, 2.2), 0, -0.04, -0.114);
          addCyl(g, 0.006, 0.008, 0.24, makeMat(0x222528, 0.4, 0.7), 0.09, 0.26, -0.05, 0, 0, 0, 6);
          return g;
        },
        leftForearm: () => addBracer(new THREE.Group(), 0x7b838b, 0x2a2e33, 0.20),
        rightForearm: () => addBracer(new THREE.Group(), 0x7b838b, 0x2a2e33, 0.20),
      },
    },
  },
  {
    id: 'sandstorm_hazmat',
    name: 'SANDSTORM HAZMAT',
    roleLabel: 'WAVE 3 / STORM UNLOCK',
    tagline: 'Filter rated for dust, fallout, and bad calls.',
    cost: 300,
    unlockRule: 'sandstorm',
    swatch: [0xd9ae46, 0x383a3d, 0xff7828],
    fpArms: { sleeve: 0xd9ae46, cuff: 0x383a3d, glove: 0x2b2d30, knuckle: 0xd9ae46 },
    skinDef: {
      id: 'sandstorm_hazmat',
      buildScale: 1.05,
      colors: {
        uniform: 0xd9ae46,
        armor: 0x383a3d,
        helmet: 0xd9ae46,
        gear: 0x303235,
        knee: 0x383a3d,
        glove: 0x2b2d30,
        boot: 0xd9ae46,
        visor: 0x2a241e,
        visorGlow: 0xff7828,
        accent: 0x383a3d,
      },
      hideParts: ['nvgMount', 'pack', 'plateFront', 'plateBack', 'visorFrame', 'visorGlow'],
      attachments: {
        head: () => {
          const g = new THREE.Group();
          const dark = makeMat(0x2f3134, 0.62, 0.2);
          const amber = makeMat(0xff7828, 0.16, 0.65, { emissive: 0xd94f12, emissiveIntensity: 0.9 });
          // Curved amber containment faceplate
          addSphere(g, 0.132, amber, 0, -0.005, 0.088, 1.05, 0.72, 0.65, 14);
          // Double-canister heavy respirator snout
          addCyl(g, 0.044, 0.046, 0.075, dark, 0, -0.10, 0.125, Math.PI / 2, 0, 0);
          for (const sx of [-0.056, 0.056]) {
            addCyl(g, 0.036, 0.036, 0.058, dark, sx, -0.10, 0.125, Math.PI / 2, 0, Math.PI * 0.15 * (sx < 0 ? 1 : -1));
          }
          return g;
        },
        chest: () => {
          const g = new THREE.Group();
          const dark = makeMat(0x383a3d, 0.65, 0.18);
          addBox(g, 0.24, 0.15, 0.065, dark, 0, 0.01, 0.01);
          // Ribbed twin air hoses arcing up toward helmet
          for (const sx of [-0.14, 0.14]) {
            addCyl(g, 0.025, 0.025, 0.30, dark, sx, 0.16, -0.06, 0.35, 0, sx * -1.4, 8);
          }
          return g;
        },
        back: () => {
          const g = new THREE.Group();
          const hazTex = getHazardStripeTex();
          const hazMat = hazTex ? makeMat(0xffffff, 0.55, 0.14, { map: hazTex }) : makeMat(0xd9ae46, 0.55, 0.14);
          addBox(g, 0.27, 0.34, 0.14, makeMat(0x3c3e42, 0.62, 0.2), 0, 0.01, -0.07);
          addBox(g, 0.25, 0.048, 0.016, hazMat, 0, -0.12, -0.142);
          addCyl(g, 0.034, 0.034, 0.02, makeMat(0x70757a, 0.4, 0.5), 0.065, 0.08, -0.142, Math.PI / 2, 0, 0, 10);
          return g;
        },
      },
    },
  },
  {
    id: 'gold_master_tape',
    name: 'GOLD MASTER-TAPE',
    roleLabel: 'BOSS TROPHY FLEX',
    tagline: 'Archival grade. Handle with envy.',
    cost: 550,
    unlockRule: 'boss',
    swatch: [0xe3dcc8, 0xcfa352, 0xff2233],
    fpArms: { sleeve: 0xe3dcc8, cuff: 0xcfa352, glove: 0x24221f, knuckle: 0xcfa352 },
    skinDef: {
      id: 'gold_master_tape',
      heightScale: 1.02,
      colors: {
        uniform: 0xe3dcc8,
        armor: 0xcfa352,
        helmet: 0xcfa352,
        gear: 0x24221f,
        knee: 0x2a2723,
        glove: 0x24221f,
        boot: 0xddd4bc,
        visor: 0x1c1816,
        visorGlow: 0xff2233,
        accent: 0x24221f,
      },
      materialProps: {
        armor: { roughness: 0.28, metalness: 0.68 },
        helmet: { roughness: 0.26, metalness: 0.72 },
        visorGlow: { emissive: 0xff2233, emissiveIntensity: 2.3 },
      },
      hideParts: ['pack', 'visorFrame', 'visorGlow'],
      attachments: {
        head: () => {
          const g = new THREE.Group();
          const gold = makeMat(0xcfa352, 0.26, 0.72);
          const frame = makeMat(0x1e1a16, 0.42, 0.4);
          addBox(g, 0.215, 0.068, 0.056, frame, 0, -0.012, 0.13);
          addBox(g, 0.218, 0.024, 0.062, gold, 0, 0.028, 0.132);
          addBox(g, 0.176, 0.036, 0.022, makeGlowMat(0xff2233, 2.5), 0, -0.012, 0.162);
          return g;
        },
        chest: () => {
          const g = new THREE.Group();
          const gold = makeMat(0xdcb15c, 0.26, 0.72);
          addBox(g, 0.28, 0.19, 0.042, gold, 0, 0.04, 0.015);
          return g;
        },
        back: () => {
          const g = new THREE.Group();
          const gold = makeMat(0xcda14f, 0.28, 0.7);
          const tex = getMasterReelTex();
          const faceMat = tex ? makeMat(0xffffff, 0.32, 0.55, { map: tex }) : gold;
          addBox(g, 0.28, 0.33, 0.125, gold, 0, 0.01, -0.068);
          const face = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.29), faceMat);
          face.position.set(0, 0.01, -0.132);
          face.rotation.y = Math.PI;
          g.add(face);
          addCyl(g, 0.008, 0.012, 0.18, gold, 0.11, 0.26, -0.06, 0, 0, 0, 6);
          return g;
        },
        leftForearm: () => addBracer(new THREE.Group(), 0xcfa352, 0x24221f, 0.21),
        rightForearm: () => addBracer(new THREE.Group(), 0xcfa352, 0x24221f, 0.21),
      },
    },
  },
];

export const SKINS_BY_ID = Object.fromEntries(SKIN_CATALOG.map((s) => [s.id, s]));

function wrapWithTeamAccent(baseSkinDef, team) {
  if (!baseSkinDef) return null;
  const isAlpha = team === 'alpha';
  const teamGlow = isAlpha ? 0x38bdf8 : 0xff453a;
  const teamAccent = isAlpha ? 0x38bdf8 : 0xef4444;
  return {
    ...baseSkinDef,
    colors: {
      ...(baseSkinDef.colors || {}),
      visorGlow: teamGlow,
      accent: teamAccent,
    },
    materialProps: {
      ...(baseSkinDef.materialProps || {}),
      visorGlow: { emissive: teamGlow, emissiveIntensity: 2.1 },
      accent: { emissive: teamAccent, emissiveIntensity: 0.65 },
    },
  };
}

function applyBossTintOverride(baseSkinDef, bossTint) {
  if (!baseSkinDef || !bossTint) return baseSkinDef;
  const parseHex = (v) => {
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string') {
      const cleaned = v.trim().replace(/^#/, '');
      const parsed = parseInt(cleaned, 16);
      if (Number.isFinite(parsed)) return parsed;
    }
    return null;
  };
  const visorHex =
    typeof bossTint === 'object' ? parseHex(bossTint.visorGlow ?? bossTint.visor) : parseHex(bossTint);
  const accentHex =
    typeof bossTint === 'object' ? parseHex(bossTint.accent) ?? visorHex : visorHex;
  if (visorHex === null && accentHex === null) return baseSkinDef;
  return {
    ...baseSkinDef,
    colors: {
      ...(baseSkinDef.colors || {}),
      ...(visorHex !== null ? { visorGlow: visorHex } : {}),
      ...(accentHex !== null ? { accent: accentHex } : {}),
    },
    materialProps: {
      ...(baseSkinDef.materialProps || {}),
      ...(visorHex !== null
        ? { visorGlow: { ...(baseSkinDef.materialProps?.visorGlow || {}), emissive: visorHex, emissiveIntensity: 2.2 } }
        : {}),
      ...(accentHex !== null
        ? { accent: { ...(baseSkinDef.materialProps?.accent || {}), emissive: accentHex, emissiveIntensity: 0.7 } }
        : {}),
    },
  };
}

/**
 * Resolves the appropriate 1979 Cassette-Futurism skin for any spawned bot
 * across Survival waves and 4v4 TDM matches (with team-readable TDM visors/accents).
 */
export function resolveBotSkin({
  typeDef,
  team = 'bravo',
  mode = 'survival',
  mapId = 'dustline',
  enemyId = 0,
  tapeBossSkinId = null,
  tapeBossTint = null,
} = {}) {
  const id = typeDef?.id || 'rifleman';

  if (mode === 'tdm') {
    const slot = enemyId % 5;
    let skinId = 'cassette_tech';
    if (id === 'rusher') skinId = 'reel_breacher';
    else if (id === 'flanker') skinId = 'radar_ghost';
    else if (id === 'anchor') skinId = 'bakelite_heavy';
    else if (id === 'sniper' || id === 'marksman') skinId = 'survey_marksman';
    else {
      // Support/rifleman mixes in iconic Cassette-Futurism skins for squad variety
      if (mapId === 'night' && slot === 0) skinId = 'midnight_signal';
      else if (mapId === 'sandstorm' && slot === 0) skinId = 'sandstorm_hazmat';
      else if (slot === 2) skinId = 'desert_cosmonaut';
      else if (slot === 4) skinId = 'gold_master_tape';
      else skinId = 'cassette_tech';
    }
    const entry = SKINS_BY_ID[skinId] || SKINS_BY_ID.cassette_tech;
    return wrapWithTeamAccent(entry.skinDef, team);
  }

  // Survival mode: map enemy role + map atmosphere flavor (+ optional Tape Boss skin/tint)
  let skinId = 'cassette_tech';
  if (typeDef?.isBoss && tapeBossSkinId && SKINS_BY_ID[tapeBossSkinId]) {
    const baseBossSkin = SKINS_BY_ID[tapeBossSkinId].skinDef;
    return applyBossTintOverride(baseBossSkin, tapeBossTint);
  }
  if (id === 'rusher') {
    skinId = mapId === 'night' && enemyId % 3 === 0 ? 'midnight_signal' : 'reel_breacher';
  } else if (id === 'marksman') {
    skinId = 'survey_marksman';
  } else if (id === 'heavy') {
    skinId = mapId === 'sandstorm' && enemyId % 2 === 0 ? 'sandstorm_hazmat' : 'bakelite_heavy';
  } else if (id === 'boss') {
    skinId = 'station_director';
  } else {
    if (mapId === 'night' && enemyId % 3 === 0) skinId = 'midnight_signal';
    else if (mapId === 'sandstorm' && enemyId % 3 === 0) skinId = 'sandstorm_hazmat';
    else if (enemyId % 7 === 0) skinId = 'desert_cosmonaut';
  }
  const resolved = (SKINS_BY_ID[skinId] || SKINS_BY_ID.cassette_tech).skinDef;
  return typeDef?.isBoss ? applyBossTintOverride(resolved, tapeBossTint) : resolved;
}

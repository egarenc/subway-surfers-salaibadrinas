// Textures drawn on a canvas at start-up: no image files to download for the ground, sky, buildings, signs and icons.
import * as THREE from 'three';
import { t } from '../i18n';

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d') as CanvasRenderingContext2D };
}
function tex(c: HTMLCanvasElement, repeat = true) {
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  if (repeat) tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  tx.anisotropy = 4;
  return tx;
}
// deterministic noise so every load looks the same
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** One lane of urban road/path, 2.5 m x 2.5 m: textured asphalt with crisp dashed lane markings. */
export function trackTexture() {
  const S = 256;
  const { c, g } = canvas(S, S);
  g.fillStyle = '#686d74';
  g.fillRect(0, 0, S, S);
  // subtle tyre/footpath wear in the middle of the lane
  const wear = g.createLinearGradient(0, 0, S, 0);
  wear.addColorStop(0, 'rgba(0,0,0,0.08)');
  wear.addColorStop(0.25, 'rgba(255,255,255,0.04)');
  wear.addColorStop(0.5, 'rgba(255,255,255,0.06)');
  wear.addColorStop(0.75, 'rgba(255,255,255,0.04)');
  wear.addColorStop(1, 'rgba(0,0,0,0.08)');
  g.fillStyle = wear;
  g.fillRect(0, 0, S, S);
  // asphalt grain
  for (let i = 0; i < 2400; i++) {
    const v = 82 + rnd() * 52;
    g.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    g.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 2, 2 + rnd() * 2);
  }
  // dashed white lane markers on left/right edges (join across the 3 repeated lanes)
  g.fillStyle = 'rgba(242,240,232,0.82)';
  g.fillRect(0, 28, 6, 118);
  g.fillRect(S - 6, 28, 6, 118);
  return tex(c);
}

/** Neutral dirt/gravel strip beside the road. */
export function shoulderTexture() {
  const S = 128;
  const { c, g } = canvas(S, S);
  g.fillStyle = '#9b9588';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) {
    const v = 120 + rnd() * 55;
    g.fillStyle = `rgb(${v + 4},${v},${v - 8})`;
    g.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 2, 2 + rnd() * 2);
  }
  return tex(c);
}

/** Paving slabs for the sidewalks (kept light so zone tinting works cleanly). */
export function pavingTexture() {
  const S = 256;
  const { c, g } = canvas(S, S);
  g.fillStyle = '#dcd7ce';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) {
    const v = 195 + rnd() * 35;
    g.fillStyle = `rgba(${v},${v - 4},${v - 10},0.45)`;
    g.fillRect(rnd() * S, rnd() * S, 2, 2);
  }
  g.strokeStyle = '#b4ada0';
  g.lineWidth = 4;
  for (let k = 0; k <= 2; k++) {
    g.beginPath(); g.moveTo(0, k * 128); g.lineTo(S, k * 128); g.stroke();
    g.beginPath(); g.moveTo(k * 128, 0); g.lineTo(k * 128, S); g.stroke();
  }
  return tex(c);
}

/** Neutral organic ground texture designed to be tinted smoothly per zone (park, industrial, dry field). */
export function groundTexture() {
  const S = 128;
  const { c, g } = canvas(S, S);
  g.fillStyle = '#d4d4ce';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 650; i++) {
    const v = rnd();
    g.fillStyle = v > 0.5 ? 'rgba(155,155,145,0.45)' : 'rgba(235,235,225,0.4)';
    g.fillRect(rnd() * S, rnd() * S, 3, 3);
  }
  return tex(c);
}

export function skyTexture() {
  const W = 512, H = 256;
  const { c, g } = canvas(W, H);
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#4c9ce2');
  gr.addColorStop(0.38, '#8cc5f2');
  gr.addColorStop(0.56, '#d9e8f4');
  gr.addColorStop(0.68, '#f6e1c6');
  gr.addColorStop(1, '#efd3b0');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  // soft stylized clouds in the upper sky so the background feels bright and alive
  const cloud = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
    g.fillStyle = `rgba(255,255,255,${alpha})`;
    for (const [ox, oy, sr] of [[0, 0, 1], [-0.55, 0.14, 0.72], [0.55, 0.12, 0.78], [-0.25, -0.18, 0.65], [0.28, -0.14, 0.68]]) {
      g.beginPath();
      g.ellipse(cx + ox * rx, cy + oy * ry, rx * 0.55 * sr, ry * 0.62 * sr, 0, 0, Math.PI * 2);
      g.fill();
    }
  };
  cloud(92, 54, 48, 18, 0.45);
  cloud(255, 38, 62, 20, 0.52);
  cloud(422, 62, 54, 18, 0.46);
  cloud(172, 92, 42, 13, 0.32);
  cloud(356, 96, 46, 14, 0.34);
  return tex(c, false);
}
export const HORIZON = new THREE.Color('#f6dcc0');

/** Soft round dot for glows and sparks. */
export function glowTexture() {
  const S = 64;
  const { c, g } = canvas(S, S);
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, 'rgba(255,255,255,0.65)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  return tex(c, false);
}

/** Power-up cards: rounded tiles with school-campaign icons (Força AFA, Pati digne, Altaveu ×2). */
export function powerTexture(kind: 'magnet' | 'shoes' | 'double') {
  const S = 128;
  const { c, g } = canvas(S, S);
  const bg = { magnet: '#ee2e31', shoes: '#1ea84b', double: '#f2a516' }[kind];
  g.fillStyle = 'rgba(255,255,255,0.96)';
  round(g, 4, 4, S - 8, S - 8, 26);
  g.fill();
  g.fillStyle = bg;
  round(g, 12, 12, S - 24, S - 24, 20);
  g.fill();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = '#fff';
  g.fillStyle = '#fff';
  if (kind === 'magnet') {
    // Heart + magnetic wave representing "Força de l'AFA" (families united attracting bricks)
    g.beginPath();
    g.moveTo(64, 92);
    g.bezierCurveTo(30, 70, 30, 42, 48, 42);
    g.bezierCurveTo(56, 42, 61, 48, 64, 54);
    g.bezierCurveTo(67, 48, 72, 42, 80, 42);
    g.bezierCurveTo(98, 42, 98, 70, 64, 92);
    g.closePath();
    g.fill();
    g.lineWidth = 5;
    g.beginPath(); g.arc(64, 64, 40, -Math.PI * 0.8, -Math.PI * 0.2); g.stroke();
  } else if (kind === 'shoes') {
    // Jumping sneaker + upward arrow ("Pati digne")
    g.beginPath();
    g.moveTo(28, 86); g.lineTo(28, 60); g.lineTo(48, 60); g.quadraticCurveTo(58, 74, 96, 78);
    g.quadraticCurveTo(104, 80, 102, 90); g.lineTo(28, 90); g.closePath();
    g.fill();
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(64, 54); g.lineTo(64, 28);
    g.moveTo(50, 40); g.lineTo(64, 26); g.lineTo(78, 40);
    g.stroke();
  } else {
    // Megaphone + ×2 ("Altaveu ×2")
    g.beginPath();
    g.moveTo(28, 56); g.lineTo(62, 40); g.lineTo(62, 78); g.lineTo(28, 64); g.closePath();
    g.fill();
    g.fillRect(34, 64, 10, 20);
    g.font = '900 34px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('×2', 88, 60);
  }
  return tex(c, false);
}

function round(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Yellow and black hazard stripes for the ramps. */
export function rampTexture() {
  const S = 128;
  const { c, g } = canvas(S, S);
  g.fillStyle = '#f2c230';
  g.fillRect(0, 0, S, S);
  g.fillStyle = '#2a2a2a';
  for (let k = -2; k < 4; k++) {
    g.beginPath();
    g.moveTo(k * 48, S); g.lineTo(k * 48 + 24, S); g.lineTo(k * 48 + 24 + S, 0); g.lineTo(k * 48 + S, 0);
    g.closePath();
    g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,0.12)';
  for (let y = 0; y < S; y += 16) g.fillRect(0, y, S, 3);
  return tex(c);
}

// ------------------------------------------------------------------ Zone scenery textures

/** Prefabricated school barrack (mòdul prefabricat d'obra) with windows, metal frame and children's drawings. */
export function barrackTexture(twoStory = false) {
  const W = 512, H = twoStory ? 256 : 128;
  const { c, g } = canvas(W, H);
  // prefab white/cream sandwich panels
  g.fillStyle = '#e7eaee';
  g.fillRect(0, 0, W, H);
  // subtle vertical panel seams
  g.fillStyle = 'rgba(90,105,120,0.16)';
  for (let x = 0; x < W; x += 24) g.fillRect(x, 0, 2, H);

  const floors = twoStory ? 2 : 1;
  const fh = H / floors;
  const drawCols = ['#f25c54', '#f7b801', '#38b000', '#3a86ff', '#ff7b00'];

  for (let f = 0; f < floors; f++) {
    const y0 = f * fh;
    // structural steel frame top & bottom of each module
    g.fillStyle = '#3d6385';
    g.fillRect(0, y0, W, 13);
    g.fillStyle = '#5c6b78';
    g.fillRect(0, y0 + fh - 10, W, 10);
    // corner & middle module uprights
    g.fillStyle = '#687684';
    for (const px of [0, W / 2 - 4, W - 8]) g.fillRect(px, y0, 8, fh);

    // classroom windows
    for (let i = 0; i < 4; i++) {
      const wx = 26 + i * 120;
      const wy = y0 + 28;
      const ww = 76, wh = 54;
      // grey aluminium frame
      g.fillStyle = '#737f8c';
      g.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
      // sky-tinted glass
      const gr = g.createLinearGradient(wx, wy, wx, wy + wh);
      gr.addColorStop(0, '#8fb8d6');
      gr.addColorStop(1, '#c8dfee');
      g.fillStyle = gr;
      g.fillRect(wx, wy, ww, wh);
      // rolled-up shutter box at top
      g.fillStyle = '#b9c2cc';
      g.fillRect(wx, wy, ww, 11);
      // vertical mullion
      g.fillStyle = '#737f8c';
      g.fillRect(wx + ww / 2 - 2, wy, 4, wh);
      // small colourful kids' artwork taped inside the classroom windows
      g.fillStyle = drawCols[(i + f * 2) % drawCols.length];
      g.fillRect(wx + 8, wy + wh - 18, 14, 14);
      g.fillStyle = drawCols[(i + f * 2 + 1) % drawCols.length];
      g.fillRect(wx + ww - 22, wy + wh - 16, 13, 12);
      // AC unit next to alternating windows (typical of temporary school modules)
      if (i % 2 === 1) {
        g.fillStyle = '#cfd5dc';
        g.fillRect(wx + ww + 8, wy + 16, 22, 18);
        g.fillStyle = '#4f5a65';
        g.beginPath();
        g.arc(wx + ww + 16, wy + 25, 6, 0, Math.PI * 2);
        g.fill();
      }
    }
    // simple metal door on ground floor
    if (f === floors - 1) {
      g.fillStyle = '#5c6b78';
      g.fillRect(W / 2 - 20, y0 + 24, 34, fh - 34);
      g.fillStyle = '#9cb8cc';
      g.fillRect(W / 2 - 14, y0 + 32, 22, 24);
    }
  }
  return tex(c, false);
}

/** Narrow industrial street facade: 0 = aged factory brick, 1 = concrete & corrugated metal warehouse. */
export function industrialTexture(variant: 0 | 1) {
  const W = 512, H = 256;
  const { c, g } = canvas(W, H);
  if (variant === 0) {
    // aged red/brown industrial brick (nod to historic textile factories)
    g.fillStyle = '#9c5a46';
    g.fillRect(0, 0, W, H);
    // mortar lines & brick colour variation
    for (let row = 0; row < H; row += 12) {
      const off = ((row / 12) % 2) * 14;
      for (let col = -14; col < W; col += 28) {
        const shade = (rnd() - 0.5) * 24;
        g.fillStyle = `rgb(${156 + shade},${90 + shade * 0.7},${70 + shade * 0.6})`;
        g.fillRect(col + off + 1, row + 1, 26, 10);
      }
    }
    // concrete base plinth
    g.fillStyle = '#75777a';
    g.fillRect(0, H - 36, W, 36);
    // high grid factory windows
    for (let i = 0; i < 4; i++) {
      const wx = 26 + i * 122, wy = 34, ww = 88, wh = 82;
      g.fillStyle = '#333940';
      g.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
      g.fillStyle = '#5f7382';
      g.fillRect(wx, wy, ww, wh);
      g.fillStyle = '#2d333a';
      for (let k = 1; k < 4; k++) g.fillRect(wx + (ww / 4) * k - 1, wy, 2, wh);
      for (let k = 1; k < 3; k++) g.fillRect(wx, wy + (wh / 3) * k - 1, ww, 2);
    }
    // rolling steel shutter door
    g.fillStyle = '#606870';
    g.fillRect(198, H - 108, 116, 108);
    g.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = H - 104; y < H; y += 8) g.fillRect(198, y, 116, 2);
  } else {
    // grey precast concrete & corrugated steel warehouse
    g.fillStyle = '#9a9fa6';
    g.fillRect(0, 0, W, H);
    // corrugated upper cladding
    g.fillStyle = '#5c6977';
    g.fillRect(0, 0, W, 94);
    for (let x = 0; x < W; x += 8) {
      g.fillStyle = x % 16 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.16)';
      g.fillRect(x, 0, 4, 94);
    }
    // precast panel joints
    g.fillStyle = 'rgba(40,45,50,0.24)';
    for (let x = 0; x < W; x += 64) g.fillRect(x, 94, 3, H - 94);
    // hazard stripe band
    g.fillStyle = '#d4a11e';
    g.fillRect(0, 94, W, 8);
    // clerestory windows
    for (let i = 0; i < 4; i++) {
      g.fillStyle = '#3a4652';
      g.fillRect(24 + i * 124, 114, 92, 30);
      g.fillStyle = '#738899';
      g.fillRect(28 + i * 124, 118, 84, 22);
    }
    // large loading bay roller door
    g.fillStyle = '#4e565e';
    g.fillRect(46, H - 96, 130, 96);
    g.fillStyle = 'rgba(255,255,255,0.1)';
    for (let y = H - 92; y < H; y += 10) g.fillRect(46, y, 130, 2);
    // service door
    g.fillStyle = '#536270';
    g.fillRect(360, H - 72, 42, 72);
  }
  return tex(c, false);
}

/** Single-family neighbourhood townhouse facade (1-2 floors, warm Mediterranean plaster, shutters & balcony). */
export function houseTexture(variant: 0 | 1 | 2) {
  const W = 256, H = 256;
  const { c, g } = canvas(W, H);
  const palettes = [
    { wall: '#efe2cc', trim: '#d2c2a8', plinth: '#8f8a82', shutter: '#467355', door: '#6b4730' },
    { wall: '#e5bca0', trim: '#cfa082', plinth: '#7d7873', shutter: '#f2efe9', door: '#5a4338' },
    { wall: '#ecebe6', trim: '#cfd4d9', plinth: '#8b7566', shutter: '#4f6d8a', door: '#455463' },
  ];
  const pal = palettes[variant];
  g.fillStyle = pal.wall;
  g.fillRect(0, 0, W, H);
  // subtle plaster texture
  for (let i = 0; i < 700; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.05)';
    g.fillRect(rnd() * W, rnd() * H, 3, 3);
  }
  // stone base plinth & floor divider
  g.fillStyle = pal.plinth;
  g.fillRect(0, H - 30, W, 30);
  g.fillStyle = pal.trim;
  g.fillRect(0, H / 2 - 4, W, 8);
  g.fillRect(0, 0, W, 10);

  // upper floor windows + shutters + iron balcony railing
  for (const wx of [44, 152]) {
    g.fillStyle = pal.shutter;
    g.fillRect(wx - 14, 34, 12, 66);
    g.fillRect(wx + 58, 34, 12, 66);
    g.fillStyle = '#5b6a78';
    g.fillRect(wx - 2, 32, 60, 70);
    g.fillStyle = '#8eb3cc';
    g.fillRect(wx + 2, 36, 52, 62);
    // balcony railing
    g.fillStyle = '#2d3238';
    g.fillRect(wx - 8, 88, 72, 4);
    g.fillRect(wx - 8, 106, 72, 4);
    for (let bx = wx - 6; bx <= wx + 62; bx += 9) g.fillRect(bx, 88, 2, 18);
  }
  // ground floor entrance door & window / garage
  g.fillStyle = pal.door;
  g.fillRect(36, H - 96, 54, 96);
  g.fillStyle = '#d4b46a';
  g.fillRect(78, H - 52, 5, 10);
  // ground floor window or garage gate
  if (variant === 1) {
    g.fillStyle = '#c8c4bc';
    g.fillRect(118, H - 94, 104, 94);
    g.fillStyle = 'rgba(0,0,0,0.15)';
    for (let y = H - 88; y < H; y += 11) g.fillRect(118, y, 104, 2);
  } else {
    g.fillStyle = pal.shutter;
    g.fillRect(136, H - 92, 12, 52);
    g.fillRect(212, H - 92, 12, 52);
    g.fillStyle = '#5b6a78';
    g.fillRect(148, H - 94, 64, 56);
    g.fillStyle = '#8eb3cc';
    g.fillRect(152, H - 90, 56, 48);
  }
  return tex(c, false);
}

/** Clay roof tiles for single-family houses. */
export function roofTileTexture() {
  const S = 128;
  const { c, g } = canvas(S, S);
  g.fillStyle = '#b45a3c';
  g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 16) {
    for (let x = 0; x < S; x += 16) {
      g.fillStyle = rnd() > 0.5 ? '#c46646' : '#9f4b30';
      g.fillRect(x + 1, y + 1, 14, 13);
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillRect(x, y + 14, 16, 2);
    }
  }
  return tex(c);
}

/** Corrugated galvanized metal temporary construction fence around the empty school plot. */
export function metalFenceTexture() {
  const W = 256, H = 256;
  const { c, g } = canvas(W, H);
  g.fillStyle = '#bac3cc';
  g.fillRect(0, 0, W, H);
  // vertical corrugation ribs
  for (let x = 0; x < W; x += 12) {
    const gr = g.createLinearGradient(x, 0, x + 12, 0);
    gr.addColorStop(0, '#9ba6b2');
    gr.addColorStop(0.35, '#dce3ea');
    gr.addColorStop(0.7, '#adb8c4');
    gr.addColorStop(1, '#84909c');
    g.fillStyle = gr;
    g.fillRect(x, 0, 12, H);
  }
  // horizontal structural rails behind/across the sheet
  g.fillStyle = 'rgba(70,80,92,0.35)';
  g.fillRect(0, 22, W, 10);
  g.fillRect(0, H - 46, W, 10);
  // dusty splash near the ground
  const dust = g.createLinearGradient(0, H - 48, 0, H);
  dust.addColorStop(0, 'rgba(150,128,94,0)');
  dust.addColorStop(1, 'rgba(150,128,94,0.48)');
  g.fillStyle = dust;
  g.fillRect(0, H - 48, W, 48);
  // concrete base strip at the bottom
  g.fillStyle = '#8b8a85';
  g.fillRect(0, H - 16, W, 16);
  // subtle warning tape stripe near top
  g.fillStyle = 'rgba(232,165,24,0.75)';
  g.fillRect(0, 12, W, 6);
  return tex(c);
}

/** Bark texture for tree trunks. */
export function barkTexture() {
  const S = 128;
  const { c, g } = canvas(S, S);
  g.fillStyle = '#6c4d35';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 140; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(48,32,20,0.45)' : 'rgba(128,96,68,0.35)';
    g.fillRect(rnd() * S, rnd() * S, 3 + rnd() * 5, 16 + rnd() * 34);
  }
  return tex(c);
}

/** Light leaf texture so tree canopies & low scrub can be tinted cleanly via instance colours. */
export function foliageTexture() {
  const S = 128;
  const { c, g } = canvas(S, S);
  g.fillStyle = '#dce6d5';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 420; i++) {
    g.fillStyle = rnd() > 0.45 ? 'rgba(255,255,255,0.38)' : 'rgba(110,130,100,0.35)';
    g.beginPath();
    g.arc(rnd() * S, rnd() * S, 3 + rnd() * 6, 0, Math.PI * 2);
    g.fill();
  }
  return tex(c);
}

/** School / campaign sign textures that redraw automatically whenever the language toggles. */
export type SignKind = 'barracones' | 'parcela';

export function drawSign(c: HTMLCanvasElement, kind: SignKind) {
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const W = c.width, H = c.height;
  g.clearRect(0, 0, W, H);

  if (kind === 'barracones') {
    // school banner on temporary barracks with AFA colour stripe
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#183266';
    g.lineWidth = 12;
    g.strokeRect(6, 6, W - 12, H - 12);
    // AFA 4-colour accent bar across the top
    const cols = ['#c8d92d', '#ee2e31', '#00a8e8', '#f5dc00'];
    const sw = (W - 24) / 4;
    for (let i = 0; i < 4; i++) {
      g.fillStyle = cols[i];
      g.fillRect(12 + i * sw, 12, sw + 1, 14);
    }
    // header bar
    g.fillStyle = '#183266';
    g.fillRect(12, 26, W - 24, 64);
    g.fillStyle = '#ffffff';
    g.font = '900 36px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(t('signSchoolTitle'), W / 2, 59, W - 56);
    // middle subtitle
    g.fillStyle = '#1d2433';
    g.font = '800 30px system-ui, sans-serif';
    g.fillText(t('signBarraconesSub'), W / 2, 128, W - 56);
    // bottom campaign ribbon
    g.fillStyle = '#ee2e31';
    g.fillRect(24, 168, W - 48, 62);
    g.fillStyle = '#fff9db';
    g.font = '900 28px system-ui, sans-serif';
    g.fillText(t('signBarraconesClaim'), W / 2, 200, W - 72);
  } else {
    // construction plot sign on corrugated metal perimeter fence
    g.fillStyle = '#fffdf7';
    g.fillRect(0, 0, W, H);
    // yellow/black hazard frame
    g.fillStyle = '#f2b705';
    g.fillRect(0, 0, W, 22);
    g.fillRect(0, H - 22, W, 22);
    g.fillStyle = '#222222';
    for (let x = -20; x < W + 20; x += 40) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 20, 0); g.lineTo(x + 8, 22); g.lineTo(x - 12, 22); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(x, H - 22); g.lineTo(x + 20, H - 22); g.lineTo(x + 8, H); g.lineTo(x - 12, H); g.closePath(); g.fill();
    }
    // dashed silhouette of the missing school building on the left
    g.save();
    g.strokeStyle = '#1e5aa8';
    g.lineWidth = 4;
    g.setLineDash([7, 5]);
    g.strokeRect(32, 68, 84, 72);
    g.beginPath(); g.moveTo(24, 68); g.lineTo(74, 38); g.lineTo(124, 68); g.stroke();
    g.restore();
    // question mark inside missing building
    g.fillStyle = '#e63946';
    g.font = '900 44px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('?', 74, 108);
    // text on right
    g.fillStyle = '#1d2433';
    g.font = '900 28px system-ui, sans-serif';
    g.fillText(t('signParcelaTitle'), 313, 84, 340);
    g.fillStyle = '#e63946';
    g.fillRect(142, 122, 342, 60);
    g.fillStyle = '#ffffff';
    g.font = '900 22px system-ui, sans-serif';
    g.fillText(t('signParcelaClaim'), 313, 154, 326);
  }
}

export function signTexture(kind: SignKind) {
  const { c } = canvas(512, 256);
  drawSign(c, kind);
  const tx = tex(c, false);
  return { texture: tx, canvas: c };
}

/** Subtle greyish-brown fur texture for the schoolyard rat obstacle. */
export function ratFurTexture() {
  const S = 128;
  const { c, g } = canvas(S, S);
  g.fillStyle = '#756c66';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 420; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(90,82,76,0.45)' : 'rgba(148,139,130,0.4)';
    g.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 4, 4 + rnd() * 8);
  }
  return tex(c);
}

/** School canteen dinner plate top texture: white ceramic rim, pale blue band, sparse sauce mark & breadcrumbs. */
export function plateTopTexture() {
  const S = 256;
  const { c, g } = canvas(S, S);
  const cx = S / 2, cy = S / 2;
  g.fillStyle = '#f4f6f8';
  g.fillRect(0, 0, S, S);
  // ceramic inner depression shading
  const gr = g.createRadialGradient(cx - 10, cy - 10, 12, cx, cy, S * 0.48);
  gr.addColorStop(0, '#ffffff');
  gr.addColorStop(0.68, '#eef1f5');
  gr.addColorStop(0.76, '#cfd6df');
  gr.addColorStop(0.84, '#f8f9fb');
  gr.addColorStop(1, '#dde3ea');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(cx, cy, S * 0.49, 0, Math.PI * 2);
  g.fill();
  // classic school canteen blue ring near outer rim
  g.strokeStyle = '#6c97c2';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(cx, cy, S * 0.43, 0, Math.PI * 2);
  g.stroke();
  // sad tiny smudge of leftover tomato/sauce showing meagre food
  g.fillStyle = 'rgba(205, 92, 58, 0.35)';
  g.beginPath();
  g.ellipse(cx - 26, cy + 16, 26, 15, 0.3, 0, Math.PI * 2);
  g.fill();
  // scattered bread crumbs across the nearly empty plate
  for (let i = 0; i < 46; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * S * 0.32;
    const bx = cx + Math.cos(a) * r;
    const by = cy + Math.sin(a) * r;
    g.fillStyle = rnd() > 0.4 ? '#d9a45b' : '#f0d8a8';
    g.beginPath();
    g.ellipse(bx, by, 2 + rnd() * 3.5, 1.5 + rnd() * 2.5, rnd() * 3, 0, Math.PI * 2);
    g.fill();
  }
  return tex(c, false);
}

/** Comic-style speech bubble for the politician obstacle: "BLA BLA falses promeses..." */
export function drawPoliticianBubble(c: HTMLCanvasElement) {
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const W = c.width, H = c.height;
  g.clearRect(0, 0, W, H);

  // Comic speech bubble silhouette with tail pointing bottom-left toward the politician's mouth
  g.save();
  g.beginPath();
  const x = 22, y = 14, w = W - 44, h = H - 72, r = 36;
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  // tail notch on bottom-left
  g.lineTo(148, y + h);
  g.lineTo(76, H - 10);
  g.lineTo(94, y + h);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();

  g.fillStyle = '#fffdf2';
  g.fill();
  g.lineWidth = 10;
  g.strokeStyle = '#181a1f';
  g.lineJoin = 'round';
  g.stroke();
  g.restore();

  // Comic text inside the bubble
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#d92632';
  g.font = '900 66px system-ui, sans-serif';
  g.fillText(t('politicianLine1'), W / 2, 74, w - 36);

  g.fillStyle = '#181c26';
  g.font = '900 40px system-ui, sans-serif';
  g.fillText(t('politicianLine2'), W / 2, 146, w - 36);
}

export function politicianBubbleTexture() {
  const { c } = canvas(512, 256);
  drawPoliticianBubble(c);
  const tx = tex(c, false);
  return { texture: tx, canvas: c };
}

/** Construction barrier sign: "EN VENDA, ESPECULACIÓ IMMOBILIÀRIA" / "EN VENTA, ESPECULACIÓN INMOBILIARIA" */
export function drawSpecSign(c: HTMLCanvasElement) {
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const W = c.width, H = c.height;
  g.clearRect(0, 0, W, H);

  // White/warm sign background
  g.fillStyle = '#fffef8';
  g.fillRect(0, 0, W, H);

  // Yellow & black construction hazard border (top & bottom)
  g.fillStyle = '#f2b705';
  g.fillRect(0, 0, W, 24);
  g.fillRect(0, H - 24, W, 24);
  g.fillStyle = '#1f2124';
  for (let x = -24; x < W + 24; x += 44) {
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 22, 0); g.lineTo(x + 10, 24); g.lineTo(x - 12, 24); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(x, H - 24); g.lineTo(x + 22, H - 24); g.lineTo(x + 10, H); g.lineTo(x - 12, H); g.closePath(); g.fill();
  }
  // Left & right hazard trim
  g.fillStyle = '#1f2124';
  g.fillRect(0, 24, 10, H - 48);
  g.fillRect(W - 10, 24, 10, H - 48);

  // Bright red real-estate banner "EN VENDA" / "EN VENTA"
  g.fillStyle = '#d92632';
  g.fillRect(18, 34, W - 36, 90);
  g.fillStyle = '#ffffff';
  g.font = '900 62px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(t('specSignLine1') + ' €', W / 2, 81, W - 64);

  // Bold bottom protest slogan "ESPECULACIÓ IMMOBILIÀRIA" / "ESPECULACIÓN INMOBILIARIA"
  g.fillStyle = '#181c26';
  g.font = '900 34px system-ui, sans-serif';
  g.fillText(t('specSignLine2'), W / 2, 178, W - 44);
}

export function specSignTexture() {
  const { c } = canvas(512, 256);
  drawSpecSign(c);
  const tx = tex(c, false);
  return { texture: tx, canvas: c };
}

/** Tailored dark navy pinstripe suit texture wrapped around the politician's LatheGeometry torso (front at U = 0.5). */
export function politicianSuitTexture() {
  const W = 512, H = 256;
  const { c, g } = canvas(W, H);
  // Dark tailored navy-charcoal wool suit
  g.fillStyle = '#202838';
  g.fillRect(0, 0, W, H);
  // Subtle executive pinstripes
  g.fillStyle = 'rgba(255,255,255,0.065)';
  for (let x = 0; x < W; x += 10) g.fillRect(x, 0, 2, H);
  // Subtle fabric shading toward waist and back
  const sideShade = g.createLinearGradient(0, 0, W, 0);
  sideShade.addColorStop(0, 'rgba(0,0,0,0.18)');
  sideShade.addColorStop(0.5, 'rgba(255,255,255,0.06)');
  sideShade.addColorStop(1, 'rgba(0,0,0,0.18)');
  g.fillStyle = sideShade;
  g.fillRect(0, 0, W, H);

  const cx = W / 2;
  // Crisp white shirt V-opening at front chest (top of canvas = top of torso, V=0..1)
  g.fillStyle = '#f5f7fb';
  g.beginPath();
  g.moveTo(cx - 46, 0);
  g.lineTo(cx + 46, 0);
  g.lineTo(cx, 134);
  g.closePath();
  g.fill();

  // Shirt collar shadow
  g.strokeStyle = '#d4dce6';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(cx - 34, 6); g.lineTo(cx - 10, 24);
  g.moveTo(cx + 34, 6); g.lineTo(cx + 10, 24);
  g.stroke();

  // Red silk tie with Windsor knot & diagonal sheen stripes
  g.fillStyle = '#c81e2b';
  g.beginPath();
  g.moveTo(cx - 12, 12); g.lineTo(cx + 12, 12); g.lineTo(cx + 8, 34); g.lineTo(cx - 8, 34); g.closePath();
  g.fill();
  g.fillStyle = '#df2938';
  g.beginPath();
  g.moveTo(cx - 8, 34); g.lineTo(cx + 8, 34); g.lineTo(cx + 14, 118); g.lineTo(cx, 132); g.lineTo(cx - 14, 118); g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(255,220,220,0.32)';
  g.lineWidth = 2;
  for (let y = 42; y < 120; y += 14) {
    g.beginPath(); g.moveTo(cx - 10, y); g.lineTo(cx + 10, y - 8); g.stroke();
  }

  // Tailored suit lapels flanking the white shirt
  g.fillStyle = '#181f2d';
  g.beginPath();
  g.moveTo(cx - 46, 0); g.lineTo(cx - 72, 46); g.lineTo(cx - 56, 60); g.lineTo(cx - 64, 72); g.lineTo(cx, 140); g.lineTo(cx, 132); g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(cx + 46, 0); g.lineTo(cx + 72, 46); g.lineTo(cx + 56, 60); g.lineTo(cx + 64, 72); g.lineTo(cx, 140); g.lineTo(cx, 132); g.closePath();
  g.fill();

  // Center jacket seam & two suit buttons
  g.strokeStyle = 'rgba(0,0,0,0.4)';
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(cx, 138); g.lineTo(cx, H); g.stroke();
  g.fillStyle = '#11151d';
  for (const by of [158, 198]) {
    g.beginPath(); g.arc(cx - 9, by, 5.5, 0, Math.PI * 2); g.fill();
  }

  // Pocket square on the left breast pocket (right side from viewer)
  g.fillStyle = '#d92632';
  g.beginPath();
  g.moveTo(cx + 46, 84); g.lineTo(cx + 60, 68); g.lineTo(cx + 74, 84); g.closePath();
  g.fill();
  g.fillStyle = '#141923';
  g.fillRect(cx + 42, 84, 38, 6);

  // Subtle jacket hem & belt line near bottom
  g.fillStyle = 'rgba(0,0,0,0.22)';
  g.fillRect(0, H - 16, W, 16);

  return tex(c, false);
}

/** Expressive anthropomorphic face texture for the politician's LatheGeometry head (front centered at U = 0.5). */
export function politicianFaceTexture() {
  const W = 512, H = 256;
  const { c, g } = canvas(W, H);
  // Warm realistic skin tone with soft shading
  g.fillStyle = '#ecc09a';
  g.fillRect(0, 0, W, H);
  const blush = g.createRadialGradient(W / 2, H * 0.56, 18, W / 2, H * 0.56, 150);
  blush.addColorStop(0, 'rgba(255,220,192,0.35)');
  blush.addColorStop(1, 'rgba(175,115,82,0.16)');
  g.fillStyle = blush;
  g.fillRect(0, 0, W, H);

  // Back & top hairline base (black hair with silver-grey flecks around sides/back)
  g.fillStyle = '#1c1f26';
  g.fillRect(0, 0, W, 62);
  g.fillRect(0, 56, 138, 146);
  g.fillRect(W - 138, 56, 138, 146);
  // Soft silver-grey temples at sides of face
  g.fillStyle = '#aeb6c2';
  g.fillRect(122, 74, 24, 62);
  g.fillRect(W - 146, 74, 24, 62);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(195,204,216,0.55)' : 'rgba(20,22,28,0.45)';
    const sx = rnd() > 0.5 ? rnd() * 144 : W - rnd() * 144;
    g.fillRect(sx, 24 + rnd() * 140, 3 + rnd() * 6, 8 + rnd() * 16);
  }

  const cx = W / 2;
  // Slightly arched salt-and-pepper eyebrows
  for (const side of [-1, 1]) {
    g.strokeStyle = '#3c414b';
    g.lineWidth = 8;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx + side * 14, 96);
    g.quadraticCurveTo(cx + side * 34, 86, cx + side * 52, 95);
    g.stroke();
    // grey highlight strand in brow
    g.strokeStyle = '#b4bcc7';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(cx + side * 18, 95);
    g.quadraticCurveTo(cx + side * 34, 88, cx + side * 46, 94);
    g.stroke();

    // Expressive eyes
    const ex = cx + side * 34, ey = 118;
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(ex, ey, 16, 10, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3b2c22';
    g.beginPath(); g.arc(ex, ey, 7.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#111114';
    g.beginPath(); g.arc(ex, ey, 4.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(ex - 2.5, ey - 2.5, 2.2, 0, Math.PI * 2); g.fill();
    // upper eyelid line
    g.strokeStyle = '#2d2420';
    g.lineWidth = 3;
    g.beginPath(); g.arc(ex, ey + 2, 16, Math.PI * 1.12, Math.PI * 1.88); g.stroke();
  }

  // Subtle cheek/smile laugh lines
  g.strokeStyle = 'rgba(150,96,68,0.45)';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(cx - 32, 152); g.quadraticCurveTo(cx - 40, 174, cx - 28, 192);
  g.moveTo(cx + 32, 152); g.quadraticCurveTo(cx + 40, 174, cx + 28, 192);
  g.stroke();

  // Confident talking/smiling mouth with white teeth
  g.fillStyle = '#7e2632';
  g.beginPath();
  g.moveTo(cx - 24, 178);
  g.quadraticCurveTo(cx, 172, cx + 24, 178);
  g.quadraticCurveTo(cx + 18, 200, cx, 200);
  g.quadraticCurveTo(cx - 18, 200, cx - 24, 178);
  g.closePath();
  g.fill();
  g.fillStyle = '#ffffff';
  g.fillRect(cx - 18, 177, 36, 9);
  g.strokeStyle = '#b4655c';
  g.lineWidth = 3;
  g.stroke();

  return tex(c, false);
}

/** Warm glowing terracotta-gold building brick texture replacing generic coins. */
export function brickTexture() {
  const S = 128;
  const { c, g } = canvas(S, S);
  const gr = g.createLinearGradient(0, 0, 0, S);
  gr.addColorStop(0, '#f38c47');
  gr.addColorStop(0.5, '#d95b2b');
  gr.addColorStop(1, '#a93b1a');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 240; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,220,160,0.22)' : 'rgba(90,25,10,0.18)';
    g.fillRect(rnd() * S, rnd() * S, 3, 2);
  }
  g.strokeStyle = 'rgba(255,224,150,0.65)';
  g.lineWidth = 6;
  g.strokeRect(5, 5, S - 10, S - 10);
  g.fillStyle = 'rgba(110,32,12,0.45)';
  for (const x of [34, 64, 94]) {
    g.beginPath(); g.arc(x, 64, 10, 0, Math.PI * 2); g.fill();
  }
  return tex(c, false);
}

/** Bilingual side textures for the 3 themed vehicles replacing subway trains:
 *  'truck' = halted construction truck, 'container' = temporary barrack module, 'bus' = school bus. */
export type VehicleKind = 'truck' | 'container' | 'bus';

export function drawVehicleSide(c: HTMLCanvasElement, kind: VehicleKind) {
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const W = c.width, H = c.height;
  g.clearRect(0, 0, W, H);
  g.textAlign = 'center';
  g.textBaseline = 'middle';

  if (kind === 'truck') {
    g.fillStyle = '#f3f5f8';
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(40,55,75,0.08)';
    for (let x = 0; x < W; x += 28) g.fillRect(x, 0, 3, H);
    g.fillStyle = '#f2b705';
    g.fillRect(0, H - 36, W, 36);
    g.fillStyle = '#1f2124';
    for (let x = -36; x < W + 36; x += 52) {
      g.beginPath(); g.moveTo(x, H - 36); g.lineTo(x + 26, H - 36); g.lineTo(x + 8, H); g.lineTo(x - 18, H); g.closePath(); g.fill();
    }
    g.fillStyle = '#e58e1a';
    g.fillRect(0, 0, W, 20);
    g.fillStyle = '#d92632';
    g.fillRect(28, 38, W - 56, 76);
    g.fillStyle = '#ffffff';
    g.font = '900 48px system-ui, sans-serif';
    g.fillText(t('truckLine1'), W / 2, 78, W - 80);
    g.fillStyle = '#181e2c';
    g.font = '900 38px system-ui, sans-serif';
    g.fillText(t('truckLine2'), W / 2, 166, W - 80);
  } else if (kind === 'container') {
    g.fillStyle = '#e5e9ee';
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(60,75,90,0.14)';
    for (let x = 0; x < W; x += 22) g.fillRect(x, 0, 2, H);
    g.fillStyle = '#3b6387';
    g.fillRect(0, 0, W, 24);
    g.fillRect(0, H - 24, W, 24);
    for (const wx of [26, W - 114]) {
      g.fillStyle = '#6c7a88';
      g.fillRect(wx - 4, 42, 92, 64);
      g.fillStyle = '#9ac0db';
      g.fillRect(wx, 46, 84, 56);
    }
    g.fillStyle = '#183266';
    g.fillRect(132, 38, W - 264, 62);
    g.fillStyle = '#fff';
    g.font = '900 24px system-ui, sans-serif';
    g.fillText(t('containerLine1'), W / 2, 70, W - 284);
    g.fillStyle = '#ee2e31';
    g.fillRect(132, 118, W - 264, 58);
    g.fillStyle = '#fff9db';
    g.font = '900 28px system-ui, sans-serif';
    g.fillText(t('containerLine2'), W / 2, 148, W - 284);
  } else {
    g.fillStyle = '#f5be22';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#243448';
    g.fillRect(0, 26, W, 84);
    for (let i = 0; i < 6; i++) {
      const wx = 16 + i * 82;
      const gr = g.createLinearGradient(wx, 34, wx, 102);
      gr.addColorStop(0, '#5a8ab0');
      gr.addColorStop(1, '#2f4e6b');
      g.fillStyle = gr;
      g.fillRect(wx, 34, 68, 68);
    }
    g.fillStyle = '#183266';
    g.fillRect(0, 126, W, 52);
    g.fillStyle = '#ffffff';
    g.font = '900 32px system-ui, sans-serif';
    g.fillText(t('busLine1'), W / 2, 152, W - 40);
    g.fillStyle = '#1ea84b';
    g.fillRect(0, 186, W, 30);
    g.fillStyle = '#ffffff';
    g.font = '800 20px system-ui, sans-serif';
    g.fillText(t('busLine2'), W / 2, 202, W - 40);
  }
}

export function vehicleSideTexture(kind: VehicleKind) {
  const { c } = canvas(512, 256);
  drawVehicleSide(c, kind);
  const tx = tex(c, false);
  return { texture: tx, canvas: c };
}

/** Glowing holographic sign floating inside the fenced plot next to the future school silhouette. */
export function drawHologramSign(c: HTMLCanvasElement) {
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const W = c.width, H = c.height;
  g.clearRect(0, 0, W, H);
  g.fillStyle = 'rgba(10, 42, 84, 0.86)';
  round(g, 8, 8, W - 16, H - 16, 28);
  g.fill();
  g.strokeStyle = '#5ee6ff';
  g.lineWidth = 8;
  round(g, 8, 8, W - 16, H - 16, 28);
  g.stroke();

  const cols = ['#c8d92d', '#ee2e31', '#00a8e8', '#f5dc00'];
  const sw = (W - 80) / 4;
  for (let i = 0; i < 4; i++) {
    g.fillStyle = cols[i];
    g.fillRect(40 + i * sw, 28, sw + 1, 10);
  }

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.font = '900 36px system-ui, sans-serif';
  g.fillText(t('hologramLine1'), W / 2, 104, W - 56);

  g.fillStyle = '#7bf0ff';
  g.font = '800 28px system-ui, sans-serif';
  g.fillText(t('hologramLine2'), W / 2, 166, W - 56);
}

export function hologramSignTexture() {
  const { c } = canvas(512, 224);
  drawHologramSign(c);
  const tx = tex(c, false);
  return { texture: tx, canvas: c };
}

/** Very light brown / dark-blonde hair texture with fine golden strands for the girl's crown and long twin braids. */
export function hairTexture() {
  const S = 128;
  const { c, g } = canvas(S, S);
  g.fillStyle = '#d4ae6a';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 220; i++) {
    g.fillStyle = rnd() > 0.45 ? 'rgba(242,216,154,0.48)' : 'rgba(166,125,64,0.36)';
    g.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 2.5, 24 + rnd() * 48);
  }
  return tex(c);
}

/** Clones the GLB face atlas and replaces the neutral mouth slot (U 0.59..0.71) with a bright wide smile. */
export function girlFaceTexture(origTex: THREE.Texture): THREE.CanvasTexture {
  const img = origTex.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap;
  const W = img.width || 1024;
  const H = img.height || 128;
  const { c, g } = canvas(W, H);
  g.drawImage(img, 0, 0, W, H);

  // Mouth mesh (h_Geo) maps to U[0.5945, 0.7045], V[0.1607, 0.7584]
  const x0 = Math.floor(W * 0.588);
  const w = Math.ceil(W * 0.122);
  g.clearRect(x0, 0, w, H);

  const cx = W * 0.6495;
  const cy = H * 0.46;
  const rx = W * 0.044;
  const ry = H * 0.22;

  // Wide open cheerful smile shape
  g.save();
  g.beginPath();
  g.moveTo(cx - rx, cy - ry * 0.38);
  g.quadraticCurveTo(cx, cy + ry * 0.12, cx + rx, cy - ry * 0.38);
  g.quadraticCurveTo(cx + rx * 0.72, cy + ry * 1.18, cx, cy + ry * 1.18);
  g.quadraticCurveTo(cx - rx * 0.72, cy + ry * 1.18, cx - rx, cy - ry * 0.38);
  g.closePath();

  // Warm rose-coral lip outline
  g.lineWidth = Math.max(4, H * 0.055);
  g.strokeStyle = '#c85a62';
  g.lineJoin = 'round';
  g.stroke();

  // Dark warm mouth interior
  g.fillStyle = '#8a2236';
  g.fill();

  // Clip inside mouth for bright white upper teeth & cheerful tongue
  g.clip();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(cx - rx * 0.96, cy - ry * 0.36);
  g.quadraticCurveTo(cx, cy + ry * 0.10, cx + rx * 0.96, cy - ry * 0.36);
  g.lineTo(cx + rx * 0.85, cy + ry * 0.38);
  g.quadraticCurveTo(cx, cy + ry * 0.56, cx - rx * 0.85, cy + ry * 0.38);
  g.closePath();
  g.fill();

  g.fillStyle = '#e86878';
  g.beginPath();
  g.ellipse(cx, cy + ry * 1.05, rx * 0.52, ry * 0.44, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Crisp smile corner dimples
  g.strokeStyle = '#733036';
  g.lineWidth = Math.max(2, H * 0.024);
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(cx - rx * 1.04, cy - ry * 0.44);
  g.lineTo(cx - rx * 0.92, cy - ry * 0.30);
  g.moveTo(cx + rx * 1.04, cy - ry * 0.44);
  g.lineTo(cx + rx * 0.92, cy - ry * 0.30);
  g.stroke();

  // Lighten eyebrows (U[0.90, 1.00]) to soft light-brown matching the blonde-brown hair
  const bx0 = Math.floor(W * 0.895);
  const bw = W - bx0;
  const bData = g.getImageData(bx0, 0, bw, H);
  const d = bData.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] > 20) {
      d[i] = Math.min(255, Math.round(d[i] * 0.45 + 150));
      d[i + 1] = Math.min(255, Math.round(d[i + 1] * 0.45 + 114));
      d[i + 2] = Math.min(255, Math.round(d[i + 2] * 0.45 + 64));
    }
  }
  g.putImageData(bData, bx0, 0);

  const tx = tex(c, false);
  tx.flipY = false;
  return tx;
}

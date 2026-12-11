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

/** Power-up cards: a rounded tile with a simple drawn icon. */
export function powerTexture(kind: 'magnet' | 'shoes' | 'double') {
  const S = 128;
  const { c, g } = canvas(S, S);
  const bg = { magnet: '#e8414b', shoes: '#2fb36b', double: '#f2a516' }[kind];
  g.fillStyle = 'rgba(255,255,255,0.95)';
  round(g, 4, 4, S - 8, S - 8, 26);
  g.fill();
  g.fillStyle = bg;
  round(g, 12, 12, S - 24, S - 24, 20);
  g.fill();
  g.lineCap = 'round';
  g.strokeStyle = '#fff';
  g.fillStyle = '#fff';
  if (kind === 'magnet') {
    g.lineWidth = 18;
    g.beginPath();
    g.arc(64, 60, 26, Math.PI, 0, true);
    g.stroke();
    g.beginPath(); g.moveTo(38, 60); g.lineTo(38, 88); g.moveTo(90, 60); g.lineTo(90, 88); g.stroke();
    g.strokeStyle = '#2a2a2a';
    g.lineWidth = 18;
    g.lineCap = 'butt';
    g.beginPath(); g.moveTo(38, 84); g.lineTo(38, 98); g.moveTo(90, 84); g.lineTo(90, 98); g.stroke();
  } else if (kind === 'shoes') {
    g.beginPath();
    g.moveTo(30, 70); g.lineTo(30, 40); g.lineTo(52, 40); g.quadraticCurveTo(60, 58, 96, 62);
    g.quadraticCurveTo(104, 64, 102, 74); g.lineTo(30, 74); g.closePath();
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = 6;
    g.beginPath();
    for (let i = 0; i < 4; i++) { g.moveTo(44, 82 + i * 6); g.lineTo(84, 85 + i * 6); }
    g.stroke();
  } else {
    g.font = 'bold 64px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('×2', 64, 68);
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

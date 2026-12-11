// Six-phase scenic journey for IE Sala i Badrinas:
// 1. School in temporary barracks surrounded by park trees
// 2. Park & dense woodland
// 3. Narrow industrial streets
// 4. Narrow streets with single-family houses
// 5. Open wasteland / descampado with low scrub and occasional trees
// 6. Future school plot surrounded by a temporary corrugated metal perimeter fence
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Instanced } from './pools';
import {
  barrackTexture, industrialTexture, houseTexture, roofTileTexture, metalFenceTexture,
  barkTexture, foliageTexture, signTexture, drawSign, hologramSignTexture, drawHologramSign, type SignKind,
} from './textures';
import type { Key } from '../i18n';

export type ZoneId = 'barracones' | 'arboleda' | 'industrial' | 'unifamiliar' | 'descampado' | 'parcela';

export interface ZoneDef {
  id: ZoneId;
  key: Key;
  start: number;
  ground: THREE.Color;
  pave: THREE.Color;
  fog: THREE.Color;
  poles: boolean;
}

export const ZONES: ZoneDef[] = [
  { id: 'barracones', key: 'zoneBarracones', start: 0, ground: new THREE.Color('#80a35a'), pave: new THREE.Color('#d2cdc2'), fog: new THREE.Color('#f4dcc2'), poles: true },
  { id: 'arboleda', key: 'zoneArboleda', start: 360, ground: new THREE.Color('#668e46'), pave: new THREE.Color('#bda88a'), fog: new THREE.Color('#e3ebd4'), poles: false },
  { id: 'industrial', key: 'zoneIndustrial', start: 740, ground: new THREE.Color('#83888f'), pave: new THREE.Color('#bdbab4'), fog: new THREE.Color('#dde1e6'), poles: true },
  { id: 'unifamiliar', key: 'zoneUnifamiliar', start: 1140, ground: new THREE.Color('#9c947e'), pave: new THREE.Color('#d4cab8'), fog: new THREE.Color('#f4dec6'), poles: true },
  { id: 'descampado', key: 'zoneDescampado', start: 1560, ground: new THREE.Color('#ba9f6a'), pave: new THREE.Color('#c2ad87'), fog: new THREE.Color('#f5e2c4'), poles: false },
  { id: 'parcela', key: 'zoneParcela', start: 1980, ground: new THREE.Color('#be9f67'), pave: new THREE.Color('#c4b8a3'), fog: new THREE.Color('#f2dec2'), poles: true },
];

export const PARCELA_START = ZONES[ZONES.length - 1].start;

export function zoneIndexAt(d: number): number {
  for (let i = ZONES.length - 1; i >= 0; i--) {
    if (d >= ZONES[i].start) return i;
  }
  return 0;
}

export function zoneAt(d: number): ZoneDef {
  return ZONES[zoneIndexAt(d)];
}

// deterministic integer hash -> [0, 1)
function hash(n: number): number {
  let x = (n | 0) * 374761393;
  x = ((x ^ (x >>> 13)) * 1274126177) | 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const v = new THREE.Vector3();
const sc = new THREE.Vector3();

const TREE_TINTS = [
  new THREE.Color('#ffffff'),
  new THREE.Color('#e3f2d5'),
  new THREE.Color('#d2e4c8'),
  new THREE.Color('#f0f2d4'),
];
const PINE_TINTS = [
  new THREE.Color('#d4e4cf'),
  new THREE.Color('#e5f0df'),
  new THREE.Color('#c6d9c2'),
];
const PARK_GREENS = [
  new THREE.Color('#4a8d39'),
  new THREE.Color('#5ea345'),
  new THREE.Color('#3b7832'),
  new THREE.Color('#71a947'),
];
const DRY_TREE_TINT = new THREE.Color('#e8dfa8');
const SCRUB_COLORS = [
  new THREE.Color('#8c9248'),
  new THREE.Color('#a4904d'),
  new THREE.Color('#6f7e41'),
  new THREE.Color('#978548'),
];

const SIDEWALK_IN = 3.9;
const SIDEWALK_OUT = 7.4;

// ------------------------------------------------------------------ procedural prototypes

function boxMesh(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

/** Prefabricated single-story school barrack prototype facing +X (street side when placed on left). */
function makeBarrackProto(tex: THREE.Texture) {
  const g = new THREE.Group();
  g.name = 'barrack1';
  const depth = 4.2;
  const height = 3.1;
  const length = 11.2;
  const bodyMat = new THREE.MeshLambertMaterial({ color: 0xe3e7ec });
  const trimMat = new THREE.MeshLambertMaterial({ color: 0x3d6385 });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0x9aa4ae });
  const faceMat = new THREE.MeshLambertMaterial({ map: tex });

  // concrete support blocks underneath (temporary construction look)
  const blocks = mergeGeometries([
    new THREE.BoxGeometry(depth - 0.5, 0.28, 0.7).translate(0, 0.14, -length / 2 + 1),
    new THREE.BoxGeometry(depth - 0.5, 0.28, 0.7).translate(0, 0.14, 0),
    new THREE.BoxGeometry(depth - 0.5, 0.28, 0.7).translate(0, 0.14, length / 2 - 1),
  ])!;
  g.add(new THREE.Mesh(blocks, new THREE.MeshLambertMaterial({ color: 0x7d8084 })));

  // main single-story prefab module
  g.add(boxMesh(depth, height, length, bodyMat, 0, 0.28 + height / 2, 0));
  // textured classroom facade facing +X
  const face = new THREE.Mesh(new THREE.PlaneGeometry(length, height), faceMat);
  face.rotation.y = Math.PI / 2;
  face.position.set(depth / 2 + 0.03, 0.28 + height / 2, 0);
  g.add(face);
  // roof cap, steel beam rim & rooftop AC unit
  g.add(boxMesh(depth + 0.2, 0.24, length + 0.2, trimMat, 0, 0.28 + height + 0.12, 0));
  g.add(boxMesh(depth - 0.6, 0.45, 1.4, roofMat, -0.3, 0.28 + height + 0.45, -2.0));
  return g;
}

/** Low school yard fence segment (8 m long along Z) between the sidewalk and barracks. */
function makeSchoolFenceProto() {
  const g = new THREE.Group();
  g.name = 'schoolFence';
  const baseMat = new THREE.MeshLambertMaterial({ color: 0x9b9a94 });
  const barMat = new THREE.MeshLambertMaterial({ color: 0x3b6e52 });
  g.add(boxMesh(0.28, 0.42, 8.0, baseMat, 0, 0.21, 0));
  const parts: THREE.BufferGeometry[] = [
    new THREE.BoxGeometry(0.06, 0.07, 8.0).translate(0, 1.45, 0),
    new THREE.BoxGeometry(0.06, 0.07, 8.0).translate(0, 0.92, 0),
  ];
  for (let z = -3.8; z <= 3.81; z += 0.95) {
    parts.push(new THREE.BoxGeometry(0.06, 1.12, 0.06).translate(0, 0.95, z));
  }
  g.add(new THREE.Mesh(mergeGeometries(parts)!, barMat));
  return g;
}

/** Round broadleaf park tree (trunk + tinted foliage crown). */
function makeRoundTreeProto(barkMat: THREE.Material, leafMat: THREE.Material) {
  const g = new THREE.Group();
  g.name = 'treeRound';
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 3.0, 6), barkMat);
  trunk.position.y = 1.5;
  g.add(trunk);
  const crownGeo = mergeGeometries([
    new THREE.DodecahedronGeometry(1.85, 0).translate(0, 4.1, 0),
    new THREE.DodecahedronGeometry(1.35, 0).translate(1.05, 3.6, 0.45),
    new THREE.DodecahedronGeometry(1.3, 0).translate(-0.95, 3.55, -0.55),
  ])!;
  const crown = new THREE.Mesh(crownGeo, leafMat);
  g.add(crown);
  return g;
}

/** Mediterranean pine / tall layered tree. */
function makePineTreeProto(barkMat: THREE.Material, leafMat: THREE.Material) {
  const g = new THREE.Group();
  g.name = 'treePine';
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 3.8, 6), barkMat);
  trunk.position.y = 1.9;
  g.add(trunk);
  const crownGeo = mergeGeometries([
    new THREE.ConeGeometry(2.1, 2.5, 7).translate(0, 4.0, 0),
    new THREE.ConeGeometry(1.65, 2.3, 7).translate(0, 5.4, 0),
    new THREE.ConeGeometry(1.1, 1.9, 7).translate(0, 6.7, 0),
  ])!;
  g.add(new THREE.Mesh(crownGeo, leafMat));
  return g;
}

/** Low bush / scrub clump (tinted green in park, dry olive/ochre in wasteland). */
function makeBushProto(leafMat: THREE.Material) {
  const g = new THREE.Group();
  g.name = 'bush';
  const geo = mergeGeometries([
    new THREE.DodecahedronGeometry(0.75, 0).scale(1.2, 0.65, 1.1).translate(0, 0.4, 0),
    new THREE.DodecahedronGeometry(0.55, 0).scale(1.1, 0.55, 1.0).translate(0.65, 0.28, 0.25),
    new THREE.DodecahedronGeometry(0.5, 0).scale(1.0, 0.5, 1.1).translate(-0.55, 0.26, -0.25),
  ])!;
  g.add(new THREE.Mesh(geo, leafMat));
  return g;
}

/** Low earthen mound / stones for the wasteland and empty plot interior. */
function makeRockProto() {
  const g = new THREE.Group();
  g.name = 'rock';
  const geo = mergeGeometries([
    new THREE.DodecahedronGeometry(0.85, 0).scale(1.4, 0.45, 1.1).translate(0, 0.22, 0),
    new THREE.DodecahedronGeometry(0.45, 0).scale(1.1, 0.55, 0.9).translate(0.95, 0.16, 0.35),
  ])!;
  g.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x9e9078 })));
  return g;
}

/** Narrow-street industrial warehouse (variant 0 = red brick sawtooth factory, 1 = concrete/steel hall). */
function makeIndustrialProto(variant: 0 | 1, tex: THREE.Texture) {
  const g = new THREE.Group();
  g.name = 'ind' + variant;
  const depth = 6.2;
  const height = variant === 0 ? 7.2 : 8.2;
  const length = variant === 0 ? 12.8 : 13.6;
  const bodyColor = variant === 0 ? 0x8e5240 : 0x8f959c;
  const roofColor = variant === 0 ? 0x5c636b : 0x505a64;
  const bodyMat = new THREE.MeshLambertMaterial({ color: bodyColor });
  const roofMat = new THREE.MeshLambertMaterial({ color: roofColor });
  const faceMat = new THREE.MeshLambertMaterial({ map: tex });

  g.add(boxMesh(depth, height, length, bodyMat, 0, height / 2, 0));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(length, height), faceMat);
  face.rotation.y = Math.PI / 2;
  face.position.set(depth / 2 + 0.03, height / 2, 0);
  g.add(face);

  if (variant === 0) {
    // sawtooth factory roof ridges + chimney stack
    const ridges: THREE.BufferGeometry[] = [];
    for (let k = -1; k <= 1; k++) {
      const r = new THREE.CylinderGeometry(0, 2.0, depth, 3);
      r.rotateZ(Math.PI / 2);
      r.scale(1, 0.75, 1.25);
      r.translate(0, height + 0.95, k * 4.1);
      ridges.push(r);
    }
    ridges.push(new THREE.CylinderGeometry(0.32, 0.46, 3.6, 8).translate(-1.2, height + 1.8, -length / 2 + 2));
    g.add(new THREE.Mesh(mergeGeometries(ridges)!, roofMat));
  } else {
    // cornice + industrial roof ducts
    const top = mergeGeometries([
      new THREE.BoxGeometry(depth + 0.25, 0.35, length + 0.25).translate(0, height + 0.17, 0),
      new THREE.BoxGeometry(1.6, 1.0, 2.4).translate(-0.5, height + 0.8, 2.2),
      new THREE.BoxGeometry(1.2, 0.8, 1.8).translate(0.3, height + 0.7, -3.0),
    ])!;
    g.add(new THREE.Mesh(top, roofMat));
  }
  return g;
}

/** High industrial concrete perimeter wall between factories. */
function makeIndustrialWallProto() {
  const g = new THREE.Group();
  g.name = 'indWall';
  const mat = new THREE.MeshLambertMaterial({ color: 0x858a90 });
  const cap = new THREE.MeshLambertMaterial({ color: 0x5d646b });
  g.add(boxMesh(0.55, 3.2, 8.0, mat, 0, 1.6, 0));
  g.add(boxMesh(0.7, 0.18, 8.05, cap, 0, 3.29, 0));
  return g;
}

/** Narrow-street single-family house (2 floors, pitched tiled roof, chimney). */
function makeSingleFamilyProto(variant: 0 | 1 | 2, tex: THREE.Texture, roofTex: THREE.Texture) {
  const g = new THREE.Group();
  g.name = 'house' + variant;
  const depth = 5.8;
  const height = variant === 1 ? 6.0 : variant === 2 ? 6.7 : 6.3;
  const length = variant === 1 ? 7.4 : variant === 2 ? 8.2 : 7.8;
  const wallCols = [0xeadcc5, 0xdfb497, 0xe7e6e0];
  const bodyMat = new THREE.MeshLambertMaterial({ color: wallCols[variant] });
  const faceMat = new THREE.MeshLambertMaterial({ map: tex });
  const roofMat = new THREE.MeshLambertMaterial({ map: roofTex });

  g.add(boxMesh(depth, height, length, bodyMat, 0, height / 2, 0));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(length, height), faceMat);
  face.rotation.y = Math.PI / 2;
  face.position.set(depth / 2 + 0.03, height / 2, 0);
  g.add(face);

  // pitched tiled roof (4-sided pyramid stretched into a hip/gable look)
  const roofH = 2.0;
  const roofGeo = new THREE.ConeGeometry(1, roofH, 4);
  roofGeo.rotateY(Math.PI / 4);
  roofGeo.scale((depth + 0.8) / Math.SQRT2, 1, (length + 0.6) / Math.SQRT2);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = height + roofH / 2;
  g.add(roof);

  // chimney
  g.add(boxMesh(0.6, 1.3, 0.6, new THREE.MeshLambertMaterial({ color: 0xb05a42 }), -0.8, height + roofH * 0.72, -length * 0.22));
  return g;
}

/** Temporary corrugated galvanized metal perimeter fence panel (8 m long along Z, 2.9 m tall). */
function makeMetalFenceProto(fenceTex: THREE.Texture) {
  const g = new THREE.Group();
  g.name = 'metalFence';
  const sheetMat = new THREE.MeshLambertMaterial({ map: fenceTex });
  const postMat = new THREE.MeshLambertMaterial({ color: 0x626b75 });
  const footMat = new THREE.MeshLambertMaterial({ color: 0x8f8e88 });

  // thin corrugated metal wall panel
  g.add(boxMesh(0.14, 2.85, 8.0, sheetMat, 0, 1.48, 0));
  // vertical galvanized steel posts & top rail
  const posts = mergeGeometries([
    new THREE.BoxGeometry(0.18, 2.95, 0.14).translate(0, 1.5, -3.95),
    new THREE.BoxGeometry(0.18, 2.95, 0.14).translate(0, 1.5, 0),
    new THREE.BoxGeometry(0.18, 2.95, 0.14).translate(0, 1.5, 3.95),
    new THREE.BoxGeometry(0.2, 0.08, 8.02).translate(0, 2.95, 0),
  ])!;
  g.add(new THREE.Mesh(posts, postMat));
  // heavy precast concrete feet holding the temporary fence
  const feet = mergeGeometries([
    new THREE.BoxGeometry(0.75, 0.24, 0.42).translate(0, 0.12, -3.95),
    new THREE.BoxGeometry(0.75, 0.24, 0.42).translate(0, 0.12, 0),
    new THREE.BoxGeometry(0.75, 0.24, 0.42).translate(0, 0.12, 3.95),
  ])!;
  g.add(new THREE.Mesh(feet, footMat));
  return g;
}

/** Roadside campaign / school signboard facing +X (street side when placed on left). */
function makeSignProto(name: string, tex: THREE.Texture, w: number, h: number, baseH: number) {
  const g = new THREE.Group();
  g.name = name;
  const postMat = new THREE.MeshLambertMaterial({ color: 0x4b545e });
  const backMat = new THREE.MeshLambertMaterial({ color: 0xdfe4ea });
  const faceMat = new THREE.MeshLambertMaterial({ map: tex });

  const posts = mergeGeometries([
    new THREE.BoxGeometry(0.14, baseH + h, 0.14).translate(-0.08, (baseH + h) / 2, -w * 0.36),
    new THREE.BoxGeometry(0.14, baseH + h, 0.14).translate(-0.08, (baseH + h) / 2, w * 0.36),
  ])!;
  g.add(new THREE.Mesh(posts, postMat));
  g.add(boxMesh(0.12, h, w, backMat, 0, baseH + h / 2, 0));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.06, h - 0.06), faceMat);
  face.rotation.y = Math.PI / 2;
  face.position.set(0.07, baseH + h / 2, 0);
  g.add(face);
  return g;
}

/** High overhead entry gantry (used for both the school start arch facing -Z and the plot arrival arch facing +Z). */
function makeArchProto(name: string, tex: THREE.Texture, faceBack = false) {
  const g = new THREE.Group();
  g.name = name;
  const span = 9.6; // pillars sit safely outside the 3 lanes (lane outer edge is ±3.75 m)
  const colMat = new THREE.MeshLambertMaterial({ color: 0x183266 });
  const warnMat = new THREE.MeshLambertMaterial({ color: faceBack ? 0x1ea84b : 0xf2b705 });
  const backMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const faceMat = new THREE.MeshLambertMaterial({ map: tex });

  const frame = mergeGeometries([
    new THREE.BoxGeometry(0.36, 7.2, 0.36).translate(-span / 2, 3.6, 0),
    new THREE.BoxGeometry(0.36, 7.2, 0.36).translate(span / 2, 3.6, 0),
    new THREE.BoxGeometry(span + 0.5, 0.32, 0.36).translate(0, 7.2, 0),
  ])!;
  g.add(new THREE.Mesh(frame, colMat));
  const base = mergeGeometries([
    new THREE.BoxGeometry(0.55, 0.9, 0.55).translate(-span / 2, 0.45, 0),
    new THREE.BoxGeometry(0.55, 0.9, 0.55).translate(span / 2, 0.45, 0),
  ])!;
  g.add(new THREE.Mesh(base, warnMat));
  const bw = 7.6, bh = 2.2;
  const y = faceBack ? 4.3 : 6.45;
  g.add(boxMesh(bw, bh, 0.16, backMat, 0, y, 0));
  const front = new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.08, bh - 0.08), faceMat);
  if (faceBack) {
    front.rotation.y = Math.PI;
    front.position.set(0, y, -0.09);
  } else {
    front.position.set(0, y, 0.09);
  }
  g.add(front);
  return g;
}

/** Glowing holographic silhouette of the future permanent school building inside the fenced plot,
 *  crowned with the 3 sawtooth roofs + chimney from the AFA Sala & Badrinas logo. */
function makeFutureSchoolHologramProto(signTex: THREE.Texture) {
  const g = new THREE.Group();
  g.name = 'futureSchool';

  const holoBodyMat = new THREE.MeshBasicMaterial({ color: 0x3ad5ff, transparent: true, opacity: 0.32, depthWrite: false });
  const holoEdgeMat = new THREE.MeshBasicMaterial({ color: 0xbbf4ff, transparent: true, opacity: 0.78, depthWrite: false });
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false });
  const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, side: THREE.DoubleSide });

  const W = 9.0, H = 7.4, L = 18.0;
  // Translucent glowing 2-story school massing
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, L), holoBodyMat);
  body.position.set(0, H / 2 + 0.3, 0);
  g.add(body);

  // Glowing structural wireframe edges (beams along corners & floor division)
  const beam = 0.16;
  const edgeParts: THREE.BufferGeometry[] = [
    // vertical corner columns
    new THREE.BoxGeometry(beam, H, beam).translate(-W / 2, H / 2 + 0.3, -L / 2),
    new THREE.BoxGeometry(beam, H, beam).translate(W / 2, H / 2 + 0.3, -L / 2),
    new THREE.BoxGeometry(beam, H, beam).translate(-W / 2, H / 2 + 0.3, L / 2),
    new THREE.BoxGeometry(beam, H, beam).translate(W / 2, H / 2 + 0.3, L / 2),
    // horizontal perimeter bands (base, 1st floor, roofline)
    ...[0.35, H / 2 + 0.3, H + 0.3].flatMap((y) => [
      new THREE.BoxGeometry(beam, beam, L).translate(W / 2, y, 0),
      new THREE.BoxGeometry(beam, beam, L).translate(-W / 2, y, 0),
      new THREE.BoxGeometry(W, beam, beam).translate(0, y, -L / 2),
      new THREE.BoxGeometry(W, beam, beam).translate(0, y, L / 2),
    ]),
  ];
  g.add(new THREE.Mesh(mergeGeometries(edgeParts)!, holoEdgeMat));

  // Glowing classroom windows facing +X (toward the street)
  const winParts: THREE.BufferGeometry[] = [];
  for (const fy of [2.1, 5.4]) {
    for (let z = -6.5; z <= 6.5; z += 3.25) {
      winParts.push(new THREE.BoxGeometry(0.1, 1.5, 2.2).translate(W / 2 + 0.05, fy, z));
    }
  }
  g.add(new THREE.Mesh(mergeGeometries(winParts)!, winMat));

  // Signature AFA logo crown: 3 coloured translucent sawtooth roofs (lime, red, cyan) + yellow chimney!
  const roofCols = [0xc8d92d, 0xee2e31, 0x00a8e8];
  for (let i = 0; i < 3; i++) {
    const rMat = new THREE.MeshBasicMaterial({ color: roofCols[i], transparent: true, opacity: 0.55, depthWrite: false });
    const prism = new THREE.CylinderGeometry(0, 2.5, W * 0.94, 3);
    prism.rotateZ(Math.PI / 2);
    prism.scale(1, 0.9, 1.15);
    const m = new THREE.Mesh(prism, rMat);
    m.position.set(0, H + 1.55, -5.0 + i * 4.4);
    g.add(m);
  }
  const chimMat = new THREE.MeshBasicMaterial({ color: 0xf5dc00, transparent: true, opacity: 0.65, depthWrite: false });
  const chim = new THREE.Mesh(new THREE.BoxGeometry(1.8, 4.6, 2.0), chimMat);
  chim.position.set(0, H + 2.6, 7.6);
  g.add(chim);

  // Floating glowing banner above the future building facing +X (street side)
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 4.8), signMat);
  banner.rotation.y = Math.PI / 2;
  banner.position.set(W / 2 + 0.2, H + 5.8, -0.8);
  g.add(banner);

  return g;
}

// ------------------------------------------------------------------ ZoneScenery manager

export class ZoneScenery {
  private pools: Instanced[] = [];
  private barrack1: Instanced;
  private schoolFence: Instanced;
  private treeRound: Instanced;
  private treePine: Instanced;
  private bush: Instanced;
  private rock: Instanced;
  private indBrick: Instanced;
  private indSteel: Instanced;
  private indWall: Instanced;
  private houses: Instanced[];
  private metalFence: Instanced;
  private signBarracones: Instanced;
  private signParcela: Instanced;
  private startArch: Instanced;
  private goalArch: Instanced;
  private futureSchool: Instanced;

  private signAssets: { kind: SignKind; canvas: HTMLCanvasElement; texture: THREE.CanvasTexture }[] = [];
  private holoSignAsset: { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture };

  constructor(scene: THREE.Scene) {
    const add = (proto: THREE.Object3D, cap: number, opts: { cast?: boolean; receive?: boolean; colors?: boolean } = {}) => {
      const inst = new Instanced(proto, cap, scene, { cast: opts.cast ?? true, receive: opts.receive ?? true, colors: opts.colors });
      this.pools.push(inst);
      return inst;
    };

    const barkMat = new THREE.MeshLambertMaterial({ map: barkTexture() });
    const leafTex = foliageTexture();
    const treeLeafMat = new THREE.MeshLambertMaterial({ map: leafTex, color: 0x56943f });
    const pineLeafMat = new THREE.MeshLambertMaterial({ map: leafTex, color: 0x3b783c });
    const bushLeafMat = new THREE.MeshLambertMaterial({ map: leafTex });
    const roofTex = roofTileTexture();
    const fenceTex = metalFenceTexture();

    const sBar = signTexture('barracones');
    const sPar = signTexture('parcela');
    this.signAssets.push({ kind: 'barracones', ...sBar }, { kind: 'parcela', ...sPar });

    this.barrack1 = add(makeBarrackProto(barrackTexture()), 100);
    this.schoolFence = add(makeSchoolFenceProto(), 120, { cast: false });
    this.treeRound = add(makeRoundTreeProto(barkMat, treeLeafMat), 220, { colors: true });
    this.treePine = add(makePineTreeProto(barkMat, pineLeafMat), 150, { colors: true });
    this.bush = add(makeBushProto(bushLeafMat), 220, { cast: false, colors: true });
    this.rock = add(makeRockProto(), 64, { cast: false });

    this.indBrick = add(makeIndustrialProto(0, industrialTexture(0)), 36);
    this.indSteel = add(makeIndustrialProto(1, industrialTexture(1)), 36);
    this.indWall = add(makeIndustrialWallProto(), 28);

    this.houses = [
      add(makeSingleFamilyProto(0, houseTexture(0), roofTex), 36),
      add(makeSingleFamilyProto(1, houseTexture(1), roofTex), 36),
      add(makeSingleFamilyProto(2, houseTexture(2), roofTex), 36),
    ];

    this.metalFence = add(makeMetalFenceProto(fenceTex), 96);
    this.signBarracones = add(makeSignProto('signBar', sBar.texture, 4.6, 2.3, 1.3), 18);
    this.signParcela = add(makeSignProto('signPar', sPar.texture, 5.2, 2.6, 1.4), 18);
    this.startArch = add(makeArchProto('startArch', sBar.texture, true), 2);
    this.goalArch = add(makeArchProto('goalArch', sPar.texture, false), 2);
    this.holoSignAsset = hologramSignTexture();
    this.futureSchool = add(makeFutureSchoolHologramProto(this.holoSignAsset.texture), 6, { cast: false, receive: false });
  }

  /** Redraws all 3D campaign signs when the user switches between Catalan and Spanish. */
  refreshSigns() {
    for (const s of this.signAssets) {
      drawSign(s.canvas, s.kind);
      s.texture.needsUpdate = true;
    }
    drawHologramSign(this.holoSignAsset.canvas);
    this.holoSignAsset.texture.needsUpdate = true;
  }

  get allPools(): Instanced[] {
    return this.pools;
  }

  sync(pd: number, viewAhead: number, zOf: (d: number) => number, menu = false) {
    for (const p of this.pools) p.begin();

    const dMin = menu ? -150 : pd - 65;
    const dMax = pd + viewAhead;

    this.syncBarracones(dMin, dMax, zOf, menu);
    this.syncArboleda(dMin, dMax, zOf);
    this.syncIndustrial(dMin, dMax, zOf);
    this.syncUnifamiliar(dMin, dMax, zOf);
    this.syncDescampado(dMin, dMax, zOf);
    this.syncParcela(dMin, dMax, zOf);

    for (const p of this.pools) p.end();
  }

  private place(pool: Instanced, x: number, y: number, z: number, rotY = 0, sx = 1, sy = 1, sz = 1, color?: THREE.Color) {
    m4.compose(v.set(x, y, z), q.setFromEuler(e.set(0, rotY, 0)), sc.set(sx, sy, sz));
    pool.add(m4, color);
  }

  // ------------------------------------------------ Phase 1: School in barracks + surrounding trees (d < 360)
  private syncBarracones(dMin: number, dMax: number, zOf: (d: number) => number, menu: boolean) {
    const start = Math.max(dMin, -150);
    const end = Math.min(dMax, ZONES[1].start);
    if (start >= end) return;

    // Rich schoolyard backdrop behind the runner (visible on the start screen where camera looks toward +Z / d < 0)
    if (start <= -14) {
      // School entrance gantry behind the runner facing the title camera (-Z)
      this.place(this.startArch, 0, 0, zOf(-22));
      // Transverse ground-floor barracks closing the back of the schoolyard
      if (menu || dMin <= -48) {
        this.place(this.barrack1, 0, 0, zOf(-38), Math.PI / 2);
        this.place(this.barrack1, -13.5, 0, zOf(-42), Math.PI / 2);
        this.place(this.barrack1, 13.5, 0, zOf(-42), Math.PI / 2);
        // Dense park woodland framing the horizon behind the schoolyard barracks
        for (let k = -6; k <= 6; k++) {
          const h = hash(701 + k * 29);
          const x = k * 5.2 + (h - 0.5) * 2.2;
          const dTree = -48 - (Math.abs(k) % 2) * 8 - h * 18;
          const s = 1.15 + h * 0.55;
          if (h > 0.35) {
            this.place(this.treeRound, x, 0, zOf(dTree), h * 6.28, s, s, s, TREE_TINTS[Math.floor(h * TREE_TINTS.length)]);
          } else {
            this.place(this.treePine, x, 0, zOf(dTree), h * 6.28, s, s * 1.1, s, PINE_TINTS[Math.floor(h * PINE_TINTS.length)]);
          }
          // second deep park row reaching into the horizon fog
          const h2 = hash(911 + k * 43);
          this.place(
            h2 > 0.45 ? this.treeRound : this.treePine,
            x * 1.25,
            0,
            zOf(-76 - h2 * 44),
            h2 * 6.28,
            1.4 + h2 * 0.6,
            1.4 + h2 * 0.6,
            1.4 + h2 * 0.6,
            h2 > 0.45 ? TREE_TINTS[Math.floor(h2 * TREE_TINTS.length)] : PINE_TINTS[Math.floor(h2 * PINE_TINTS.length)],
          );
        }
        // schoolyard bushes beside the closing barracks
        for (const bx of [-10, -5, 5, 10]) {
          const h = hash(419 + bx * 13);
          this.place(this.bush, bx, 0, zOf(-33.5), h * 6, 1.25, 1.1, 1.25, PARK_GREENS[Math.floor(h * PARK_GREENS.length)]);
        }
      }
    }

    // low school fence along the sidewalk edge
    const f0 = Math.floor(start / 8) * 8;
    for (let d = f0; d < end; d += 8) {
      if (d + 4 < start || d - 4 > end) continue;
      if (d < -38) continue;
      const z = zOf(d);
      this.place(this.schoolFence, -SIDEWALK_OUT - 0.15, 0, z);
      this.place(this.schoolFence, SIDEWALK_OUT + 0.15, 0, z, Math.PI);
    }

    // prefabricated single-story (ground-floor) school barracks set behind the yard fence, with park trees around them
    const b0 = Math.floor(start / 15) * 15;
    for (let d = b0; d < end; d += 15) {
      const slot = Math.round(d / 15);
      for (const side of [-1, 1]) {
        const h = hash(slot * 31 + (side < 0 ? 7 : 19));
        const rot = side < 0 ? 0 : Math.PI;
        const z = zOf(d);
        if (d >= -36 && h < 0.76) {
          const depth = 4.2;
          const x = side * (SIDEWALK_OUT + 1.4 + depth / 2);
          this.place(this.barrack1, x, 0, z, rot);
        } else {
          // open schoolyard corner or deep background park trees
          const x = side * (SIDEWALK_OUT + 3.2);
          const idx = Math.floor(hash(slot * 17 + side) * TREE_TINTS.length);
          this.place(this.treeRound, x, 0, z, h * 6, 1.05, 1.05, 1.05, TREE_TINTS[idx]);
          this.place(this.bush, side * (SIDEWALK_OUT + 1.4), 0, z + 3, h * 6, 1.1, 1.0, 1.1, PARK_GREENS[idx]);
        }
        // park treeline behind the barracks
        const bt = hash(slot * 53 + side * 11);
        const tx = side * (SIDEWALK_OUT + 8.5 + bt * 6.5);
        if (bt > 0.4) {
          this.place(this.treeRound, tx, 0, z + (bt - 0.5) * 6, bt * 6, 1.15, 1.1 + bt * 0.35, 1.15, TREE_TINTS[Math.floor(bt * TREE_TINTS.length)]);
        } else {
          this.place(this.treePine, tx, 0, z + (bt - 0.5) * 6, bt * 6, 1.15, 1.1 + bt * 0.35, 1.15, PINE_TINTS[Math.floor(bt * PINE_TINTS.length)]);
        }
      }
    }

    // school banners (also visible behind the runner on the title screen)
    for (const [d, side] of [[-26, 1], [-10, -1], [22, 1], [104, -1], [216, 1], [318, -1]] as const) {
      if (d < start || d > end) continue;
      const rot = side < 0 ? 0 : Math.PI;
      this.place(this.signBarracones, side * (SIDEWALK_OUT + 0.55), 0, zOf(d), rot);
    }
  }

  // ------------------------------------------------ Phase 2: Park & dense woodland only (360..740)
  private syncArboleda(dMin: number, dMax: number, zOf: (d: number) => number) {
    const start = Math.max(dMin, ZONES[1].start);
    const end = Math.min(dMax, ZONES[2].start);
    if (start >= end) return;

    const s0 = Math.floor(start / 9) * 9;
    for (let d = s0; d < end; d += 9) {
      if (d < start) continue;
      const slot = Math.round(d / 9);
      for (const side of [-1, 1]) {
        const h1 = hash(slot * 41 + (side < 0 ? 3 : 29));
        const h2 = hash(slot * 73 + (side < 0 ? 13 : 47));
        const z = zOf(d + (h1 - 0.5) * 4);
        // front row of trees right next to the path
        const x1 = side * (SIDEWALK_IN + 2.8 + h1 * 2.6);
        const s1 = 0.9 + h2 * 0.45;
        if (h1 < 0.62) {
          this.place(this.treeRound, x1, 0, z, h2 * 6.28, s1, s1, s1, TREE_TINTS[Math.floor(h2 * TREE_TINTS.length)]);
        } else {
          this.place(this.treePine, x1, 0, z, h2 * 6.28, s1, s1 * 1.05, s1, PINE_TINTS[Math.floor(h2 * PINE_TINTS.length)]);
        }
        // second deeper woodland row for rich depth
        const x2 = side * (SIDEWALK_OUT + 5.5 + h2 * 9.0);
        const s2 = 1.05 + h1 * 0.5;
        const z2 = zOf(d + (h2 - 0.5) * 6);
        if (h2 < 0.55) {
          this.place(this.treeRound, x2, 0, z2, h1 * 6.28, s2, s2, s2, TREE_TINTS[Math.floor(h1 * TREE_TINTS.length)]);
        } else {
          this.place(this.treePine, x2, 0, z2, h1 * 6.28, s2, s2 * 1.15, s2, PINE_TINTS[Math.floor(h1 * PINE_TINTS.length)]);
        }
        // lush bushes along the edge of the park path
        if (h1 > 0.25) {
          const bCol = PARK_GREENS[Math.floor(hash(slot * 19 + side) * PARK_GREENS.length)];
          this.place(this.bush, side * (SIDEWALK_IN + 1.5 + h2 * 1.4), 0, zOf(d + 4), h1 * 6, 1.0 + h2 * 0.5, 0.9 + h1 * 0.4, 1.0 + h2 * 0.5, bCol);
        }
      }
    }
  }

  // ------------------------------------------------ Phase 3: Narrow industrial streets (740..1140)
  private syncIndustrial(dMin: number, dMax: number, zOf: (d: number) => number) {
    const start = Math.max(dMin, ZONES[2].start);
    const end = Math.min(dMax, ZONES[3].start);
    if (start >= end) return;

    const step = 14;
    const s0 = Math.floor(start / step) * step;
    for (let d = s0; d < end; d += step) {
      if (d < start + 4 || d > end - 4) continue;
      const slot = Math.round(d / step);
      for (const side of [-1, 1]) {
        const h = hash(slot * 61 + (side < 0 ? 5 : 37));
        const rot = side < 0 ? 0 : Math.PI;
        const z = zOf(d);
        // placed tight against SIDEWALK_IN to create the feeling of a narrow industrial street
        const depth = 6.2;
        if (h < 0.46) {
          this.place(this.indBrick, side * (SIDEWALK_IN + 0.7 + depth / 2), 0, z, rot);
        } else if (h < 0.88) {
          this.place(this.indSteel, side * (SIDEWALK_IN + 0.7 + depth / 2), 0, z, rot);
        } else {
          // concrete perimeter wall keeping the narrow corridor enclosed
          this.place(this.indWall, side * (SIDEWALK_IN + 0.85), 0, z, rot);
        }
      }
    }
  }

  // ------------------------------------------------ Phase 4: Narrow streets with single-family houses (1140..1560)
  private syncUnifamiliar(dMin: number, dMax: number, zOf: (d: number) => number) {
    const start = Math.max(dMin, ZONES[3].start);
    const end = Math.min(dMax, ZONES[4].start);
    if (start >= end) return;

    const step = 9;
    const s0 = Math.floor(start / step) * step;
    for (let d = s0; d < end; d += step) {
      if (d < start + 3 || d > end - 3) continue;
      const slot = Math.round(d / step);
      for (const side of [-1, 1]) {
        const h = hash(slot * 83 + (side < 0 ? 11 : 43));
        const kind = Math.floor(h * 3) % 3;
        const rot = side < 0 ? 0 : Math.PI;
        const depth = 5.8;
        // close to the sidewalk edge for a narrow residential street look
        const x = side * (SIDEWALK_IN + 0.85 + depth / 2);
        this.place(this.houses[kind], x, 0, zOf(d), rot);
      }
    }
  }

  // ------------------------------------------------ Phase 5: Open wasteland with low scrub & occasional trees (1560..1980)
  private syncDescampado(dMin: number, dMax: number, zOf: (d: number) => number) {
    const start = Math.max(dMin, ZONES[4].start);
    const end = Math.min(dMax, ZONES[5].start);
    if (start >= end) return;

    const step = 10;
    const s0 = Math.floor(start / step) * step;
    for (let d = s0; d < end; d += step) {
      if (d < start) continue;
      const slot = Math.round(d / step);
      for (const side of [-1, 1]) {
        const h1 = hash(slot * 97 + (side < 0 ? 17 : 59));
        const h2 = hash(slot * 131 + (side < 0 ? 23 : 71));
        const z = zOf(d + (h1 - 0.5) * 6);

        // low dry scrub scattered across the open wasteland
        if (h1 < 0.72) {
          const x = side * (SIDEWALK_IN + 2.5 + h2 * 14);
          const s = 0.65 + h1 * 0.65;
          const col = SCRUB_COLORS[Math.floor(h2 * SCRUB_COLORS.length)];
          this.place(this.bush, x, 0, z, h2 * 6.28, s, s * 0.65, s, col);
        }
        // second further patch of low vegetation or rocky mound
        if (h2 < 0.48) {
          const x = side * (SIDEWALK_OUT + 4.5 + h1 * 18);
          this.place(this.rock, x, 0, zOf(d + 3), h1 * 6.28, 0.8 + h2 * 0.8, 0.7 + h1 * 0.5, 0.8 + h2 * 0.8);
        }
        // occasional lonely tree in the open field (sparse!)
        if (h1 > 0.86) {
          const x = side * (SIDEWALK_OUT + 3.5 + h2 * 15);
          const s = 0.85 + h2 * 0.4;
          this.place(h2 > 0.35 ? this.treeRound : this.treePine, x, 0, z, h2 * 6.28, s, s, s, DRY_TREE_TINT);
        }
      }
    }
  }

  // ------------------------------------------------ Phase 6: Future school plot with corrugated metal perimeter wall (1980..∞)
  private syncParcela(dMin: number, dMax: number, zOf: (d: number) => number) {
    const start = Math.max(dMin, ZONES[5].start);
    if (start >= dMax) return;

    // entry gantry + transverse perimeter metal walls closing the front boundary of the plot at d = PARCELA_START
    if (PARCELA_START >= dMin && PARCELA_START <= dMax) {
      const z0 = zOf(PARCELA_START);
      this.place(this.goalArch, 0, 0, z0);
      // front perimeter metal fence wings extending outward on both sides
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const x = side * (SIDEWALK_IN + 1.4 + 4.0 + k * 8.0);
          this.place(this.metalFence, x, 0, z0, Math.PI / 2);
        }
      }
    }

    // continuous temporary corrugated metal perimeter fence along both sides of the plot
    const step = 8;
    const f0 = Math.max(PARCELA_START + 4, Math.floor(start / step) * step + 4);
    for (let d = f0; d < dMax; d += step) {
      const z = zOf(d);
      this.place(this.metalFence, -(SIDEWALK_IN + 1.4), 0, z);
      this.place(this.metalFence, SIDEWALK_IN + 1.4, 0, z, Math.PI);

      // behind the metal fence: empty plot ground with sparse low weeds & mounds (visible when jumping/on roofs!)
      const slot = Math.round(d / step);
      const h = hash(slot * 149);
      if (h < 0.45) {
        const side = h < 0.22 ? -1 : 1;
        const x = side * (SIDEWALK_OUT + 5.0 + hash(slot * 37) * 16);
        const col = SCRUB_COLORS[Math.floor(h * 10) % SCRUB_COLORS.length];
        this.place(this.bush, x, 0, z, h * 6, 0.7, 0.5, 0.7, col);
      } else if (h > 0.72) {
        const side = h > 0.86 ? 1 : -1;
        this.place(this.rock, side * (SIDEWALK_OUT + 7.0 + hash(slot * 67) * 14), 0, z, h * 6, 1.1, 0.7, 1.1);
      }
    }

    // campaign signs mounted along the corrugated metal fence
    const signStep = 48;
    const firstSign = Math.max(PARCELA_START + 10, Math.floor((start - (PARCELA_START + 10)) / signStep) * signStep + (PARCELA_START + 10));
    for (let d = firstSign; d < dMax; d += signStep) {
      if (d < PARCELA_START + 6) continue;
      const idx = Math.round((d - PARCELA_START) / signStep);
      const side = idx % 2 === 0 ? -1 : 1;
      const rot = side < 0 ? 0 : Math.PI;
      this.place(this.signParcela, side * (SIDEWALK_IN + 1.15), 0, zOf(d), rot);
    }

    // Glowing holographic silhouette of the future permanent school rising inside the fenced plot!
    const holoStep = 110;
    const firstHolo = Math.max(PARCELA_START + 34, Math.floor((start - (PARCELA_START + 34)) / holoStep) * holoStep + (PARCELA_START + 34));
    for (let d = firstHolo; d < dMax; d += holoStep) {
      if (d < PARCELA_START + 20) continue;
      const idx = Math.round((d - PARCELA_START) / holoStep);
      const side = idx % 2 === 0 ? 1 : -1;
      const rot = side < 0 ? 0 : Math.PI;
      this.place(this.futureSchool, side * (SIDEWALK_OUT + 11.5), 0, zOf(d), rot);
    }
  }
}

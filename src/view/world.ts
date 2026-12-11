// The three.js scene. The runner stays at z = 0 and the world is drawn relative to it, so numbers stay small.
// Light count, materials and meshes are all made up front; play only moves instances.
import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Instanced } from './pools';
import { Fx } from './fx';
import { PlayerView, type PlayerTextures } from './player';
import {
  trackTexture, shoulderTexture, pavingTexture, groundTexture, skyTexture, glowTexture, powerTexture, rampTexture,
  ratFurTexture, plateTopTexture, politicianBubbleTexture, drawPoliticianBubble, specSignTexture, drawSpecSign,
  politicianSuitTexture, politicianFaceTexture, brickTexture, vehicleSideTexture, drawVehicleSide, type VehicleKind,
} from './textures';
import { ZoneScenery, ZONES, zoneAt } from './zones';
import { LANE_W, laneX, CAR_LEN, CAR_GAP, VIEW_AHEAD, OB } from '../config';
import type { Sim } from '../sim/sim';
import type { SimEvent, PowerKind, Ob, ObKind } from '../sim/types';
import type { Key } from '../i18n';

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const v = new THREE.Vector3();
const one = new THREE.Vector3(1, 1, 1);
const sc = new THREE.Vector3();
const VEHICLE_POOLS: VehicleKind[] = ['truck', 'container', 'bus'];
const POWER_COLORS: Record<PowerKind, THREE.Color> = {
  magnet: new THREE.Color('#ff5a64'), shoes: new THREE.Color('#3ee08a'), double: new THREE.Color('#ffc23d'),
};
const LIGHT = new THREE.Color(1.0, 0.92, 0.65);
const LIGHT_RED = new THREE.Color(1.0, 0.25, 0.2);
const FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const GROUND_LEN = 420;
const SIDEWALK_IN = 3.9; // inner edge of the sidewalk from the track centre
const SIDEWALK_OUT = 7.4;

export class World {
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  sun: THREE.DirectionalLight;
  player: PlayerView;
  fx: Fx;
  private pools: Record<string, Instanced> = {};
  private coins: Instanced;
  private halos: Instanced;
  private powerCards: Record<PowerKind, Instanced>;
  private poles: Instanced;
  private zones: ZoneScenery;
  private bubbleAsset: { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture };
  private specSignAsset: { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture };
  private vehicleAssets: { kind: VehicleKind; canvas: HTMLCanvasElement; texture: THREE.CanvasTexture }[] = [];
  private fog: THREE.Fog;
  private groundMat!: THREE.MeshLambertMaterial;
  private paveMat!: THREE.MeshLambertMaterial;
  private scrollTex: THREE.Texture[] = [];
  private camY = 0;
  private shake = 0;
  private flash = 0;
  private aspect = 1;
  time = 0;

  constructor(core: GLTF, quality: { shadowSize: number }, playerTextures: PlayerTextures = {}) {
    const s = this.scene;
    s.background = skyTexture();
    this.fog = new THREE.Fog(ZONES[0].fog.clone(), 40, 180);
    s.fog = this.fog;
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.3, 260);
    // lights: fixed for the whole game
    const hemi = new THREE.HemisphereLight(0xdcecff, 0x8a7a62, 1.35);
    s.add(hemi);
    this.sun = new THREE.DirectionalLight(0xfff1dc, 2.1);
    this.sun.position.set(9, 22, 4);
    this.sun.target.position.set(0, 0, -14);
    this.sun.castShadow = true;
    const sh = this.sun.shadow;
    sh.mapSize.set(quality.shadowSize, quality.shadowSize);
    Object.assign(sh.camera, { left: -16, right: 16, top: 30, bottom: -30, near: 2, far: 70 });
    sh.bias = -0.0008;
    sh.normalBias = 0.03;
    s.add(this.sun, this.sun.target);

    this.buildGround();
    // poles along the track, every 16 m
    const post = new THREE.BoxGeometry(0.18, 6.9, 0.18).translate(0, 3.45, 0);
    const arm = new THREE.BoxGeometry(1.9, 0.12, 0.12).translate(-0.85, 6.6, 0);
    const lamp = new THREE.BoxGeometry(0.5, 0.14, 0.3).translate(-1.7, 6.48, 0);
    const poleGeo = mergeGeometries([post, arm, lamp])!;
    const poleMesh = new THREE.Mesh(poleGeo, new THREE.MeshLambertMaterial({ color: 0x59606b }));
    this.poles = new Instanced(poleMesh, 64, s, { cast: true, name: 'pole' });

    // obstacles from core.glb
    const node = (n: string) => {
      const o = core.scene.getObjectByName(n);
      if (!o) throw new Error('missing model ' + n);
      return o;
    };
    this.bubbleAsset = politicianBubbleTexture();
    this.specSignAsset = specSignTexture();
    for (const vk of VEHICLE_POOLS) {
      const va = vehicleSideTexture(vk);
      this.vehicleAssets.push({ kind: vk, ...va });
      this.pools[vk] = new Instanced(vehicleMesh(vk, va.texture), 36, s, { cast: true, receive: true });
    }
    this.pools.low = new Instanced(node('low'), 24, s, { cast: true, receive: true });
    this.pools.rat = new Instanced(ratMesh(), 24, s, { cast: true, receive: true });
    this.pools.plate = new Instanced(plateMesh(), 24, s, { cast: true, receive: true });
    this.pools.hurdle = new Instanced(node('hurdle'), 24, s, { cast: true, receive: true });
    this.pools.specHurdle = new Instanced(specHurdleMesh(this.specSignAsset.texture), 24, s, { cast: true, receive: true });
    this.pools.overhead = new Instanced(node('overhead'), 24, s, { cast: true, receive: true });
    this.pools.specOverhead = new Instanced(specOverheadMesh(this.specSignAsset.texture), 24, s, { cast: true, receive: true });
    this.pools.politician = new Instanced(politicianMesh(this.bubbleAsset.texture), 24, s, { cast: true, receive: true });
    this.pools.ramp = new Instanced(rampMesh(), 16, s, { cast: true, receive: true });
    this.coins = new Instanced(brickMesh(), 320, s, { cast: false });
    const glowMat = new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMat);
    glow.name = 'glow';
    this.halos = new Instanced(glow, 340, s, { colors: true });
    for (const p of this.halos.parts) p.mesh.renderOrder = 4;
    const card = (k: PowerKind) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: powerTexture(k), transparent: true, alphaTest: 0.1 }));
      m.name = 'power-' + k;
      return new Instanced(m, 4, s);
    };
    this.powerCards = { magnet: card('magnet'), shoes: card('shoes'), double: card('double') };
    this.zones = new ZoneScenery(s);

    this.player = new PlayerView(core, s, playerTextures);
    this.fx = new Fx(s);
  }

  private buildGround() {
    const s = this.scene;
    // extends from z = -270 (far ahead) to z = +150 (far behind for the title screen camera)
    const z = -GROUND_LEN / 2 + 150;
    const track = trackTexture();
    track.repeat.set(3, GROUND_LEN / LANE_W);
    const trackMesh = new THREE.Mesh(new THREE.PlaneGeometry(LANE_W * 3, GROUND_LEN), new THREE.MeshLambertMaterial({ map: track }));
    trackMesh.rotation.x = -Math.PI / 2;
    trackMesh.position.set(0, 0, z);
    trackMesh.receiveShadow = true;
    s.add(trackMesh);
    // gravel/dirt shoulder strip between the road and the sidewalk
    const edge = shoulderTexture();
    edge.repeat.set(0.5, GROUND_LEN / LANE_W);
    for (const side of [-1, 1]) {
      const w = SIDEWALK_IN - LANE_W * 1.5;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, GROUND_LEN), new THREE.MeshLambertMaterial({ map: edge }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(side * (LANE_W * 1.5 + w / 2), 0, z);
      m.receiveShadow = true;
      s.add(m);
    }
    const pave = pavingTexture();
    pave.repeat.set(2, GROUND_LEN / 1.75);
    this.paveMat = new THREE.MeshLambertMaterial({ map: pave, color: ZONES[0].pave.clone() });
    const curbMat = new THREE.MeshLambertMaterial({ color: 0x9a9286 });
    for (const side of [-1, 1]) {
      const w = SIDEWALK_OUT - SIDEWALK_IN;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, GROUND_LEN), this.paveMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(side * (SIDEWALK_IN + w / 2), 0.25, z);
      m.receiveShadow = true;
      s.add(m);
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.25, GROUND_LEN), curbMat);
      curb.position.set(side * (SIDEWALK_IN - 0.1), 0.125, z);
      curb.receiveShadow = true;
      s.add(curb);
    }
    const grass = groundTexture();
    grass.repeat.set(42, GROUND_LEN / 6);
    this.groundMat = new THREE.MeshLambertMaterial({ map: grass, color: ZONES[0].ground.clone() });
    const g = new THREE.Mesh(new THREE.PlaneGeometry(260, GROUND_LEN), this.groundMat);
    g.rotation.x = -Math.PI / 2;
    g.position.set(0, -0.02, z);
    g.receiveShadow = true;
    s.add(g);
    this.scrollTex = [track, edge, pave, grass];
  }

  /** Scenery is built procedurally in ZoneScenery; kept as no-ops for test compatibility. */
  addScenery(_gltf: GLTF) {}
  warmScenery(_renderer: THREE.WebGLRenderer) {}
  get hasScenery() {
    return true;
  }
  refreshSigns() {
    this.zones.refreshSigns();
    drawPoliticianBubble(this.bubbleAsset.canvas);
    this.bubbleAsset.texture.needsUpdate = true;
    drawSpecSign(this.specSignAsset.canvas);
    this.specSignAsset.texture.needsUpdate = true;
    for (const va of this.vehicleAssets) {
      drawVehicleSide(va.canvas, va.kind);
      va.texture.needsUpdate = true;
    }
  }

  resize(w: number, h: number) {
    this.aspect = w / h;
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
  }

  event(ev: SimEvent) {
    const fx = this.fx;
    switch (ev.type) {
      case 'coin':
        fx.burst(ev.x, ev.y, 0, 5, 0xffd75a, { speed: 2.4, up: 1.5, size: 0.4, life: 0.35, grav: 3 });
        break;
      case 'power':
        fx.burst(ev.x, ev.y, 0, 26, POWER_COLORS[ev.kind], { speed: 5, up: 2, size: 0.55, life: 0.6, grav: 2 });
        this.flash = 0.25;
        break;
      case 'land':
        if (ev.fall > 0.6) fx.burst(this.player.root.position.x, this.player.root.position.y + 0.1, 0.2, 6, 0x9a8f80, { speed: 2, up: 0.6, size: 0.5, life: 0.4, grav: 1 });
        break;
      case 'stumble':
        this.shake = 0.35;
        fx.burst(ev.x, ev.y + 1, -0.3, 10, 0xffffff, { speed: 3.5, up: 1, size: 0.35, life: 0.35 });
        break;
      case 'bump':
        this.shake = 0.15;
        break;
      case 'crash':
        this.shake = 0.8;
        fx.burst(ev.x, ev.y + 1, -0.6, 28, 0xffb347, { speed: 6, up: 2, size: 0.6, life: 0.6, grav: 5 });
        break;
    }
  }

  sync(sim: Sim, dt: number, menu: boolean) {
    this.time += dt;
    const pd = sim.d;
    const zOf = (d: number) => -(d - pd);
    // scrolling ground
    for (const t of this.scrollTex) t.offset.y = (pd / (GROUND_LEN / t.repeat.y)) % 1;
    // obstacles
    for (const k in this.pools) this.pools[k].begin();
    const movers: Ob[] = [];
    for (const o of sim.obs) {
      if (o.d0 > pd + VIEW_AHEAD || o.d1 < pd - 12) continue;
      const x = laneX(o.lane);
      if (o.kind === 'train' || o.kind === 'mtrain') {
        const pool = this.pools[VEHICLE_POOLS[o.variant % 3]];
        for (let c = 0; c < o.cars; c++) {
          const dc = o.d0 + c * (CAR_LEN + CAR_GAP) + CAR_LEN / 2;
          m4.makeTranslation(x, 0, zOf(dc));
          pool.add(m4);
        }
        if (o.kind === 'mtrain') movers.push(o);
      } else if (o.kind === 'low') {
        const zMid = zOf((o.d0 + o.d1) / 2);
        const pick = obRoll(o.id);
        if (pick < 44) {
          const dir = o.id % 2 === 0 ? 1 : -1;
          const wiggle = Math.sin(this.time * 7 + o.id * 1.7) * 0.04;
          // angled slightly toward the runner (+Z) so snout, whiskers, ears & long tail are all clearly visible
          const yaw = (dir > 0 ? -0.28 : Math.PI + 0.28) + wiggle;
          m4.makeRotationY(yaw).setPosition(x, 0, zMid);
          this.pools.rat.add(m4);
        } else if (pick < 88) {
          m4.makeTranslation(x, 0, zMid);
          this.pools.plate.add(m4);
        } else {
          m4.makeTranslation(x, 0, zMid);
          this.pools.low.add(m4);
        }
      } else if (o.kind === 'hurdle') {
        m4.makeTranslation(x, 0, zOf((o.d0 + o.d1) / 2));
        this.pools[obRoll(o.id) < 68 ? 'specHurdle' : 'hurdle'].add(m4);
      } else if (o.kind === 'overhead') {
        m4.makeTranslation(x, 0, zOf((o.d0 + o.d1) / 2));
        this.pools[obRoll(o.id) < 68 ? 'specOverhead' : 'overhead'].add(m4);
      } else if (o.kind === 'politician') {
        const talk = Math.sin(this.time * 5.5 + o.id * 1.3) * 0.06;
        m4.makeRotationY(talk).setPosition(x, 0, zOf((o.d0 + o.d1) / 2));
        this.pools.politician.add(m4);
      } else {
        m4.makeTranslation(x, 0, zOf((o.d0 + o.d1) / 2));
        this.pools[o.kind].add(m4);
      }
    }
    for (const k in this.pools) this.pools[k].end();
    // bricks + warm glow
    this.coins.begin();
    this.halos.begin();
    q.setFromEuler(e.set(0.28, this.time * 2.8, 0.14));
    const camQ = this.camera.quaternion;
    const brickGlow = new THREE.Color(1.0, 0.62, 0.25).multiplyScalar(0.5);
    for (const c of sim.coinList) {
      if (c.d > pd + VIEW_AHEAD - 20) continue;
      const z = zOf(c.d);
      m4.compose(v.set(c.x, c.y, z), q, one);
      this.coins.add(m4);
      m4.compose(v.set(c.x, c.y, z + 0.05), camQ, sc.set(1.45, 1.45, 1.45));
      this.halos.add(m4, brickGlow);
    }
    // power-up cards
    for (const k in this.powerCards) this.powerCards[k as PowerKind].begin();
    for (const p of sim.powers) {
      if (p.d > pd + VIEW_AHEAD - 20) continue;
      const z = zOf(p.d);
      const bob = Math.sin(this.time * 3 + p.d) * 0.12;
      m4.compose(v.set(laneX(p.lane), p.y + bob, z), camQ, sc.set(1.1, 1.1, 1.1));
      this.powerCards[p.kind].add(m4);
      m4.compose(v.set(laneX(p.lane), p.y + bob, z + 0.05), camQ, sc.set(2.6, 2.6, 2.6));
      this.halos.add(m4, POWER_COLORS[p.kind]);
    }
    for (const k in this.powerCards) this.powerCards[k as PowerKind].end();
    // moving trains: headlights that blink, and a band of light thrown on the track ahead of them
    // (parked trains have none, so the ones that will move can be told apart from far away)
    for (const o of movers) {
      const x = laneX(o.lane);
      const z = zOf(o.d0) + 0.08;
      const blink = 0.75 + 0.25 * Math.sin(this.time * 14 + o.id);
      const far = Math.max(0, o.d0 - pd);
      const size = 1.6 + far * 0.035; // stays readable from far away (glows are not fogged)
      for (const side of [-1, 1]) {
        const on = side < 0 ? blink : 1.75 - blink;
        m4.compose(v.set(x + side * 0.72, 0.95, z), camQ, sc.set(size, size, size));
        this.halos.add(m4, LIGHT.clone().multiplyScalar(on));
      }
      m4.compose(v.set(x, 2.9, z), camQ, sc.set(1.1, 1.1, 1.1));
      this.halos.add(m4, LIGHT_RED.clone().multiplyScalar(blink));
      const len = 18;
      m4.compose(v.set(x, 0.06, z + len / 2), FLAT, sc.set(2.2, len, 1));
      this.halos.add(m4, LIGHT.clone().multiplyScalar(0.35 + 0.15 * blink));
    }
    this.coins.end();
    this.halos.end();
    // street poles (only in built-up / school / plot zones; omitted in park woodland & wasteland)
    this.poles.begin();
    const backPoles = menu ? 128 : 16;
    const first = Math.floor((pd - backPoles) / 16) * 16;
    for (let d = first; d < pd + VIEW_AHEAD; d += 16) {
      if (zoneAt(d).poles && (!menu || d > -36)) {
        m4.makeTranslation(SIDEWALK_IN + 0.3, 0.25, zOf(d));
        this.poles.add(m4);
      }
      if (zoneAt(d + 8).poles && (!menu || d + 8 > -36)) {
        m4.makeRotationY(Math.PI).setPosition(-SIDEWALK_IN - 0.3, 0.25, zOf(d + 8));
        this.poles.add(m4);
      }
    }
    this.poles.end();
    // smooth zone atmosphere & ground palette transitions
    const zDef = zoneAt(pd);
    const blend = dt > 0 ? Math.min(1, dt * 2.2) : 1;
    this.groundMat.color.lerp(zDef.ground, blend);
    this.paveMat.color.lerp(zDef.pave, blend);
    this.fog.color.lerp(zDef.fog, blend);
    this.zones.sync(pd, VIEW_AHEAD, zOf, menu);
    // runner, camera, effects
    if (menu) this.player.menu(dt);
    this.updateCamera(sim, dt, menu);
    const speedFactor = menu || !sim.alive ? 0 : Math.max(0, Math.min(1, (sim.speed - 14) / 12));
    this.fx.update(dt, this.camera, menu || !sim.alive ? 0 : sim.speed, speedFactor);
    // power trails
    if (!menu && sim.alive) {
      const px = sim.x, py = sim.y;
      if (sim.power.shoes > 0 && Math.random() < dt * 30) this.fx.burst(px + (Math.random() - 0.5) * 0.4, py + 0.1, 0.3, 1, 0x3ee08a, { speed: 0.6, up: 0.4, size: 0.3, life: 0.4, grav: 0 });
      if (sim.power.magnet > 0 && Math.random() < dt * 20) this.fx.burst(px, py + 1.2, 0, 1, 0xff5a64, { speed: 1.5, up: 0, size: 0.25, life: 0.3, grav: 0, world: false });
      if (sim.power.double > 0 && Math.random() < dt * 12) this.fx.burst(px, py + 2.0, 0, 1, 0xffc23d, { speed: 0.8, up: 0.8, size: 0.25, life: 0.5, grav: 0, world: false });
    }
  }

  resetScenery() {
    this.groundMat.color.copy(ZONES[0].ground);
    this.paveMat.color.copy(ZONES[0].pave);
    this.fog.color.copy(ZONES[0].fog);
    this.player.reset();
  }

  private updateCamera(sim: Sim, dt: number, menu: boolean) {
    const cam = this.camera;
    const portrait = Math.max(0, Math.min(1, (1.2 - this.aspect) / 0.72));
    if (menu) {
      // in front of the runner, looking back at it; in portrait, frame the runner fully in the upper
      // portion of the screen so it stays completely visible above the start panel
      const t = this.time * 0.15;
      const wide = this.aspect > 1.25;
      cam.position.set(
        Math.sin(t) * (wide ? 0.8 : 0.55) + (wide ? -1.2 : 0),
        wide ? 1.7 : 1.7 - portrait * 0.15,
        wide ? -4.6 : -4.8 - portrait * 0.85,
      );
      cam.fov = wide ? 50 : 54 + portrait * 10;
      cam.updateProjectionMatrix();
      cam.lookAt(wide ? -2.2 : 0, wide ? 0.95 : 0.7 - portrait * 1.75, 0);
      this.camY = 0;
      return;
    }
    const target = sim.grounded ? sim.y : Math.max(sim.groundY, Math.min(sim.y, this.camY + 1.0));
    this.camY += (target - this.camY) * Math.min(1, dt * 5);
    const dist = 5.4 + portrait * 2.4;
    const height = 2.75 + portrait * 1.5;
    const sx = sim.x * 0.72;
    let ox = 0, oy = 0;
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      const a = this.shake * 0.5;
      ox = (Math.random() - 0.5) * a;
      oy = (Math.random() - 0.5) * a;
    }
    cam.position.set(sx + ox, this.camY + height + oy, dist);
    const speedFactor = Math.max(0, Math.min(1, (sim.speed - 12) / 15));
    const fov = 58 + portrait * 17 + speedFactor * 10;
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov += (fov - cam.fov) * Math.min(1, dt * 3);
      cam.updateProjectionMatrix();
    }
    cam.lookAt(sim.x * 0.85, this.camY + 1.25, -8);
  }

  takeFlash() {
    const f = this.flash;
    this.flash = 0;
    return f;
  }

  /** Put one of every instanced thing in view, so every shader (and shadow shader) compiles now, not mid-run. */
  warm(renderer: THREE.WebGLRenderer) {
    const all = [...Object.values(this.pools), this.coins, this.halos, this.poles, ...Object.values(this.powerCards), ...this.zones.allPools];
    for (const p of all) {
      p.begin();
      m4.makeTranslation(0, 1, -6);
      p.add(m4, new THREE.Color(1, 1, 1));
      p.end();
    }
    this.fx.warm(this.camera);
    for (const a of Object.values(this.player.actions)) a.play();
    renderer.compile(this.scene, this.camera);
    renderer.render(this.scene, this.camera);
    for (const a of Object.values(this.player.actions)) a.stop();
    this.player.current = null;
    for (const p of all) { p.begin(); p.end(); }
    this.fx.clear();
  }
}

/** Deterministic 0..99 roll per obstacle id for even random distribution across the entire route. */
function obRoll(id: number): number {
  let x = (id | 0) * 374761393;
  x = ((x ^ (x >>> 13)) * 1274126177) | 0;
  return ((x ^ (x >>> 16)) >>> 0) % 100;
}

/** Maps a crash event to a witty campaign-themed Game Over headline matching the exact visual obstacle hit. */
export function crashMessageKey(kind: ObKind | 'caught', obId?: number, variant = 0): Key {
  if (kind === 'politician') return 'crashPolitician';
  if (kind === 'low' && obId !== undefined) {
    const r = obRoll(obId);
    if (r < 44) return 'crashRat';
    if (r < 88) return 'crashPlate';
  }
  if ((kind === 'hurdle' || kind === 'overhead') && obId !== undefined && obRoll(obId) < 68) {
    return 'crashSpec';
  }
  if (kind === 'train' || kind === 'mtrain') {
    const v = VEHICLE_POOLS[variant % 3];
    if (v === 'truck') return 'crashTruck';
    if (v === 'container') return 'crashContainer';
    return 'crashBus';
  }
  return 'over';
}

/** Glowing ceramic building brick ("maó" / "ladrillo") replacing generic coins. */
function brickMesh() {
  const mat = new THREE.MeshLambertMaterial({ map: brickTexture(), emissive: new THREE.Color(0x5a2008) });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.32, 0.36), mat);
  m.name = 'brick';
  return m;
}

/** Themed vehicles matching the exact train hitbox (2.3 m wide × 3.4 m tall × 6.74 m long, walkable flat roof). */
function vehicleMesh(kind: VehicleKind, sideTex: THREE.Texture) {
  const g = new THREE.Group();
  g.name = kind;
  const W = 2.3, H = 3.4, L = CAR_LEN;
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0x22252a });
  const glassMat = new THREE.MeshLambertMaterial({ color: 0x3f6380 });
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff0b3 });
  const sideMat = new THREE.MeshLambertMaterial({ map: sideTex });

  // 4 chunky wheels along both sides
  const wheelParts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    for (const wz of [-L * 0.34, L * 0.34]) {
      const w = new THREE.CylinderGeometry(0.46, 0.46, 0.26, 12);
      w.rotateZ(Math.PI / 2);
      w.translate(sx * (W / 2 - 0.08), 0.46, wz);
      wheelParts.push(w);
    }
  }
  g.add(new THREE.Mesh(mergeGeometries(wheelParts)!, wheelMat));

  if (kind === 'truck') {
    // Halted construction truck ("OBRES ATURADES"): orange-yellow front cab (+Z) + cargo box up to y = 3.4 m
    const cabMat = new THREE.MeshLambertMaterial({ color: 0xeb9b1c });
    const boxMat = new THREE.MeshLambertMaterial({ color: 0xe6eaf0 });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0xc5ccd4 });
    // chassis
    g.add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.14, 0.38, L - 0.15).translate(0, 0.62, 0), wheelMat));
    // front cab at +Z (facing approaching runner)
    g.add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.08, 2.35, 1.55).translate(0, 1.98, L / 2 - 0.82), cabMat));
    // cab windshield & headlights
    g.add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.36, 0.92, 0.08).translate(0, 2.48, L / 2 - 0.02), glassMat));
    const lights = mergeGeometries([
      new THREE.BoxGeometry(0.36, 0.22, 0.08).translate(-0.74, 1.18, L / 2 - 0.02),
      new THREE.BoxGeometry(0.36, 0.22, 0.08).translate(0.74, 1.18, L / 2 - 0.02),
    ])!;
    g.add(new THREE.Mesh(lights, lightMat));
    // main cargo box (flat roof at y = 3.4 m for clean running on top)
    const boxLen = L - 1.68;
    const boxZ = -0.82;
    g.add(new THREE.Mesh(new THREE.BoxGeometry(W, 2.58, boxLen).translate(0, 2.10, boxZ), boxMat));
    // flat roof cap extending cleanly across the whole 3.4 m top
    g.add(new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, L).translate(0, H - 0.06, 0), roofMat));
    // bilingual protest signs on both sides & front upper brow
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(boxLen - 0.1, 2.42), sideMat);
      p.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      p.position.set(sx * (W / 2 + 0.02), 2.10, boxZ);
      g.add(p);
    }
    const frontSign = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.16, 1.0), sideMat);
    frontSign.position.set(0, 2.86, L / 2 - 0.03);
    g.add(frontSign);
  } else if (kind === 'container') {
    // Portable school barrack container on flatbed trailer (y = 0..3.4 m)
    const frameMat = new THREE.MeshLambertMaterial({ color: 0x3b6387 });
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0xe3e7ec });
    // flatbed platform
    g.add(new THREE.Mesh(new THREE.BoxGeometry(W, 0.34, L).translate(0, 0.70, 0), wheelMat));
    // barrack container body
    g.add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.04, 2.42, L - 0.16).translate(0, 2.08, 0), bodyMat));
    // top/bottom steel beams
    const beams = mergeGeometries([
      new THREE.BoxGeometry(W, 0.18, L).translate(0, H - 0.09, 0),
      new THREE.BoxGeometry(W, 0.14, L).translate(0, 0.92, 0),
    ])!;
    g.add(new THREE.Mesh(beams, frameMat));
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.24, 2.34), sideMat);
      p.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      p.position.set(sx * (W / 2 + 0.01), 2.12, 0);
      g.add(p);
    }
    const endSign = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.18, 1.6), sideMat);
    endSign.position.set(0, 2.12, L / 2 - 0.06);
    g.add(endSign);
  } else {
    // School bus (Autocar escolar IE Sala i Badrinas)
    const yellowMat = new THREE.MeshLambertMaterial({ color: 0xf4bd22 });
    const navyMat = new THREE.MeshLambertMaterial({ color: 0x183266 });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0xf6f7f9 });
    // bus body
    g.add(new THREE.Mesh(new THREE.BoxGeometry(W, 2.72, L - 0.08).translate(0, 1.98, 0), yellowMat));
    // flat white roof at y = 3.4 m
    g.add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.08, 0.14, L - 0.14).translate(0, H - 0.07, 0), roofMat));
    // navy bumper & front grille + panoramic windshield + destination header
    g.add(new THREE.Mesh(new THREE.BoxGeometry(W + 0.04, 0.42, 0.22).translate(0, 0.80, L / 2 - 0.05), navyMat));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.22, 1.15, 0.08).translate(0, 2.28, L / 2 - 0.01), glassMat));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.34, 0.34, 0.08).translate(0, 3.06, L / 2 - 0.01), navyMat));
    const lights = mergeGeometries([
      new THREE.BoxGeometry(0.36, 0.22, 0.08).translate(-0.76, 1.24, L / 2 - 0.01),
      new THREE.BoxGeometry(0.36, 0.22, 0.08).translate(0.76, 1.24, L / 2 - 0.01),
    ])!;
    g.add(new THREE.Mesh(lights, lightMat));
    // textured sides with windows & IE Sala i Badrinas branding
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.18, 2.52), sideMat);
      p.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      p.position.set(sx * (W / 2 + 0.02), 2.00, 0);
      g.add(p);
    }
  }

  return g;
}

/** Smooth anthropomorphic politician obstacle (~1.88 m standing figure + comic speech bubble):
 *  tailored pinstripe suit & red tie, salt-and-pepper styled hair, briefcase & mobile phone at ear. */
function politicianMesh(bubbleTex: THREE.Texture) {
  const g = new THREE.Group();
  g.name = 'politician';
  const suitMat = new THREE.MeshLambertMaterial({ color: 0x202838 });
  const torsoMat = new THREE.MeshLambertMaterial({ map: politicianSuitTexture() });
  const faceMat = new THREE.MeshLambertMaterial({ map: politicianFaceTexture() });
  const skinMat = new THREE.MeshLambertMaterial({ color: 0xecc09a });
  const shirtMat = new THREE.MeshLambertMaterial({ color: 0xf4f6fa });
  const leatherMat = new THREE.MeshLambertMaterial({ color: 0x1b1d23 });
  const blackHairMat = new THREE.MeshLambertMaterial({ color: 0x1a1d24 });
  const greyHairMat = new THREE.MeshLambertMaterial({ color: 0xb6beca });
  const goldMat = new THREE.MeshLambertMaterial({ color: 0xe0b446 });
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x7cd8ff });

  // 1) Rounded dress shoes (capsules)
  const shoes = mergeGeometries([
    new THREE.CapsuleGeometry(0.068, 0.16, 6, 10).rotateX(Math.PI / 2).scale(1.05, 0.72, 1.0).translate(-0.13, 0.055, 0.05),
    new THREE.CapsuleGeometry(0.068, 0.16, 6, 10).rotateX(Math.PI / 2).rotateY(0.16).scale(1.05, 0.72, 1.0).translate(0.14, 0.055, 0.09),
  ])!;
  g.add(new THREE.Mesh(shoes, leatherMat));

  // 2) Organic legs & arms (CapsuleGeometry with natural standing stance: left leg slightly forward,
  //    right arm relaxed holding briefcase, left arm bent bringing mobile phone up to his ear)
  const limbs = mergeGeometries([
    // right leg (straight support)
    new THREE.CapsuleGeometry(0.088, 0.34, 6, 12).translate(-0.13, 0.60, -0.01),
    new THREE.CapsuleGeometry(0.072, 0.34, 6, 12).translate(-0.13, 0.27, -0.01),
    // left leg (relaxed slight step forward)
    new THREE.CapsuleGeometry(0.088, 0.34, 6, 12).rotateX(-0.08).translate(0.13, 0.60, 0.02),
    new THREE.CapsuleGeometry(0.072, 0.34, 6, 12).rotateX(0.06).translate(0.14, 0.27, 0.04),
    // pelvis / hip bridge
    new THREE.CapsuleGeometry(0.13, 0.18, 6, 12).rotateZ(Math.PI / 2).scale(1.0, 0.85, 0.82).translate(0, 0.80, 0),
    // right arm (relaxed downward carrying briefcase)
    new THREE.CapsuleGeometry(0.074, 0.26, 6, 10).rotateZ(0.16).translate(-0.34, 1.24, 0.0),
    new THREE.CapsuleGeometry(0.064, 0.24, 6, 10).rotateZ(0.06).rotateX(-0.14).translate(-0.38, 0.96, 0.03),
    // left arm (raised & bent at elbow holding mobile phone near left ear)
    new THREE.CapsuleGeometry(0.074, 0.24, 6, 10).rotateZ(-0.52).rotateX(-0.18).translate(0.35, 1.30, 0.04),
    new THREE.CapsuleGeometry(0.062, 0.24, 6, 10).rotateZ(0.68).rotateX(-0.35).translate(0.36, 1.50, 0.12),
  ])!;
  g.add(new THREE.Mesh(limbs, suitMat));

  // Shirt cuffs at wrists
  const cuffs = mergeGeometries([
    new THREE.CylinderGeometry(0.056, 0.058, 0.06, 10).translate(-0.39, 0.83, 0.05),
    new THREE.CylinderGeometry(0.054, 0.056, 0.06, 10).rotateZ(0.68).translate(0.27, 1.61, 0.14),
    // shirt collar ring around neck
    new THREE.CylinderGeometry(0.095, 0.115, 0.07, 14).translate(0, 1.48, 0.01),
  ])!;
  g.add(new THREE.Mesh(cuffs, shirtMat));

  // 3) Sculpted tailored torso (LatheGeometry: tapered waist, broad chest & rounded shoulders, front at U=0.5)
  const torsoProfile = [
    new THREE.Vector2(0.01, 0.76),
    new THREE.Vector2(0.21, 0.78),
    new THREE.Vector2(0.20, 0.96),
    new THREE.Vector2(0.23, 1.18),
    new THREE.Vector2(0.26, 1.38),
    new THREE.Vector2(0.21, 1.46),
    new THREE.Vector2(0.10, 1.49),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 22);
  torsoGeo.rotateY(Math.PI); // puts U = 0.5 facing +Z toward the runner
  torsoGeo.scale(1.18, 1.0, 0.72);
  g.add(new THREE.Mesh(torsoGeo, torsoMat));

  // 4) Neck, sculpted oval anthropomorphic head (LatheGeometry with chin & cranium), nose, ears & hands
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.086, 0.14, 12), skinMat);
  neck.position.set(0, 1.53, 0.01);
  g.add(neck);

  const headProfile = [
    new THREE.Vector2(0.01, 1.54),
    new THREE.Vector2(0.10, 1.56),
    new THREE.Vector2(0.145, 1.62),
    new THREE.Vector2(0.168, 1.71),
    new THREE.Vector2(0.174, 1.80),
    new THREE.Vector2(0.148, 1.88),
    new THREE.Vector2(0.085, 1.92),
    new THREE.Vector2(0.01, 1.93),
  ];
  const headGeo = new THREE.LatheGeometry(headProfile, 24);
  headGeo.rotateY(Math.PI); // centers painted face at U = 0.5 facing +Z
  headGeo.scale(0.95, 1.0, 1.04);
  g.add(new THREE.Mesh(headGeo, faceMat));

  // Sculpted 3D nose, ears & rounded hands
  const skinParts = mergeGeometries([
    // nose bridge & tip
    new THREE.SphereGeometry(0.032, 8, 6).scale(0.85, 1.35, 1.15).translate(0, 1.71, 0.185),
    // left & right ears
    new THREE.SphereGeometry(0.042, 8, 6).scale(0.45, 1.25, 0.85).translate(-0.165, 1.72, 0.01),
    new THREE.SphereGeometry(0.042, 8, 6).scale(0.45, 1.25, 0.85).translate(0.165, 1.72, 0.01),
    // right hand gripping briefcase handle
    new THREE.SphereGeometry(0.062, 10, 8).scale(0.9, 1.15, 0.85).translate(-0.39, 0.78, 0.05),
    // left hand holding phone at ear
    new THREE.SphereGeometry(0.058, 10, 8).scale(0.9, 1.1, 0.85).translate(0.24, 1.66, 0.12),
  ])!;
  g.add(new THREE.Mesh(skinParts, skinMat));

  // 5) Styled organic black hair with side part, swept top wave & silver-grey salt-and-pepper temples/streaks
  const blackHair = mergeGeometries([
    new THREE.SphereGeometry(0.176, 16, 12).scale(0.98, 0.78, 1.06).translate(0, 1.84, -0.02),
    // swept executive hair wave on top
    new THREE.SphereGeometry(0.115, 12, 10).scale(1.35, 0.55, 1.12).rotateZ(-0.14).translate(0.02, 1.91, 0.04),
    new THREE.SphereGeometry(0.095, 10, 8).scale(0.85, 1.15, 0.95).translate(0, 1.75, -0.10),
  ])!;
  g.add(new THREE.Mesh(blackHair, blackHairMat));

  const greyStreaks = mergeGeometries([
    // silver-grey temples sweeping neatly above each ear
    new THREE.CapsuleGeometry(0.036, 0.09, 6, 8).rotateX(Math.PI / 2).scale(0.65, 1.2, 1.0).translate(-0.162, 1.78, 0.01),
    new THREE.CapsuleGeometry(0.036, 0.09, 6, 8).rotateX(Math.PI / 2).scale(0.65, 1.2, 1.0).translate(0.162, 1.78, 0.01),
    // silver-grey streaks woven along the swept hair wave
    new THREE.CapsuleGeometry(0.026, 0.11, 6, 8).rotateX(Math.PI / 2).rotateY(0.18).translate(-0.07, 1.93, 0.04),
    new THREE.CapsuleGeometry(0.022, 0.10, 6, 8).rotateX(Math.PI / 2).rotateY(-0.14).translate(0.07, 1.92, 0.03),
  ])!;
  g.add(new THREE.Mesh(greyStreaks, greyHairMat));

  // 6) Rounded executive leather briefcase (right hand) + curved handle + gold clasps
  const caseBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.22, 6, 12).rotateX(Math.PI / 2).scale(0.45, 1.12, 1.05), leatherMat);
  caseBody.position.set(-0.42, 0.54, 0.05);
  g.add(caseBody);

  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.016, 6, 12, Math.PI), leatherMat);
  handle.rotation.y = Math.PI / 2;
  handle.position.set(-0.42, 0.72, 0.05);
  g.add(handle);

  const clasps = mergeGeometries([
    new THREE.BoxGeometry(0.165, 0.035, 0.045).translate(-0.42, 0.67, -0.06),
    new THREE.BoxGeometry(0.165, 0.035, 0.045).translate(-0.42, 0.67, 0.16),
  ])!;
  g.add(new THREE.Mesh(clasps, goldMat));

  // 7) Sleek mobile phone held up to his left ear + glowing screen
  const phone = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.17, 0.09), leatherMat);
  phone.rotation.z = 0.22;
  phone.rotation.y = 0.25;
  phone.position.set(0.20, 1.69, 0.08);
  g.add(phone);

  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.14, 0.074), screenMat);
  screen.rotation.z = 0.22;
  screen.rotation.y = 0.25;
  screen.position.set(0.19, 1.69, 0.08);
  g.add(screen);

  // 8) Comic speech bubble above his head/mouth: "BLA BLA falses promeses..."
  const bubbleMat = new THREE.MeshBasicMaterial({ map: bubbleTex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
  const bubble = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.92), bubbleMat);
  bubble.position.set(0.32, 2.38, 0.16);
  g.add(bubble);

  return g;
}

/** School canteen plate obstacle (~1.85 m wide, tilted ~40 deg toward runner to ~0.92 m tall) with crumbs, cutlery & half-eaten bread. */
function plateMesh() {
  const g = new THREE.Group();
  g.name = 'plate';
  const ceramicMat = new THREE.MeshLambertMaterial({ color: 0xe6ebf0 });
  const topMat = new THREE.MeshLambertMaterial({ map: plateTopTexture() });
  const crustMat = new THREE.MeshLambertMaterial({ color: 0xcc8738 });
  const crumbMat = new THREE.MeshLambertMaterial({ color: 0xf4e6c4 });
  const metalMat = new THREE.MeshLambertMaterial({ color: 0xc2cbd4 });
  const trayMat = new THREE.MeshLambertMaterial({ color: 0x5c728a });

  // Subtle school tray support stand behind the tilted plate so it sits solidly on the road
  const stand = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.48, 0.16), trayMat);
  stand.position.set(0, 0.24, -0.38);
  g.add(stand);

  // Tilted plate assembly facing the runner (+Z): front rim rests at y ≈ 0.02 m, back rim reaches y ≈ 0.95 m
  const dish = new THREE.Group();
  dish.position.set(0, 0.49, 0.0);
  dish.rotation.x = 0.56; // ~32 degrees tilt toward the runner

  // Ceramic plate body + textured top surface
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.68, 0.10, 20), ceramicMat);
  dish.add(base);
  const top = new THREE.Mesh(new THREE.CircleGeometry(0.85, 20), topMat);
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.055;
  dish.add(top);

  // Half-eaten bread roll (golden crust + pale inner crumb on the bitten side with bite notches)
  const crust = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10).scale(1.15, 0.62, 0.92), crustMat);
  crust.position.set(-0.20, 0.16, 0.04);
  dish.add(crust);
  const bittenFace = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.06, 10), crumbMat);
  bittenFace.rotation.z = Math.PI / 2;
  bittenFace.scale.set(0.75, 1, 1.05);
  bittenFace.position.set(0.06, 0.15, 0.04);
  dish.add(bittenFace);
  // Two smaller curved crust lobes framing the bite mark
  const biteLobes = mergeGeometries([
    new THREE.SphereGeometry(0.10, 8, 6).translate(0.04, 0.14, -0.14),
    new THREE.SphereGeometry(0.09, 8, 6).translate(0.04, 0.14, 0.19),
  ])!;
  dish.add(new THREE.Mesh(biteLobes, crustMat));

  // 3D bread crumbs scattered across the mostly empty plate
  const crumbParts: THREE.BufferGeometry[] = [];
  for (const [cx, cz, r] of [
    [0.24, 0.14, 0.048], [0.36, -0.06, 0.042], [0.18, -0.22, 0.052], [0.42, 0.22, 0.036],
    [-0.08, 0.34, 0.040], [0.06, -0.32, 0.035], [0.28, 0.02, 0.038], [-0.36, -0.28, 0.044],
  ] as const) {
    crumbParts.push(new THREE.DodecahedronGeometry(r, 0).translate(cx, 0.085, cz));
  }
  dish.add(new THREE.Mesh(mergeGeometries(crumbParts)!, crumbMat));

  // Fork (left) and knife (right) resting on the plate rim
  const cutlery = mergeGeometries([
    // fork handle + 3 prongs
    new THREE.BoxGeometry(0.05, 0.03, 0.56).translate(-0.70, 0.09, 0.10),
    new THREE.BoxGeometry(0.13, 0.03, 0.05).translate(-0.70, 0.09, -0.18),
    new THREE.BoxGeometry(0.025, 0.03, 0.18).translate(-0.75, 0.09, -0.28),
    new THREE.BoxGeometry(0.025, 0.03, 0.18).translate(-0.70, 0.09, -0.28),
    new THREE.BoxGeometry(0.025, 0.03, 0.18).translate(-0.65, 0.09, -0.28),
    // knife handle + blade
    new THREE.BoxGeometry(0.06, 0.03, 0.72).translate(0.70, 0.09, -0.02),
  ])!;
  dish.add(new THREE.Mesh(cutlery, metalMat));

  g.add(dish);
  return g;
}

/** Hurdle-height construction barrier ("EN VENDA, ESPECULACIÓ IMMOBILIÀRIA"): open below 0.95 m to roll under, low enough to jump over. */
function specHurdleMesh(signTex: THREE.Texture) {
  const g = new THREE.Group();
  g.name = 'specHurdle';
  const postMat = new THREE.MeshLambertMaterial({ color: 0xf2b705 });
  const baseMat = new THREE.MeshLambertMaterial({ color: 0x5c626a });
  const backMat = new THREE.MeshLambertMaterial({ color: 0xdfe4ea });
  const signMat = new THREE.MeshLambertMaterial({ map: signTex });

  const bases = mergeGeometries([
    new THREE.BoxGeometry(0.28, 0.14, 0.55).translate(-1.05, 0.07, 0),
    new THREE.BoxGeometry(0.28, 0.14, 0.55).translate(1.05, 0.07, 0),
  ])!;
  g.add(new THREE.Mesh(bases, baseMat));

  const posts = mergeGeometries([
    new THREE.BoxGeometry(0.10, 1.50, 0.10).translate(-1.05, 0.80, 0),
    new THREE.BoxGeometry(0.10, 1.50, 0.10).translate(1.05, 0.80, 0),
  ])!;
  g.add(new THREE.Mesh(posts, postMat));

  const bw = 2.14, bh = 0.62, by = 1.25;
  const board = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.08), backMat);
  board.position.set(0, by, 0);
  g.add(board);

  const front = new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.04, bh - 0.04), signMat);
  front.position.set(0, by, 0.046);
  g.add(front);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.04, bh - 0.04), signMat);
  back.rotation.y = Math.PI;
  back.position.set(0, by, -0.046);
  g.add(back);

  return g;
}

/** High overhead construction barrier ("EN VENDA, ESPECULACIÓ IMMOBILIÀRIA"): open below 1.10 m to roll under, big sign up to 2.55 m. */
function specOverheadMesh(signTex: THREE.Texture) {
  const g = new THREE.Group();
  g.name = 'specOverhead';
  const postMat = new THREE.MeshLambertMaterial({ color: 0xf2b705 });
  const baseMat = new THREE.MeshLambertMaterial({ color: 0x5c626a });
  const lampMat = new THREE.MeshLambertMaterial({ color: 0xff6b1a });
  const backMat = new THREE.MeshLambertMaterial({ color: 0xdfe4ea });
  const signMat = new THREE.MeshLambertMaterial({ map: signTex });

  const bases = mergeGeometries([
    new THREE.BoxGeometry(0.32, 0.18, 0.60).translate(-1.12, 0.09, 0),
    new THREE.BoxGeometry(0.32, 0.18, 0.60).translate(1.12, 0.09, 0),
  ])!;
  g.add(new THREE.Mesh(bases, baseMat));

  const posts = mergeGeometries([
    new THREE.BoxGeometry(0.11, 2.58, 0.11).translate(-1.12, 1.35, 0),
    new THREE.BoxGeometry(0.11, 2.58, 0.11).translate(1.12, 1.35, 0),
  ])!;
  g.add(new THREE.Mesh(posts, postMat));

  // Orange construction warning beacons atop both posts
  const lamps = mergeGeometries([
    new THREE.CylinderGeometry(0.08, 0.09, 0.16, 8).translate(-1.12, 2.70, 0),
    new THREE.CylinderGeometry(0.08, 0.09, 0.16, 8).translate(1.12, 2.70, 0),
  ])!;
  g.add(new THREE.Mesh(lamps, lampMat));

  const bw = 2.24, bh = 1.36, by = 1.86;
  const board = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.10), backMat);
  board.position.set(0, by, 0);
  g.add(board);

  const front = new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.04, bh - 0.04), signMat);
  front.position.set(0, by, 0.056);
  g.add(front);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.04, bh - 0.04), signMat);
  back.rotation.y = Math.PI;
  back.position.set(0, by, -0.056);
  g.add(back);

  return g;
}

/** Stylized 3D schoolyard rat obstacle (~2.0 m wide with long wavy tail and prominent whiskers, ~0.92 m tall). */
function ratMesh() {
  const g = new THREE.Group();
  g.name = 'rat';
  const furMat = new THREE.MeshLambertMaterial({ map: ratFurTexture() });
  const darkFurMat = new THREE.MeshLambertMaterial({ color: 0x5c544e });
  const pinkMat = new THREE.MeshLambertMaterial({ color: 0xea8fa0 });
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x161618 });
  const whiteMat = new THREE.MeshLambertMaterial({ color: 0xf7f7f2 });

  // Plump arched body centered slightly toward the head (+X) so the long tail fills the -X half of the lane
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10).scale(1.42, 0.92, 0.88), furMat);
  body.position.set(0.14, 0.42, 0);
  g.add(body);

  // Haunch / rump
  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8).scale(1.1, 0.95, 0.92), furMat);
  rump.position.set(-0.22, 0.36, 0);
  g.add(rump);

  // Tapered head & snout pointing toward +X and slightly angled forward (+Z)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8).scale(1.25, 0.88, 0.85), furMat);
  head.position.set(0.64, 0.46, 0.06);
  g.add(head);

  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.46, 10), furMat);
  snout.rotation.z = -Math.PI / 2 - 0.14;
  snout.rotation.y = -0.18;
  snout.position.set(0.94, 0.43, 0.11);
  g.add(snout);

  // Bright pink button nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), pinkMat);
  nose.position.set(1.14, 0.41, 0.14);
  g.add(nose);

  // Big round rat ears (outer grey + inner pink) reaching ~0.88 m tall
  for (const side of [-1, 1]) {
    const ez = 0.06 + side * 0.20;
    const earOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 12), darkFurMat);
    earOuter.rotation.z = Math.PI / 2 - 0.25;
    earOuter.rotation.y = side * 0.35;
    earOuter.position.set(0.56, 0.72, ez);
    g.add(earOuter);

    const earInner = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.055, 10), pinkMat);
    earInner.rotation.z = Math.PI / 2 - 0.25;
    earInner.rotation.y = side * 0.35;
    earInner.position.set(0.575, 0.72, ez);
    g.add(earInner);
  }

  // Glossy dark eyes
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), darkMat);
    eye.position.set(0.79, 0.54, 0.08 + side * 0.16);
    g.add(eye);
  }

  // Two cute little white buck teeth under the snout
  const teeth = mergeGeometries([
    new THREE.BoxGeometry(0.04, 0.10, 0.045).translate(1.01, 0.30, 0.095),
    new THREE.BoxGeometry(0.04, 0.10, 0.045).translate(1.01, 0.30, 0.145),
  ])!;
  g.add(new THREE.Mesh(teeth, whiteMat));

  // Prominent fanned whiskers (3 long stiff whiskers on each side of the snout)
  const whiskParts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    for (let k = -1; k <= 1; k++) {
      const w = new THREE.BoxGeometry(0.022, 0.022, 0.42);
      w.rotateY(side * (0.28 + k * 0.16));
      w.rotateX(k * 0.18);
      w.translate(1.02, 0.40 + k * 0.04, 0.12 + side * 0.24);
      whiskParts.push(w);
    }
  }
  g.add(new THREE.Mesh(mergeGeometries(whiskParts)!, darkMat));

  // Four little pink paws on the ground
  const pawParts: THREE.BufferGeometry[] = [];
  for (const [px, pz] of [[0.46, 0.20], [0.46, -0.16], [-0.16, 0.22], [-0.16, -0.18]] as const) {
    pawParts.push(new THREE.BoxGeometry(0.22, 0.12, 0.13).translate(px, 0.06, pz));
  }
  g.add(new THREE.Mesh(mergeGeometries(pawParts)!, pinkMat));

  // Long wavy pink rat tail curving out toward the opposite side of the lane (~1.15 m long!)
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.48, 0.26, 0.0),
    new THREE.Vector3(-0.78, 0.16, -0.14),
    new THREE.Vector3(-1.05, 0.11, 0.12),
    new THREE.Vector3(-1.32, 0.14, -0.08),
    new THREE.Vector3(-1.55, 0.20, 0.05),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 18, 0.045, 7, false), pinkMat);
  g.add(tail);

  // center nose-to-tail span across the 2.5 m lane so it never clips into adjacent lanes
  for (const child of g.children) child.position.x += 0.16;

  return g;
}

/** A wedge: 0 m high at the near end (+z), the train's height at the far end (-z). */
function rampMesh() {
  const w = OB.ramp.halfW, L = OB.ramp.depth / 2, H = OB.ramp.yt;
  // near-left, near-right, far-left, far-right (bottom), far-left, far-right (top)
  const p = [
    [-w, 0, L], [w, 0, L], [-w, 0, -L], [w, 0, -L], [-w, H, -L], [w, H, -L],
  ];
  const tris: number[][] = [
    [0, 1, 5], [0, 5, 4], // slope
    [0, 4, 2], // left side
    [1, 3, 5], // right side
    [2, 4, 5], [2, 5, 3], // back
  ];
  const pos: number[] = [], uv: number[] = [];
  for (const t of tris) for (const i of t) {
    pos.push(...p[i]);
    uv.push((p[i][0] + w) / (2 * w), (L - p[i][2]) / (2 * L) * 3 + p[i][1] * 0.3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: rampTexture(), side: THREE.FrontSide }));
  m.name = 'ramp';
  return m;
}

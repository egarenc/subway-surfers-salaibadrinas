// The runner: the skinned model from core.glb, its clips mixed by game state, plus leaning, squash,
// and live switching between Boy (cap, glasses, red shoes) and Girl (no cap/glasses, twin braids, wide smile, yellow shoes).
import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Sim } from '../sim/sim';
import type { SimEvent } from '../sim/types';
import { PLAYER, JUMP_V, SUPER_JUMP_V, GRAVITY, laneX } from '../config';
import { hairTexture, girlFaceTexture } from './textures';

type Clip = 'idle' | 'run' | 'jump' | 'jumpup' | 'fall' | 'roll' | 'die' | 'runlookback';
export type CharacterId = 'boy' | 'girl';

export interface PlayerTextures {
  boy?: THREE.Texture;
  girl?: THREE.Texture;
}

/** Builds a filtered index buffer for Boy01_Body_Geo removing cap (crown, visor, button, strap) and glasses. */
function buildGirlBodyIndex(mesh: THREE.SkinnedMesh): THREE.BufferAttribute | null {
  const geo = mesh.geometry;
  const idx = geo.index;
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  const si = geo.getAttribute('skinIndex');
  const sw = geo.getAttribute('skinWeight');
  if (!idx || !pos || !uv) return null;

  const hatBoneIdx = mesh.skeleton ? mesh.skeleton.bones.findIndex((b) => b.name.includes('Hat')) : -1;
  const kept: number[] = [];

  const usesHat = (vi: number) => {
    if (hatBoneIdx < 0 || !si || !sw) return false;
    return (
      (sw.getX(vi) > 0.35 && Math.round(si.getX(vi)) === hatBoneIdx) ||
      (sw.getY(vi) > 0.35 && Math.round(si.getY(vi)) === hatBoneIdx) ||
      (sw.getZ(vi) > 0.35 && Math.round(si.getZ(vi)) === hatBoneIdx) ||
      (sw.getW(vi) > 0.35 && Math.round(si.getW(vi)) === hatBoneIdx)
    );
  };

  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i);
    const b = idx.getX(i + 1);
    const c = idx.getX(i + 2);
    const mu = (uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3;
    const mv = (uv.getY(a) + uv.getY(b) + uv.getY(c)) / 3;
    const cy = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3;

    // Cap: Hat bone, top button above skull (y > 1.825), crown circle, visor crescents & rear strap
    const isCap =
      usesHat(a) || usesHat(b) || usesHat(c) ||
      cy > 1.825 ||
      (mu < 0.21 && mv > 0.265 && mv < 0.48) ||
      (mu < 0.135 && mv > 0.195 && mv < 0.29) ||
      (mu > 0.295 && mu < 0.415 && mv > 0.285 && mv < 0.385) ||
      (mu < 0.16 && mv > 0.20 && mv < 0.515 && cy > 1.45);

    // Glasses: rim oval & side temples on the head
    const isGlasses =
      cy > 1.48 && (
        (mu > 0.405 && mu < 0.50 && mv > 0.365 && mv < 0.455) ||
        (mu < 0.03 && mv > 0.53 && mv < 0.72)
      );

    if (isCap || isGlasses) continue;
    kept.push(a, b, c);
  }
  return new THREE.Uint16BufferAttribute(kept, 1);
}

/** Builds a fitted light-brown/blonde crown + long slender twin braided pigtails in mixamorig:Head local space (cm). */
function buildGirlHair() {
  const group = new THREE.Group();
  group.name = 'girlHair';
  const hairMat = new THREE.MeshLambertMaterial({ map: hairTexture() });
  const tieMat = new THREE.MeshLambertMaterial({ color: 0x1ea84b }); // school green hair ties contrasting nicely with blonde-brown hair

  // Fitted crown & back hair dome hugging the skull naturally without inflating the head
  const capParts: THREE.BufferGeometry[] = [
    new THREE.SphereGeometry(19.8, 18, 14).scale(1.02, 0.96, 1.02).translate(0, 24.8, -1.8),
    // gentle middle-parted crown waves sweeping toward each pigtail
    new THREE.SphereGeometry(12.2, 12, 10).scale(1.05, 0.68, 1.16).translate(-7.2, 33.4, 0.8),
    new THREE.SphereGeometry(12.2, 12, 10).scale(1.05, 0.68, 1.16).translate(7.2, 33.4, 0.8),
    // neat side locks sweeping back behind the ears into the pigtails
    new THREE.SphereGeometry(6.6, 10, 8).scale(0.82, 1.35, 1.15).translate(-17.8, 20.8, 1.2),
    new THREE.SphereGeometry(6.6, 10, 8).scale(0.82, 1.35, 1.15).translate(17.8, 20.8, 1.2),
    // clean back nape coverage
    new THREE.SphereGeometry(14.8, 12, 10).scale(1.08, 0.82, 0.80).translate(0, 14.0, -9.2),
  ];
  const crown = new THREE.Mesh(mergeGeometries(capParts)!, hairMat);
  crown.castShadow = true;
  group.add(crown);

  // Long, slender, well-defined twin braided pigtails falling visibly past the shoulders (visible front & back)
  const makeBraid = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 19.2, 17.5, -2.8);

    // Upper green hair tie at the base of the pigtail
    const topTie = new THREE.Mesh(new THREE.TorusGeometry(3.8, 1.25, 8, 14), tieMat);
    topTie.rotation.y = side * 0.45;
    topTie.rotation.x = Math.PI / 2 - 0.2;
    pivot.add(topTie);

    // 13 tightly woven herringbone braid links tapering smoothly down ~50 cm along the side of the shoulder
    const linkParts: THREE.BufferGeometry[] = [];
    const steps = 13;
    const pathPt = (k: number) => {
      // Gentle S-curve outward around neck/shoulder then straight down, slightly forward so clearly visible from the front too
      const x = side * (1.8 + Math.sin(k * Math.PI * 0.85) * 4.2 + k * 0.8);
      const y = -2.2 - k * 48.0;
      const z = -0.6 + Math.sin(k * Math.PI * 0.7) * 3.2 - k * 1.8;
      return { x, y, z };
    };

    for (let i = 0; i < steps; i++) {
      const k = i / (steps - 1);
      const p = pathPt(k);
      const r = 3.55 - k * 1.55;
      // Left & right criss-crossed chevron lobes forming a clean continuous braid
      const a = new THREE.SphereGeometry(r, 9, 7);
      a.scale(0.86, 1.28, 0.76);
      a.rotateZ(side * 0.46);
      a.translate(p.x - 1.05 * (1 - k * 0.4), p.y, p.z + 0.45);
      linkParts.push(a);

      const b = new THREE.SphereGeometry(r, 9, 7);
      b.scale(0.86, 1.28, 0.76);
      b.rotateZ(-side * 0.46);
      b.translate(p.x + 1.05 * (1 - k * 0.4), p.y - 1.75, p.z - 0.45);
      linkParts.push(b);
    }

    // Soft teardrop hair tassel below the bottom hair tie (~10 cm extra length -> total ~60 cm long braids!)
    const end = pathPt(1);
    const tasselTop = new THREE.SphereGeometry(2.5, 9, 7);
    tasselTop.scale(0.95, 1.55, 0.85);
    tasselTop.translate(end.x, end.y - 4.4, end.z);
    linkParts.push(tasselTop);

    const tasselTip = new THREE.SphereGeometry(1.5, 8, 6);
    tasselTip.scale(0.8, 2.2, 0.75);
    tasselTip.translate(end.x, end.y - 8.2, end.z);
    linkParts.push(tasselTip);

    const braidMesh = new THREE.Mesh(mergeGeometries(linkParts)!, hairMat);
    braidMesh.castShadow = true;
    pivot.add(braidMesh);

    // Bottom green hair tie securing the end of the braid
    const botTie = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.85, 8, 12), tieMat);
    botTie.rotation.x = Math.PI / 2;
    botTie.position.set(end.x, end.y - 1.6, end.z);
    pivot.add(botTie);

    return pivot;
  };

  const leftBraid = makeBraid(1);
  const rightBraid = makeBraid(-1);
  group.add(leftBraid, rightBraid);
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.frustumCulled = false;
  });
  group.visible = false;
  return { group, leftBraid, rightBraid };
}

export class PlayerView {
  root = new THREE.Group();
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions = {} as Record<Clip, THREE.AnimationAction>;
  current: Clip | null = null;
  character: CharacterId = 'boy';

  private bodyMesh: THREE.SkinnedMesh | null = null;
  private bodyMat: THREE.MeshLambertMaterial | null = null;
  private boyIndex: THREE.BufferAttribute | null = null;
  private girlIndex: THREE.BufferAttribute | null = null;
  private boyBodyTex: THREE.Texture | null = null;
  private girlBodyTex: THREE.Texture | null = null;
  private mouthMat: THREE.MeshLambertMaterial | null = null;
  private browsMat: THREE.MeshLambertMaterial | null = null;
  private boyFaceTex: THREE.Texture | null = null;
  private girlFaceTex: THREE.CanvasTexture | null = null;
  private girlHair: THREE.Group | null = null;
  private leftBraid: THREE.Group | null = null;
  private rightBraid: THREE.Group | null = null;

  private lean = 0;
  private leanV = 0;
  private yaw = 0;
  private yawV = 0;
  private squash = 0;
  private stumbleT = 0;
  private menuT = 0;
  private runT = 0;

  constructor(gltf: GLTF, scene: THREE.Scene, textures: PlayerTextures = {}) {
    const model = gltf.scene.getObjectByName('player')!;
    model.removeFromParent();
    // keep the armature's own transform; turn a holder instead (the model faces +Z, the run goes toward -Z)
    const holder = new THREE.Group();
    holder.rotation.y = Math.PI;
    holder.add(model);
    this.model = holder;

    model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = false;
      m.frustumCulled = false;
      const mat = m.material as THREE.MeshLambertMaterial;
      if (m.name === 'Boy01_Body_Geo' || mat.name === 'Boy01_Body_MAT1') {
        this.bodyMesh = m as THREE.SkinnedMesh;
        this.bodyMat = mat;
        this.boyIndex = m.geometry.index;
        this.girlIndex = buildGirlBodyIndex(m as THREE.SkinnedMesh);
        if (textures.boy) {
          mat.map?.dispose();
          mat.map = textures.boy;
          mat.needsUpdate = true;
        }
        this.boyBodyTex = mat.map;
        this.girlBodyTex = textures.girl || mat.map;
      } else if (m.name === 'h_Geo' || mat.name === 'Boy01_Mouth_MAT2') {
        this.mouthMat = mat;
        this.boyFaceTex = mat.map;
        if (mat.map && !this.girlFaceTex) this.girlFaceTex = girlFaceTexture(mat.map);
      } else if (m.name === 'Boy01_Brows_Geo' || mat.name === 'Boy01_Brows_MAT2') {
        this.browsMat = mat;
        if (mat.map && !this.boyFaceTex) this.boyFaceTex = mat.map;
        if (mat.map && !this.girlFaceTex) this.girlFaceTex = girlFaceTexture(mat.map);
      }
    });

    // GLTFLoader strips ':' from node names (mixamorig:Head -> mixamorigHead), so match by suffix
    let headBone: THREE.Object3D | null = null;
    model.traverse((o) => {
      if (!headBone && /Head$/.test(o.name)) headBone = o;
    });
    if (headBone) {
      const hair = buildGirlHair();
      this.girlHair = hair.group;
      this.leftBraid = hair.leftBraid;
      this.rightBraid = hair.rightBraid;
      (headBone as THREE.Object3D).add(hair.group);
    }

    this.root.add(holder);
    scene.add(this.root);
    this.mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) {
      const name = clip.name as Clip;
      const a = this.mixer.clipAction(clip);
      if (['jump', 'jumpup', 'roll', 'die', 'runlookback'].includes(name)) {
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
      }
      this.actions[name] = a;
    }
  }

  setCharacter(char: CharacterId) {
    this.character = char;
    const isGirl = char === 'girl';
    if (this.bodyMesh && this.boyIndex && this.girlIndex) {
      this.bodyMesh.geometry.setIndex(isGirl ? this.girlIndex : this.boyIndex);
    }
    if (this.bodyMat) {
      const nextTex = isGirl ? this.girlBodyTex : this.boyBodyTex;
      if (nextTex && this.bodyMat.map !== nextTex) {
        this.bodyMat.map = nextTex;
        this.bodyMat.needsUpdate = true;
      }
    }
    const nextFace = isGirl ? this.girlFaceTex : this.boyFaceTex;
    if (this.mouthMat && nextFace && this.mouthMat.map !== nextFace) {
      this.mouthMat.map = nextFace;
      this.mouthMat.needsUpdate = true;
    }
    if (this.browsMat && nextFace && this.browsMat.map !== nextFace) {
      this.browsMat.map = nextFace;
      this.browsMat.needsUpdate = true;
    }
    if (this.girlHair) this.girlHair.visible = isGirl;
  }

  private spring(dt: number, target: number, k: 'lean' | 'yaw', kv: 'leanV' | 'yawV', stiff: number, damp: number) {
    const c = 2 * Math.sqrt(stiff) * damp;
    let t = Math.min(dt, 0.05);
    while (t > 0) {
      const h = Math.min(t, 1 / 120);
      this[kv] += (stiff * (target - this[k]) - c * this[kv]) * h;
      this[k] += this[kv] * h;
      t -= h;
    }
  }

  play(name: Clip, fade = 0.12, timeScale = 1) {
    const next = this.actions[name];
    if (!next) return;
    next.timeScale = timeScale;
    if (this.current === name && next.isRunning()) return;
    next.reset().setEffectiveWeight(1).fadeIn(fade).play();
    const prev = this.current ? this.actions[this.current] : null;
    if (prev && prev !== next) prev.fadeOut(fade);
    this.current = name;
  }

  reset() {
    this.mixer.stopAllAction();
    this.current = null;
    this.lean = 0;
    this.leanV = 0;
    this.yaw = 0;
    this.yawV = 0;
    this.squash = 0;
    this.stumbleT = 0;
    this.root.scale.set(1, 1, 1);
    this.root.rotation.set(0, 0, 0);
  }

  menu(dt: number) {
    this.menuT += dt;
    this.play('idle', 0.3);
    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, Math.sin(this.menuT * 0.4) * 0.25, 0); // faces -Z, toward the title-screen camera
    if (this.leftBraid && this.rightBraid) {
      const sway = Math.sin(this.menuT * 1.8) * 0.035;
      this.leftBraid.rotation.set(-0.04, 0, 0.04 + sway);
      this.rightBraid.rotation.set(-0.04, 0, -0.04 + sway);
    }
    this.mixer.update(dt);
  }

  update(sim: Sim, dt: number, events: SimEvent[]) {
    this.root.rotation.y = 0;
    for (const e of events) {
      if (e.type === 'jump') {
        const v0 = e.super ? SUPER_JUMP_V : JUMP_V;
        const air = (2 * v0) / GRAVITY;
        const d = this.actions.jump.getClip().duration;
        this.play('jump', 0.06, d / (air * 1.1));
      } else if (e.type === 'slide') {
        this.play('roll', 0.06, this.actions.roll.getClip().duration / (PLAYER.slideTime * 1.05));
      } else if (e.type === 'land') {
        this.squash = Math.min(0.22, 0.08 + e.fall * 0.04);
      } else if (e.type === 'stumble') {
        this.stumbleT = 0.55;
        this.play('runlookback', 0.08, 1.8);
      } else if (e.type === 'crash') {
        this.play('die', 0.08, 1.2);
      }
    }
    this.stumbleT = Math.max(0, this.stumbleT - dt);
    if (sim.alive) {
      const busy = (this.current === 'jump' && !sim.grounded) || (this.current === 'roll' && sim.sliding) || this.stumbleT > 0;
      if (!busy) {
        if (!sim.grounded && sim.vy < -3 && this.current !== 'jump') this.play('fall', 0.15);
        else if (sim.grounded && !sim.sliding) this.play('run', 0.12, 0.9 + sim.speed / 22);
      }
      if (this.current === 'roll' && !sim.sliding && sim.grounded) this.play('run', 0.1, 0.9 + sim.speed / 22);
    }
    const toGo = laneX(sim.lane) - sim.x;
    const dir = sim.alive && Math.abs(toGo) > 0.35 ? Math.sign(toGo) : 0;
    const air = sim.grounded ? 1 : 0.6;
    this.spring(dt, dir * air, 'lean', 'leanV', 700, 0.7);
    this.spring(dt, dir * 0.44 * air, 'yaw', 'yawV', 1000, 0.62);
    this.squash = Math.max(0, this.squash - dt * 1.4);
    this.root.position.set(sim.x, sim.y, 0);
    this.root.rotation.z = -this.lean * 0.18;
    this.model.rotation.y = Math.PI - this.yaw;
    const sq = this.squash;
    this.root.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
    // lively twin-braid secondary motion while running, jumping, and dodging
    if (this.leftBraid && this.rightBraid && this.character === 'girl') {
      this.runT += dt * (sim.alive ? 8 + sim.speed * 0.35 : 0);
      const kick = sim.alive ? 0.18 + Math.min(0.28, sim.speed * 0.01) + Math.max(-0.25, Math.min(0.35, -sim.vy * 0.03)) : 0;
      const bounce = Math.sin(this.runT) * 0.09;
      this.leftBraid.rotation.set(kick + bounce, 0, 0.08 - this.lean * 0.25);
      this.rightBraid.rotation.set(kick - bounce, 0, -0.08 - this.lean * 0.25);
    }
    this.mixer.update(dt);
  }
}

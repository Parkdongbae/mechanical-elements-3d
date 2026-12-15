// ★ 크레인 조종 체험(전용 장면): 바깥 조선소에서 골리앗 크레인의 세 축(주행·횡행·권상)을 조종해
// 선체 블록 다섯 개를 도크 안 자리에 차례로 올린다. 매단 블록은 두 방향으로 흔들리는 진자(sim.ts).
// 내려놓을 때 자리 오차·흔들림·내리는 속도로 판정 → 맞으면 용접 불꽃과 함께 붙는다.
// 다 올리면 진수 장면: 도크에 물이 차고(부력) 배가 떠올라 문이 열리고 예인선이 끌어낸다.
// 쉬움(흔들림 보조)/보통, 「시범 보기」(흔들림 없는 속도 계획으로 컴퓨터가 옮김).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { Drone, sfx } from '../../../../musk/kit/audio';
import { Particles, glowSprite } from '../../../../musk/kit/fx';
import { backdropTexture } from '../../../../musk/kit/env';
import { css } from '../../../../musk/kit/text';
import { CRANE_TEXT, type FailReason } from './data';
import { CraneRig, Autopilot, clamp, type RigCmd } from './sim';
import { buildCraneModel, PIVOT_Y, HOOK_MAX_Y, RAIL_Z, type CraneModel } from './model';
import { blockAssets, buildLoad, prebuiltGeometry, type BlockAsset, type Load } from './blocks';
import { hullMaterial, seamCurve, SHIP } from './hull';
import { buildYard, type YardWorld } from './world';
import { DOCK, SEA_Y, SEAT_Y, DECK_Y, SHIP_X0, QUAY_END, BED_Y, PREBUILT } from './layout';
import { CraneHud, type Btn } from './hud';
import { Members } from './geom';

const T = CRANE_TEXT.play;
const REC_KEY = 'chung-crane-v1';
/** 화면 1초 = 체험 TIME_K 초(긴 줄의 느린 흔들림을 기다리지 않게) */
const TIME_K = 2.0;
const SUB = 1 / 120;
/** 진수: 빈 배가 잠기는 깊이(모형 값) */
const DRAFT = 4.6;

type Mode = 'menu' | 'play' | 'place' | 'crash' | 'launch' | 'result';
type Level = 0 | 1;

interface Ob {
  b: THREE.Box3;
  kind: 'ground' | 'bed' | 'hull' | 'staged' | 'leg' | 'gate';
  id?: string;
}

interface Rec {
  tries: number;
  wins: number;
  best?: number;
}

declare global {
  interface Window {
    /** 크레인 체험 검증 훅(체험이 열려 있을 때만) */
    __crane?: {
      state(): unknown;
      start(level: number, demo: boolean): void;
      menu(): void;
      speed(k: number): void;
      hold(b: string, on: boolean): void;
      view(top: boolean): void;
      skip(): void;
      retry(): void;
      cam(yaw: number, pitch: number, zoom: number): void;
    };
  }
}

const smooth = (k: number): number => {
  const c = clamp(k, 0, 1);
  return c * c * (3 - 2 * c);
};

function loadRecs(): Record<string, Rec> {
  try {
    return JSON.parse(localStorage.getItem(REC_KEY) || '{}') as Record<string, Rec>;
  } catch {
    return {};
  }
}
function saveRecs(r: Record<string, Rec>): void {
  try {
    localStorage.setItem(REC_KEY, JSON.stringify(r));
  } catch {
    void 0;
  }
}

const LIM = { easy: { tol: 1.5, vOk: 0.7, hOk: 0.6, vHard: 1.45, hHard: 1.4, damp: 0.55 }, normal: { tol: 0.6, vOk: 0.45, hOk: 0.35, vHard: 1.2, hHard: 1.0, damp: 0.015 } };

export class CranePlay implements Experience {
  private x: ExperienceCtx | null = null;
  private world: THREE.Group | null = null;
  private yard!: YardWorld;
  private crane!: CraneModel;
  private assets: BlockAsset[] = [];
  private loads: Load[] = [];
  private ship!: THREE.Group;
  private prebuilt!: THREE.Mesh;
  private ghost!: THREE.Group;
  private ghostMats: THREE.Material[] = [];
  private guide!: THREE.Mesh;
  private guideDot!: THREE.Mesh;
  private seams: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; curve: THREE.CatmullRomCurve3; born: number }[] = [];
  private transporters!: THREE.Group;
  private tugs: THREE.Group[] = [];
  private towLines!: THREE.InstancedMesh;
  private sparks!: Particles;
  private dust!: Particles;
  private spray!: Particles;
  private wake!: Particles;
  private weldLight!: THREE.PointLight;
  private weldGlow!: THREE.Sprite;
  private hullMat!: THREE.MeshStandardMaterial;
  private pmrem: THREE.PMREMGenerator | null = null;
  private envMap: THREE.Texture | null = null;

  private rig: CraneRig;
  private hud: CraneHud | null = null;
  private mode: Mode = 'menu';
  private level: Level = 0;
  private demo = false;
  private pilot: Autopilot | null = null;
  private idx = 0;
  private placed: boolean[] = [];
  private restL = 0;
  private obs: Ob[] = [];
  private keys: Record<Btn, boolean> = { left: false, right: false, fwd: false, back: false, up: false, down: false };
  private hooked: Record<string, boolean> = {};
  private timeMul = 1;
  private simT = 0;
  private modeT = 0;
  private placeFrom = new THREE.Vector3();
  private placeRot = new THREE.Euler();
  private weldT = -1;
  private weldSeam = 0;
  private crashReason: FailReason | null = null;
  private stats = { errs: [] as number[], maxSway: 0, fails: 0, t0: 0 };
  private launchStep = -1;
  private floated = false;
  private topView = false;
  private cueHold = 0;
  private lifted = false;
  private cueText: [string, '' | 'good' | 'warn' | 'bad'] = ['', ''];

  // 카메라
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camInit = false;
  private yawOff = 0;
  private pitchOff = 0;
  private zoom = 1;
  private shake = 0;
  private orbitT = 0;
  private drag: { id: number; x: number; y: number } | null = null;
  private motor = new Drone('sawtooth', 0.6);
  private water = new Drone('triangle', 1.0);
  private panelTimer = 0;
  private mapTimer = 0;

  private saved: {
    bg: THREE.Scene['background'];
    fog: THREE.Scene['fog'];
    env: THREE.Texture | null;
    envI: number;
    envRot: THREE.Euler;
    exposure: number;
    near: number;
    far: number;
    floors: number[];
    shadow: boolean;
  } | null = null;

  constructor(private kit: HallKit) {
    this.rig = new CraneRig({
      pivotY: PIVOT_Y,
      gxMin: -160,
      gxMax: 118,
      tzMin: -44,
      tzMax: 48,
      Lmin: PIVOT_Y - HOOK_MAX_Y,
      Lmax: PIVOT_Y - 2,
      vG: 3.6,
      vT: 2.4,
      vH: 1.5,
      aG: 0.42,
      aT: 0.38,
      aH: 0.9
    });
  }

  // ───────── 장면 만들기(처음 한 번) ─────────

  private build(): THREE.Group {
    const w = new THREE.Group();
    w.name = 'crane-play-world';
    this.yard = buildYard({ lite: this.kit.quality === 'low' });
    w.add(this.yard.group);
    this.crane = buildCraneModel({ railFrom: -185, railTo: QUAY_END - 2, ropeR: 0.22, lite: this.kit.quality === 'low' });
    w.add(this.crane.root);
    // 배(미리 올린 블록 + 놓인 블록을 담는다 — 진수 때 함께 움직인다)
    this.hullMat = hullMaterial();
    this.ship = new THREE.Group();
    this.ship.name = 'ship';
    w.add(this.ship);
    this.prebuilt = new THREE.Mesh(prebuiltGeometry(), this.hullMat);
    this.prebuilt.castShadow = this.prebuilt.receiveShadow = true;
    this.ship.add(this.prebuilt);
    // 블록 다섯
    this.assets = blockAssets();
    const rigMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.4, roughness: 0.5 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xb9a37a, metalness: 0.85, roughness: 0.3 });
    this.loads = this.assets.map((a) => {
      const l = buildLoad(a, this.hullMat, rigMat, steel);
      w.add(l.group);
      return l;
    });
    // 운반차(대기 블록 아래)
    this.transporters = new THREE.Group();
    const bodies = new Members();
    const wheels: THREE.Matrix4[] = [];
    for (const a of this.assets) {
      const [sx, sz] = a.def.stage;
      const lx = a.half.x * 2 - 6;
      bodies.box([sx, BED_Y - 0.45, sz], [lx, 0.9, 12]);
      for (let x = -lx / 2 + 1.2; x <= lx / 2 - 1.2; x += 2.4) {
        for (const s of [-1, 1]) for (const k of [2.2, 4.6]) wheels.push(new THREE.Matrix4().makeTranslation(sx + x, 0.45, sz + s * k));
      }
    }
    this.transporters.add(bodies.build(new THREE.MeshStandardMaterial({ color: 0xd4a52a, metalness: 0.3, roughness: 0.55 })));
    const wg = new THREE.CylinderGeometry(0.45, 0.45, 0.5, 14);
    wg.rotateX(Math.PI / 2);
    const wm = new THREE.InstancedMesh(wg, new THREE.MeshStandardMaterial({ color: 0x1c1d1f, roughness: 0.9 }), wheels.length);
    wheels.forEach((m, i) => wm.setMatrixAt(i, m));
    this.transporters.add(wm);
    w.add(this.transporters);
    // 목표 윤곽(반투명 블록 + 모서리 선)
    this.ghost = new THREE.Group();
    w.add(this.ghost);
    // 블록 아래 내림선 + 바닥 점
    this.guide = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.75, depthWrite: false }));
    this.guide.renderOrder = 6;
    w.add(this.guide);
    this.guideDot = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.8, 28), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
    this.guideDot.rotation.x = -Math.PI / 2;
    this.guideDot.renderOrder = 6;
    w.add(this.guideDot);
    // 예인선 둘 + 끄는 줄
    for (let i = 0; i < 2; i++) {
      const tg = buildTug();
      tg.visible = false;
      w.add(tg);
      this.tugs.push(tg);
    }
    this.towLines = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.18, 1, 6, 1, true), new THREE.MeshStandardMaterial({ color: 0xe9e2cf, roughness: 0.8 }), 2);
    this.towLines.visible = false;
    this.towLines.frustumCulled = false;
    w.add(this.towLines);
    // 효과
    this.sparks = new Particles({ kind: 'glow', count: 420, rate: 260, life: [0.35, 1.1], size: [2.4, 0.4], velocity: [0, 5, 0], spread: 7, gravity: -9.8, drag: 0.4, radius: 0.3, opacity: 1, color: 0xffb347 });
    this.sparks.emitting = false;
    this.dust = new Particles({ kind: 'smoke', count: 260, rate: 0, life: [1.2, 3.2], size: [3, 14], velocity: [0, 2.5, 0], spread: 7, gravity: 0.4, drag: 1.2, radius: 8, opacity: 0.5, color: 0xb9b2a4 });
    this.dust.emitting = false;
    this.spray = new Particles({ kind: 'smoke', count: 380, rate: 190, life: [0.8, 2.0], size: [2, 9], velocity: [-14, 5, 0], spread: 4, gravity: -6, drag: 0.6, radius: 1.5, opacity: 0.6, color: 0xf2f6f8 });
    this.spray.emitting = false;
    this.wake = new Particles({ kind: 'smoke', count: 260, rate: 90, life: [1.2, 3.0], size: [2, 10], velocity: [0, 1.5, 0], spread: 2.5, gravity: -0.5, drag: 0.8, radius: 2.5, opacity: 0.5, color: 0xf4f7f8 });
    this.wake.emitting = false;
    w.add(this.sparks, this.dust, this.spray, this.wake);
    this.weldLight = new THREE.PointLight(0xffa040, 0, 60, 1.6);
    this.weldGlow = glowSprite(0xffc070, 6, 0);
    w.add(this.weldLight, this.weldGlow);
    w.visible = false;
    return w;
  }

  // ───────── 들어가기·나가기 ─────────

  enter(x: ExperienceCtx): void {
    this.x = x;
    if (!this.world) this.world = this.build();
    const w = this.world;
    w.visible = false;
    x.isolate(w);
    w.visible = true;
    const k = this.kit;
    const scene = k.scene;
    const cam = k.camera;
    const rnd = k.renderer;
    this.saved = {
      bg: scene.background,
      fog: scene.fog,
      env: scene.environment,
      envI: scene.environmentIntensity,
      envRot: scene.environmentRotation.clone(),
      exposure: rnd.toneMappingExposure,
      near: cam.near,
      far: cam.far,
      floors: k.floors.map((f) => f.strength),
      shadow: rnd.shadowMap.enabled
    };
    for (const f of k.floors) f.strength = 0;
    rnd.shadowMap.enabled = true;
    scene.background = new THREE.Color(this.yard.bg);
    scene.fog = new THREE.Fog(this.yard.bg, 450, 2300);
    scene.environmentIntensity = 0.75;
    rnd.toneMappingExposure = 1.0;
    cam.near = 0.5;
    cam.far = 9000;
    cam.updateProjectionMatrix();
    this.applyEnv();
    this.hud = new CraneHud(x.layer, css(this.kit.color), () => this.toggleView());
    window.addEventListener('keydown', this.onKey, true);
    window.addEventListener('keyup', this.onKeyUp, true);
    window.addEventListener('blur', this.onBlur);
    const cv = rnd.domElement;
    cv.addEventListener('pointerdown', this.onPD);
    window.addEventListener('pointermove', this.onPM);
    window.addEventListener('pointerup', this.onPU);
    cv.addEventListener('wheel', this.onWheel, { passive: true });
    this.installHook();
    this.camInit = false;
    this.toMenu();
  }

  exit(): void {
    const sv = this.saved;
    const k = this.kit;
    if (sv) {
      k.scene.background = sv.bg;
      k.scene.fog = sv.fog;
      k.scene.environment = sv.env;
      k.scene.environmentIntensity = sv.envI;
      k.scene.environmentRotation.copy(sv.envRot);
      k.renderer.toneMappingExposure = sv.exposure;
      k.renderer.shadowMap.enabled = sv.shadow;
      k.camera.near = sv.near;
      k.camera.far = sv.far;
      k.camera.updateProjectionMatrix();
      k.floors.forEach((f, i) => (f.strength = sv.floors[i] ?? f.strength));
    }
    this.saved = null;
    window.removeEventListener('keydown', this.onKey, true);
    window.removeEventListener('keyup', this.onKeyUp, true);
    window.removeEventListener('blur', this.onBlur);
    const cv = k.renderer.domElement;
    cv.removeEventListener('pointerdown', this.onPD);
    window.removeEventListener('pointermove', this.onPM);
    window.removeEventListener('pointerup', this.onPU);
    cv.removeEventListener('wheel', this.onWheel);
    this.motor.stop();
    this.water.stop();
    this.hud?.dispose();
    this.hud = null;
    if (window.__crane) delete window.__crane;
    this.releaseKeys();
    this.timeMul = 1;
    if (this.world) this.world.visible = false;
    this.x = null;
  }

  /** 관을 나갈 때 — kit 밖 자원(환경 지도) */
  dispose(): void {
    this.envMap?.dispose();
    this.envMap = null;
    this.pmrem?.dispose();
    this.pmrem = null;
    this.motor.stop();
    this.water.stop();
    for (const a of this.assets) a.geo.dispose();
  }

  private applyEnv(): void {
    if (!this.envMap) {
      const tex = backdropTexture('day');
      const img = tex.image as HTMLImageElement | undefined;
      if (img && img.complete && img.naturalWidth > 0) {
        this.pmrem ??= new THREE.PMREMGenerator(this.kit.renderer);
        this.envMap = this.pmrem.fromEquirectangular(tex).texture;
      }
    }
    this.kit.scene.environment = this.envMap;
    this.kit.scene.environmentRotation.set(0, 0.6 - Math.PI / 2, 0);
  }

  // ───────── 입력 ─────────

  private keyMap(c: string): Btn | null {
    if (c === 'ArrowLeft' || c === 'KeyA') return 'left';
    if (c === 'ArrowRight' || c === 'KeyD') return 'right';
    if (c === 'ArrowUp' || c === 'KeyW') return 'fwd';
    if (c === 'ArrowDown' || c === 'KeyS') return 'back';
    if (c === 'KeyQ' || c === 'PageUp') return 'up';
    if (c === 'KeyE' || c === 'PageDown') return 'down';
    return null;
  }
  private onKey = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (this.mode !== 'play' && this.mode !== 'crash' && this.mode !== 'place') return;
    if (e.code === 'KeyC') {
      this.toggleView();
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const b = this.keyMap(e.code);
    if (!b) return;
    this.keys[b] = true;
    // 박물관 걷기·[E] 키가 체험 밖으로 새지 않게
    e.preventDefault();
    e.stopPropagation();
  };
  private onKeyUp = (e: KeyboardEvent): void => {
    const b = this.keyMap(e.code);
    if (b) this.keys[b] = false;
  };
  private onBlur = (): void => this.releaseKeys();
  private releaseKeys(): void {
    for (const k of Object.keys(this.keys) as Btn[]) this.keys[k] = false;
    this.hooked = {};
    this.hud?.releaseAll();
  }
  private onPD = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  private onPM = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    const h = Math.max(320, window.innerHeight);
    this.yawOff = clamp(this.yawOff - ((e.clientX - d.x) / h) * 2.4, -1.2, 1.2);
    this.pitchOff = clamp(this.pitchOff + ((e.clientY - d.y) / h) * 1.6, -0.25, 0.8);
    d.x = e.clientX;
    d.y = e.clientY;
  };
  private onPU = (e: PointerEvent): void => {
    if (this.drag?.id === e.pointerId) this.drag = null;
  };
  private onWheel = (e: WheelEvent): void => {
    this.zoom = clamp(this.zoom * (1 + Math.sign(e.deltaY) * 0.1), 0.45, 2.2);
  };
  private held(b: Btn): boolean {
    return this.keys[b] || !!this.hud?.held[b] || !!this.hooked[b];
  }
  private toggleView(): void {
    this.topView = !this.topView;
    this.hud?.setViewLabel(this.topView);
    this.pitchOff = 0;
    sfx('blip', 0.5);
  }

  // ───────── 상태 ─────────

  private get lim(): (typeof LIM)['easy'] {
    return this.level === 0 ? LIM.easy : LIM.normal;
  }
  private get asset(): BlockAsset {
    return this.assets[this.idx]!;
  }
  private get load(): Load {
    return this.loads[this.idx]!;
  }

  /** 모든 블록을 대기 자리에, 미리 올린 조각만 도크에 */
  private resetYard(): void {
    this.placed = this.assets.map(() => false);
    for (const [i, l] of this.loads.entries()) {
      const a = this.assets[i]!;
      if (l.group.parent !== this.world) this.world!.add(l.group);
      l.group.position.copy(a.stage);
      l.group.rotation.set(0, 0, 0);
      l.rig.visible = false;
    }
    for (const s of this.seams) {
      s.mesh.removeFromParent();
      s.mesh.geometry.dispose();
      s.mat.dispose();
    }
    this.seams = [];
    this.ship.position.set(0, 0, 0);
    this.ship.rotation.set(0, 0, 0);
    this.yard.setDockWater(DOCK.floor, false);
    this.yard.setGate(0);
    this.yard.foam('dock', 0, 0, 1, 0);
    this.yard.foam('sea', 0, 0, 1, 0);
    for (const t of this.tugs) t.visible = false;
    this.towLines.visible = false;
    this.transporters.visible = true;
    this.spray.emitting = this.wake.emitting = this.sparks.emitting = false;
    this.weldT = -1;
    this.weldLight.intensity = 0;
    (this.weldGlow.material as THREE.SpriteMaterial).opacity = 0;
  }

  /** idx 번 블록을 대기 자리에서 갈고리에 건 상태로 */
  private hookBlock(i: number): void {
    this.idx = i;
    const a = this.asset;
    const r = this.rig;
    r.drop = a.drop;
    r.gx = a.stage.x;
    r.tz = a.stage.z;
    r.stopAll();
    r.calm();
    r.L = PIVOT_Y - a.stage.y - a.drop;
    r.resting = true;
    this.restL = r.L;
    r.damp = this.lim.damp;
    this.lifted = false;
    const l = this.load;
    l.group.position.copy(a.stage);
    l.group.rotation.set(0, 0, 0);
    l.rig.visible = true;
    this.buildGhost();
    this.rebuildObstacles();
    this.pilot = this.demo ? new Autopilot({ x: a.target.x, z: a.target.z, y: a.target.y, clearY: 23 + a.half.y }) : null;
  }

  private buildGhost(): void {
    for (const c of [...this.ghost.children]) {
      c.removeFromParent();
      const m = c as THREE.Mesh;
      if (m.geometry && m.geometry !== this.asset.geo) m.geometry.dispose();
    }
    this.ghostMats.forEach((m) => m.dispose());
    this.ghostMats = [];
    const a = this.asset;
    const fill = new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
    const edge = new THREE.LineBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.9 });
    this.ghostMats.push(fill, edge);
    const m = new THREE.Mesh(a.geo, fill);
    m.renderOrder = 5;
    this.ghost.add(m);
    const box = new THREE.Box3(a.half.clone().negate(), a.half.clone());
    const lines = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(box.max.x * 2, box.max.y * 2, box.max.z * 2)), edge);
    this.ghost.add(lines);
    const e2 = new THREE.LineSegments(new THREE.EdgesGeometry(a.geo, 40), edge);
    this.ghost.add(e2);
    this.ghost.position.copy(a.target);
    this.ghost.visible = true;
  }

  private rebuildObstacles(): void {
    const B = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): THREE.Box3 => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
    const { x0, x1, hw, floor } = DOCK;
    const o: Ob[] = [
      { b: B(-3000, -40, -3000, x0, 0, 3000), kind: 'ground' },
      { b: B(x0, -40, hw, QUAY_END, 0, 3000), kind: 'ground' },
      { b: B(x0, -40, -3000, QUAY_END, 0, -hw), kind: 'ground' },
      { b: B(x0, -60, -hw, x1, SEAT_Y, hw), kind: 'bed' },
      { b: B(x1, floor, -hw, x1 + 3, 0.6, hw), kind: 'gate' }
    ];
    // 선체 조각은 앞뒤를 조금 줄여 둔다: 허용 오차 안으로 맞춘 블록이 이웃 블록 끝에 걸리지 않게
    const EX = 0.8;
    for (const [a, b] of PREBUILT) o.push({ b: B(SHIP_X0 + a + EX, SEAT_Y, -SHIP.B / 2 + 0.3, SHIP_X0 + b - EX, DECK_Y, SHIP.B / 2 - 0.3), kind: 'hull' });
    this.assets.forEach((a, i) => {
      if (i === this.idx) return;
      const c = this.placed[i] ? a.target : a.stage;
      const bx = new THREE.Box3(c.clone().sub(a.half), c.clone().add(a.half));
      // 놓인 선체 블록 윗면 = 갑판(고리는 빼고)
      if (this.placed[i] && !a.def.house) {
        bx.max.y = Math.min(bx.max.y, DECK_Y);
        bx.min.x += EX;
        bx.max.x -= EX;
        bx.min.z += 0.3;
        bx.max.z -= 0.3;
      }
      o.push({ b: bx, kind: this.placed[i] ? 'hull' : 'staged', id: a.def.id });
      if (!this.placed[i]) o.push({ b: B(a.stage.x - a.half.x + 3, 0, a.stage.z - 6, a.stage.x + a.half.x - 3, BED_Y, a.stage.z + 6), kind: 'staged' });
    });
    if (!this.placed[this.idx]) {
      const a = this.asset;
      o.push({ b: B(a.stage.x - a.half.x + 3, 0, a.stage.z - 6, a.stage.x + a.half.x - 3, BED_Y, a.stage.z + 6), kind: 'staged', id: 'bed' });
    }
    this.obs = o;
  }

  // ───────── 화면 단계 ─────────

  private toMenu(): void {
    this.mode = 'menu';
    this.demo = false;
    this.timeMul = 1;
    this.resetYard();
    this.hookBlock(0);
    this.loads[0]!.rig.visible = false;
    this.ghost.visible = false;
    this.guide.visible = this.guideDot.visible = false;
    this.rig.gx = -20;
    this.rig.tz = 20;
    this.rig.resting = false;
    this.rig.drop = 3;
    this.rig.L = 40;
    this.hud?.show(false);
    this.hud?.setLaunch(false);
    this.hud?.message('');
    this.motor.stop();
    this.water.stop();
    this.orbitT = 0;
    this.menuPanel();
  }

  private start(demo: boolean): void {
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.demo = demo;
    this.resetYard();
    this.stats = { errs: [], maxSway: 0, fails: 0, t0: performance.now() };
    this.record(false);
    this.hookBlock(0);
    this.mode = 'play';
    this.modeT = 0;
    this.crashReason = null;
    this.releaseKeys();
    this.hud?.show(true);
    this.hud?.setLaunch(false);
    this.hud?.setAuto(demo);
    this.hud?.setAssist(this.level === 0);
    this.hud?.message('');
    this.playPanel();
    this.camInit = false;
    sfx('whoosh');
  }

  private nextBlock(): void {
    const n = this.placed.findIndex((p) => !p);
    if (n < 0) {
      this.beginLaunch();
      return;
    }
    this.hud?.flash(0.85, 0.7, '#0a1420');
    this.hookBlock(n);
    this.mode = 'play';
    this.modeT = 0;
    this.camInit = false;
    this.hud?.message('');
    this.playPanel();
  }

  private retryBlock(): void {
    if (this.mode !== 'crash' && this.mode !== 'play') return;
    this.hud?.flash(0.7, 0.6, '#0a1420');
    this.hookBlock(this.idx);
    this.mode = 'play';
    this.modeT = 0;
    this.crashReason = null;
    this.hud?.message('');
    this.playPanel();
  }

  // ───────── 조작 칸 ─────────

  private menuPanel(): void {
    const p = this.x?.panel;
    if (!p) return;
    p.el.classList.remove('cr-compact');
    p.clear();
    p.text(T.intro);
    p.text([T.pickLevel], 'mk-exp-note');
    const note = p.text([T.levelNotes[this.level]!], 'mk-exp-small');
    p.choices([...T.levels], (i) => {
      this.level = i as Level;
      sfx('blip');
      note.innerHTML = `<p>${esc(T.levelNotes[this.level]!)}</p>`;
      rec.innerHTML = this.recordHtml();
    }, this.level);
    p.button(T.start, () => this.start(false), true);
    p.button(T.demo, () => this.start(true));
    const rec = p.text([''], 'mk-exp-small');
    rec.innerHTML = this.recordHtml();
    p.text([T.pendulum.title], 'mk-exp-note');
    p.text(T.pendulum.text, 'mk-exp-small');
    p.text([T.craneFact, T.simple], 'mk-exp-small');
  }

  private recordHtml(): string {
    const R = T.result;
    const r = loadRecs()[String(this.level)];
    const lv = T.levels[this.level];
    if (!r) return `<p>${esc(R.best)} · ${esc(lv)}: ${esc(R.none)}</p>`;
    const best = r.best !== undefined ? `${Math.round(r.best * 100)} cm` : R.none;
    return `<p>${esc(R.best)} · ${esc(lv)} · ${esc(R.avg)}: ${esc(best)}</p><p>${esc(R.tries(r.tries, r.wins))}</p>`;
  }

  private playPanel(): void {
    const p = this.x?.panel;
    if (!p) return;
    p.el.classList.add('cr-compact');
    p.clear();
    const a = this.asset;
    const b = T.blocks[a.def.id]!;
    const card = p.card();
    card.set(`${this.idx + 1} / ${this.assets.length}`, b.name, b.where);
    const row = document.createElement('div');
    row.className = 'mk-exp-row';
    p.body.appendChild(row);
    if (!this.demo) row.append(p.button(T.retry, () => this.retryBlock()));
    row.append(p.button(T.again, () => this.start(this.demo)), p.button(T.menu, () => this.toMenu()));
    p.text([this.demo ? T.demoNote : T.keys], 'mk-exp-small');
    p.text([T.pendulum.text[1]!], 'mk-exp-small');
  }

  private crashPanel(reason: FailReason): void {
    const p = this.x?.panel;
    if (!p) return;
    p.el.classList.remove('cr-compact');
    p.clear();
    const F = T.fail;
    const [t1, t2] = F.reasons[reason];
    const card = p.card();
    card.set(F.title, `${F.why}: ${t1}`, t2);
    p.button(T.retry, () => this.retryBlock(), true);
    p.button(T.again, () => this.start(false));
    p.button(T.menu, () => this.toMenu());
    p.text(T.pendulum.text, 'mk-exp-small');
  }

  private launchPanel(): void {
    const p = this.x?.panel;
    if (!p) return;
    p.el.classList.remove('cr-compact');
    p.clear();
    const card = p.card();
    card.set('', T.launch.steps[0]!, '');
    p.text(T.launch.text);
    p.text([T.launch.note, T.launch.ceremony], 'mk-exp-small');
    p.button(T.skip, () => this.finishLaunch());
    this.launchCard = card;
  }
  private launchCard: { set(big: string, title: string, note?: string): void } | null = null;

  private resultPanel(): void {
    const p = this.x?.panel;
    if (!p) return;
    p.el.classList.remove('cr-compact');
    p.clear();
    const R = T.result;
    const avg = this.stats.errs.length ? this.stats.errs.reduce((s, v) => s + v, 0) / this.stats.errs.length : 0;
    const card = p.card();
    card.set(R.title, this.demo ? R.demoSub : R.sub, '');
    const secs = Math.round((performance.now() - this.stats.t0) / 1000);
    p.text(
      [
        `${R.avg} ${Math.round(avg * 100)} cm · ${R.maxSway} ${this.stats.maxSway.toFixed(1)}°`,
        `${R.fails} ${this.stats.fails} · ${R.time} ${Math.floor(secs / 60)}${R.min} ${secs % 60}${R.sec}`
      ],
      'mk-exp-small'
    );
    const rec = p.text([''], 'mk-exp-small');
    rec.innerHTML = this.recordHtml();
    p.button(T.again, () => this.start(false), true);
    p.button(T.demo, () => this.start(true));
    p.button(T.menu, () => this.toMenu());
    p.text([R.tip], 'mk-exp-note');
  }

  // ───────── 매 프레임 ─────────

  update(rawDt: number, t: number): void {
    if (!this.x || !this.world) return;
    const dt = Math.min(0.05, rawDt);
    if (!this.kit.scene.environment) this.applyEnv();
    this.modeT += dt;
    const simDt = dt * TIME_K * this.timeMul;
    if (this.mode === 'play' || this.mode === 'crash') this.updatePlay(simDt);
    else if (this.mode === 'place') this.updatePlace(dt, simDt);
    else if (this.mode === 'launch') this.updateLaunch(dt * this.timeMul, simDt);
    else if (this.mode === 'menu') this.updateMenu(dt);
    else if (this.mode === 'result') this.updateResultIdle(dt);
    this.poseCrane();
    this.updateFx(dt, t);
    this.updateCamera(rawDt);
    this.yard.update(this.kit.camera.position, t, this.focus);
    if (this.hud && this.x) {
      this.panelTimer -= rawDt;
      if (this.panelTimer <= 0) {
        this.panelTimer = 0.5;
        this.hud.setPanelHeight(this.x.panel.el.offsetHeight);
      }
    }
  }

  private focus = new THREE.Vector3();
  private tmp = { x: 0, y: 0, z: 0 };

  private updateMenu(dt: number): void {
    this.orbitT += dt;
    // 기다리는 장면: 크레인이 천천히 오가며 빈 갈고리가 흔들린다
    const r = this.rig;
    const s = Math.sin(this.orbitT * 0.12);
    const cmd: RigCmd = { g: s > 0 ? 0.25 : -0.25, t: 0, h: 0 };
    let h = dt * TIME_K;
    while (h > 1e-6) {
      const st = Math.min(SUB, h);
      r.step(st, cmd);
      h -= st;
    }
    this.focus.set(r.gx, 30, 0);
  }

  private updateResultIdle(dt: number): void {
    this.orbitT += dt;
    this.focus.set(this.ship.position.x + SHIP_X0 + 90, 4, 0);
  }

  private inputCmd(): RigCmd {
    const c: RigCmd = { g: 0, t: 0, h: 0 };
    c.g = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0);
    c.t = (this.held('back') ? 1 : 0) - (this.held('fwd') ? 1 : 0);
    c.h = (this.held('down') ? 1 : 0) - (this.held('up') ? 1 : 0);
    return c;
  }

  private loadBox(p: { x: number; y: number; z: number }, out: THREE.Box3): THREE.Box3 {
    const h = this.asset.half;
    out.min.set(p.x - h.x, p.y - h.y, p.z - h.z);
    out.max.set(p.x + h.x, p.y + h.y, p.z + h.z);
    return out;
  }

  /** 짐 아래에서 가장 높은 받침 */
  private supportBelow(p: { x: number; y: number; z: number }): { top: number; ob: Ob | null } {
    const h = this.asset.half;
    let top = -60;
    let ob: Ob | null = null;
    for (const o of this.obs) {
      if (o.kind === 'leg') continue;
      if (p.x + h.x <= o.b.min.x || p.x - h.x >= o.b.max.x || p.z + h.z <= o.b.min.z || p.z - h.z >= o.b.max.z) continue;
      if (o.b.max.y <= p.y - h.y + 0.05 && o.b.max.y > top) {
        top = o.b.max.y;
        ob = o;
      }
    }
    return { top, ob };
  }

  private boxA = new THREE.Box3();
  private boxB = new THREE.Box3();
  private legBox = [new THREE.Box3(), new THREE.Box3()];

  private updatePlay(simDt: number): void {
    const r = this.rig;
    const a = this.asset;
    const L = this.lim;
    r.damp = L.damp;
    let h = simDt;
    const prevPos = { x: 0, y: 0, z: 0 };
    const pos = { x: 0, y: 0, z: 0 };
    while (h > 1e-6 && this.mode === 'play') {
      const st = Math.min(SUB, h);
      h -= st;
      this.simT += st;
      r.loadPos(prevPos);
      const snap = r.snapshot();
      let cmd: RigCmd;
      let direct = false;
      if (this.pilot) {
        cmd = this.pilot.cmd(r, st, prevPos.y);
        direct = true;
      } else {
        cmd = this.inputCmd();
        // 쉬움: 받침 가까이에서는 천천히 내려 준다
        if (this.level === 0 && cmd.h > 0) {
          const gap = prevPos.y - a.half.y - this.supportBelow(prevPos).top;
          if (gap < 7) cmd.h = Math.min(cmd.h, 0.15 + gap * 0.04);
        }
      }
      const wasResting = r.resting;
      r.step(st, cmd, direct);
      // 내려놓은 상태에서 감아 올리면 다시 매달린다
      if (wasResting && r.L < this.restL - 0.03) {
        r.resting = false;
        r.calm();
        this.lifted = true;
      }
      r.loadPos(pos);
      if (r.resting) continue;
      // 다리(문틀과 함께 움직인다)
      this.legBox[0]!.set(new THREE.Vector3(r.gx - 18, 0, RAIL_Z - 2.2), new THREE.Vector3(r.gx + 18, 86, RAIL_Z + 6));
      this.legBox[1]!.set(new THREE.Vector3(r.gx - 18, 0, -RAIL_Z - 6), new THREE.Vector3(r.gx + 18, 86, -RAIL_Z + 2.2));
      const nb = this.loadBox(pos, this.boxA);
      const pb = this.loadBox(prevPos, this.boxB);
      let hitTop: Ob | null = null;
      let hitSide: Ob | null = null;
      for (const o of this.obs) {
        if (!nb.intersectsBox(o.b)) continue;
        if (pb.min.y >= o.b.max.y - 0.03) {
          if (!hitTop || o.b.max.y > hitTop.b.max.y) hitTop = o;
        } else hitSide = o;
      }
      for (const lb of this.legBox) if (nb.intersectsBox(lb)) hitSide = { b: lb, kind: 'leg' };
      const vy = (prevPos.y - pos.y) / st;
      const hs = Math.hypot(pos.x - prevPos.x, pos.z - prevPos.z) / st;
      const swingV = r.swingSpeed();
      if (hitSide) {
        if (hs > L.hHard) {
          r.restore(snap);
          this.crash(hitSide.kind === 'leg' ? 'leg' : 'side', pos);
          return;
        }
        // 살짝 닿음: 되돌리고 흔들림을 반대로, 크레인은 멈춘다
        r.restore(snap);
        r.wx *= -0.35;
        r.wz *= -0.35;
        r.gv = r.tv = 0;
        if (r.lv > 0) r.lv = 0;
        this.cue(T.cues.bump, 'warn', 1.6);
        continue;
      }
      if (hitTop) {
        const top = hitTop.b.max.y;
        const err = Math.hypot(pos.x - a.target.x, pos.z - a.target.z);
        const onSeat = Math.abs(top - (a.target.y - a.half.y)) < 0.3 && (hitTop.kind === 'bed' || (a.def.house && hitTop.id === 'stern'));
        if (vy > L.vHard || hs > L.hHard) {
          r.restore(snap);
          this.crash(vy > L.vHard ? 'drop' : swingV > L.hHard * 0.6 ? 'swing' : 'side', pos);
          return;
        }
        if (onSeat && err <= L.tol && vy <= L.vOk && hs <= L.hOk) {
          r.restore(snap);
          this.success(err);
          return;
        }
        // 놓인 채 멈춤(줄이 늘어지지 않게 그 자리에서 멈춘다)
        r.restore(snap);
        r.resting = true;
        r.lv = 0;
        r.gv = r.tv = 0;
        r.calm();
        r.L = PIVOT_Y - (top + a.half.y + 0.02) - r.drop;
        this.restL = r.L;
        if (onSeat && err <= L.tol) this.cue(vy > L.vOk ? T.cues.tooFast : T.cues.swinging, 'warn', 3);
        else this.cue(T.cues.offTarget(err < 1 ? `${Math.round(err * 100)} cm` : `${err.toFixed(1)} m`), 'warn', 3.5);
        if (this.pilot) this.pilot = new Autopilot({ x: a.target.x, z: a.target.z, y: a.target.y, clearY: 23 + a.half.y });
      }
    }
    this.stats.maxSway = Math.max(this.stats.maxSway, r.swingDeg());
    this.placeLoad();
  }

  /** 짐(블록 + 들보 + 줄)을 지금 진자 자리에 */
  private placeLoad(): void {
    const r = this.rig;
    const p = r.loadPos(this.tmp);
    const g = this.load.group;
    g.position.set(p.x, p.y, p.z);
    g.rotation.set(-r.thz, 0, r.thx);
    this.focus.set(p.x, p.y, p.z);
  }

  private poseCrane(): void {
    const r = this.rig;
    const hp = r.hookPos({ x: 0, y: 0, z: 0 });
    this.hookV.set(hp.x, hp.y, hp.z);
    this.crane.setPose(r.gx, r.tz, this.hookV, -RAIL_Z + 10, 10, { x: r.thx, z: r.thz });
  }
  private hookV = new THREE.Vector3();

  private crash(reason: FailReason, at: { x: number; y: number; z: number }): void {
    this.mode = 'crash';
    this.modeT = 0;
    this.crashReason = reason;
    this.stats.fails++;
    this.rig.stopAll();
    this.rig.wx *= 0.3;
    this.rig.wz *= 0.3;
    this.shake = 1;
    this.dust.position.set(at.x, at.y - this.asset.half.y, at.z);
    this.dust.burst(70, 1.2);
    sfx('wrong');
    this.cue('', '');
    this.hud?.message(T.fail.title, T.fail.reasons[reason][0], false);
    this.hud?.flash(0.35, 0.4, '#ff6040');
    this.releaseKeys();
    this.crashPanel(reason);
    this.placeLoad();
    if (this.demo) this.retryBlock();
  }

  private success(err: number): void {
    this.mode = 'place';
    this.modeT = 0;
    this.stats.errs.push(err);
    this.placeFrom.copy(this.load.group.position);
    this.placeRot.copy(this.load.group.rotation);
    this.rig.stopAll();
    this.releaseKeys();
    sfx('ok');
    this.hud?.message(T.ok.title, T.ok.err(Math.max(1, Math.round(err * 100))), true);
    this.hud?.setCue(T.ok.weld, 'good');
    this.ghost.visible = false;
    this.guide.visible = this.guideDot.visible = false;
  }

  private updatePlace(_dt: number, simDt: number): void {
    const a = this.asset;
    const l = this.load;
    const k = smooth(this.modeT / 0.7);
    l.group.position.lerpVectors(this.placeFrom, a.target, k);
    l.group.rotation.set(this.placeRot.x * (1 - k), 0, this.placeRot.z * (1 - k));
    this.focus.copy(l.group.position);
    const r = this.rig;
    if (this.modeT > 0.75 && !this.placed[this.idx]) {
      this.placed[this.idx] = true;
      // 블록을 배에 붙이고 들보·줄은 갈고리와 함께 올라간다
      this.ship.attach(l.group);
      l.rig.visible = false;
      this.startWeld();
      this.rig.calm();
    }
    if (this.placed[this.idx]) {
      // 빈 갈고리를 감아 올린다
      r.drop = 3;
      let h = simDt;
      while (h > 1e-6) {
        const st = Math.min(SUB, h);
        r.step(st, { g: 0, t: 0, h: -1 });
        h -= st;
      }
      r.resting = false;
    }
    if (this.modeT > (this.demo ? 3.2 : 4.0) / Math.max(1, this.timeMul * 0.5)) {
      this.hud?.message('');
      this.nextBlock();
    }
  }

  private startWeld(): void {
    const a = this.asset;
    const us = a.def.seams;
    for (const u of us) {
      const curve = seamCurve(u);
      const geo = new THREE.TubeGeometry(curve, 160, 0.26, 6, false);
      geo.translate(SHIP_X0, SEAT_Y, 0);
      curve.points.forEach((p) => p.add(new THREE.Vector3(SHIP_X0, SEAT_Y, 0)));
      const mat = new THREE.MeshStandardMaterial({ color: 0x3a3632, emissive: 0xff8a2a, emissiveIntensity: 0, metalness: 0.5, roughness: 0.6 });
      const mesh = new THREE.Mesh(geo, mat);
      this.ship.add(mesh);
      this.seams.push({ mesh, mat, curve, born: this.simT });
    }
    this.weldT = 0;
    this.weldSeam = this.seams.length - us.length;
    if (!us.length) {
      // 선교: 밑변 네 모서리를 돌며 불꽃
      const h = a.half;
      const c = a.target;
      const y = c.y - h.y + 0.2;
      const pts = [
        new THREE.Vector3(c.x - h.x + 0.6, y, c.z - h.z + 0.6),
        new THREE.Vector3(c.x + h.x - 0.6, y, c.z - h.z + 0.6),
        new THREE.Vector3(c.x + h.x - 0.6, y, c.z + h.z - 0.6),
        new THREE.Vector3(c.x - h.x + 0.6, y, c.z + h.z - 0.6),
        new THREE.Vector3(c.x - h.x + 0.6, y, c.z - h.z + 0.6)
      ];
      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0);
      const geo = new THREE.TubeGeometry(curve, 80, 0.22, 6, false);
      const mat = new THREE.MeshStandardMaterial({ color: 0x3a3632, emissive: 0xff8a2a, emissiveIntensity: 0, metalness: 0.5, roughness: 0.6 });
      const mesh = new THREE.Mesh(geo, mat);
      this.ship.add(mesh);
      this.seams.push({ mesh, mat, curve, born: this.simT });
    }
  }

  // ───────── 진수 ─────────

  private beginLaunch(): void {
    this.mode = 'launch';
    this.modeT = 0;
    this.launchStep = -1;
    this.floated = false;
    this.ghost.visible = false;
    this.guide.visible = this.guideDot.visible = false;
    this.transporters.visible = false;
    this.hud?.setLaunch(true);
    this.hud?.setCue('', '');
    this.cueText = ['', ''];
    this.hud?.message(T.launch.steps[0]!, '', true);
    this.launchPanel();
    this.camInit = false;
    this.yawOff = 0;
    this.pitchOff = 0;
    this.launchT = 0;
    this.record(true);
  }

  private launchT = 0;
  private updateLaunch(dt: number, simDt: number): void {
    this.launchT += dt;
    const lt = this.launchT;
    const r = this.rig;
    // 크레인은 도크 머리 쪽으로 물러나고 갈고리를 감아 올린다
    r.drop = 3;
    let h = simDt;
    while (h > 1e-6) {
      const st = Math.min(SUB, h);
      const want = clamp((-150 - r.gx) * 0.2, -r.lim.vG, r.lim.vG);
      r.step(st, { g: want, t: clamp((0 - r.tz) * 0.2, -r.lim.vT, r.lim.vT), h: -r.lim.vH }, true);
      h -= st;
    }
    const { floor } = DOCK;
    // 물 채우기
    const fk = smooth((lt - 3) / 16);
    const wy = floor + (SEA_Y - floor) * fk;
    this.yard.setDockWater(wy, lt > 2.8);
    const depth = wy - SEAT_Y;
    const buoy = clamp(depth / DRAFT, 0, 1);
    let lift = Math.max(0, depth - DRAFT);
    if (lift > 0 && !this.floated) {
      this.floated = true;
      this.hud?.message(T.launch.floated, '', true);
      sfx('ok', 0.7);
    }
    // 끌어내기
    const pull = smooth((lt - 26) / 22);
    const px = Math.pow(pull, 1.6) * 330;
    const bob = this.floated ? Math.sin(lt * 0.9) * 0.18 : 0;
    this.ship.position.set(px, lift + bob, 0);
    this.ship.rotation.x = this.floated ? Math.sin(lt * 0.7) * 0.006 : 0;
    // 문
    this.yard.setGate(smooth((lt - 20) / 5.5));
    // 물보라: 문 쪽 물길 두 곳에서 들어오는 물
    const inflow = lt > 3 && lt < 19;
    this.spray.emitting = inflow;
    this.spray.position.set(DOCK.x1 - 1, Math.max(wy, floor + 1) + 1.5, lt % 1 < 0.5 ? 12 : -12);
    this.yard.foam('dock', DOCK.x1 - 10, 0, 30, inflow ? 0.7 : 0.15 * (1 - pull));
    // 예인선
    const tugOn = lt > 22;
    const bowX = SHIP_X0 + 186 + px;
    this.tugs.forEach((tg, i) => {
      tg.visible = tugOn;
      const s = i ? 1 : -1;
      const ax = smooth((lt - 22) / 4);
      tg.position.set(bowX + 70 + (1 - ax) * 80, SEA_Y, s * (16 + 10 * (1 - pull)));
      tg.rotation.y = 0;
    });
    this.towLines.visible = tugOn;
    if (tugOn) {
      const m = new THREE.Matrix4();
      this.tugs.forEach((tg, i) => {
        const a = new THREE.Vector3(bowX - 8, DECK_Y + lift + 0.6, (i ? 1 : -1) * 3);
        const b = new THREE.Vector3(tg.position.x - 12, SEA_Y + 3, tg.position.z);
        const d = b.clone().sub(a);
        m.compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), new THREE.Vector3(1, d.length(), 1));
        this.towLines.setMatrixAt(i, m);
      });
      this.towLines.instanceMatrix.needsUpdate = true;
      this.wake.emitting = pull > 0.02;
      this.wake.position.set(bowX + 50, SEA_Y + 0.5, 0);
      this.yard.foam('sea', bowX + 40, 0, 40, 0.5 * pull);
    }
    // 단계 글
    const step = lt < 3 ? 0 : !this.floated ? 1 : lt < 20 ? 2 : lt < 26 ? 3 : 4;
    if (step !== this.launchStep) {
      this.launchStep = step;
      this.hud?.setStep(T.launch.steps[step]!);
      this.launchCard?.set(`${step + 1} / ${T.launch.steps.length}`, T.launch.steps[step]!, step === 2 ? T.launch.note : '');
      if (step === 1) this.hud?.message('');
      if (step >= 3) this.hud?.message('');
      sfx('blip', 0.5);
    }
    if (this.hud) {
      const full = SEA_Y - floor;
      const water = wy - floor;
      this.hud.bars(water / full, `${water.toFixed(1)} m`, buoy, `${Math.round(buoy * 100)}%`, 1 - buoy, `${Math.round((1 - buoy) * 100)}%`);
    }
    this.water.set(inflow ? 0.5 : 0, 0.35);
    this.focus.set(SHIP_X0 + 90 + px, 2 + lift, 0);
    if (lt > 49) this.finishLaunch();
  }

  private finishLaunch(): void {
    if (this.mode !== 'launch') return;
    this.mode = 'result';
    this.modeT = 0;
    this.yard.setDockWater(SEA_Y, true);
    this.yard.setGate(1);
    this.ship.position.set(330, DRAFT * 0 + (SEA_Y - SEAT_Y - DRAFT), 0);
    this.spray.emitting = false;
    this.wake.emitting = false;
    this.yard.foam('sea', 0, 0, 1, 0);
    this.yard.foam('dock', 0, 0, 1, 0);
    for (const t of this.tugs) t.visible = false;
    this.towLines.visible = false;
    this.water.stop();
    this.hud?.setLaunch(false);
    this.hud?.show(false);
    this.hud?.message(T.result.title, '', true);
    this.resultPanel();
    sfx('badge');
    window.setTimeout(() => {
      if (this.mode === 'result') this.hud?.message('');
    }, 2600);
  }

  private record(done: boolean): void {
    if (this.demo) return;
    const all = loadRecs();
    const k = String(this.level);
    const rec: Rec = all[k] ?? { tries: 0, wins: 0 };
    if (!done) rec.tries++;
    if (done) {
      rec.wins++;
      const avg = this.stats.errs.length ? this.stats.errs.reduce((s, v) => s + v, 0) / this.stats.errs.length : 0;
      if (rec.best === undefined || avg < rec.best) rec.best = +avg.toFixed(3);
    }
    all[k] = rec;
    saveRecs(all);
  }

  // ───────── 효과·안내 ─────────

  private cue(text: string, kind: '' | 'good' | 'warn' | 'bad', hold = 0): void {
    this.cueText = [text, kind];
    this.cueHold = hold;
    this.hud?.setCue(text, kind);
  }

  private updateFx(dt: number, t: number): void {
    const r = this.rig;
    // 용접: 이음매를 따라 불꽃이 돈다
    if (this.weldT >= 0) {
      this.weldT += dt;
      const list = this.seams.slice(this.weldSeam);
      const dur = 2.6;
      const k = this.weldT / dur;
      const si = Math.min(list.length - 1, Math.floor(k * list.length));
      const s = list[si];
      if (s && k < 1) {
        const kk = (k * list.length) % 1;
        const p = s.curve.getPointAt(kk);
        const pw = p.clone().applyMatrix4(this.ship.matrixWorld);
        this.sparks.position.copy(pw);
        this.sparks.emitting = true;
        this.weldLight.position.copy(pw);
        this.weldLight.intensity = 900 * (0.6 + 0.4 * Math.sin(t * 60));
        this.weldGlow.position.copy(pw);
        this.weldGlow.scale.setScalar(5 + Math.sin(t * 47) * 1.5);
        (this.weldGlow.material as THREE.SpriteMaterial).opacity = 0.9;
      } else {
        this.sparks.emitting = false;
        this.weldLight.intensity = 0;
        (this.weldGlow.material as THREE.SpriteMaterial).opacity = 0;
        if (k > 1.6) this.weldT = -1;
      }
    }
    // 이음매: 처음엔 달아 빛나다 식는다
    for (const s of this.seams) {
      const age = (this.simT - s.born) / TIME_K;
      s.mat.emissiveIntensity = Math.max(0, 3.2 * (1 - age / 7)) * (age < 0 ? 0 : 1);
    }
    this.sparks.update(dt);
    this.dust.update(dt);
    this.spray.update(dt);
    this.wake.update(dt);
    // 목표 윤곽 숨쉬기
    if (this.ghost.visible) {
      const k = 0.5 + 0.5 * Math.sin(t * 3);
      (this.ghostMats[0] as THREE.MeshBasicMaterial).opacity = 0.1 + 0.1 * k;
      (this.ghostMats[1] as THREE.LineBasicMaterial).opacity = 0.55 + 0.45 * k;
    }
    // 내림선(블록 아래 받침까지)
    if (this.mode === 'play' || this.mode === 'crash') {
      const p = this.load.group.position;
      const sup = this.supportBelow(p);
      const bottom = p.y - this.asset.half.y;
      const len = Math.max(0.01, bottom - sup.top);
      this.guide.visible = this.guideDot.visible = len > 0.3;
      this.guide.position.set(p.x, sup.top + len / 2, p.z);
      this.guide.scale.set(1, len, 1);
      this.guideDot.position.set(p.x, sup.top + 0.06, p.z);
      this.updateHud(sup.top);
    }
    // 소리: 크레인 전동기
    const mv = Math.abs(r.gv) / r.lim.vG + Math.abs(r.tv) / r.lim.vT + Math.abs(r.lv) / r.lim.vH;
    if (this.mode === 'play' || this.mode === 'place' || this.mode === 'launch') this.motor.set(Math.min(0.5, mv * 0.25), 0.45 + mv * 0.2);
    this.shake = Math.max(0, this.shake - dt * 2.2);
    if (this.cueHold > 0) this.cueHold -= dt;
  }

  private updateHud(supTop: number): void {
    const hud = this.hud;
    if (!hud) return;
    const r = this.rig;
    const a = this.asset;
    const p = this.load.group.position;
    const hp = r.hookPos({ x: 0, y: 0, z: 0 });
    const err = Math.hypot(p.x - a.target.x, p.z - a.target.z);
    const okSway = (this.lim.hOk / Math.sqrt(9.81 * r.Le)) * (180 / Math.PI);
    hud.update({
      rope: r.L,
      hookY: hp.y,
      sway: r.swingDeg(),
      swayX: (r.thx * 180) / Math.PI,
      swayZ: (r.thz * 180) / Math.PI,
      err,
      dx: a.target.x - p.x,
      dz: a.target.z - p.z,
      gap: Math.max(0, p.y - a.half.y - supTop),
      sink: r.resting ? 0 : r.lv,
      okErr: this.lim.tol,
      okSway
    });
    hud.setStep(T.step(this.idx + 1, this.assets.length, T.blocks[a.def.id]!.name));
    if (this.mode === 'play' && this.cueHold <= 0) {
      const above = err < this.lim.tol * 1.5;
      const gap = p.y - a.half.y - supTop;
      let c: [string, '' | 'good' | 'warn' | 'bad'];
      if (r.resting) c = [this.lifted ? T.cues.resting : T.cues.lift, ''];
      else if (hp.y > HOOK_MAX_Y - 0.05 && this.held('up')) c = [T.cues.top, 'warn'];
      else if (r.swingAmp() > Math.max(1.6, this.lim.tol * 2.5) && !above) c = [T.cues.wait, 'warn'];
      else if (above && r.lv > this.lim.vOk && gap < 8) c = [T.cues.slow, 'bad'];
      else if (above) c = [T.cues.lower, 'good'];
      else c = [T.cues.move, ''];
      this.cue(c[0], c[1]);
    }
    this.mapTimer -= 1;
    if (this.mapTimer <= 0) {
      this.mapTimer = 3;
      const placed: [number, number, number][] = PREBUILT.map(([u0, u1]) => [SHIP_X0 + u0, SHIP_X0 + u1, SHIP.B / 2]);
      this.assets.forEach((b, i) => {
        if (this.placed[i] && !b.def.house) placed.push([b.target.x - b.half.x, b.target.x + b.half.x, b.half.z]);
      });
      const staged: [number, number, number, number][] = [];
      this.assets.forEach((b, i) => {
        if (!this.placed[i] && i !== this.idx) staged.push([b.stage.x, b.stage.z, b.half.x, b.half.z]);
      });
      hud.drawMap({
        dock: DOCK,
        placed,
        staged,
        target: [a.target.x, a.target.z, a.half.x, a.half.z],
        block: [p.x, p.z, a.half.x, a.half.z],
        gantryX: r.gx,
        trolleyZ: r.tz,
        railZ: RAIL_Z
      });
    }
  }

  // ───────── 카메라 ─────────

  private updateCamera(dt: number): void {
    const cam = this.kit.camera;
    let dist: number;
    let pitch: number;
    let yaw = 0.42 + this.yawOff;
    const look = this.focus.clone();
    if (this.mode === 'menu') {
      dist = 300 * this.zoom;
      pitch = 0.26 + this.pitchOff;
      yaw += Math.sin(this.orbitT * 0.08) * 0.5;
      look.set(this.rig.gx * 0.3, 22, 0);
    } else if (this.mode === 'launch' || this.mode === 'result') {
      dist = (this.mode === 'result' ? 330 : 300) * this.zoom;
      pitch = 0.24 + this.pitchOff;
      yaw += 0.2 + Math.sin(this.modeT * 0.05) * 0.3;
    } else if (this.topView) {
      // 거의 위에서, 조금 옆으로 비켜 거더(블록 바로 위)에 가리지 않게
      dist = 240 * this.zoom;
      pitch = 1.18 + Math.min(0, this.pitchOff);
      yaw = 0.46 + this.yawOff * 0.3;
      look.y = Math.min(look.y, 6);
    } else {
      dist = 175 * this.zoom;
      pitch = 0.3 + this.pitchOff;
      look.y = look.y * 0.7;
      // 폰: 위쪽을 계기가 덮으므로 블록이 화면 가운데 아래쪽에 오게
      if (window.innerWidth < 760) look.y += dist * 0.12;
    }
    const cp = Math.cos(pitch);
    const want = new THREE.Vector3(look.x + Math.sin(yaw) * cp * dist, look.y + Math.sin(pitch) * dist, look.z + Math.cos(yaw) * cp * dist);
    want.y = Math.max(4, want.y);
    if (!this.camInit) {
      this.camPos.copy(want);
      this.camLook.copy(look);
      this.camInit = true;
    } else {
      const k = 1 - Math.exp(-dt * 2.6);
      this.camPos.lerp(want, k);
      this.camLook.lerp(look, 1 - Math.exp(-dt * 4));
    }
    cam.position.copy(this.camPos);
    if (this.shake > 0.01) {
      cam.position.x += (Math.random() - 0.5) * this.shake * 2.2;
      cam.position.y += (Math.random() - 0.5) * this.shake * 2.2;
    }
    cam.up.set(0, 1, 0);
    cam.lookAt(this.camLook);
    cam.updateMatrixWorld();
  }

  // ───────── 검증 훅 ─────────

  private installHook(): void {
    window.__crane = {
      state: () => {
        const r = this.rig;
        const a = this.asset;
        const p = this.load?.group.position;
        return {
          mode: this.mode,
          level: this.level,
          demo: this.demo,
          idx: this.idx,
          placed: [...this.placed],
          resting: r.resting,
          gx: +r.gx.toFixed(2),
          tz: +r.tz.toFixed(2),
          L: +r.L.toFixed(2),
          hookY: +r.hookPos({ x: 0, y: 0, z: 0 }).y.toFixed(2),
          sway: +r.swingDeg().toFixed(2),
          amp: +r.swingAmp().toFixed(2),
          period: +r.period.toFixed(2),
          pos: p ? [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)] : null,
          target: [+a.target.x.toFixed(2), +a.target.y.toFixed(2), +a.target.z.toFixed(2)],
          half: [+a.half.x.toFixed(2), +a.half.y.toFixed(2), +a.half.z.toFixed(2)],
          err: p ? +Math.hypot(p.x - a.target.x, p.z - a.target.z).toFixed(3) : null,
          pilot: this.pilot?.phase ?? null,
          crash: this.crashReason,
          stats: { ...this.stats, errs: this.stats.errs.map((e) => +e.toFixed(3)) },
          launchT: +this.launchT.toFixed(2),
          floated: this.floated,
          cue: this.cueText[0],
          calls: this.kit.renderer.info.render.calls
        };
      },
      start: (lv, demo) => {
        this.level = (lv ? 1 : 0) as Level;
        this.start(demo);
      },
      menu: () => this.toMenu(),
      speed: (k) => (this.timeMul = Math.max(0.1, k)),
      hold: (b, on) => {
        this.hooked[b] = on;
      },
      view: (top) => {
        if (top !== this.topView) this.toggleView();
      },
      skip: () => {
        if (this.mode === 'launch') this.finishLaunch();
      },
      retry: () => this.retryBlock(),
      cam: (yaw, pitch, zoom) => {
        this.yawOff = yaw;
        this.pitchOff = pitch;
        this.zoom = zoom;
      }
    };
  }
}

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

/** 예인선(작은 배: 둥근 앞 선체 + 조타실 + 굴뚝 + 고무 방현재) — 물 위(y = 0 이 물높이) */
function buildTug(): THREE.Group {
  const g = new THREE.Group();
  const plan = new THREE.Shape();
  plan.moveTo(-14, -5);
  plan.lineTo(6, -5);
  plan.quadraticCurveTo(14, -4.5, 15, 0);
  plan.quadraticCurveTo(14, 4.5, 6, 5);
  plan.lineTo(-14, 5);
  plan.quadraticCurveTo(-15.5, 0, -14, -5);
  const hullGeo = new THREE.ExtrudeGeometry(plan, { depth: 5.5, bevelEnabled: true, bevelSize: 0.6, bevelThickness: 0.6, bevelSegments: 2, curveSegments: 10 });
  hullGeo.rotateX(-Math.PI / 2);
  hullGeo.translate(0, -2.6, 0);
  const hull = new THREE.Mesh(hullGeo, new THREE.MeshStandardMaterial({ color: 0x9e2b22, roughness: 0.55, metalness: 0.3 }));
  hull.castShadow = true;
  g.add(hull);
  const white = new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.5 });
  const house = new THREE.Mesh(new THREE.BoxGeometry(9, 3.2, 7), white);
  house.position.set(2, 4.6, 0);
  g.add(house);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.6, 7.6), white);
  bridge.position.set(3.2, 7.4, 0);
  g.add(bridge);
  const win = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.9, 7.7), new THREE.MeshStandardMaterial({ color: 0x1b2733, roughness: 0.2, metalness: 0.4 }));
  win.position.set(3.2, 7.7, 0);
  g.add(win);
  const fun = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 4, 14), new THREE.MeshStandardMaterial({ color: 0x23272b, roughness: 0.6 }));
  fun.position.set(-3, 6.5, 0);
  g.add(fun);
  const fender = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.45, 8, 16), new THREE.MeshStandardMaterial({ color: 0x121314, roughness: 0.95 }));
  fender.rotation.y = Math.PI / 2;
  fender.position.set(15.4, 2.2, 0);
  g.add(fender);
  return g;
}

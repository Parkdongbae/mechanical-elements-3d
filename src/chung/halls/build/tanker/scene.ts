// ★ 유조선 공법 체험(전용 장면): 1 돌 넣기(실패를 먼저) → 2 예인선으로 배 대기(조종·판정) → 3 물 채워 가라앉히기
// → 4 돌과 흙으로 메우기 → 5 물 빼 띄워 끌어내기 → 결과. 쉬움/보통, 시범 보기.
// 물리는 sim.ts(평면 2차원 배 + 물살), 장면은 world.ts·hull.ts, 화면 표시는 hud.ts, 글은 data.ts.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { Drone, sfx } from '../../../../musk/kit/audio';
import { Particles } from '../../../../musk/kit/fx';
import { css } from '../../../../musk/kit/text';
import { SCENE as S } from './data';
import {
  DEPTH, DRAFT_EMPTY, GAP_HALF, LEVELS, hullHalf, SHIP_B, SHIP_D, SHIP_L, TANK_GROUND, autopilot, current, dikeAngle, freeDraft, judge, longSpeed, newPilot, startShip, stepShip,
  type Fail, type Level, type Pilot, type Ship, type ShipInput
} from './sim';
import { ARM_END, CREST, FILL_START, SKY, buildWorld, gapText, type World } from './world';
import { buildTanker, buildTruck, buildTug, rockGeometry, rockTexture, type TruckRig } from './hull';
import { TankerHud, esc } from './hud';

type Step = 1 | 2 | 3 | 4 | 5 | 6;
type Phase = 'ready' | 'run' | 'done' | 'fail';

/** 배 대기 물리를 화면보다 빨리 돌린다(큰 배가 느리게 움직이는 것을 체험 시간 안에) */
const SIM_SPEED = 2.6;
const DEMO_SPEED = 2.2;
const TUG_L = 34;
const ROPE = 70;

interface Rock {
  on: boolean;
  p: THREE.Vector3;
  v: THREE.Vector3;
  rot: THREE.Euler;
  s: number;
  mode: 'fall' | 'swept' | 'settle';
  /** 물에 닿은 뒤 할 일 */
  next: 'swept' | 'settle';
  t: number;
  big: boolean;
}

interface TruckJob {
  rig: TruckRig;
  side: number;
  x: number;
  from: number;
  target: number;
  z: number;
  y: number;
  state: 'in' | 'tip' | 'out';
  t: number;
  dumped: number;
  kind: 'stone' | 'fill';
  big: boolean;
}

declare global {
  interface Window {
    /** 유조선 공법 체험 검증 훅(체험이 열려 있을 때만) */
    __tanker?: {
      state(): unknown;
      demo(on: boolean): void;
      level(l: Level): void;
      go(step: number): void;
      act(name: 'small' | 'big' | 'dump' | 'next' | 'fill' | 'truck' | 'drain' | 'retry'): void;
      drive(power: number | null, steer?: number): void;
      speed(k: number): void;
      view(yaw: number, pitch: number, zoom: number): void;
    };
  }
}

const clamp = THREE.MathUtils.clamp;
const damp = (a: number, b: number, k: number, dt: number): number => a + (b - a) * (1 - Math.exp(-k * dt));
const rand = (a: number, b: number): number => a + Math.random() * (b - a);

export class TankerScene implements Experience {
  private x: ExperienceCtx | null = null;
  private world: World | null = null;
  private root: THREE.Group | null = null;
  private hud: TankerHud | null = null;
  private ship!: THREE.Group;
  private tug!: THREE.Group;
  private rope!: THREE.Mesh;
  private trucks: TruckRig[] = [];
  private jobs: TruckJob[] = [];
  private rocks: Rock[] = [];
  private rockMesh!: THREE.InstancedMesh;
  private splash!: Particles;
  private mud!: Particles;
  private wake!: Particles;
  private bow!: Particles;
  private pump!: Particles[];
  private foam!: Particles;
  private gapSprite!: THREE.Sprite;
  /** 2단계 목표 자리 표시(배 윤곽 테두리) */
  private target!: THREE.Group;
  private targetMat!: THREE.MeshBasicMaterial;

  // 상태
  private step: Step = 1;
  private phase: Phase = 'ready';
  private level: Level = 0;
  private demo = false;
  private big = true;
  private s: Ship = startShip();
  private pilot: Pilot = newPilot();
  private power = 0;
  private steer = 0;
  private override: ShipInput | null = null;
  private driveT = 0;
  private tries = 0;
  private fail: Fail | null = null;
  private tank = 0;
  private draft = DRAFT_EMPTY;
  private pumpDir = 0;
  private loads = 0;
  /** 트럭이 모두 나가 있을 때 기다리는 보내기 요청 */
  private queued = 0;
  private fillK = 0;
  private mudK = 0;
  private towT = -1;
  private towFrom = { x: 0, z: 0, psi: 0 };
  private stepT = 0;
  private totalT = 0;
  private demoT = 0;
  private timeK = 1;
  private keys = { left: false, right: false, up: false, down: false };
  private tugPos = new THREE.Vector3();
  private tugYaw = 0;
  private tugInit = false;
  private ui: { meter?: { set(k: number, t?: string): void }; fillBtn?: HTMLButtonElement; demoBtn?: HTMLButtonElement } = {};

  // 카메라
  private cam = { target: new THREE.Vector3(), yaw: Math.PI + 0.4, pitch: 0.4, dist: 600, init: false };
  private yawOff = 0;
  private pitchOff = 0;
  private zoom = 1;
  private drag: { id: number; x: number; y: number } | null = null;

  private engine = new Drone('sawtooth', 0.5);
  private saved: { bg: THREE.Scene['background']; fog: THREE.Scene['fog']; env: THREE.Texture | null; envI: number; exposure: number; near: number; far: number; fov: number; floors: number[] } | null = null;

  constructor(private kit: HallKit) {}

  // ───────── 장면 만들기 ─────────

  private build(): THREE.Group {
    const world = buildWorld();
    this.world = world;
    const g = world.group;
    const tanker = buildTanker(SHIP_L, SHIP_B, SHIP_D);
    this.ship = tanker.group;
    g.add(this.ship);
    this.tug = buildTug(TUG_L);
    g.add(this.tug);
    this.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1, 6), new THREE.MeshStandardMaterial({ color: 0xd9cfae, roughness: 0.9 }));
    g.add(this.rope);
    for (let i = 0; i < 6; i++) {
      const t = buildTruck(i % 2 ? 0xe9a21b : 0xf2c12e);
      t.group.visible = false;
      g.add(t.group);
      this.trucks.push(t);
    }
    // 돌(떨어지고 쓸려 가는 것)
    this.rockMesh = new THREE.InstancedMesh(rockGeometry(1), new THREE.MeshStandardMaterial({ map: rockTexture(1), roughness: 0.95 }), 90);
    this.rockMesh.count = 0;
    this.rockMesh.frustumCulled = false;
    g.add(this.rockMesh);
    for (let i = 0; i < 90; i++) this.rocks.push({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), rot: new THREE.Euler(), s: 1, mode: 'fall', next: 'swept', t: 0, big: false });
    // 물보라·흙탕물·예인선 물거품·뱃머리 물결·배수 물줄기
    this.splash = new Particles({ kind: 'smoke', count: 260, rate: 0, life: [0.7, 1.8], size: [2.5, 11], velocity: [0, 11, 0], spread: 5, gravity: -10, drag: 0.6, radius: 2.5, opacity: 0.85, color: 0xf2f6f8 });
    this.mud = new Particles({ kind: 'smoke', count: 220, rate: 0, life: [4, 8], size: [6, 28], velocity: [0, 0.3, 5], spread: 2.5, gravity: 0, drag: 0.4, radius: 6, opacity: 0.38, color: 0x7a6342 });
    this.wake = new Particles({ kind: 'smoke', count: 220, rate: 45, life: [1.5, 3.4], size: [2.5, 13], velocity: [0, 0.6, 0], spread: 1.6, gravity: 0, drag: 0.8, radius: 2.5, opacity: 0.75, color: 0xf6f9fb });
    this.bow = new Particles({ kind: 'smoke', count: 200, rate: 0, life: [1.2, 2.8], size: [3, 14], velocity: [0, 1.2, 0], spread: 2.4, gravity: -0.5, drag: 0.8, radius: 6, opacity: 0.7, color: 0xf6f9fb });
    this.foam = new Particles({ kind: 'smoke', count: 200, rate: 0, life: [1.2, 2.6], size: [3, 12], velocity: [0, 0.8, 0], spread: 1.8, gravity: 0, drag: 0.8, radius: 4, opacity: 0.6, color: 0xf2f6f8 });
    this.pump = [0, 1, 2].map(() => new Particles({ kind: 'smoke', count: 120, rate: 0, life: [0.8, 1.6], size: [1.5, 6], velocity: [0, 2, -9], spread: 1.2, gravity: -9, drag: 0.3, radius: 0.8, opacity: 0.85, color: 0xe8f2f6 }));
    this.wake.emitting = false;
    g.add(this.splash, this.mud, this.wake, this.bow, this.foam, ...this.pump);
    // 목표 자리: 틈 앞에 나란히 닿은 배 윤곽(바깥 3 m 띠)
    const seatZ = this.seatPose().z;
    const outline = (pad: number): THREE.Vector2[] => {
      const pts: THREE.Vector2[] = [];
      for (let i = 0; i <= 40; i++) {
        const u = i / 40;
        pts.push(new THREE.Vector2((u - 0.5) * (SHIP_L + pad * 2), -(hullHalf(u) * SHIP_B) / 2 - pad));
      }
      for (let i = 40; i >= 0; i--) {
        const u = i / 40;
        pts.push(new THREE.Vector2((u - 0.5) * (SHIP_L + pad * 2), (hullHalf(u) * SHIP_B) / 2 + pad));
      }
      return pts;
    };
    const ring = new THREE.Shape(outline(4));
    ring.holes.push(new THREE.Path(outline(0.5).reverse()));
    const rg = new THREE.ShapeGeometry(ring);
    rg.rotateX(Math.PI / 2);
    this.targetMat = new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.8, depthWrite: false, fog: false, side: THREE.DoubleSide });
    const rm = new THREE.Mesh(rg, this.targetMat);
    rm.renderOrder = 6;
    this.target = new THREE.Group();
    this.target.position.set(0, 0.5, seatZ);
    this.target.add(rm);
    const tl = gapText(S.s2.targetLabel);
    tl.scale.multiplyScalar(0.8);
    tl.position.set(0, 18, -10);
    this.target.add(tl);
    g.add(this.target);
    this.gapSprite = gapText(S.gapLabel);
    this.gapSprite.position.set(0, 44, 0);
    world.gapLabel.add(this.gapSprite);
    return g;
  }

  // ───────── 들어가기·나가기 ─────────

  enter(x: ExperienceCtx): void {
    this.x = x;
    const kit = this.kit;
    const scene = kit.scene;
    const cam = kit.camera;
    this.saved = {
      bg: scene.background,
      fog: scene.fog,
      env: scene.environment,
      envI: scene.environmentIntensity,
      exposure: kit.renderer.toneMappingExposure,
      near: cam.near,
      far: cam.far,
      fov: cam.fov,
      floors: kit.floors.map((f) => f.strength)
    };
    const g = this.build();
    this.root = g;
    x.isolate(g);
    for (const f of kit.floors) f.strength = 0;
    scene.background = new THREE.Color(SKY.horizon);
    scene.fog = new THREE.Fog(SKY.fog, 900, 6500);
    scene.environment = null;
    scene.environmentIntensity = 0.4;
    kit.renderer.toneMappingExposure = 1.0;
    cam.near = 0.8;
    cam.far = 12000;
    cam.updateProjectionMatrix();
    this.hud = new TankerHud(x.layer, css(kit.color));
    window.addEventListener('keydown', this.onKey, true);
    window.addEventListener('keyup', this.onKeyUp, true);
    window.addEventListener('blur', this.onBlur);
    const cv = kit.renderer.domElement;
    cv.addEventListener('pointerdown', this.onPD);
    window.addEventListener('pointermove', this.onPM);
    window.addEventListener('pointerup', this.onPU);
    cv.addEventListener('wheel', this.onWheel, { passive: true });
    this.installHook();
    this.cam.init = false;
    this.totalT = 0;
    this.tries = 0;
    this.goStep(1);
  }

  exit(): void {
    const kit = this.kit;
    const sv = this.saved;
    if (sv) {
      kit.scene.background = sv.bg;
      kit.scene.fog = sv.fog;
      kit.scene.environment = sv.env;
      kit.scene.environmentIntensity = sv.envI;
      kit.renderer.toneMappingExposure = sv.exposure;
      kit.camera.near = sv.near;
      kit.camera.far = sv.far;
      kit.camera.fov = sv.fov;
      kit.camera.updateProjectionMatrix();
      kit.floors.forEach((f, i) => (f.strength = sv.floors[i] ?? f.strength));
    }
    this.saved = null;
    window.removeEventListener('keydown', this.onKey, true);
    window.removeEventListener('keyup', this.onKeyUp, true);
    window.removeEventListener('blur', this.onBlur);
    const cv = kit.renderer.domElement;
    cv.removeEventListener('pointerdown', this.onPD);
    window.removeEventListener('pointermove', this.onPM);
    window.removeEventListener('pointerup', this.onPU);
    cv.removeEventListener('wheel', this.onWheel);
    this.engine.stop();
    this.hud?.dispose();
    this.hud = null;
    if (window.__tanker) delete window.__tanker;
    if (this.root) {
      this.root.removeFromParent();
      this.root.traverse((o) => {
        if (o instanceof Particles) o.dispose();
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (mat) {
          for (const mm of Array.isArray(mat) ? mat : [mat]) {
            for (const v of Object.values(mm)) if (v instanceof THREE.Texture && !v.userData.keep) v.dispose();
            const u = (mm as THREE.ShaderMaterial).uniforms;
            if (u) for (const k of Object.keys(u)) if (u[k]?.value instanceof THREE.Texture && !u[k]!.value.userData.keep) u[k]!.value.dispose();
            mm.dispose();
          }
        }
        if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      });
    }
    this.root = null;
    this.world = null;
    this.trucks = [];
    this.jobs = [];
    this.rocks = [];
    this.x = null;
    this.demo = false;
    this.override = null;
    this.keys = { left: false, right: false, up: false, down: false };
    this.tugInit = false;
    this.timeK = 1;
    this.ui = {};
  }

  // ───────── 입력 ─────────

  private onKey = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    const c = e.code;
    let hit = true;
    if (c === 'ArrowLeft' || c === 'KeyA') this.keys.left = true;
    else if (c === 'ArrowRight' || c === 'KeyD') this.keys.right = true;
    else if (c === 'ArrowUp' || c === 'KeyW') this.keys.up = true;
    else if (c === 'ArrowDown' || c === 'KeyS') this.keys.down = true;
    else hit = false;
    if (hit) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
  private onKeyUp = (e: KeyboardEvent): void => {
    const c = e.code;
    if (c === 'ArrowLeft' || c === 'KeyA') this.keys.left = false;
    else if (c === 'ArrowRight' || c === 'KeyD') this.keys.right = false;
    else if (c === 'ArrowUp' || c === 'KeyW') this.keys.up = false;
    else if (c === 'ArrowDown' || c === 'KeyS') this.keys.down = false;
  };
  private onBlur = (): void => {
    this.keys = { left: false, right: false, up: false, down: false };
    this.hud?.releaseAll();
  };
  private onPD = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  private onPM = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    const h = Math.max(320, window.innerHeight);
    this.yawOff = clamp(this.yawOff - ((e.clientX - d.x) / h) * 2.6, -1.6, 1.6);
    this.pitchOff = clamp(this.pitchOff + ((e.clientY - d.y) / h) * 1.6, -0.3, 0.7);
    d.x = e.clientX;
    d.y = e.clientY;
  };
  private onPU = (e: PointerEvent): void => {
    if (this.drag?.id === e.pointerId) this.drag = null;
  };
  private onWheel = (e: WheelEvent): void => {
    this.zoom = clamp(this.zoom * (1 + Math.sign(e.deltaY) * 0.1), 0.45, 2.2);
  };

  // ───────── 단계 ─────────

  private goStep(n: Step): void {
    const prev = this.phase === 'done' ? this.step : -1;
    this.step = n;
    this.phase = n === 2 || n === 6 ? 'run' : 'ready';
    this.stepT = 0;
    this.demoT = 0;
    this.yawOff = this.pitchOff = 0;
    this.zoom = 1;
    this.hud?.hideCard();
    this.hud?.hideMsg();
    this.hud?.setStep(n);
    this.pumpDir = 0;
    if (n === 1) {
      // 처음 상태: 배는 바다에서 기다리고 틈은 열려 있다
      this.s = startShip();
      this.tank = 0;
      this.draft = DRAFT_EMPTY;
      this.loads = 0;
      this.queued = 0;
      this.fillK = 0;
      this.mudK = 0;
      this.towT = -1;
      if (this.world) this.world.fillRocks.count = 0;
      this.tugInit = false;
    }
    if (n === 2) {
      this.s = startShip();
      this.pilot = newPilot();
      this.power = 0.6;
      this.steer = 0;
      this.driveT = 0;
      this.fail = null;
      this.tries++;
      this.tugInit = false;
    }
    // 검증·건너뛰기로 바로 들어온 단계는 앞 단계가 끝난 모습으로 맞춘다
    const L = LEVELS[this.level];
    if (n >= 3 && n <= 5 && prev !== n - 1) this.seat();
    if (n >= 4 && n <= 5 && prev !== n - 1) this.tank = Math.min(1, TANK_GROUND + 0.12);
    if (n === 5 && prev !== 4) {
      this.loads = L.loads;
      this.fillK = 1;
    }
    if (n === 3 || n === 4) this.towT = -1;
    if (n === 6) this.showResult();
    this.refreshPanel();
  }

  /** 틈 앞에 나란히 닿은 자리(가운데) */
  private seatPose(): Ship {
    const s: Ship = { x: 0, z: -90, psi: 0, vx: 0, vz: 0, w: 0 };
    const L = LEVELS[this.level];
    while (s.z < 0 && !judge(s, L, 0)) s.z += 0.1;
    s.z -= 0.1;
    return s;
  }

  /** 배를 틈 앞 자리에 앉힌다(가운데, 방조제와 나란히) */
  private seat(): void {
    this.s = this.seatPose();
    this.towT = -1;
  }

  private next(): void {
    if (this.step < 6) this.goStep((this.step + 1) as Step);
  }

  private restart(): void {
    this.tries = 0;
    this.totalT = 0;
    this.jobs.forEach((j) => (j.rig.group.visible = false));
    this.jobs = [];
    this.rocks.forEach((r) => (r.on = false));
    this.goStep(1);
  }

  private setLevel(l: Level): void {
    if (this.level === l) return;
    this.level = l;
    if (this.step === 2) {
      this.tries = Math.max(0, this.tries - 1);
      this.goStep(2);
    } else this.refreshPanel();
  }

  private toggleDemo(on = !this.demo): void {
    // 시범이 대신 한 「배 대기」 횟수·시간은 내 기록에 넣지 않는다(시범을 멈춘 뒤부터 다시 센다)
    if (this.demo !== on) {
      // 2단계 도중에 멈추면 지금 하는 시도를 첫 번째로 센다
      this.tries = !on && this.step === 2 ? 1 : 0;
      this.totalT = 0;
    }
    this.demo = on;
    this.hud?.setDemo(on);
    this.demoT = 0;
    if (on) {
      this.hud?.hideCard();
      if (this.step === 6) this.restart();
      else if (this.step === 2 && this.phase === 'fail') this.goStep(2);
    }
    this.refreshPanel();
  }

  // ───────── 조작 칸 ─────────

  private refreshPanel(): void {
    const x = this.x;
    if (!x) return;
    const P = x.panel;
    P.clear();
    P.title(S.title, S.kicker);
    this.ui = {};
    const st = this.step;
    if (st <= 5) {
      const card = P.card();
      card.set(`${st}/5`, [S.s1, S.s2, S.s3, S.s4, S.s5][st - 1]!.head);
    }
    if (st === 1) {
      if (this.stepT === 0 && this.phase === 'ready') P.text(S.intro);
      P.text(S.s1.text);
      if (this.phase === 'done') {
        P.text([this.big ? S.s1.sweptBig : S.s1.swept, S.s1.lesson]);
        P.button(S.next, () => this.next(), true);
        P.button(S.s1.go, () => this.dumpStone());
      } else {
        P.choices([S.s1.small, S.s1.big], (i) => (this.big = i === 1), this.big ? 1 : 0);
        const b = P.button(S.s1.go, () => this.dumpStone(), true);
        if (this.phase === 'run') b.disabled = true;
      }
    } else if (st === 2) {
      P.text(S.s2.text);
      P.text(this.level ? S.s2.tipNormal : S.s2.tipEasy, 'mk-exp-note');
      if (this.phase === 'done') {
        P.text(S.s2.okNote);
        P.button(S.next, () => this.next(), true);
      } else if (this.phase === 'fail') {
        P.button(S.retry, () => this.goStep(2), true);
      }
    } else if (st === 3) {
      P.text(S.s3.text);
      if (this.phase === 'done') {
        P.text(S.s3.groundedNote);
        P.button(S.next, () => this.next(), true);
      } else {
        this.ui.fillBtn = P.button(this.pumpDir > 0 ? S.s3.stop : S.s3.fill, () => this.togglePump(1), true);
      }
      this.ui.meter = P.meter(S.s3.tank);
    } else if (st === 4) {
      P.text(S.s4.text);
      if (this.phase === 'done') {
        P.text(S.s4.doneNote);
        P.button(S.next, () => this.next(), true);
      } else {
        this.ui.fillBtn = P.button(S.s4.send, () => this.sendTruck(), true);
      }
      this.ui.meter = P.meter(S.s4.progress);
    } else if (st === 5) {
      P.text(S.s5.text);
      if (this.towT >= 0) P.text(S.s5.towing);
      else this.ui.fillBtn = P.button(this.pumpDir < 0 ? S.s3.stop : S.s5.drain, () => this.togglePump(-1), true);
      this.ui.meter = P.meter(S.s3.tank);
    } else {
      P.text([S.result.lead]);
      P.button(S.result.again, () => this.restart(), true);
      P.button(S.close, () => this.x?.close());
    }
    P.text(S.levelLabel, 'mk-exp-note');
    P.choices(S.level, (i) => this.setLevel(i as Level), this.level);
    this.ui.demoBtn = P.button(this.demo ? S.demoStop : S.demo, () => this.toggleDemo());
    if (st > 1) P.button(S.restart, () => this.restart());
    P.text(S.principle);
    P.text(S.note, 'mk-exp-note');
  }

  // ───────── 1단계: 돌 ─────────

  private dumpStone(): void {
    if (this.step !== 1 || this.phase === 'run') return;
    this.phase = 'run';
    this.stepT = 0;
    this.hud?.hideMsg();
    this.startTruck(1, 'stone', this.big);
    this.refreshPanel();
  }

  private startTruck(side: number, kind: 'stone' | 'fill', big = false): boolean {
    const rig = this.trucks.find((t) => !this.jobs.some((j) => j.rig === t));
    if (!rig) return false;
    let target: number;
    let z: number;
    let y: number;
    if (kind === 'stone') {
      target = side * (ARM_END + 1);
      z = 0;
      y = CREST;
    } else {
      const len = Math.min(this.fillK + 1 / LEVELS[this.level].loads, 1) * FILL_START;
      target = side * (FILL_START - len + 14);
      z = 7;
      y = CREST + 0.3;
    }
    const from = side * (ARM_END + (kind === 'stone' ? 110 : 120));
    const j: TruckJob = { rig, side, x: from, from, target, z, y, state: 'in', t: 0, dumped: 0, kind, big };
    rig.group.visible = true;
    rig.bed.rotation.z = 0;
    rig.load.visible = true;
    rig.load.scale.setScalar(big ? 1.25 : 0.8);
    this.jobs.push(j);
    return true;
  }

  private updateTrucks(dt: number): void {
    for (const j of this.jobs) {
      const r = j.rig;
      if (j.state === 'in') {
        // 뒤로 가며 끝으로(짐칸이 틈 쪽)
        const d = j.target - j.x;
        const v = Math.sign(d) * Math.min(Math.abs(d) * 1.6 + 2, 30);
        j.x += v * dt;
        if (Math.abs(j.target - j.x) < 0.3) {
          j.x = j.target;
          j.state = 'tip';
          j.t = 0;
        }
      } else if (j.state === 'tip') {
        j.t += dt;
        r.bed.rotation.z = Math.min(0.85, j.t * 0.7);
        if (j.t > 0.6 && j.dumped < (j.kind === 'stone' ? (j.big ? 9 : 14) : 10) && j.t > 0.6 + j.dumped * 0.09) {
          this.spawnRock(j);
          j.dumped++;
        }
        if (j.t > 0.9) r.load.visible = false;
        if (j.t > 2.1) {
          j.state = 'out';
          j.t = 0;
          if (j.kind === 'fill') this.loadDone();
        }
      } else {
        j.t += dt;
        r.bed.rotation.z = Math.max(0, 0.85 - j.t * 0.8);
        j.x += j.side * Math.min(22, 4 + j.t * 8) * dt;
      }
      // 돌아가는 트럭은 잠깐 달린 뒤 작아지며 사라진다(다음 보내기에 다시 쓴다)
      r.group.scale.setScalar(j.state === 'out' ? THREE.MathUtils.clamp((2.4 - j.t) / 0.5, 0.001, 1) : 1);
      // 오른쪽 트럭은 +x 를 보고(뒤가 틈 쪽), 왼쪽은 -x 를 본다
      r.group.position.set(j.x, j.y, j.z);
      r.group.rotation.y = j.side > 0 ? 0 : Math.PI;
    }
    this.jobs = this.jobs.filter((j) => {
      const gone = j.state === 'out' && (j.t > 2.4 || Math.abs(j.x) > ARM_END + 240);
      if (gone) j.rig.group.visible = false;
      return !gone;
    });
  }

  private spawnRock(j: TruckJob): void {
    const r = this.rocks.find((k) => !k.on);
    if (!r) return;
    r.on = true;
    r.t = 0;
    r.big = j.big;
    r.s = j.kind === 'stone' ? (j.big ? rand(2.2, 3.0) : rand(1.0, 1.6)) : rand(1.2, 2.0);
    // 짐칸 뒤 끝(트럭 원점에서 뒤로 약 6.5 m)
    r.p.set(j.x - j.side * 6.6, j.y + 2.6, j.z + rand(-1, 1));
    r.v.set(-j.side * rand(9, 12), rand(0, 2), rand(-1, 1));
    r.rot.set(rand(0, 6), rand(0, 6), rand(0, 6));
    r.mode = 'fall';
    r.next = j.kind === 'stone' ? 'swept' : 'settle';
  }

  private updateRocks(dt: number): void {
    const u = LEVELS[this.level].u;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const sc = new THREE.Vector3();
    const tmp = { x: 0, z: 0 };
    let n = 0;
    for (const r of this.rocks) {
      if (!r.on) continue;
      r.t += dt;
      const nx = r.next;
      if (r.mode === 'fall') {
        r.v.y -= 9.8 * dt;
        r.p.addScaledVector(r.v, dt);
        r.rot.x += dt * 2;
        if (r.p.y < 0) {
          r.mode = nx;
          r.v.set(r.v.x * 0.3, -3, r.v.z * 0.3);
          this.splash.position.set(r.p.x, 0.5, r.p.z);
          this.splash.burst(r.big ? 22 : 12, r.big ? 1.2 : 0.9);
          if (nx === 'settle') {
            this.mud.position.set(r.p.x, 0.6, r.p.z + 8);
            this.mud.burst(3);
          }
        }
      } else if (r.mode === 'swept') {
        // 물속: 물살이 미는 대로 굴러간다. 큰 돌은 덜 밀리지만 빠른 물살에서는 결국 쓸려 간다
        current(r.p.x, r.p.z, u, this.openNow(), tmp);
        const k = (r.big ? 0.5 : 0.85) * 5.5;
        r.v.x = damp(r.v.x, tmp.x * k, 2, dt);
        r.v.z = damp(r.v.z, tmp.z * k, 2, dt);
        r.v.y = r.p.y > -DEPTH + r.s ? Math.max(r.v.y - 4 * dt, -4) : 0;
        r.p.addScaledVector(r.v, dt);
        if (r.p.y < -DEPTH + r.s) r.p.y = -DEPTH + r.s;
        r.rot.x += r.v.z * dt * 0.4;
        r.rot.z -= r.v.x * dt * 0.4;
        // 물속에서 굴러가는 돌이 일으킨 흙탕물이 물 위로 떠올라 돌이 간 길을 보여 준다
        if (Math.random() < dt * 4) {
          this.mud.position.set(r.p.x, 0.6, r.p.z);
          this.mud.burst(1, 0.4);
        }
        if (r.t > 14 || r.p.z > 420) r.on = false;
      } else {
        // 메우는 돌: 가라앉아 쌓인다(흙과 함께 사라지며 둑이 자란다)
        r.v.y = Math.max(r.v.y - 6 * dt, -5);
        r.p.addScaledVector(r.v, dt);
        if (r.p.y < -6 || r.t > 4) r.on = false;
      }
      if (!r.on) continue;
      q.setFromEuler(r.rot);
      const fade = r.mode === 'swept' ? clamp((14 - r.t) / 2, 0, 1) : 1;
      sc.setScalar(r.s * fade);
      m.compose(r.p, q, sc);
      this.rockMesh.setMatrixAt(n++, m);
    }
    this.rockMesh.count = n;
    this.rockMesh.instanceMatrix.needsUpdate = true;
  }

  // ───────── 3·5단계: 배 속 물 ─────────

  private togglePump(dir: number): void {
    this.pumpDir = this.pumpDir === dir ? 0 : dir;
    if (this.pumpDir) sfx('blip');
    this.refreshPanel();
  }

  private grounded(): boolean {
    return freeDraft(this.tank) >= DEPTH - 0.01;
  }

  // ───────── 4단계: 메우기 ─────────

  private sendTruck(): void {
    if (this.step !== 4 || this.phase === 'done') return;
    const need = LEVELS[this.level].loads;
    if (this.loads + this.pendingFill() + this.queued >= need) return;
    this.queued++;
    sfx('blip');
    this.dispatch();
  }

  private pendingFill(): number {
    return this.jobs.filter((j) => j.kind === 'fill' && j.state !== 'out').length;
  }

  /** 기다리는 요청을 빈 트럭에 싣는다(왼쪽·오른쪽 번갈아) */
  private dispatch(): void {
    while (this.queued > 0) {
      const side = (this.loads + this.pendingFill()) % 2 === 0 ? -1 : 1;
      if (!this.startTruck(side, 'fill')) break;
      this.queued--;
    }
  }

  private loadDone(): void {
    this.loads++;
    this.mudK = Math.min(1, this.mudK + 0.35);
    // 메움 둑 위에 돌 몇 개
    const w = this.world;
    if (w) {
      const fr = w.fillRocks;
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const target = Math.min(1, this.loads / LEVELS[this.level].loads);
      for (let i = 0; i < 6 && fr.count < 120; i++) {
        const side = Math.random() < 0.5 ? -1 : 1;
        const x = side * (FILL_START - rand(0.05, target) * FILL_START);
        q.setFromEuler(new THREE.Euler(rand(0, 6), rand(0, 6), rand(0, 6)));
        const s = rand(0.8, 1.6);
        m.compose(new THREE.Vector3(x, CREST + 0.3 + s * 0.3, rand(-4, 24)), q, new THREE.Vector3(s, s * 0.7, s));
        fr.setMatrixAt(fr.count++, m);
      }
      fr.instanceMatrix.needsUpdate = true;
    }
  }

  // ───────── 결과 ─────────

  private showResult(): void {
    const h = this.hud;
    if (!h) return;
    const R = S.result;
    const rows = R.rows.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('');
    const mine = this.demo ? R.demoDone : R.yours(this.totalT, Math.max(1, this.tries));
    h.card(`<h3>${esc(R.title)}</h3><p>${esc(R.lead)}</p><table>${rows}</table><p class="tk-src">${esc(R.src)}</p><p>${esc(mine)}</p>`, [
      [R.again, () => this.restart(), true],
      [S.close, () => this.x?.close()]
    ]);
    sfx('badge');
    if (this.demo) {
      this.demo = false;
      h.setDemo(false);
    }
  }

  private showFail(f: Fail): void {
    const h = this.hud;
    if (!h) return;
    const txt = S.s2.fail[f];
    sfx('wrong');
    h.msg(txt.split(' — ')[0]!, 'bad', '', 2);
    window.setTimeout(() => {
      if (this.step !== 2 || this.phase !== 'fail' || !this.hud) return;
      const [head, why] = txt.split(' — ');
      this.hud.card(`<h3>${esc(head!)}</h3>${why ? `<p>${esc(why)}</p>` : ''}<p>${esc(S.s2.text[1]!)}</p>`, [
        [S.retry, () => this.goStep(2), true],
        [S.demo, () => this.toggleDemo(true)]
      ], true);
    }, 1400);
  }

  // ───────── 매 프레임 ─────────

  /** 틈이 열린 정도(물살의 상대값) */
  private openNow(): number {
    const st = this.step;
    if (st <= 2) return 1;
    if (st === 3) return 1 - 0.88 * clamp((this.draft - DRAFT_EMPTY) / (DEPTH - DRAFT_EMPTY), 0, 1);
    if (st === 4) return 0.12 * (1 - this.fillK);
    return 0;
  }

  update(dtIn: number, t: number): void {
    const w = this.world;
    const h = this.hud;
    if (!w || !h || !this.x) return;
    const dt = Math.min(dtIn, 0.05) * this.timeK;
    this.stepT += dt;
    if (this.step < 6) this.totalT += dt;
    const L = LEVELS[this.level];
    if (this.demo) this.runDemo(dt);

    // 단계별
    // 1단계: 트럭이 다 쏟고(짐칸이 내려가는 중) 돌이 모두 쓸려 가면 끝
    const dumping = this.jobs.some((j) => j.kind === 'stone' && j.state !== 'out');
    if (this.step === 1 && this.phase === 'run' && this.stepT > 4 && !dumping && this.rocks.every((r) => !r.on || r.t > 6)) {
      this.phase = 'done';
      h.msg(this.big ? S.s1.sweptBig.split('.')[0]! : S.s1.swept.split('!')[0]! + '!', 'bad', '', 3);
      sfx('wrong');
      this.refreshPanel();
    }
    if (this.step === 2) this.updateDrive(dt);
    if (this.step === 3 || this.step === 5) this.updateTank(dt);
    if (this.step === 4) {
      const target = Math.min(1, this.loads / L.loads);
      this.fillK = damp(this.fillK, target, 1.2, dt);
      if (this.phase !== 'done' && this.loads >= L.loads && this.fillK > 0.985) {
        this.fillK = 1;
        this.phase = 'done';
        h.msg(S.s4.done, 'ok', '', 3);
        sfx('ok');
        this.refreshPanel();
      }
      this.ui.meter?.set(this.fillK, `${Math.round(this.fillK * 100)}%`);
      this.dispatch();
      if (this.ui.fillBtn) this.ui.fillBtn.disabled = this.loads + this.pendingFill() + this.queued >= L.loads;
    }
    this.mudK = Math.max(this.step >= 4 ? 0.18 : 0, this.mudK - dt * 0.05);
    this.updateTrucks(dt);
    this.updateRocks(dt);

    const open = this.openNow();
    w.update(dt, t, L.u, open, this.step >= 5 ? 1 : this.fillK, this.mudK);
    w.gapLabel.visible = this.step <= 3;
    this.target.visible = this.step === 2 && this.phase === 'run';
    this.targetMat.opacity = 0.45 + 0.35 * Math.sin(t * 3);
    h.setFlow(open);

    this.placeShip(dt, t);
    this.placeTug(dt);
    this.updateFx(dt);
    this.updateCamera(dt);
  }

  private updateDrive(dt: number): void {
    const h = this.hud!;
    const L = LEVELS[this.level];
    if (this.phase === 'run') {
      let inp: ShipInput;
      if (this.demo) {
        inp = autopilot(this.s, L.u, this.pilot);
        this.power = inp.power;
        this.steer = inp.steer;
      } else if (this.override) {
        inp = this.override;
        this.power = inp.power;
        this.steer = inp.steer;
      } else {
        const up = this.keys.up || h.pad.up;
        const down = this.keys.down || h.pad.down;
        if (up) this.power = Math.min(1, this.power + dt * 0.7);
        if (down) this.power = Math.max(-0.5, this.power - dt * 0.7);
        const st = (this.keys.right || h.pad.right ? 1 : 0) - (this.keys.left || h.pad.left ? 1 : 0);
        this.steer = damp(this.steer, st, 6, dt);
        inp = { power: this.power, steer: this.steer };
      }
      const k = SIM_SPEED * (this.demo ? DEMO_SPEED : 1);
      const sdt = dt * k;
      stepShip(this.s, inp, L.u, sdt);
      this.driveT += sdt;
      const j = judge(this.s, L, this.driveT);
      if (j) {
        if (j.ok) {
          this.phase = 'done';
          this.s.vx = this.s.vz = this.s.w = 0;
          h.msg(S.s2.ok, 'ok', S.s2.okNote, 3);
          sfx('ok');
        } else {
          this.phase = 'fail';
          this.fail = j.fail ?? 'lost';
          this.s.vx *= 0.2;
          this.s.vz *= 0.2;
          this.s.w = 0;
          this.showFail(this.fail);
        }
        this.refreshPanel();
      }
      this.engine.set(0.25 + Math.abs(inp.power) * 0.7, 55 + Math.abs(inp.power) * 40);
    }
    h.setRun(this.phase === 'run');
    h.setDrive(this.power, this.s.x, (dikeAngle(this.s) * 180) / Math.PI, longSpeed(this.s), { x: L.tolX, a: (L.tolA * 180) / Math.PI, v: L.tolV });
  }

  private updateTank(dt: number): void {
    const h = this.hud!;
    const rate = 0.075 * (this.demo ? 2.2 : 1);
    if (this.step === 3 && this.phase !== 'done') {
      if (this.pumpDir > 0) this.tank = Math.min(1, this.tank + rate * dt);
      const need = TANK_GROUND + (this.level ? 0.12 : 0.05);
      if (this.tank >= need && this.grounded()) {
        this.pumpDir = 0;
        this.phase = 'done';
        h.msg(S.s3.grounded, 'ok', S.s3.groundedNote, 3.2);
        sfx('ok');
        this.refreshPanel();
      }
    }
    if (this.step === 5) {
      if (this.pumpDir < 0) this.tank = Math.max(0, this.tank - rate * 1.3 * dt);
      if (this.towT < 0 && freeDraft(this.tank) < DEPTH - 0.8 && this.draft < DEPTH - 0.6) {
        this.towT = 0;
        this.towFrom = { x: this.s.x, z: this.s.z, psi: this.s.psi };
        h.msg(S.s5.floated, 'ok', S.s5.towing, 3);
        sfx('ok');
        this.refreshPanel();
      }
      if (this.towT >= 0) {
        this.towT += dt / 13;
        const e = clamp(this.towT, 0, 1);
        const k = e * e * (3 - 2 * e);
        this.s.x = this.towFrom.x + 520 * k;
        this.s.z = this.towFrom.z - 190 * k;
        this.s.psi = this.towFrom.psi - 0.42 * k;
        if (this.towT >= 1.15 && this.phase !== 'done') {
          this.phase = 'done';
          this.goStep(6);
        }
      }
    }
    const target = Math.min(freeDraft(this.tank), DEPTH);
    this.draft = damp(this.draft, target, 1.6, dt);
    this.ui.meter?.set(this.tank, `${Math.round(this.tank * 100)}%`);
    if (this.ui.fillBtn && this.step === 5 && this.tank <= 0) this.ui.fillBtn.disabled = true;
    h.drawSection(this.draft, this.tank, this.grounded() && this.draft > DEPTH - 0.3, this.step === 5);
  }

  private placeShip(dt: number, t: number): void {
    const s = this.s;
    const floating = !(this.step >= 3 && this.grounded() && this.draft > DEPTH - 0.3);
    const bob = floating ? Math.sin(t * 0.7) * 0.25 : 0;
    this.ship.position.set(s.x, -this.draft + bob, s.z);
    this.ship.rotation.set(floating ? Math.sin(t * 0.5) * 0.004 : 0, -s.psi, floating ? Math.sin(t * 0.6 + 1) * 0.006 : 0);
    void dt;
  }

  /** 예인선: 끄는 쪽(앞 또는 뒤)에서 줄로 배를 끈다. 끄는 방향이 곧 조종 방향 */
  private placeTug(dt: number): void {
    const s = this.s;
    const ax = Math.cos(s.psi);
    const az = Math.sin(s.psi);
    let back = false;
    let dirA = s.psi;
    if (this.step === 2 && this.phase === 'run') {
      back = this.power < -0.05;
      dirA = back ? s.psi + Math.PI - this.steer * 0.5 : s.psi + this.steer * 0.5;
    } else if (this.step === 5 && this.towT >= 0) dirA = s.psi - 0.25;
    else if (this.step >= 3) dirA = s.psi + 0.5;
    const end = back ? -1 : 1;
    const ex = s.x + ax * (SHIP_L / 2) * end * 0.97;
    const ez = s.z + az * (SHIP_L / 2) * end * 0.97;
    const want = new THREE.Vector3(ex + Math.cos(dirA) * (ROPE + TUG_L / 2), 0, ez + Math.sin(dirA) * (ROPE + TUG_L / 2));
    const tugD = (this.tug.userData.D as number) ?? 5;
    if (!this.tugInit) {
      this.tugPos.copy(want);
      this.tugYaw = dirA;
      this.tugInit = true;
    }
    const k = this.step === 2 && this.demo ? 5 : 3;
    this.tugPos.x = damp(this.tugPos.x, want.x, k, dt);
    this.tugPos.z = damp(this.tugPos.z, want.z, k, dt);
    let d = dirA - this.tugYaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.tugYaw += d * (1 - Math.exp(-k * dt));
    this.tug.position.set(this.tugPos.x, -tugD * 0.45, this.tugPos.z);
    this.tug.rotation.y = -this.tugYaw;
    // 줄: 예인선 고물 고리 → 배 끝 갑판
    const hook = new THREE.Vector3(this.tugPos.x - Math.cos(this.tugYaw) * TUG_L * 0.32, tugD * 0.8, this.tugPos.z - Math.sin(this.tugYaw) * TUG_L * 0.32);
    const bitt = new THREE.Vector3(ex, this.ship.position.y + SHIP_D + 0.5, ez);
    const dir = new THREE.Vector3().subVectors(bitt, hook);
    const len = dir.length();
    this.rope.position.copy(hook).addScaledVector(dir, 0.5);
    this.rope.scale.set(1, len, 1);
    this.rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    // 예인선 물거품
    this.wake.position.set(hook.x - Math.cos(this.tugYaw) * 2, 0.4, hook.z - Math.sin(this.tugYaw) * 2);
    const pw = this.step === 2 ? Math.abs(this.power) : this.towT >= 0 && this.towT < 1 ? 0.9 : 0.15;
    this.wake.emitting = true;
    this.wake.rate = 0.2 + pw;
  }

  private updateFx(dt: number): void {
    const s = this.s;
    // 뱃머리 물결(움직일 때)
    const sp = this.step === 2 ? Math.abs(longSpeed(s)) : this.towT >= 0 && this.towT < 1 ? 3 : 0;
    const ax = Math.cos(s.psi);
    const az = Math.sin(s.psi);
    this.bow.position.set(s.x + ax * SHIP_L * 0.49, 0.6, s.z + az * SHIP_L * 0.49);
    this.bow.emitting = sp > 0.8;
    this.bow.rate = clamp(sp / 4, 0, 1.5);
    // 가라앉거나 떠오를 때 배 둘레 물거품
    const moving = (this.step === 3 && this.pumpDir > 0) || (this.step === 5 && this.pumpDir < 0 && this.towT < 0);
    if (moving && Math.random() < dt * 14) {
      const r = rand(-0.45, 0.45) * SHIP_L;
      const sd = Math.random() < 0.5 ? -1 : 1;
      this.foam.position.set(s.x + ax * r - az * sd * SHIP_B * 0.5, 0.5, s.z + az * r + ax * sd * SHIP_B * 0.5);
      this.foam.burst(4);
    }
    // 물 빼기: 배 옆구리에서 바다로 뿜는 물줄기
    const draining = this.step === 5 && this.pumpDir < 0 && this.tank > 0.01;
    this.pump.forEach((p, i) => {
      const r = (i - 1) * 0.28 * SHIP_L;
      p.position.set(s.x + ax * r + az * SHIP_B * 0.5, this.ship.position.y + SHIP_D * 0.78, s.z + az * r - ax * SHIP_B * 0.5);
      p.rotation.y = -s.psi;
      p.emitting = draining;
      p.rate = 1;
    });
    // 메울 때 흙탕물
    if (this.step === 4 && this.jobs.some((j) => j.state === 'tip')) {
      if (Math.random() < dt * 3) {
        const side = Math.random() < 0.5 ? -1 : 1;
        this.mud.position.set(side * (FILL_START - this.fillK * FILL_START + rand(-10, 10)), 0.6, rand(5, 40));
        this.mud.burst(2);
      }
    }
    for (const p of [this.splash, this.mud, this.wake, this.bow, this.foam, ...this.pump]) p.update(dt);
  }

  private updateCamera(dt: number): void {
    const c = this.cam;
    const s = this.s;
    const tgt = new THREE.Vector3();
    let yaw = Math.PI + 0.4;
    let pitch = 0.45;
    let dist = 650;
    switch (this.step) {
      case 1:
        tgt.set(95, 0, 0);
        yaw = Math.PI + 0.62;
        pitch = 0.34;
        dist = 330;
        break;
      case 2:
        tgt.set(s.x + Math.cos(s.psi) * 40, 0, s.z + 20);
        yaw = -Math.PI / 2 - 0.62;
        pitch = 0.46;
        dist = 560;
        break;
      case 3:
        tgt.set(s.x, -2, s.z);
        yaw = Math.PI + 0.32;
        pitch = 0.2;
        dist = 420;
        break;
      case 4:
        // 안쪽에서 본다(메우는 둑이 배 뒤 안쪽에 있다)
        tgt.set(0, 0, 0);
        yaw = 0.42;
        pitch = 0.5;
        dist = 560;
        break;
      case 5:
        tgt.set(s.x * 0.5, 0, s.z * 0.5);
        yaw = 0.55;
        pitch = 0.42;
        dist = 680;
        break;
      default:
        tgt.set(0, 0, -40);
        yaw = 0.35;
        pitch = 0.6;
        dist = 900;
    }
    yaw += this.yawOff;
    pitch = clamp(pitch + this.pitchOff, 0.06, 1.3);
    dist *= this.zoom;
    if (!c.init) {
      c.target.copy(tgt);
      c.yaw = yaw;
      c.pitch = pitch;
      c.dist = dist;
      c.init = true;
    }
    const k = 1 - Math.exp(-dt * 2.2);
    c.target.lerp(tgt, this.step === 2 ? 1 - Math.exp(-dt * 6) : k);
    let dy = yaw - c.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    c.yaw += dy * k;
    c.pitch += (pitch - c.pitch) * k;
    c.dist += (dist - c.dist) * k;
    const cam = this.kit.camera;
    const cp = Math.cos(c.pitch);
    cam.position.set(c.target.x + Math.sin(c.yaw) * cp * c.dist, c.target.y + Math.sin(c.pitch) * c.dist, c.target.z + Math.cos(c.yaw) * cp * c.dist);
    if (cam.position.y < 3) cam.position.y = 3;
    cam.lookAt(c.target);
    cam.updateMatrixWorld();
  }

  // ───────── 시범 ─────────

  private runDemo(dt: number): void {
    this.demoT += dt;
    const st = this.step;
    if (st === 1) {
      if (this.phase === 'ready' && this.demoT > 1) {
        this.big = true;
        this.dumpStone();
      } else if (this.phase === 'done' && this.demoT > 1) this.demoNext();
    } else if (st === 2) {
      if (this.phase === 'done') this.demoNext(2.2);
      else if (this.phase === 'fail') this.goStep(2);
    } else if (st === 3) {
      if (this.phase === 'ready' && this.pumpDir === 0 && this.demoT > 1) this.togglePump(1);
      if (this.phase === 'done') this.demoNext(2.2);
    } else if (st === 4) {
      if (this.phase !== 'done' && this.demoT > 1.2) {
        this.demoT = 0.4;
        this.sendTruck();
      }
      if (this.phase === 'done') this.demoNext(2.2);
    } else if (st === 5) {
      if (this.pumpDir === 0 && this.towT < 0 && this.demoT > 1) this.togglePump(-1);
    }
  }

  private demoWait = 0;
  private demoNext(wait = 1.6): void {
    if (this.demoWait === 0) this.demoWait = this.demoT;
    if (this.demoT - this.demoWait > wait) {
      this.demoWait = 0;
      this.next();
    }
  }

  // ───────── 검증 훅 ─────────

  private installHook(): void {
    window.__tanker = {
      state: () => ({
        step: this.step,
        phase: this.phase,
        level: this.level,
        demo: this.demo,
        fail: this.fail,
        tries: this.tries,
        ship: { x: +this.s.x.toFixed(1), z: +this.s.z.toFixed(1), psiDeg: +((this.s.psi * 180) / Math.PI).toFixed(2), v: +longSpeed(this.s).toFixed(2) },
        driveT: +this.driveT.toFixed(1),
        tank: +this.tank.toFixed(3),
        draft: +this.draft.toFixed(2),
        grounded: this.grounded(),
        loads: this.loads,
        fillK: +this.fillK.toFixed(3),
        open: +this.openNow().toFixed(3),
        towT: +this.towT.toFixed(2),
        rocks: this.rocks.filter((r) => r.on).length,
        trucks: this.jobs.length,
        card: this.hud?.cardOpen ?? false,
        gapHalf: GAP_HALF
      }),
      demo: (on) => this.toggleDemo(on),
      level: (l) => this.setLevel(l),
      go: (n) => this.goStep(clamp(Math.round(n), 1, 6) as Step),
      act: (name) => {
        if (name === 'small') this.big = false;
        else if (name === 'big') this.big = true;
        else if (name === 'dump') this.dumpStone();
        else if (name === 'next') this.next();
        else if (name === 'fill') this.togglePump(1);
        else if (name === 'drain') this.togglePump(-1);
        else if (name === 'truck') this.sendTruck();
        else if (name === 'retry') this.goStep(2);
      },
      drive: (power, steer = 0) => (this.override = power === null ? null : { power, steer }),
      speed: (k) => (this.timeK = clamp(k, 0.1, 8)),
      view: (yaw, pitch, zoom) => {
        this.yawOff = yaw;
        this.pitchOff = pitch;
        this.zoom = zoom;
      }
    };
  }
}

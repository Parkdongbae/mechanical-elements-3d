// ★ 조립 라인 체험(전용 장면): 1970년대 공장의 바닥 컨베이어를 따라 차체 세 대가 흐른다.
// 차가 공정 칸에 들어오면 알맞은 부품(작업)을 골라 끼운다 — 작업에는 시간이 걸려 차가 칸을 빠져나가기 전에 끝나야 한다.
// 순서가 틀리면 붙지 않고 까닭 한 줄. 컨베이어가 빠르면 한 시간 대수(체험 계산값)는 늘지만 놓치는 공정이 생기고,
// 놓친 차는 검사에서 불합격. 세 대가 끝나면 결과 카드 → 완성한 포니로 시험 주행(drive.ts).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { Drone, sfx } from '../../../../musk/kit/audio';
import { Particles } from '../../../../musk/kit/fx';
import { backdropTexture } from '../../../../musk/kit/env';
import { css } from '../../../../musk/kit/text';
import { LINE_TEXT, STEPS, PAIR_WHY, type StepId } from './data';
import { buildFactory, stX, PITCH, ZONE_HALF, LINE_END, type Factory } from './factory';
import { LineCar, STEP_IDS } from './linecar';
import { SLAT_Y } from './props';
import { LineHud } from './hud';
import { TestDrive, type DriveBtn, type DriveState } from './drive';
import { makeRig } from './rig';

const T = LINE_TEXT.play;
const DT = LINE_TEXT.drive;
/** 작업 시간(체험 초) */
const WORK: Record<StepId, number> = { weld: 3.2, paint: 3.8, engine: 4.4, axle: 3.0, seat: 3.4, glass: 2.8, door: 3.0, wheel: 3.4, check: 2.6 };
/** 컨베이어 빠르기 단계(m/s) */
const SPEEDS = [0.4, 0.55, 0.75, 1.0, 1.3];
/** 차 사이 거리 = 두 칸 */
const SPACING = PITCH * 2;
/** 체험 속 1초 = 실제 10초로 셈(한 시간 대수 계산용, data.calcNote 에 밝힘) */
const TIME_X = 10;
const TOTAL = 3;
export const COLORS = [0xe8742c, 0x5fb4e8, 0xe8c23a, 0xeeeee6];
const SPAWN_X = stX(0) - ZONE_HALF - 3.5;

type Mode = 'menu' | 'play' | 'result' | 'drive';

interface GCar {
  n: number;
  car: LineCar;
  x: number;
  zone: number;
  zoneT: number;
  work: { id: StepId; t: number; dur: number } | null;
  missed: StepId[];
  cut: StepId[];
  result: '' | 'pass' | 'fail';
  noCheck: boolean;
  color: number;
  gone: boolean;
}

declare global {
  interface Window {
    /** 조립 라인 체험 검증 훅(체험이 열려 있을 때만) */
    __line?: {
      state(): unknown;
      start(level: number, demo: boolean): void;
      menu(): void;
      speed(k: number): void;
      setSpeed(level: number): void;
      pick(id: string): void;
      color(i: number): void;
      drive(): void;
      hold(b: string, on: boolean): void;
      cam(yaw: number, zoom: number): void;
    };
  }
}

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const stepName = (id: StepId): string => STEPS.find((s) => s.id === id)!.name;
const zoneOf = (x: number): number => {
  const i = Math.round(x / PITCH);
  return i >= 0 && i <= 8 && Math.abs(x - stX(i)) <= ZONE_HALF ? i : -1;
};

export class LinePlay implements Experience {
  private x: ExperienceCtx | null = null;
  private world: THREE.Group | null = null;
  private fac!: Factory;
  private drive!: TestDrive;
  private hud: LineHud | null = null;
  private mode: Mode = 'menu';
  private level: 0 | 1 = 0;
  private demo = false;
  private speedLv = 0;
  private colorI = 0;
  private cars: GCar[] = [];
  private pool: LineCar[] = [];
  private spawned = 0;
  private lockT = 0;
  private wrong = 0;
  private timeMul = 1;
  private simT = 0;
  private rateSum = 0;
  private rateT = 0;
  private mists: Particles[] = [];
  private motor = new Drone('triangle', 0.5);
  private saved: {
    bg: THREE.Scene['background'];
    fog: THREE.Scene['fog'];
    env: THREE.Texture | null;
    envI: number;
    exposure: number;
    near: number;
    far: number;
    floors: number[];
    shadow: boolean;
  } | null = null;
  private envMap: THREE.Texture | null = null;
  private pmrem: THREE.PMREMGenerator | null = null;
  // 카메라
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camInit = false;
  private focusX = stX(4);
  private yawOff = 0;
  private pitchOff = 0;
  private zoom = 1;
  private drag: { id: number; x: number; y: number } | null = null;
  private orbitT = 0;
  private panelTimer = 0;
  private speedSlider: { set(v: number): void } | null = null;
  private finishT = 0;

  constructor(private kit: HallKit) {}

  // ───────── 장면 ─────────

  private build(): THREE.Group {
    const w = new THREE.Group();
    w.name = 'line-play-world';
    this.fac = buildFactory({ lite: this.kit.quality === 'low', color: this.kit.color });
    w.add(this.fac.group);
    for (let i = 0; i < TOTAL; i++) {
      const c = new LineCar(this.fac.mats, makeRig(COLORS[0]!));
      c.root.visible = false;
      c.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.castShadow = true;
      });
      this.fac.group.add(c.root);
      this.pool.push(c);
    }
    for (const col of COLORS) {
      const p = new Particles({ kind: 'smoke', count: 110, rate: 55, life: [0.6, 1.4], size: [0.2, 0.9], velocity: [0, 0.15, 1.0], spread: 0.4, gravity: 0.05, drag: 1.2, radius: 0.08, opacity: 0.42, color: col });
      p.emitting = false;
      this.fac.group.add(p);
      this.mists.push(p);
    }
    this.drive = new TestDrive((c) => makeRig(c));
    this.drive.onFinish = (s) => this.driveDone(s);
    w.add(this.drive.group);
    w.visible = false;
    return w;
  }

  enter(x: ExperienceCtx): void {
    this.x = x;
    if (!this.world) this.world = this.build();
    const w = this.world;
    x.isolate(w);
    w.visible = true;
    const k = this.kit;
    const rnd = k.renderer;
    const cam = k.camera;
    this.saved = {
      bg: k.scene.background,
      fog: k.scene.fog,
      env: k.scene.environment,
      envI: k.scene.environmentIntensity,
      exposure: rnd.toneMappingExposure,
      near: cam.near,
      far: cam.far,
      floors: k.floors.map((f) => f.strength),
      shadow: rnd.shadowMap.enabled
    };
    for (const f of k.floors) f.strength = 0;
    rnd.shadowMap.enabled = true;
    cam.near = 0.1;
    cam.far = 4000;
    cam.updateProjectionMatrix();
    this.factoryLook();
    this.hud = new LineHud(x.layer, css(k.color), (s) => this.pick(s), (i) => this.setColorI(i), COLORS);
    this.hud.setColor(this.colorI);
    window.addEventListener('keydown', this.onKey, true);
    window.addEventListener('keyup', this.onKeyUp, true);
    window.addEventListener('blur', this.onBlur);
    const cv = rnd.domElement;
    cv.addEventListener('pointerdown', this.onPD);
    window.addEventListener('pointermove', this.onPM);
    window.addEventListener('pointerup', this.onPU);
    cv.addEventListener('wheel', this.onWheel, { passive: true });
    this.installHook();
    this.toMenu();
  }

  /** 공장 안 배경·안개·노출 */
  private factoryLook(): void {
    const k = this.kit;
    k.scene.background = new THREE.Color(this.fac.bg);
    k.scene.fog = new THREE.Fog(this.fac.bg, 40, 120);
    k.scene.environmentIntensity = 0.45;
    k.renderer.toneMappingExposure = 1.0;
    this.applyEnv();
    this.fac.group.visible = true;
  }
  private outdoorLook(): void {
    const k = this.kit;
    k.scene.background = new THREE.Color(0xbfd4e6);
    k.scene.fog = new THREE.Fog(0xcfdde8, 300, 1300);
    k.scene.environmentIntensity = 0.8;
    k.renderer.toneMappingExposure = 1.0;
    this.applyEnv();
    this.fac.group.visible = false;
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
  }

  exit(): void {
    const sv = this.saved;
    const k = this.kit;
    if (sv) {
      k.scene.background = sv.bg;
      k.scene.fog = sv.fog;
      k.scene.environment = sv.env;
      k.scene.environmentIntensity = sv.envI;
      k.renderer.toneMappingExposure = sv.exposure;
      k.renderer.shadowMap.enabled = sv.shadow;
      k.camera.near = sv.near;
      k.camera.far = sv.far;
      k.camera.clearViewOffset();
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
    this.drive?.stop();
    this.motor.stop();
    this.hud?.dispose();
    this.hud = null;
    if (window.__line) delete window.__line;
    this.timeMul = 1;
    if (this.world) this.world.visible = false;
    this.x = null;
  }

  dispose(): void {
    this.motor.stop();
    this.drive?.dispose();
    for (const c of this.pool) c.dispose();
    this.fac?.dispose();
    this.envMap?.dispose();
    this.envMap = null;
    this.pmrem?.dispose();
    this.pmrem = null;
  }

  // ───────── 입력 ─────────

  private onKey = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (this.mode === 'drive') {
      if (this.drive.key(e.code, true)) {
        e.preventDefault();
        e.stopPropagation();
      }
      return;
    }
    if (this.mode !== 'play') return;
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (m) {
      const id = this.hud?.order[Number(m[1]) - 1];
      if (id && !this.demo) this.pick(id);
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    // 걷기 키가 체험 밖으로 새지 않게
    if (/^(Key[WASDE]|Arrow)/.test(e.code)) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
  private onKeyUp = (e: KeyboardEvent): void => {
    if (this.mode === 'drive') this.drive.key(e.code, false);
  };
  private onBlur = (): void => this.drive?.releaseKeys();
  private onPD = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  private onPM = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    const h = Math.max(320, window.innerHeight);
    this.yawOff = clamp(this.yawOff - ((e.clientX - d.x) / h) * 2.2, -1.1, 1.1);
    this.pitchOff = clamp(this.pitchOff + ((e.clientY - d.y) / h) * 1.4, -0.3, 0.7);
    d.x = e.clientX;
    d.y = e.clientY;
  };
  private onPU = (e: PointerEvent): void => {
    if (this.drag?.id === e.pointerId) this.drag = null;
  };
  private onWheel = (e: WheelEvent): void => {
    this.zoom = clamp(this.zoom * (1 + Math.sign(e.deltaY) * 0.1), 0.5, 1.15);
  };

  // ───────── 상태 바꾸기 ─────────

  private get v(): number {
    return SPEEDS[this.speedLv]!;
  }
  private get maxLv(): number {
    return this.level === 0 ? 2 : 4;
  }
  private rate(): number {
    // 차 한 대 간격을 지나는 시간(체험 초) × TIME_X = 실제 초로 셈 → 한 시간 대수
    return 3600 / ((SPACING / this.v) * TIME_X);
  }

  private setColorI(i: number): void {
    this.colorI = i;
    this.hud?.setColor(i);
    sfx('blip', 0.5);
  }

  /** 메뉴: 세 대를 공정이 다른 상태로 세워 둔 공장 */
  private toMenu(): void {
    this.mode = 'menu';
    this.demo = false;
    this.timeMul = 1;
    this.drive.stop();
    this.factoryLook();
    this.resetCars();
    const poses: [number, StepId[]][] = [
      [stX(1), ['weld']],
      [stX(4) - 0.6, ['weld', 'paint', 'engine', 'axle']],
      [stX(7), ['weld', 'paint', 'engine', 'axle', 'seat', 'glass', 'door']]
    ];
    poses.forEach(([px, done], i) => {
      const c = this.pool[i]!;
      c.reset();
      c.setColor(COLORS[i]!);
      for (const s of done) c.finish(s, COLORS[i]);
      c.root.position.set(px, SLAT_Y, 0);
      c.root.visible = true;
    });
    this.hud?.show(false);
    this.hud?.message('');
    this.motor.stop();
    this.camInit = false;
    this.orbitT = 0;
    this.menuPanel();
  }

  private resetCars(): void {
    for (const c of this.pool) {
      c.reset();
      c.root.visible = false;
    }
    this.cars = [];
    this.spawned = 0;
    for (let i = 0; i < 9; i++) {
      this.fac.setZone(i, 0, 0);
      this.fac.st[i]!.busy = 0;
    }
    this.fac.sparks.emitting = false;
    for (const m of this.mists) m.emitting = false;
    this.fac.lift.group.visible = false;
  }

  private start(demo: boolean): void {
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.demo = demo;
    this.mode = 'play';
    this.drive.stop();
    this.factoryLook();
    this.resetCars();
    this.wrong = 0;
    this.lockT = 0;
    this.simT = 0;
    this.rateSum = 0;
    this.rateT = 0;
    this.finishT = 0;
    this.speedLv = demo ? 1 : this.level === 0 ? 0 : 1;
    // 부품 상자 순서를 섞는다(시범은 고정)
    const order = STEPS.map((s) => s.id);
    if (!demo) {
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j]!, order[i]!];
      }
    }
    if (this.hud) {
      this.hud.order = order;
      this.hud.buildButtons();
      this.hud.show(true);
      this.hud.setDemo(demo);
      this.hud.setHint(this.level === 0 && !demo);
      this.hud.clearLog();
      this.hud.message('');
    }
    this.camInit = false;
    this.playPanel();
    this.spawn();
    sfx('whoosh');
  }

  private spawn(): void {
    const c = this.pool[this.spawned]!;
    c.reset();
    const color = this.demo ? COLORS[this.spawned % COLORS.length]! : COLORS[this.colorI]!;
    c.setColor(color);
    c.root.position.set(SPAWN_X, SLAT_Y, 0);
    c.root.visible = true;
    this.spawned++;
    this.cars.push({ n: this.spawned, car: c, x: SPAWN_X, zone: -1, zoneT: 0, work: null, missed: [], cut: [], result: '', noCheck: false, color, gone: false });
  }

  // ───────── 고르기(부품 넣기) ─────────

  private pick(id: StepId): void {
    if (this.mode !== 'play' || !this.hud) return;
    if (this.lockT > 0) {
      this.hud.message(T.lock, '', 'warn', 0.8);
      return;
    }
    const si = STEP_IDS.indexOf(id);
    const inZone = this.cars.filter((c) => !c.gone && c.zone >= 0);
    const here = inZone.find((c) => c.zone === si);
    if (here) {
      if (here.car.done[id]) {
        this.hud.message(T.already, '', 'warn', 1.2);
        return;
      }
      if (here.work) {
        this.hud.message(T.busy, '', 'warn', 1.0);
        return;
      }
      // 도장 색은 지금 고른 색
      if (id === 'paint' && !this.demo) {
        here.color = COLORS[this.colorI]!;
        here.car.setColor(here.color);
      }
      const dur = WORK[id] * (this.level === 0 && !this.demo ? 0.85 : 1);
      here.work = { id, t: 0, dur };
      here.car.begin(id);
      sfx('blip', 0.6);
      return;
    }
    if (!inZone.length) {
      this.hud.message(T.zoneEmpty, '', 'warn', 1.2);
      return;
    }
    // 그 칸에 차가 없다: 앞 칸(아직 이른 차) → 순서 까닭, 지난 칸 → 놓침
    const up = inZone.filter((c) => c.zone < si).sort((a, b) => b.zone - a.zone)[0];
    if (up) {
      const now = STEP_IDS[up.zone]!;
      const why = PAIR_WHY[id]?.[now] ?? STEPS[up.zone]!.why;
      this.wrong++;
      this.lockT = 1.1;
      this.hud.message(`✕ ${T.wrong}`, `${T.tooEarly(stepName(now))} — ${why}`, 'bad', 3.2);
      sfx('wrong', 0.7);
      return;
    }
    const down = inZone.find((c) => c.zone > si && !c.car.done[id]);
    if (down) {
      this.lockT = 0.6;
      this.hud.message(T.tooLate(stepName(id)), T.lateNote, 'warn', 2.4);
      sfx('wrong', 0.5);
      return;
    }
    this.hud.message(T.noCar, '', 'warn', 1.2);
  }

  // ───────── 매 프레임 ─────────

  update(rawDt: number, t: number): void {
    if (!this.x || !this.world) return;
    const dt = Math.min(0.05, rawDt);
    if (!this.kit.scene.environment && this.mode !== 'drive') this.applyEnv();
    this.hud?.tick(rawDt);
    if (this.mode === 'play') {
      let h = dt * this.timeMul;
      while (h > 1e-6) {
        const st = Math.min(1 / 30, h);
        this.stepPlay(st);
        h -= st;
      }
      this.updateHud(t);
    } else if (this.mode === 'menu' || this.mode === 'result') this.orbitT += dt;
    if (this.mode === 'drive') {
      this.drive.update(dt, this.kit.camera);
    } else {
      this.fac.update(dt, t);
      this.updateCamera(rawDt);
    }
    if (this.x) {
      this.panelTimer -= rawDt;
      if (this.panelTimer <= 0) {
        this.panelTimer = 0.5;
        const ph = this.x.panel.el.offsetHeight;
        this.hud?.setPanelHeight(ph);
        this.drive.setPanelHeight(ph);
      }
    }
  }

  private stepPlay(dt: number): void {
    this.simT += dt;
    this.lockT = Math.max(0, this.lockT - dt);
    const v = this.v;
    this.rateSum += this.rate() * dt;
    this.rateT += dt;
    // 흐르는 판
    this.fac.slatTex.offset.x -= (v * dt) / this.fac.slatPitch;
    this.motor.set(0.12, 40 + v * 30);
    // 새 차
    const last = this.cars[this.cars.length - 1];
    if (this.spawned < TOTAL && last && last.x - SPAWN_X >= SPACING) this.spawn();
    const busy = new Array(9).fill(0);
    let sparkAt: THREE.Vector3 | null = null;
    let mistAt: { x: number; col: number } | null = null;
    let liftAt: { x: number; k: number } | null = null;
    for (const c of this.cars) {
      if (c.gone) continue;
      c.x += v * dt;
      c.car.root.position.x = c.x;
      const z = zoneOf(c.x);
      if (z !== c.zone) {
        if (c.zone >= 0) this.leaveZone(c, c.zone);
        c.zone = z;
        c.zoneT = 0;
      } else c.zoneT += dt;
      // 시범: 칸에 들어오고 조금 뒤 알맞은 것을 끼운다
      if (this.demo && c.zone >= 0 && !c.work && c.zoneT > 0.45) {
        const id = STEP_IDS[c.zone]!;
        if (!c.car.done[id]) this.pick(id);
      }
      // 작업 진행
      if (c.work) {
        const w = c.work;
        w.t += dt;
        const k = Math.min(1, w.t / w.dur);
        c.car.progress(w.id, k);
        const si = STEP_IDS.indexOf(w.id);
        busy[si] = 1;
        if (w.id === 'weld') sparkAt = new THREE.Vector3(c.x + (Math.sin(this.simT * 1.7) * 1.2), 1.0 + 0.15 * Math.sin(this.simT * 3), 0.78);
        if (w.id === 'paint') mistAt = { x: c.x + Math.sin(this.simT * 1.3) * 1.3, col: c.color };
        if (w.id === 'engine') liftAt = { x: c.x + 1.3, k };
        if (w.id === 'axle') liftAt = { x: c.x - 0.9, k };
        if (k >= 1) this.finishWork(c);
      }
      // 바퀴를 달았으면 검사 칸 앞에서 받침을 내린다
      if (c.car.done.wheel) {
        const a = stX(7) + ZONE_HALF;
        const b = stX(8) - ZONE_HALF;
        c.car.setLowered(clamp((c.x - a) / (b - a), 0, 1));
      }
      if (c.x > LINE_END - 1.5) {
        c.gone = true;
        c.car.root.visible = false;
        if (!c.result) {
          c.result = 'fail';
          c.noCheck = true;
        }
      }
    }
    // 칸 사람·도구
    for (let i = 0; i < 9; i++) {
      const s = this.fac.st[i]!;
      s.busy += (busy[i] - s.busy) * Math.min(1, dt * 5);
    }
    const f = this.fac;
    f.sparks.emitting = !!sparkAt;
    if (sparkAt) f.sparks.position.copy(sparkAt);
    const gunWant = sparkAt ? new THREE.Vector3(sparkAt.x, f.gunHome.y, 0.7) : f.gunHome;
    f.gun.position.lerp(gunWant, Math.min(1, dt * 4));
    COLORS.forEach((col, i) => {
      const m = this.mists[i]!;
      m.emitting = !!mistAt && mistAt.col === col;
      if (mistAt && mistAt.col === col) m.position.set(mistAt.x, 1.15, -1.1);
      m.update(dt);
    });
    f.lift.group.visible = !!liftAt;
    if (liftAt) {
      f.lift.group.position.set(liftAt.x, 0, 0);
      const e = liftAt.k * liftAt.k * (3 - 2 * liftAt.k);
      f.lift.table.position.y = 0.25 + 0.45 * e;
      f.lift.arms.scale.y = 0.6 + 1.6 * e;
    }
    // 끝
    if (this.spawned >= TOTAL && this.cars.every((c) => c.gone)) {
      this.finishT += dt;
      if (this.finishT > 0.6) this.toResult();
    }
  }

  private finishWork(c: GCar): void {
    const w = c.work!;
    c.work = null;
    const si = STEP_IDS.indexOf(w.id);
    if (w.id === 'weld') c.car.weldDone();
    else c.car.done[w.id] = true;
    c.car.applyVisibility();
    c.car.progress(w.id, 1);
    this.hud?.flashCell(si, true);
    if (w.id === 'check') {
      const miss = c.car.missing();
      c.result = miss.length ? 'fail' : 'pass';
      c.car.lights(true, true);
      if (c.result === 'pass') {
        this.hud?.message(`${T.carN(c.n)} ${T.pass}`, T.passNote, 'ok', 2.4);
        this.hud?.log(`${T.carN(c.n)} ${T.pass}`, true);
        sfx('ok');
      } else {
        const list = miss.map(stepName).join(', ');
        this.hud?.message(`${T.carN(c.n)} ${T.fail}`, T.failNote(list), 'bad', 3);
        this.hud?.log(`${T.carN(c.n)} ${T.fail}`);
        sfx('wrong', 0.7);
      }
    } else sfx('ok', 0.35);
  }

  private leaveZone(c: GCar, z: number): void {
    const id = STEP_IDS[z]!;
    if (c.car.done[id]) return;
    const cut = c.work?.id === id;
    if (cut) {
      c.car.cancel(id);
      c.work = null;
      c.cut.push(id);
    }
    c.missed.push(id);
    this.hud?.flashCell(z, false);
    this.hud?.log(T.missed(c.n, stepName(id)));
    if (cut) this.hud?.message(T.missed(c.n, stepName(id)), T.slowCut, 'bad', 2.4);
    else this.hud?.message(T.missed(c.n, stepName(id)), T.lateNote, 'warn', 2.0);
    sfx('wrong', 0.5);
    if (id === 'check') {
      c.result = 'fail';
      c.noCheck = true;
      this.hud?.log(`${T.carN(c.n)} ${T.fail}`);
    }
  }

  private updateHud(t: number): void {
    const h = this.hud;
    if (!h) return;
    const hint = new Set<StepId>();
    const work = new Map<StepId, number>();
    const occ = new Array(9).fill(false);
    const wk = new Array(9).fill(0);
    for (const c of this.cars) {
      if (c.gone || c.zone < 0) continue;
      occ[c.zone] = true;
      const id = STEP_IDS[c.zone]!;
      if (c.work) {
        work.set(c.work.id, c.work.t / c.work.dur);
        wk[c.zone] = c.work.t / c.work.dur;
      } else if (!c.car.done[id]) hint.add(id);
      else wk[c.zone] = 1;
    }
    const showHint = this.level === 0 && !this.demo;
    h.buttons(showHint ? hint : new Set(), work, this.lockT > 0);
    for (let i = 0; i < 9; i++) {
      h.cell(i, occ[i], wk[i]);
      const id = STEP_IDS[i]!;
      const need = showHint && hint.has(id);
      const pulse = need ? 0.55 + 0.45 * Math.sin(t * 6) : occ[i] ? 0.45 : 0;
      this.fac.setZone(i, need ? 0x7dffb0 : wk[i] >= 1 ? 0x7dffb0 : 0xf07a28, pulse * (occ[i] ? 1 : 0));
    }
    const a = -PITCH / 2;
    const b = 8 * PITCH + PITCH / 2;
    h.carMarks(this.cars.filter((c) => !c.gone).map((c) => ({ k: (c.x - a) / (b - a), n: c.n, state: c.result === 'pass' ? 'ok' : c.result === 'fail' || c.missed.length ? 'bad' : '' })));
    const made = this.cars.filter((c) => c.gone).length;
    h.info(this.speedLv + 1, this.rate(), made, TOTAL);
  }

  private updateCamera(rawDt: number): void {
    const cam = this.kit.camera;
    const aspect = cam.aspect;
    const narrow = aspect < 0.9;
    let fx = stX(4);
    let dist = narrow ? 15 : 15;
    let hgt = 5.6;
    if (this.mode === 'play') {
      const act = this.cars.filter((c) => !c.gone && c.x > SPAWN_X - 1);
      if (act.length) {
        if (narrow) {
          // 좁은 화면: 일이 남은 차 가운데 가장 앞(급한) 차
          const need = act.filter((c) => c.zone >= 0 && !c.car.done[STEP_IDS[c.zone]!]);
          fx = (need.length ? need : act).reduce((s, c) => Math.max(s, c.x), -99);
        } else {
          const lo = Math.min(...act.map((c) => c.x));
          const hi = Math.max(...act.map((c) => c.x));
          fx = (lo + hi) / 2;
          dist = clamp(7.5 + (hi - lo) * 0.36, 8.5, 14);
        }
      }
      fx = clamp(fx, stX(0) - 2, stX(8) + 2);
      hgt = dist * 0.36;
    } else if (this.mode === 'result') {
      fx = stX(8) + 9 + Math.sin(this.orbitT * 0.15) * 1.5;
      dist = narrow ? 15 : 12;
      hgt = 4.6;
    } else {
      // 메뉴·결과: 라인을 따라 천천히 훑는다
      fx = stX(4) + Math.sin(this.orbitT * 0.08) * 16;
      dist = narrow ? 16.5 : 15.5;
      hgt = 5.8;
    }
    const k = this.camInit ? 1 - Math.exp(-rawDt * 2.2) : 1;
    this.focusX += (fx - this.focusX) * k;
    const d = dist * this.zoom;
    const yaw = this.yawOff;
    const pitch = this.pitchOff;
    const want = new THREE.Vector3(this.focusX + Math.sin(yaw) * d, hgt * this.zoom + pitch * 6, Math.cos(yaw) * d + 0.5);
    const look = new THREE.Vector3(this.focusX, 1.2, -0.4);
    if (!this.camInit) {
      this.camPos.copy(want);
      this.camLook.copy(look);
      this.camInit = true;
    }
    this.camPos.lerp(want, Math.min(1, rawDt * 3));
    this.camLook.lerp(look, Math.min(1, rawDt * 3));
    cam.position.copy(this.camPos);
    cam.lookAt(this.camLook);
    this.viewOffset();
  }

  /** 넓은 화면: 오른쪽 조작 칸만큼 그림 가운데를 왼쪽으로 옮긴다 */
  private viewOffset(): void {
    const cam = this.kit.camera;
    const el = this.kit.renderer.domElement;
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (w >= 760 && h > 0) cam.setViewOffset(w, h, 190, 0, w, h);
    else if (cam.view) cam.clearViewOffset();
  }

  // ───────── 조작 칸 ─────────

  private menuPanel(): void {
    const p = this.x?.panel;
    if (!p) return;
    p.el.classList.remove('ln-compact');
    p.clear();
    p.text(T.intro);
    p.text([T.pickLevel], 'mk-exp-note');
    const note = p.text([T.levelNotes[this.level]!], 'mk-exp-small');
    p.choices([...T.levels], (i) => {
      this.level = i as 0 | 1;
      sfx('blip');
      note.innerHTML = `<p>${T.levelNotes[this.level]!}</p>`;
    }, this.level);
    p.button(T.start, () => this.start(false), true);
    p.button(T.demo, () => this.start(true));
    p.text(LINE_TEXT.station.desc, 'mk-exp-small');
    p.text([T.simple, T.calcNote], 'mk-exp-small');
  }

  private playPanel(): void {
    const p = this.x?.panel;
    if (!p) return;
    p.el.classList.add('ln-compact');
    p.clear();
    const sl = p.slider({
      label: T.speed,
      min: 1,
      max: this.maxLv + 1,
      step: 1,
      value: this.speedLv + 1,
      ends: T.speedEnds,
      format: (v) => `${v}`,
      onInput: (v) => {
        this.speedLv = clamp(Math.round(v) - 1, 0, this.maxLv);
      }
    });
    sl.el.classList.add('ln-keep');
    if (this.demo) sl.input.disabled = true;
    this.speedSlider = sl;
    const row = document.createElement('div');
    row.className = 'mk-exp-row';
    p.body.appendChild(row);
    row.append(p.button(T.again, () => this.start(this.demo)), p.button(T.menu, () => this.toMenu()));
    p.text([this.demo ? T.demoNote : T.keys], 'mk-exp-small');
    p.text([T.calcNote], 'mk-exp-small');
    p.text([T.simple], 'mk-exp-small');
  }

  private toResult(): void {
    this.mode = 'result';
    this.timeMul = 1;
    this.motor.stop();
    this.hud?.show(false);
    this.hud?.message('');
    this.orbitT = 0;
    this.camInit = false;
    for (const c of this.pool) c.root.visible = false;
    // 만든 차 세 대를 라인 끝 바닥에 나란히 세운다(불합격 차는 빠진 부품이 보인다)
    this.cars.forEach((c, i) => {
      c.car.root.position.set(stX(8) + 9.5, 0, -5 + i * 4.2);
      c.car.setLowered(c.car.done.wheel ? 1 : 0);
      c.car.lights(c.result === 'pass', false);
      c.car.root.visible = true;
    });
    this.resultPanel();
  }

  private resultPanel(): void {
    const p = this.x?.panel;
    if (!p) return;
    const R = T.result;
    p.el.classList.remove('ln-compact');
    p.clear();
    const pass = this.cars.filter((c) => c.result === 'pass').length;
    const card = p.card();
    card.set(`${R.pass} ${pass} · ${R.fail} ${TOTAL - pass}`, this.demo ? R.demoSub : R.title, '');
    const lines = this.cars.map((c) => {
      const miss = [...new Set(c.missed)].filter((s) => s !== 'check');
      if (c.result === 'pass') return `${T.carN(c.n)}: ${R.pass}`;
      const parts: string[] = [];
      if (miss.length) parts.push(T.failNote(miss.map(stepName).join(', ')));
      if (c.noCheck) parts.push(T.noCheck);
      return `${T.carN(c.n)}: ${R.fail} — ${parts.join(' · ')}`;
    });
    p.text(lines, 'mk-exp-small');
    const avg = this.rateT > 0 ? this.rateSum / this.rateT : this.rate();
    p.text([`${R.rate}: ${T.hud.about} ${Math.round(avg)}${T.rateUnit}`, `${R.wrong}: ${this.wrong}`], 'mk-exp-small');
    if (pass > 0) p.button(R.drive, () => this.startDrive(), true);
    else p.text([R.noDrive], 'mk-exp-note');
    p.button(T.again, () => this.start(false), pass === 0);
    p.button(T.demo, () => this.start(true));
    p.button(T.menu, () => this.toMenu());
    p.text([R.tipFast, R.tipBalance], 'mk-exp-note');
    p.text([T.calcNote], 'mk-exp-small');
  }

  // ───────── 시험 주행 ─────────

  private startDrive(): void {
    const c = this.cars.find((x) => x.result === 'pass');
    if (!c || !this.x) return;
    this.mode = 'drive';
    this.timeMul = 1;
    this.motor.stop();
    this.hud?.show(false);
    for (const cc of this.pool) cc.root.visible = false;
    this.outdoorLook();
    this.drive.start(c.color, this.x.layer, css(this.kit.color));
    const p = this.x.panel;
    p.el.classList.add('ln-compact');
    p.clear();
    p.text(DT.intro, 'mk-exp-small');
    const row = document.createElement('div');
    row.className = 'mk-exp-row';
    p.body.appendChild(row);
    row.append(p.button(DT.again, () => this.startDrive()), p.button(DT.back, () => this.toMenu()));
    p.text([DT.note, DT.simple], 'mk-exp-small');
    sfx('whoosh');
  }

  private driveDone(s: DriveState): void {
    const p = this.x?.panel;
    if (!p) return;
    p.el.classList.remove('ln-compact');
    p.clear();
    const card = p.card();
    card.set(DT.finish, s.inBox ? DT.stopOk : DT.stopOver, '');
    p.text([`${DT.resTop}: ${Math.round(s.top * 3.6)} ${DT.kmh}`, `${DT.resStop}: ${s.inBox ? DT.resIn : DT.resOut}`], 'mk-exp-small');
    p.button(DT.again, () => this.startDrive(), true);
    p.button(DT.back, () => this.toMenu());
    p.text([DT.note, DT.simple], 'mk-exp-small');
  }

  // ───────── 검증 훅 ─────────

  private installHook(): void {
    window.__line = {
      state: () => ({
        mode: this.mode,
        level: this.level,
        demo: this.demo,
        speedLv: this.speedLv,
        rate: Math.round(this.rate()),
        wrong: this.wrong,
        lock: this.lockT,
        order: this.hud?.order,
        cars: this.cars.map((c) => ({ n: c.n, x: +c.x.toFixed(2), zone: c.zone, work: c.work ? `${c.work.id}:${(c.work.t / c.work.dur).toFixed(2)}` : null, done: STEP_IDS.filter((s) => c.car.done[s]), missed: c.missed, result: c.result, gone: c.gone })),
        drive: this.mode === 'drive' ? { ...this.drive.s, v: +(this.drive.s.v * 3.6).toFixed(1), x: +this.drive.s.x.toFixed(1), z: +this.drive.s.z.toFixed(2) } : null,
        calls: this.kit.renderer.info.render.calls
      }),
      start: (lv, demo) => {
        this.level = lv ? 1 : 0;
        this.start(demo);
      },
      menu: () => this.toMenu(),
      speed: (k) => {
        this.timeMul = clamp(k, 0.1, 12);
      },
      setSpeed: (lv) => {
        this.speedLv = clamp(Math.round(lv) - 1, 0, this.maxLv);
        this.speedSlider?.set(this.speedLv + 1);
      },
      pick: (id) => this.pick(id as StepId),
      color: (i) => this.setColorI(i),
      drive: () => {
        if (!this.cars.some((c) => c.result === 'pass')) {
          // 검증용: 합격 차가 없으면 한 대를 합격으로
          if (!this.cars.length) this.cars.push({ n: 1, car: this.pool[0]!, x: 0, zone: -1, zoneT: 0, work: null, missed: [], cut: [], result: 'pass', noCheck: false, color: COLORS[0]!, gone: true });
          else this.cars[0]!.result = 'pass';
        }
        this.startDrive();
      },
      hold: (b, on) => {
        this.drive.hold[b as DriveBtn] = on;
      },
      cam: (yaw, zoom) => {
        this.yawOff = yaw;
        this.zoom = zoom;
      }
    };
  }
}

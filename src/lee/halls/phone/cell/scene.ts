// ★ 전화가 이어지는 길 체험(전용 장면, x.isolate): 도시와 산을 내려다보며
//  ① 큰 기지국을 놓아 도시를 빈틈없이 덮기(산 뒤는 그늘 — 곧은 전파가 산에 가리는 선을 보임)
//  ② 걷는 사람·차를 탄 사람의 통화를 다음 기지국으로 넘기기(신호 막대 두 개가 엇갈림, 직접/자동, 늦으면 끊김·이르면 왔다 갔다)
//  ③ 산 너머 그늘에 작은 기지국을 놓고 차로 산을 넘어 마을까지.
// 흐름은 끝까지: 내 전화 → 기지국 → (땅속 선) → 교환국 → 상대 기지국 → 상대 전화. 숫자는 모두 모형 값(sim.ts).

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { CELL } from '../data';
import {
  BIG_MAX_X,
  CITY,
  DEMO_BIG,
  DEMO_SMALL,
  DRIVE,
  DRIVE_HILL,
  EXCHANGE,
  GH,
  GW,
  LEVELS,
  MAP,
  PARTNER,
  RIDGE_X,
  SPEED,
  S_DROP,
  S_MIN,
  VILLAGE,
  WALK,
  blockedAt,
  cover,
  findGap,
  gapIsTouching,
  height,
  mastTop,
  need,
  newRun,
  pathInfo,
  pointAt,
  signal,
  stepRun,
  tooClose,
  towerField,
  type CoverStats,
  type Level,
  type RunState,
  type Tower,
  type TowerField
} from './sim';
import { buildWorld, MAX_BIG, MAX_SMALL, type CityWorld } from './world';
import { CellHud, HUES } from './hud';

const T = CELL.handover;
type Step = 0 | 1 | 2 | 3;
type RunKind = 'walk' | 'drive' | 'hill';
type FailKind = 'gap' | 'touch' | 'close' | 'shadow' | 'late' | 'early';

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const hueRGB = (id: number): [number, number, number] => {
  const c = new THREE.Color(HUES[id % HUES.length]!);
  return [c.r, c.g, c.b];
};

export class CellExperience implements Experience {
  private x: ExperienceCtx | null = null;
  private w: CityWorld | null = null;
  private hud: CellHud | null = null;
  private saved: { bg: THREE.Scene['background']; fog: THREE.Scene['fog']; env: THREE.Texture | null; exposure: number; near: number; far: number; floors: number[] } | null = null;

  private level: Level = 'easy';
  private step: Step = 0;
  private towers: Tower[] = [];
  private fields = new Map<number, TowerField>();
  private nextId = 0;
  private cov: CoverStats | null = null;
  private dirty = true;
  private mode: 'manual' | 'auto' = 'manual';
  private margin = 0.15;
  private run: RunState | null = null;
  private runKind: RunKind = 'walk';
  private press = false;
  private walkDone = false;
  private stats = { walk: 0, drive: 0, hill: 0 };
  private demo = false;
  private demoT = 0;
  private demoCleared = false;
  private pulseT = 1;
  private pulsePos = new THREE.Vector3();
  private gapMark: { x: number; z: number } | null = null;
  private pairMark: [Tower, Tower] | null = null;
  private rayTag: THREE.Vector3 | null = null;
  private time = 0;
  private chainPts: THREE.Vector3[] = [];
  private chainCum: number[] = [];

  // 카메라
  private focus = new THREE.Vector3(-30, 0, 0);
  private zoom = 1;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camInit = false;
  private drag: { id: number; x: number; y: number; sx: number; sy: number; t: number; moved: boolean } | null = null;
  private ray = new THREE.Raycaster();
  private tmp = new THREE.Vector3();

  constructor(private kit: HallKit) {}

  // ───────── 들어가기·나가기 ─────────

  enter(x: ExperienceCtx): void {
    this.x = x;
    if (!this.w) this.w = buildWorld();
    const w = this.w;
    w.group.visible = false;
    x.isolate(w.group);
    w.group.visible = true;
    const k = this.kit;
    const cam = k.camera;
    this.saved = { bg: k.scene.background, fog: k.scene.fog, env: k.scene.environment, exposure: k.renderer.toneMappingExposure, near: cam.near, far: cam.far, floors: k.floors.map((f) => f.strength) };
    for (const f of k.floors) f.strength = 0;
    k.scene.environment = null;
    k.scene.background = new THREE.Color(0xbcd3e6);
    k.scene.fog = new THREE.Fog(0xbcd3e6, 900, 2600);
    k.renderer.toneMappingExposure = 1.0;
    cam.near = 1;
    cam.far = 5000;
    cam.updateProjectionMatrix();
    this.hud = new CellHud(x.layer, S_MIN, S_DROP);
    this.hud.onPress = () => (this.press = true);
    this.hud.onZoom = (z) => {
      if (z === 0) {
        this.zoom = 1;
        this.focus.set(-30, 0, 0);
      } else this.zoom = clamp(this.zoom * z, 0.35, 1.4);
    };
    const cv = k.renderer.domElement;
    cv.addEventListener('pointerdown', this.onPD);
    window.addEventListener('pointermove', this.onPM);
    window.addEventListener('pointerup', this.onPU);
    cv.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('keydown', this.onKey, true);
    this.installHook();
    this.demo = false;
    this.reset();
  }

  exit(): void {
    const sv = this.saved;
    const k = this.kit;
    if (sv) {
      k.scene.background = sv.bg;
      k.scene.fog = sv.fog;
      k.scene.environment = sv.env;
      k.renderer.toneMappingExposure = sv.exposure;
      k.camera.near = sv.near;
      k.camera.far = sv.far;
      k.camera.updateProjectionMatrix();
      k.floors.forEach((f, i) => (f.strength = sv.floors[i] ?? f.strength));
    }
    this.saved = null;
    const cv = k.renderer.domElement;
    cv.removeEventListener('pointerdown', this.onPD);
    window.removeEventListener('pointermove', this.onPM);
    window.removeEventListener('pointerup', this.onPU);
    cv.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKey, true);
    this.hud?.dispose();
    this.hud = null;
    delete (window as unknown as { __cell?: unknown }).__cell;
    if (this.w) this.w.group.visible = false;
    this.run = null;
    this.demo = false;
    this.x = null;
  }

  dispose(): void {
    // 장면 자원은 kit.root 아래(world) — 키트가 버린다. DOM 은 exit 에서 지웠다.
  }

  // ───────── 입력 ─────────

  private onKey = (e: KeyboardEvent): void => {
    if (e.code === 'Space' && this.run && !this.run.end && this.mode === 'manual') {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) this.press = true;
    }
  };
  private onPD = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false };
  };
  private onPM = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 8) d.moved = true;
    if (d.moved) {
      // 지도 끌기(화면에서 끈 만큼 땅을 옮긴다)
      const k = this.viewDist() / Math.max(320, window.innerHeight);
      this.focus.x = clamp(this.focus.x - (e.clientX - d.x) * k * 1.1, MAP.x0, MAP.x1);
      this.focus.z = clamp(this.focus.z - (e.clientY - d.y) * k * 1.6, MAP.z0, MAP.z1);
    }
    d.x = e.clientX;
    d.y = e.clientY;
  };
  private onPU = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    if (!d.moved && performance.now() - d.t < 700) this.tap(e.clientX, e.clientY);
  };
  private onWheel = (e: WheelEvent): void => {
    this.zoom = clamp(this.zoom * (1 + Math.sign(e.deltaY) * 0.1), 0.35, 1.4);
  };

  private tap(cx: number, cy: number): void {
    if (!this.w || this.hud?.dialogOpen || this.demo) return;
    if (this.step !== 0 && this.step !== 2) return;
    if (this.run && !this.run.end) return;
    const r = this.kit.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.kit.camera);
    const hit = this.ray.intersectObject(this.w.terrain, false)[0];
    if (!hit) return;
    this.placeAt(hit.point.x, hit.point.z);
  }

  // ───────── 기지국 놓기 ─────────

  private spec() {
    return LEVELS[this.level];
  }
  private kindNow(): 'big' | 'small' {
    return this.step === 2 ? 'small' : 'big';
  }
  private left(kind: 'big' | 'small'): number {
    const max = kind === 'big' ? this.spec().big : this.spec().small;
    return max - this.towers.filter((t) => t.kind === kind).length;
  }

  /** 지도의 (x, z) 를 누름: 가까운 기지국이 있으면 빼고, 없으면 놓는다 */
  placeAt(x: number, z: number): boolean {
    const kind = this.kindNow();
    const near = this.towers.find((t) => t.kind === kind && Math.hypot(t.x - x, t.z - z) < 11);
    if (near) {
      this.removeTower(near);
      sfx('blip', 0.6);
      return true;
    }
    if (x < MAP.x0 + 4 || x > MAP.x1 - 4 || z < MAP.z0 + 4 || z > MAP.z1 - 4) return false;
    if (kind === 'big' && x > BIG_MAX_X) {
      this.kit.toast(T.s1.wrongPlace, 'warn', 2.2);
      sfx('wrong', 0.6);
      return false;
    }
    if (kind === 'small' && x < RIDGE_X - 20) {
      this.kit.toast(T.s3.wrongPlace, 'warn', 2.2);
      sfx('wrong', 0.6);
      return false;
    }
    if (this.left(kind) <= 0) {
      this.kit.toast(kind === 'big' ? T.s1.noMore : T.s3.noMore, 'warn', 2.4);
      sfx('wrong', 0.6);
      return false;
    }
    const sp = this.spec();
    const t: Tower = { id: this.nextId++, x, z, kind, R: kind === 'big' ? sp.R : sp.r, hue: 0 };
    t.hue = t.id % HUES.length;
    this.towers.push(t);
    this.fields.set(t.id, towerField(t));
    this.dirty = true;
    this.gapMark = null;
    this.pairMark = null;
    sfx('ok', 0.5);
    return true;
  }
  private removeTower(t: Tower): void {
    this.towers = this.towers.filter((o) => o !== t);
    this.fields.delete(t.id);
    this.dirty = true;
    this.gapMark = null;
    this.pairMark = null;
  }
  private undo(): void {
    const kind = this.kindNow();
    const list = this.towers.filter((t) => t.kind === kind);
    const last = list[list.length - 1];
    if (last) this.removeTower(last);
  }
  private clearKind(kind: 'big' | 'small'): void {
    for (const t of this.towers.filter((o) => o.kind === kind)) this.fields.delete(t.id);
    this.towers = this.towers.filter((o) => o.kind !== kind);
    if (kind === 'big') this.nextId = 0;
    this.dirty = true;
    this.gapMark = null;
    this.pairMark = null;
  }

  // ───────── 단계 ─────────

  private reset(): void {
    this.towers = [];
    this.fields.clear();
    this.nextId = 0;
    this.dirty = true;
    this.run = null;
    this.walkDone = false;
    this.stats = { walk: 0, drive: 0, hill: 0 };
    this.gapMark = null;
    this.pairMark = null;
    this.hud?.closeDialog();
    this.focus.set(-30, 0, 0);
    this.zoom = 1;
    this.camInit = false;
    this.setStep(0);
  }

  private setStep(s: Step): void {
    this.step = s;
    this.run = null;
    this.hud?.run(false);
    this.hud?.showPress(false);
    this.hud?.setStep(Math.min(2, s));
    this.dirty = true;
    this.demoT = 0;
    this.demoCleared = false;
    if (s === 2) {
      this.focus.set(110, 0, 15);
      this.zoom = 0.75;
    } else if (s === 0) {
      this.focus.set(-30, 0, 0);
      this.zoom = 1;
    }
    this.renderPanel();
  }

  private renderPanel(): void {
    const x = this.x;
    if (!x) return;
    const p = x.panel;
    p.clear();
    p.title(T.title, T.kicker);
    p.choices(T.level, (i) => this.setLevel(i === 0 ? 'easy' : 'normal'), this.level === 'easy' ? 0 : 1);
    const db = p.button(this.demo ? T.demoStop : T.demo, () => this.setDemo(!this.demo));
    db.classList.add('pc-demo-btn');
    if (this.step === 0) {
      p.text([`① ${T.steps[0]}`, T.s1.hint]);
      p.text(T.goal);
      p.button(T.s1.undo, () => this.undo());
      p.button(T.s1.clear, () => this.clearKind('big'));
      p.button(T.s1.check, () => this.check(), true);
      p.text(T.desc[0]!);
    } else if (this.step === 1) {
      p.text([`② ${T.steps[1]}`, `③ ${T.steps[2]}`]);
      p.text(T.desc[1]!);
      p.choices(T.s2.modes, (i) => {
        this.mode = i === 0 ? 'manual' : 'auto';
        this.renderPanel();
      }, this.mode === 'manual' ? 0 : 1);
      if (this.mode === 'manual') p.text(T.s2.manualNote);
      else {
        p.text(T.s2.autoNote);
        p.slider({ label: T.s2.margin, min: 0, max: 0.6, step: 0.03, value: this.margin, format: (v) => `${Math.round(v * 100)}${T.s2.marginUnit}`, ends: T.s2.marginEnds, onInput: (v) => (this.margin = v) });
      }
      p.button(T.s2.walk, () => this.startRun('walk'), !this.walkDone);
      const d = p.button(T.s2.drive, () => this.startRun('drive'), this.walkDone);
      d.disabled = !this.walkDone;
      if (this.walkDone) p.text(T.s2.driveFast);
      p.text(T.flow);
    } else if (this.step === 2) {
      p.text([`④ ${T.steps[3]}`, T.s3.place]);
      p.text(T.s3.shadowWhy);
      p.button(T.s1.undo, () => this.undo());
      p.button(T.s3.go, () => this.startRun('hill'), true);
      p.text(T.flow);
    } else {
      // 결과 글은 결과 창에만(옆 칸에 같은 글이 또 보이지 않게). 옆 칸에는 원리 한 단락
      p.text(T.desc[1]!);
      p.button(T.done.again, () => this.reset(), true);
      p.button(T.done.exit, () => this.x?.close());
    }
    p.text(T.levelNote);
  }

  private setLevel(l: Level): void {
    if (l === this.level) return;
    this.level = l;
    this.reset();
  }

  private setDemo(on: boolean): void {
    this.demo = on;
    this.demoT = 0;
    this.demoCleared = false;
    this.hud?.demo(on);
    if (on) {
      this.hud?.closeDialog();
      if (this.step === 3) this.reset();
      if (this.step === 1) {
        this.mode = 'auto';
        this.margin = 0.15;
        this.renderPanel();
      }
    }
    this.x?.panel.body.querySelectorAll<HTMLButtonElement>('.pc-demo-btn').forEach((b) => (b.textContent = on ? T.demoStop : T.demo));
  }

  // ① 확인
  private check(): void {
    const c = this.coverNow();
    const big = this.towers.filter((t) => t.kind === 'big');
    if (c.cityOk < c.city) {
      const g = findGap(c, 1)!;
      this.gapMark = { x: g.x, z: g.z };
      const pair = gapIsTouching(big, g.x, g.z);
      this.focus.set(clamp(g.x, CITY.x0, CITY.x1), 0, g.z);
      this.fail(pair ? 'touch' : 'gap');
      if (pair) this.pairMark = pair;
      return;
    }
    const close = tooClose(big);
    if (close) {
      this.pairMark = close;
      this.fail('close');
      return;
    }
    sfx('ok');
    this.hud?.flash(T.s1.ok, 'ok', 1.8);
    this.kit.toast(T.s1.ok, 'ok', 1.8);
    this.setStep(1);
  }

  // ② ③ 달리기
  private startRun(kind: RunKind): void {
    if (!this.hud) return;
    this.hud.closeDialog();
    this.runKind = kind;
    const path = pathInfo(kind === 'walk' ? WALK : kind === 'drive' ? DRIVE : DRIVE_HILL);
    this.run = newRun(path, SPEED[kind] * (this.demo ? 1.4 : 1), this.towers);
    this.press = false;
    this.hud.run(true);
    this.gapMark = null;
    this.pairMark = null;
    this.zoom = kind === 'walk' ? 0.55 : 0.7;
    sfx('whoosh', 0.5);
  }

  private endRun(): void {
    const r = this.run;
    if (!r || !this.hud) return;
    if (r.end === 'ok') {
      if (this.runKind === 'walk') {
        this.stats.walk = r.count;
        this.walkDone = true;
        sfx('ok');
        this.hud.flash(T.s2.walkOk, 'ok', 2.4);
        this.hud.cue(T.s2.walkOk, 'ok');
        this.run = null;
        this.hud.run(false);
        this.hud.showPress(false);
        this.renderPanel();
      } else if (this.runKind === 'drive') {
        this.stats.drive = r.count;
        sfx('ok');
        this.kit.toast(T.s2.driveOk, 'ok', 2.4);
        this.setStep(2);
      } else {
        this.stats.hill = r.count;
        const c = this.coverNow();
        if (c.hillOk < c.hill) {
          const g = findGap(c, 2);
          if (g) this.gapMark = { x: g.x, z: g.z };
          this.fail('shadow');
          return;
        }
        this.finish();
      }
      return;
    }
    const p = pointAt(r.path, r.s);
    if (r.end === 'gap') {
      this.gapMark = { x: p.x, z: p.z };
      this.fail(this.runKind === 'hill' || p.x > RIDGE_X - 25 ? 'shadow' : 'gap');
    } else this.fail(r.end!);
  }

  private fail(kind: FailKind): void {
    if (!this.hud) return;
    sfx('wrong');
    const F = T.fail;
    const info = F[kind];
    const paras: { t: string; why?: boolean }[] = [{ t: info.b[0]!, why: true }, { t: info.b[1]! }];
    if (kind === 'late' && this.mode === 'auto') paras.push({ t: F.lateAuto });
    if (kind === 'late' && this.mode === 'manual' && this.runKind !== 'walk') paras.push({ t: F.lateFast });
    if (kind === 'early' && this.mode === 'auto') paras.push({ t: F.earlyAuto });
    if (kind === 'shadow') paras.push({ t: T.s3.shadowWhy });
    const wasRun = this.run ? this.runKind : null;
    const demo = this.demo;
    this.hud.dialog('bad', info.t, paras, [], [
      {
        label: F.retry,
        primary: true,
        fn: () => {
          this.hud?.closeDialog();
          this.hud?.run(false);
          this.hud?.showPress(false);
          this.run = null;
          if (wasRun === 'drive' || (wasRun === 'walk' && this.walkDone)) this.renderPanel();
        }
      },
      {
        label: F.show,
        fn: () => {
          this.hud?.closeDialog();
          this.run = null;
          this.hud?.run(false);
          if (!this.demo) this.setDemo(true);
        }
      }
    ]);
    if (demo) {
      // 시범 중 실패(사람이 손댄 뒤 등) — 잠시 보여 준 뒤 이어 간다
      this.demoT = -1.6;
    }
  }

  private finish(): void {
    if (!this.hud) return;
    this.step = 3;
    this.run = null;
    this.hud.run(false);
    this.hud.showPress(false);
    this.hud.setStep(3);
    sfx('badge');
    const D = T.done;
    const big = this.towers.filter((t) => t.kind === 'big').length;
    const small = this.towers.filter((t) => t.kind === 'small').length;
    this.hud.dialog(
      'good',
      D.title,
      [{ t: T.result, why: true }, { t: T.flow }, { t: T.model }],
      [
        { k: D.big, v: `${big}${D.count}` },
        { k: D.small, v: `${small}${D.count}` },
        { k: D.walk, v: `${this.stats.walk}${D.times}` },
        { k: D.drive, v: `${this.stats.drive}${D.times}` },
        { k: D.hill, v: `${this.stats.hill}${D.times}` }
      ],
      [
        { label: D.again, primary: true, fn: () => this.reset() },
        { label: D.exit, fn: () => this.x?.close() }
      ]
    );
    if (this.demo) this.setDemo(false);
    this.renderPanel();
  }

  // ───────── 덮기 지도 ─────────

  private coverNow(): CoverStats {
    if (this.dirty || !this.cov) {
      this.cov = cover(this.towers.map((t) => this.fields.get(t.id)!).filter(Boolean));
      this.dirty = false;
      this.paint(this.cov);
      this.syncTowers();
    }
    return this.cov;
  }

  private paint(c: CoverStats): void {
    const w = this.w!;
    const d = w.cover.img.data;
    const nd = need();
    const cols = this.towers.map((t) => [t.id, hueRGB(t.id).map((v) => Math.round(v * 255))] as const);
    const colOf = new Map<number, number[]>(cols.map(([id, c3]) => [id, c3 as number[]]));
    const showHill = this.step >= 2;
    for (let j = 0; j < GH; j++)
      for (let i = 0; i < GW; i++) {
        const k = j * GW + i;
        const o = k * 4;
        const s1 = c.s1[k]!;
        const want = nd[k]!;
        let r = 0;
        let g = 0;
        let b = 0;
        let a = 0;
        if (s1 >= S_MIN) {
          const base = colOf.get(c.best[k]!) ?? [47, 211, 196];
          const over = c.s2[k]! >= S_MIN;
          const stripe = (i + j) % 4 < 2;
          const mix = over ? (stripe ? 0.62 : 0.25) : 0;
          r = base[0]! + (255 - base[0]!) * mix;
          g = base[1]! + (255 - base[1]!) * mix;
          b = base[2]! + (255 - base[2]!) * mix;
          a = over ? 150 : want ? 105 : 80;
          // 셀 경계(가장 센 기지국이 바뀌는 곳)
          const rb = i + 1 < GW ? c.best[k + 1] : c.best[k];
          const db = j + 1 < GH ? c.best[k + GW] : c.best[k];
          if ((rb !== c.best[k] && (c.s1[k + 1] ?? 0) >= S_MIN) || (db !== c.best[k] && (c.s1[k + GW] ?? 0) >= S_MIN)) {
            r *= 0.35;
            g *= 0.35;
            b *= 0.35;
            a = 210;
          }
        } else if (c.shade[k]) {
          const stripe = (i - j + 400) % 4 < 2;
          r = 52;
          g = 60;
          b = 72;
          a = stripe ? 175 : 130;
        } else if (want === 1 || (want === 2 && showHill)) {
          r = 255;
          g = 72;
          b = 60;
          a = 135;
        }
        d[o] = r;
        d[o + 1] = g;
        d[o + 2] = b;
        d[o + 3] = a;
      }
    w.cover.g.putImageData(w.cover.img, 0, 0);
    w.cover.tex.needsUpdate = true;
  }

  private syncTowers(): void {
    const w = this.w!;
    const m4 = new THREE.Matrix4();
    const big = this.towers.filter((t) => t.kind === 'big').slice(0, MAX_BIG);
    const small = this.towers.filter((t) => t.kind === 'small').slice(0, MAX_SMALL);
    big.forEach((t, i) => {
      m4.makeRotationY(t.id * 0.7).setPosition(t.x, height(t.x, t.z), t.z);
      w.big.steel.setMatrixAt(i, m4);
      w.big.white.setMatrixAt(i, m4);
      w.big.dark.setMatrixAt(i, m4);
    });
    for (const m of Object.values(w.big)) {
      m.count = big.length;
      m.instanceMatrix.needsUpdate = true;
    }
    small.forEach((t, i) => {
      m4.makeRotationY(t.id * 0.9).setPosition(t.x, height(t.x, t.z), t.z);
      w.small.steel.setMatrixAt(i, m4);
      w.small.white.setMatrixAt(i, m4);
    });
    for (const m of Object.values(w.small)) {
      m.count = small.length;
      m.instanceMatrix.needsUpdate = true;
    }
    const all = [...big, ...small];
    const col = new THREE.Color();
    all.forEach((t, i) => {
      m4.makeScale(t.kind === 'big' ? 1 : 0.7, 1, t.kind === 'big' ? 1 : 0.7).setPosition(t.x, height(t.x, t.z) + 0.5, t.z);
      w.rings.setMatrixAt(i, m4);
      w.rings.setColorAt(i, col.set(HUES[t.id % HUES.length]!));
    });
    w.rings.count = all.length;
    w.rings.instanceMatrix.needsUpdate = true;
    if (w.rings.instanceColor) w.rings.instanceColor.needsUpdate = true;
    // 땅속 선(기지국 → 교환국)
    const pos = w.wires.geometry.getAttribute('position') as THREE.BufferAttribute;
    const cl = w.wires.geometry.getAttribute('color') as THREE.BufferAttribute;
    let n = 0;
    for (const t of all) {
      const pts = this.groundLine(t.x, t.z, EXCHANGE[0], EXCHANGE[1], 10, 0.9);
      for (let i = 1; i < pts.length && n < pos.count - 2; i++) {
        pos.setXYZ(n, pts[i - 1]!.x, pts[i - 1]!.y, pts[i - 1]!.z);
        pos.setXYZ(n + 1, pts[i]!.x, pts[i]!.y, pts[i]!.z);
        cl.setXYZ(n, 1, 0.6, 0.22);
        cl.setXYZ(n + 1, 1, 0.6, 0.22);
        n += 2;
      }
    }
    pos.needsUpdate = true;
    cl.needsUpdate = true;
    w.wires.geometry.setDrawRange(0, n);
    this.syncRays();
  }

  /** 곧은 전파 선: 산 가까이 놓인 큰 기지국에서 산 너머로 몇 줄 — 땅(산)에 닿는 곳까지는 노랑, 그 뒤는 빨간 점선처럼 */
  private syncRays(): void {
    const w = this.w!;
    const pos = w.rays.geometry.getAttribute('position') as THREE.BufferAttribute;
    const cl = w.rays.geometry.getAttribute('color') as THREE.BufferAttribute;
    let n = 0;
    this.rayTag = null;
    const show = this.step === 0 || this.step === 2;
    if (show) {
      const list = this.towers.filter((t) => t.kind === 'big' && t.x + t.R * 1.15 > RIDGE_X - 10).sort((a, b) => b.x - a.x).slice(0, 2);
      for (const t of list) {
        const top = mastTop(t);
        for (const a of [-0.5, -0.25, 0, 0.25, 0.5]) {
          const dist = t.R * 1.12;
          const tx = t.x + Math.cos(a) * dist;
          const tz = t.z + Math.sin(a) * dist;
          if (tx < RIDGE_X - 5) continue;
          const ty = height(tx, tz) + 1.5;
          const k = blockedAt(t, tx, tz);
          const A = new THREE.Vector3(t.x, top, t.z);
          const B = new THREE.Vector3(tx, ty, tz);
          if (k >= 0) {
            const H = A.clone().lerp(B, k);
            if (!this.rayTag) this.rayTag = H.clone();
            pos.setXYZ(n, A.x, A.y, A.z);
            pos.setXYZ(n + 1, H.x, H.y, H.z);
            cl.setXYZ(n, 1, 0.86, 0.4);
            cl.setXYZ(n + 1, 1, 0.86, 0.4);
            n += 2;
            // 가린 뒤: 짧은 토막 여러 개(점선)
            const segs = 8;
            for (let s = 0; s < segs; s++) {
              const a0 = H.clone().lerp(B, s / segs);
              const a1 = H.clone().lerp(B, (s + 0.5) / segs);
              pos.setXYZ(n, a0.x, a0.y, a0.z);
              pos.setXYZ(n + 1, a1.x, a1.y, a1.z);
              cl.setXYZ(n, 1, 0.35, 0.3);
              cl.setXYZ(n + 1, 1, 0.35, 0.3);
              n += 2;
            }
          } else {
            pos.setXYZ(n, A.x, A.y, A.z);
            pos.setXYZ(n + 1, B.x, B.y, B.z);
            cl.setXYZ(n, 1, 0.95, 0.7);
            cl.setXYZ(n + 1, 1, 0.95, 0.7);
            n += 2;
          }
        }
      }
    }
    pos.needsUpdate = true;
    cl.needsUpdate = true;
    w.rays.geometry.setDrawRange(0, n);
  }

  /** 땅을 따라가는 선(점 몇 개) */
  private groundLine(ax: number, az: number, bx: number, bz: number, n: number, lift: number): THREE.Vector3[] {
    const out: THREE.Vector3[] = [];
    const steps = Math.max(2, Math.ceil(Math.hypot(bx - ax, bz - az) / 12), n);
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      const x = ax + (bx - ax) * k;
      const z = az + (bz - az) * k;
      out.push(new THREE.Vector3(x, height(x, z) + lift, z));
    }
    return out;
  }

  // ───────── 흐름 선(내 전화 → … → 상대 전화) ─────────

  private bestAt(x: number, z: number): Tower | null {
    let best: Tower | null = null;
    let bs = S_MIN;
    for (const t of this.towers) {
      const v = signal(t, x, z);
      if (v > bs) {
        bs = v;
        best = t;
      }
    }
    return best;
  }

  private updateChain(me: THREE.Vector3 | null, serving: Tower | null): void {
    const w = this.w!;
    const pts: THREE.Vector3[] = [];
    const cols: [number, number, number][] = [];
    const partnerTower = this.bestAt(PARTNER[0], PARTNER[1]);
    if (me && serving && partnerTower) {
      const radio: [number, number, number] = hueRGB(serving.id);
      const wire: [number, number, number] = [1, 0.62, 0.24];
      const add = (v: THREE.Vector3, c: [number, number, number]): void => {
        pts.push(v);
        cols.push(c);
      };
      add(me.clone().setY(me.y + 9), radio);
      add(new THREE.Vector3(serving.x, mastTop(serving) - 2, serving.z), radio);
      add(new THREE.Vector3(serving.x, height(serving.x, serving.z) + 1.2, serving.z), wire);
      for (const v of this.groundLine(serving.x, serving.z, EXCHANGE[0], EXCHANGE[1], 6, 1.6).slice(1)) add(v, wire);
      add(w.exchangeTop.clone(), wire);
      for (const v of this.groundLine(EXCHANGE[0], EXCHANGE[1], partnerTower.x, partnerTower.z, 6, 1.6)) add(v, wire);
      add(new THREE.Vector3(partnerTower.x, mastTop(partnerTower) - 2, partnerTower.z), hueRGB(partnerTower.id));
      add(new THREE.Vector3(PARTNER[0], height(PARTNER[0], PARTNER[1]) + 9, PARTNER[1]), hueRGB(partnerTower.id));
    }
    const pos = w.chain.geometry.getAttribute('position') as THREE.BufferAttribute;
    const cl = w.chain.geometry.getAttribute('color') as THREE.BufferAttribute;
    const n = Math.min(pts.length, pos.count);
    for (let i = 0; i < n; i++) {
      pos.setXYZ(i, pts[i]!.x, pts[i]!.y, pts[i]!.z);
      cl.setXYZ(i, ...cols[i]!);
    }
    pos.needsUpdate = true;
    cl.needsUpdate = true;
    w.chain.geometry.setDrawRange(0, n);
    this.chainPts = pts.slice(0, n);
    this.chainCum = [0];
    for (let i = 1; i < this.chainPts.length; i++) this.chainCum.push(this.chainCum[i - 1]! + this.chainPts[i]!.distanceTo(this.chainPts[i - 1]!));
  }

  private updateDots(): void {
    const w = this.w!;
    const pts = this.chainPts;
    const cum = this.chainCum;
    const total = cum[cum.length - 1] ?? 0;
    if (pts.length < 2 || total <= 0) {
      w.dots.count = 0;
      return;
    }
    const N = 22;
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < N; i++) {
      const v = (((this.time * 70 + (i * total) / N) % total) + total) % total;
      let k = 1;
      while (k < cum.length - 1 && cum[k]! < v) k++;
      const a = pts[k - 1]!;
      const b = pts[k]!;
      const f = (v - cum[k - 1]!) / (cum[k]! - cum[k - 1]! || 1);
      this.tmp.copy(a).lerp(b, f);
      m4.makeTranslation(this.tmp.x, this.tmp.y, this.tmp.z);
      w.dots.setMatrixAt(i, m4);
    }
    w.dots.count = N;
    w.dots.instanceMatrix.needsUpdate = true;
  }

  // ───────── 매 프레임 ─────────

  update(dt: number): void {
    if (!this.x || !this.hud || !this.w) return;
    dt = Math.min(dt, 0.05);
    this.time += dt;
    const c = this.coverNow();
    if (this.demo) this.runDemo(dt);
    const w = this.w;
    const hud = this.hud;
    const dialog = hud.dialogOpen;

    // 움직이는 사람
    let me: THREE.Vector3 | null = null;
    let serving: Tower | null = null;
    const r = this.run;
    if (r && !r.end && !dialog) {
      const out = stepRun(r, this.towers, dt, this.mode, this.margin, this.press);
      this.press = false;
      if (out.handover) {
        sfx('blip', 0.7);
        const p = pointAt(r.path, r.s);
        this.pulsePos.set(p.x, height(p.x, p.z) + 1, p.z);
        this.pulseT = 0;
        hud.flash(T.s2.handed, 'ok', 0.9);
      }
      if (out.early || out.bounced) {
        if (out.bounced) hud.flash(T.s2.bounced, 'warn', 1.3);
      }
      if (r.end) this.endRun();
    }
    this.press = false;
    const rr = this.run;
    const moverPath = rr ? rr.path : this.step <= 1 ? pathInfo(this.walkDone && this.step === 1 ? DRIVE : WALK) : this.step === 2 ? pathInfo(DRIVE_HILL) : null;
    const s = rr ? rr.s : 0;
    const isCar = rr ? this.runKind !== 'walk' : this.step === 2 || (this.step === 1 && this.walkDone);
    w.walker.visible = !isCar && this.step < 3 && !!moverPath;
    w.car.visible = isCar && this.step < 3 && !!moverPath;
    if (moverPath) {
      const p = pointAt(moverPath, s);
      const y = height(p.x, p.z);
      const mv = isCar ? w.car : w.walker;
      mv.position.set(p.x, y, p.z);
      mv.rotation.y = p.dir;
      if (!isCar && rr && !rr.end) mv.children[0]!.position.y = Math.abs(Math.sin(rr.s * 0.9)) * 0.8;
      me = new THREE.Vector3(p.x, y, p.z);
      serving = rr && rr.serving >= 0 ? (this.towers.find((t) => t.id === rr.serving) ?? null) : this.bestAt(p.x, p.z);
    }
    this.updateChain(me, serving);
    this.updateDots();

    // 신호 막대·단추
    if (rr) {
      hud.setSig({
        serving: rr.serving >= 0 ? { id: rr.serving, s: rr.servS } : null,
        other: rr.other >= 0 ? { id: rr.other, s: rr.otherS } : null,
        live: !rr.end || rr.end === 'ok',
        count: rr.count
      });
      const manual = this.mode === 'manual' && !rr.end;
      hud.showPress(manual, rr.otherS > rr.servS + 0.04);
    }

    // 통화 넘김 고리
    this.pulseT += dt;
    const pm = w.pulse.material as THREE.MeshBasicMaterial;
    if (this.pulseT < 0.9) {
      const k = this.pulseT / 0.9;
      w.pulse.position.copy(this.pulsePos);
      w.pulse.scale.setScalar(6 + k * 34);
      pm.opacity = 1 - k;
    } else pm.opacity = 0;

    // 표시 고리(빈 곳·너무 가까운 둘)
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 6);
    const [m0, m1] = w.marks;
    if (this.gapMark) {
      m0!.visible = true;
      m0!.position.set(this.gapMark.x, height(this.gapMark.x, this.gapMark.z) + 1.2, this.gapMark.z);
      m0!.scale.setScalar(14 + pulse * 6);
      (m0!.material as THREE.MeshBasicMaterial).color.set(0xff5a4e);
    } else if (this.pairMark) {
      m0!.visible = true;
      const a = this.pairMark[0];
      m0!.position.set(a.x, height(a.x, a.z) + 1.2, a.z);
      m0!.scale.setScalar(12 + pulse * 5);
      (m0!.material as THREE.MeshBasicMaterial).color.set(0xffd166);
    } else m0!.visible = false;
    if (this.pairMark) {
      m1!.visible = true;
      const b = this.pairMark[1];
      m1!.position.set(b.x, height(b.x, b.z) + 1.2, b.z);
      m1!.scale.setScalar(12 + pulse * 5);
      (m1!.material as THREE.MeshBasicMaterial).color.set(this.gapMark ? 0xff5a4e : 0xffd166);
    } else m1!.visible = false;

    // 안내 한 줄·숫자 카드
    this.updateCue(c);

    this.updateCam(dt, me);
    this.updateLabels(me, isCar);
    hud.tick(dt);
  }

  private updateCue(c: CoverStats): void {
    const hud = this.hud!;
    const pct = (a: number, b: number): string => `${b ? Math.floor((a / b) * 100) : 0}%`;
    if (this.step === 0) {
      const big = this.towers.filter((t) => t.kind === 'big');
      hud.setCards([
        { k: T.s1.left, v: `${this.left('big')}`, cls: this.left('big') <= 0 ? 'bad' : '' },
        { k: T.s1.city, v: pct(c.cityOk, c.city), cls: c.cityOk >= c.city ? 'ok' : '' },
        { k: T.s1.over, v: pct(c.cityOver, c.city) }
      ]);
      if (!big.length) hud.cue(T.s1.start);
      else if (c.cityOk < c.city) hud.cue(T.s1.gapCue);
      else if (tooClose(big)) hud.cue(T.s1.closeCue, 'warn');
      else hud.cue(T.s1.fullCue, 'ok');
    } else if (this.step === 1) {
      hud.setCards([{ k: T.s1.city, v: pct(c.cityOk, c.city), cls: 'ok' }]);
      if (!this.run) hud.cue(this.walkDone ? T.s2.walkOk : T.s2.ready, this.walkDone ? 'ok' : '');
      else hud.cue(this.mode === 'manual' ? T.s2.manualNote : T.s2.autoNote);
    } else if (this.step === 2) {
      hud.setCards([
        { k: T.s3.left, v: `${this.left('small')}`, cls: this.left('small') <= 0 ? 'bad' : '' },
        { k: T.s3.hill, v: pct(c.hillOk, c.hill), cls: c.hillOk >= c.hill ? 'ok' : '' }
      ]);
      hud.cue(this.run && !this.run.end ? (this.mode === 'manual' ? T.s2.manualNote : T.s2.autoNote) : T.s3.place);
    } else {
      hud.setCards([]);
      hud.cue(T.result, 'ok');
    }
  }

  // ───────── 카메라 ─────────

  private viewDist(): number {
    const cam = this.kit.camera;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const phone = W <= 760;
    // 보이는 칸(조작 칸을 뺀 곳)에 지도가 들어오게 — 넓은 화면은 오른쪽 조작 칸, 폰은 아래 조작 칸
    const fw = phone ? 1 : Math.max(320, W - 400) / W;
    const fh = phone ? 0.5 : 0.86;
    const tv = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    const th = tv * (W / H);
    const needW = (MAP.x1 - MAP.x0) * 0.5;
    const needH = (MAP.z1 - MAP.z0) * 0.5 * 0.86;
    const d = Math.max(needW / (th * fw), needH / (tv * fh));
    return d * this.zoom * (phone ? 0.8 : 1);
  }

  private updateCam(dt: number, me: THREE.Vector3 | null): void {
    const cam = this.kit.camera;
    const follow = this.run && !this.run.end && me;
    if (follow) {
      this.focus.x += (me!.x - this.focus.x) * Math.min(1, dt * 2.5);
      this.focus.z += (me!.z - this.focus.z) * Math.min(1, dt * 2.5);
    }
    const dist = this.viewDist();
    const pitch = 1.02;
    const look = new THREE.Vector3(this.focus.x, Math.max(0, height(this.focus.x, this.focus.z) * 0.4), this.focus.z);
    const want = new THREE.Vector3(look.x, look.y + Math.sin(pitch) * dist, look.z + Math.cos(pitch) * dist);
    if (!this.camInit) {
      this.camPos.copy(want);
      this.camLook.copy(look);
      this.camInit = true;
    } else {
      this.camPos.lerp(want, 1 - Math.exp(-dt * 3));
      this.camLook.lerp(look, 1 - Math.exp(-dt * 4));
    }
    cam.position.copy(this.camPos);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.camLook);
    cam.updateMatrixWorld();
  }

  private screen(v: THREE.Vector3): { x: number; y: number } | null {
    const cam = this.kit.camera;
    const p = this.tmp.copy(v).project(cam);
    if (p.z > 1 || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05) return null;
    const r = this.kit.renderer.domElement.getBoundingClientRect();
    return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
  }

  private updateLabels(me: THREE.Vector3 | null, isCar: boolean): void {
    const hud = this.hud!;
    const L = T.labels;
    const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
    hud.label('ex', L.exchange, this.screen(V(EXCHANGE[0], 18, EXCHANGE[1])));
    hud.label('pt', L.partner, this.screen(V(PARTNER[0], height(PARTNER[0], PARTNER[1]) + 13, PARTNER[1])));
    hud.label('me', isCar ? L.car : L.walker, me && this.step < 3 ? this.screen(me.clone().setY(me.y + 14)) : null, 'me');
    hud.label('mtn', L.mountain, this.screen(V(RIDGE_X + 4, height(RIDGE_X + 4, -45) + 6, -45)));
    const shadeShown = this.step === 0 && this.towers.some((t) => t.kind === 'big' && t.x + t.R * 1.15 > RIDGE_X);
    hud.label('vil', shadeShown ? T.s1.shadowTag : L.village, this.screen(V((VILLAGE.x0 + VILLAGE.x1) / 2, 8, (VILLAGE.z0 + VILLAGE.z1) / 2 - 10)), shadeShown ? 'shade' : '');
    hud.label('ray', T.s1.rayTag, this.rayTag && (this.step === 0 || this.step === 2) ? this.screen(this.rayTag.clone().setY(this.rayTag.y + 6)) : null, 'ray');
    hud.label('gap', this.gapMark ? T.fail.gapTag : T.fail.closeTag, this.gapMark ? this.screen(V(this.gapMark.x, 12, this.gapMark.z)) : this.pairMark ? this.screen(V((this.pairMark[0].x + this.pairMark[1].x) / 2, 16, (this.pairMark[0].z + this.pairMark[1].z) / 2)) : null, 'warn');
    hud.hideLabels('t');
    for (const t of this.towers) hud.label(`t${t.id}`, `${t.id + 1}`, this.screen(V(t.x, mastTop(t) + 5, t.z)), 't', HUES[t.id % HUES.length]);
  }

  // ───────── 시범 ─────────

  private runDemo(dt: number): void {
    this.demoT += dt;
    if (this.demoT < 0.45) return;
    const hud = this.hud!;
    if (hud.dialogOpen) {
      if (this.step === 3) return;
      hud.closeDialog();
      this.run = null;
      hud.run(false);
      this.demoT = 0;
      return;
    }
    if (this.step === 0) {
      if (!this.demoCleared) {
        this.clearKind('big');
        this.demoCleared = true;
        this.focus.set(-30, 0, 0);
        this.zoom = 1;
        this.demoT = 0;
        return;
      }
      const want = DEMO_BIG[this.level];
      const have = this.towers.filter((t) => t.kind === 'big').length;
      if (have < want.length) {
        const [x, z] = want[have]!;
        this.placeAt(x, z);
        this.demoT = 0;
      } else if (this.demoT > 1.2) {
        this.check();
        this.demoT = 0;
      }
    } else if (this.step === 1) {
      if (this.mode !== 'auto') {
        this.mode = 'auto';
        this.margin = 0.15;
        this.renderPanel();
      }
      if (!this.run) {
        if (this.demoT < 1.2) return;
        this.startRun(this.walkDone ? 'drive' : 'walk');
        this.demoT = 0;
      }
    } else if (this.step === 2) {
      if (this.run) return;
      if (!this.demoCleared) {
        this.clearKind('small');
        this.demoCleared = true;
        this.demoT = 0;
        return;
      }
      const want = DEMO_SMALL[this.level];
      const have = this.towers.filter((t) => t.kind === 'small').length;
      if (have < want.length) {
        const [x, z] = want[have]!;
        this.placeAt(x, z);
        this.demoT = 0;
      } else if (this.demoT > 1.2) {
        if (this.mode !== 'auto') this.mode = 'auto';
        this.startRun('hill');
        this.demoT = 0;
      }
    } else this.setDemo(false);
  }

  // ───────── 검증 훅(검증 스크립트용, 게임에는 없음) ─────────

  private installHook(): void {
    (window as unknown as { __cell: unknown }).__cell = {
      state: () => {
        const c = this.coverNow();
        return {
          level: this.level,
          step: this.step,
          towers: this.towers.map((t) => ({ id: t.id, x: Math.round(t.x), z: Math.round(t.z), kind: t.kind })),
          city: [c.cityOk, c.city],
          hill: [c.hillOk, c.hill],
          over: c.cityOver,
          mode: this.mode,
          margin: this.margin,
          walkDone: this.walkDone,
          run: this.run ? { kind: this.runKind, s: Math.round(this.run.s), len: Math.round(this.run.path.len), serving: this.run.serving, count: this.run.count, end: this.run.end, servS: +this.run.servS.toFixed(2), otherS: +this.run.otherS.toFixed(2) } : null,
          dialog: this.hud?.dialogOpen ?? false,
          dialogTitle: this.hud?.root.querySelector('.pc-box h3')?.textContent ?? '',
          demo: this.demo,
          stats: this.stats
        };
      },
      place: (x: number, z: number) => this.placeAt(x, z),
      placeDemo: () => {
        const list = this.step === 2 ? DEMO_SMALL[this.level] : DEMO_BIG[this.level];
        for (const [x, z] of list) this.placeAt(x, z);
      },
      clear: () => this.clearKind(this.kindNow()),
      check: () => this.check(),
      level: (l: Level) => this.setLevel(l),
      mode: (m: 'manual' | 'auto', margin?: number) => {
        this.mode = m;
        if (margin !== undefined) this.margin = margin;
        this.renderPanel();
      },
      run: (k: RunKind) => this.startRun(k),
      press: () => (this.press = true),
      speed: (k: number) => {
        if (this.run) this.run.speed *= k;
      },
      demo: (on: boolean) => this.setDemo(on),
      retry: () => {
        this.hud?.closeDialog();
        this.run = null;
        this.hud?.run(false);
      },
      step: (s: Step) => this.setStep(s),
      reset: () => this.reset(),
      tapAt: (x: number, z: number) => {
        // 화면 좌표로 바꿔 실제 누르기 흐름(Raycast)을 시험
        const p = this.screen(new THREE.Vector3(x, height(x, z), z));
        if (p) this.tap(p.x, p.y);
        return p;
      }
    };
  }
}

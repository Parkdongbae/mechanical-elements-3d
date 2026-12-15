// ★ 「로봇에게 걷기 가르치기」 전용 장면 체험.
// 과제(평지·경사·징검다리)와 난이도(쉬움/보통)를 고르고, 걸음(한 번에 드는 발·순서·보폭·빠르기)을 정해 걷게 한다.
// 물리는 sim.ts(단순화한 모형): 미리 끝까지 계산한 뒤 프레임을 재생한다. 넘어지면 받침과 무게중심 그림으로 까닭을 보인다.
// 「자동으로 찾기」: 걸음을 조금씩 바꿔 가며 여러 번 해 보고(빠르게 재생), 시도·넘어짐 그래프를 그린다. 「시범 보기」: 과제마다 되는 걸음.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import type { HallKit } from '../../../../../musk/kit/hallkit';
import { sfx } from '../../../../../musk/kit/audio';
import { FONT } from '../../../../../musk/kit/text';
import { TEXT } from '../../data';
import { buildTeachWorld, type TeachWorld } from './world';
import { simulate, tasks, autoSearch, bestOf, DEMO, LEVELS, bodySpeed, GEO, type Gait, type Result, type Task, type Attempt, type Frame, type Pair } from './sim';
import { STAND_H } from '../quad';
import { closestOnSeg, type P2 } from '../poly';

const X = TEXT.teach;
const REC_KEY = 'chung-robot-walk-v1';

type Mode = 'menu' | 'setup' | 'run' | 'result' | 'auto';

interface Rec {
  clear: boolean;
  falls: number;
}

declare global {
  interface Window {
    /** 걷기 체험 검증 훅(체험이 열려 있을 때만) */
    __walk?: {
      state(): unknown;
      task(i: number, level: number): void;
      set(g: Partial<Gait>): void;
      go(): void;
      demo(): void;
      auto(): void;
      speed(k: number): void;
      menu(): void;
      cam(yaw: number, pitch: number, zoom: number): void;
    };
  }
}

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

const esc = (s: string): string => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);
const LEG_COL = ['#ff9f1c', '#2ec4b6', '#e71d36', '#7b6cf6'];

export class TeachPlay implements Experience {
  private x: ExperienceCtx | null = null;
  private w: TeachWorld | null = null;
  private mode: Mode = 'menu';
  private taskIdx = 0;
  private level = 0;
  private gait: Gait = { mode: 'two', pair: 'side', order: [0, 1, 2, 3], stride: 0.35, speed: 4 };
  private orderPick: number[] = [];
  private res: Result | null = null;
  private playT = 0;
  private playK = 1;
  private userK = 1;
  private fallT = -1;
  private demo = false;
  private attempts: Attempt[] = [];
  private attIdx = -1;
  private autoBase: Gait | null = null;
  private seed = 1;
  private hudEl: HTMLElement | null = null;
  private topCv: HTMLCanvasElement | null = null;
  private graphCv: HTMLCanvasElement | null = null;
  private cardEl: HTMLElement | null = null;
  private noteEl: HTMLElement | null = null;
  private saved: { bg: THREE.Color | THREE.Texture | null; fog: THREE.Fog | THREE.FogExp2 | null; exposure: number; near: number; far: number; shadow: boolean; floors: number[]; env: THREE.Texture | null } | null = null;
  // 카메라
  private yawOff = 0;
  private pitchOff = 0;
  private zoom = 1;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camInit = false;
  private drag: { x: number; y: number } | null = null;
  private q = new THREE.Quaternion();
  private feetV = [0, 1, 2, 3].map(() => new THREE.Vector3());
  private bodyV = new THREE.Vector3();
  private lastFrame: Frame | null = null;
  private stepSound = [true, true, true, true];

  constructor(private kit: HallKit) {}

  private get task(): Task {
    return tasks()[this.taskIdx]!;
  }

  // ───────── 들어가기·나가기 ─────────

  enter(x: ExperienceCtx): void {
    this.x = x;
    if (!this.w) this.w = buildTeachWorld(this.kit.quality === 'low');
    const w = this.w;
    x.isolate(w.group);
    const k = this.kit;
    this.saved = {
      bg: k.scene.background as THREE.Color | null,
      fog: k.scene.fog as THREE.Fog | null,
      exposure: k.renderer.toneMappingExposure,
      near: k.camera.near,
      far: k.camera.far,
      shadow: k.renderer.shadowMap.enabled,
      floors: k.floors.map((f) => f.strength),
      env: k.scene.environment
    };
    for (const f of k.floors) f.strength = 0;
    k.renderer.shadowMap.enabled = true;
    k.scene.background = new THREE.Color(0x222b36);
    k.scene.fog = new THREE.Fog(0x222b36, 14, 40);
    k.renderer.toneMappingExposure = 1.0;
    k.camera.near = 0.05;
    k.camera.far = 120;
    k.camera.updateProjectionMatrix();
    this.buildHud(x.layer);
    const cv = k.renderer.domElement;
    cv.addEventListener('pointerdown', this.onPD);
    window.addEventListener('pointermove', this.onPM);
    window.addEventListener('pointerup', this.onPU);
    cv.addEventListener('wheel', this.onWheel, { passive: true });
    this.installHook();
    this.setTask(0, 0);
    this.toMenu();
  }

  exit(): void {
    const k = this.kit;
    const sv = this.saved;
    if (sv) {
      k.scene.background = sv.bg;
      k.scene.fog = sv.fog;
      k.scene.environment = sv.env;
      k.renderer.toneMappingExposure = sv.exposure;
      k.renderer.shadowMap.enabled = sv.shadow;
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
    this.hudEl?.remove();
    this.hudEl = null;
    this.topCv = null;
    this.graphCv = null;
    this.cardEl = null;
    this.noteEl = null;
    if (window.__walk) delete window.__walk;
    this.x = null;
  }

  dispose(): void {
    this.w?.dispose();
    this.w = null;
  }

  // ───────── 입력(끌어 돌리기·휠) ─────────

  private onPD = (e: PointerEvent): void => {
    this.drag = { x: e.clientX, y: e.clientY };
  };
  private onPM = (e: PointerEvent): void => {
    if (!this.drag) return;
    this.yawOff -= (e.clientX - this.drag.x) * 0.006;
    this.pitchOff = THREE.MathUtils.clamp(this.pitchOff + (e.clientY - this.drag.y) * 0.004, -0.25, 0.9);
    this.drag = { x: e.clientX, y: e.clientY };
  };
  private onPU = (): void => {
    this.drag = null;
  };
  private onWheel = (e: WheelEvent): void => {
    this.zoom = THREE.MathUtils.clamp(this.zoom * (e.deltaY > 0 ? 1.08 : 0.93), 0.5, 2.2);
  };

  // ───────── 화면 글·계기(x.layer 에 직접) ─────────

  private buildHud(layer: HTMLElement): void {
    const el = document.createElement('div');
    el.className = 'rb-walk-hud';
    el.style.cssText = 'position:absolute;inset:0;pointer-events:none;font-family:' + FONT + ';';
    const narrow = window.innerWidth < 760;
    const top = document.createElement('canvas');
    top.width = 360;
    top.height = 400;
    const sz = narrow ? 150 : 220;
    const topY = narrow ? 120 : 76;
    top.style.cssText = `position:absolute;left:${narrow ? 8 : 16}px;top:${topY}px;width:${sz}px;height:${(sz * 400) / 360}px;border-radius:14px;background:rgba(12,16,22,0.82);box-shadow:0 4px 18px rgba(0,0,0,0.35);`;
    el.appendChild(top);
    const graph = document.createElement('canvas');
    graph.width = 640;
    graph.height = 300;
    const gw = narrow ? 220 : 380;
    graph.style.cssText = `position:absolute;left:${narrow ? 8 : 16}px;${narrow ? `top:${topY + (sz * 400) / 360 + 8}px` : 'bottom:18px'};width:${gw}px;height:${(gw * 300) / 640}px;border-radius:14px;background:rgba(12,16,22,0.85);display:none;`;
    el.appendChild(graph);
    const card = document.createElement('div');
    card.style.cssText = narrow
      ? 'position:absolute;left:8px;right:8px;top:120px;max-height:42vh;overflow:auto;background:rgba(12,16,22,0.94);color:#eaf1ff;border-radius:16px;padding:12px 14px;display:none;box-shadow:0 8px 30px rgba(0,0,0,0.45);border:2px solid rgba(143,179,217,0.6);font-size:13px;'
      : 'position:absolute;left:16px;bottom:16px;width:min(440px,36vw);background:rgba(12,16,22,0.93);color:#eaf1ff;border-radius:18px;padding:16px 18px;display:none;box-shadow:0 8px 30px rgba(0,0,0,0.45);border:2px solid rgba(143,179,217,0.6);';
    el.appendChild(card);
    const simple = document.createElement('div');
    simple.textContent = X.simple;
    simple.style.cssText = `position:absolute;${narrow ? `left:${8 + sz + 8}px;right:8px;top:${topY + 4}px;font-size:11px` : `left:16px;top:${topY + (sz * 400) / 360 + 8}px;width:${sz}px;font-size:12px`};color:#cfe0f2;text-shadow:0 1px 3px #000;line-height:1.35;`;
    el.appendChild(simple);
    this.noteEl = simple;
    layer.appendChild(el);
    this.hudEl = el;
    this.topCv = top;
    this.graphCv = graph;
    this.cardEl = card;
  }

  // ───────── 상태 바꾸기 ─────────

  private setTask(i: number, level: number): void {
    this.taskIdx = i;
    this.level = level;
    this.w!.setTask(this.task);
    this.res = null;
    this.fallT = -1;
    this.standAtStart();
    this.camInit = false;
  }

  private standAtStart(): void {
    const feet = [
      { x: GEO.hx, y: GEO.hy },
      { x: GEO.hx, y: -GEO.hy },
      { x: -GEO.hx, y: GEO.hy },
      { x: -GEO.hx, y: -GEO.hy }
    ];
    this.lastFrame = { t: 0, bx: 0, by: 0, f: feet.map((f) => ({ x: f.x, y: f.y, lift: 0, on: true, sunk: false })), cx: -GEO.H * Math.tan(this.task.slope), cy: 0, out: -1, dx: 0, dy: 0 };
    this.pose(this.lastFrame, 0);
  }

  private toMenu(): void {
    this.mode = 'menu';
    this.demo = false;
    this.hideCard();
    this.showGraph(false);
    this.standAtStart();
    const p = this.x!.panel;
    p.clear();
    p.title(X.title, X.kicker);
    p.text([X.intro, X.principle]);
    p.text([X.menuHead], 'mk-exp-small');
    const recs = loadRecs();
    X.tasks.forEach((t, i) => {
      const r0 = recs[`${t.id}-0`];
      const r1 = recs[`${t.id}-1`];
      const mark = `${r0?.clear ? ` · ${X.levels[0]} ${X.clear}` : ''}${r1?.clear ? ` · ${X.levels[1]} ${X.clear}` : ''}`;
      p.button(`${t.t} — ${t.d}${mark}`, () => {
        sfx('blip');
        this.setTask(i, this.level);
        this.toSetup();
      }, i === 0);
    });
    p.text([X.levelHead], 'mk-exp-small');
    const note = p.text([X.levelNote[this.level]!], 'mk-exp-small');
    p.choices(X.levels, (i) => {
      this.level = i;
      note.innerHTML = `<p>${esc(X.levelNote[i]!)}</p>`;
    }, this.level);
    this.camInit = false;
  }

  private toSetup(): void {
    this.mode = 'setup';
    this.demo = false;
    this.hideCard();
    this.showGraph(false);
    this.res = null;
    this.fallT = -1;
    this.standAtStart();
    this.setupPanel();
  }

  private setupPanel(): void {
    const p = this.x!.panel;
    p.clear();
    const t = X.tasks[this.taskIdx]!;
    p.title(`${t.t} · ${X.levels[this.level]}`, X.kicker);
    p.text([t.d]);
    p.text([X.modeHead], 'mk-exp-small');
    p.choices(X.modes, (i) => {
      this.gait.mode = i === 0 ? 'one' : 'two';
      this.setupPanel();
    }, this.gait.mode === 'one' ? 0 : 1);
    if (this.gait.mode === 'two') {
      p.text([X.pairHead], 'mk-exp-small');
      const pairs: Pair[] = ['diag', 'side', 'fb'];
      p.choices(X.pairs, (i) => {
        this.gait.pair = pairs[i]!;
        this.updateSpeedNote();
      }, pairs.indexOf(this.gait.pair));
    } else {
      p.text([X.orderHead], 'mk-exp-small');
      const row = document.createElement('div');
      row.className = 'mk-exp-seg';
      const paint = (): void => {
        row.querySelectorAll('button').forEach((b, i) => {
          const k = this.orderPick.indexOf(i);
          const n = k >= 0 ? k + 1 : this.orderPick.length === 0 ? this.gait.order.indexOf(i) + 1 : 0;
          b.textContent = `${X.legs[i]}${n ? ` ${n}` : ''}`;
          b.classList.toggle('is-on', n > 0);
          (b as HTMLElement).style.boxShadow = `inset 0 -4px 0 ${LEG_COL[i]}`;
        });
      };
      for (let i = 0; i < 4; i++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.addEventListener('click', () => {
          if (this.orderPick.length >= 4) this.orderPick = [];
          if (!this.orderPick.includes(i)) this.orderPick.push(i);
          if (this.orderPick.length === 4) {
            this.gait.order = this.orderPick.slice();
          }
          sfx('blip', 0.5);
          paint();
        });
        row.appendChild(b);
      }
      p.body.appendChild(row);
      p.button(X.orderReset, () => {
        this.orderPick = [];
        this.gait.order = [0, 1, 2, 3];
        paint();
      });
      paint();
    }
    p.slider({ label: X.stride, min: 10, max: 60, step: 5, value: Math.round(this.gait.stride * 100), format: (v) => `${v} cm`, onInput: (v) => {
      this.gait.stride = v / 100;
      this.updateSpeedNote();
    } });
    p.slider({ label: X.speed, min: 1, max: 10, step: 1, value: this.gait.speed, format: (v) => `${v}`, ends: X.speedEnds, onInput: (v) => {
      this.gait.speed = v;
      this.updateSpeedNote();
    } });
    this.speedNote = p.text([''], 'mk-exp-small');
    this.updateSpeedNote();
    p.button(X.go, () => this.go(false), true);
    p.button(X.demo, () => this.go(true));
    p.button(X.auto, () => this.startAuto(false));
    p.button(X.menu, () => this.toMenu());
    p.text([X.principle], 'mk-exp-small');
  }
  private speedNote: HTMLElement | null = null;
  private updateSpeedNote(): void {
    if (!this.speedNote) return;
    this.speedNote.innerHTML = `<p>${esc(X.bodySpeed)}: ${bodySpeed(this.gait).toFixed(2)} m/s · ${esc(this.gaitName(this.gait))}</p>`;
  }

  private gaitName(g: Gait): string {
    if (g.mode === 'two') return X.gaitName[g.pair];
    return `${X.gaitName.one} (${g.order.map((i) => X.legs[i]).join('→')})`;
  }

  // ───────── 걷기 ─────────

  private go(demo: boolean): void {
    if (this.gait.mode === 'one' && this.orderPick.length > 0 && this.orderPick.length < 4) {
      // 순서를 다 고르지 않았으면 남은 발을 차례로 채운다
      for (let i = 0; i < 4; i++) if (!this.orderPick.includes(i)) this.orderPick.push(i);
      this.gait.order = this.orderPick.slice();
    }
    this.demo = demo;
    this.showGraph(false);
    const g = demo ? { ...DEMO[this.task.id], order: DEMO[this.task.id].order.slice() } : { ...this.gait, order: this.gait.order.slice() };
    if (demo) this.gait = { ...g, order: g.order.slice() };
    this.res = simulate(g, this.task, this.level, { frames: true });
    this.startPlay(this.res);
    this.mode = 'run';
    this.hideCard();
    const p = this.x!.panel;
    p.clear();
    p.title(demo ? X.demo : X.walking, X.kicker);
    p.text([this.gaitName(g), `${X.stride} ${Math.round(g.stride * 100)} cm · ${X.speed} ${g.speed} · ${bodySpeed(g).toFixed(2)} m/s`]);
    this.fastNote = p.text([''], 'mk-exp-small');
    p.button(X.stop, () => this.toSetup());
    sfx('open', 0.5);
  }
  private fastNote: HTMLElement | null = null;

  private startPlay(r: Result): void {
    this.res = r;
    this.playT = 0;
    this.fallT = -1;
    // 오래 걸리는 걸음은 빨리 감는다(재생 14초 안팎)
    this.playK = Math.max(1, r.time / 14);
    this.stepSound = [true, true, true, true];
  }

  private finish(): void {
    const r = this.res!;
    const recs = loadRecs();
    const key = `${this.task.id}-${this.level}`;
    const rec = recs[key] ?? { clear: false, falls: 0 };
    if (!this.demo) {
      if (r.ok) rec.clear = true;
      else rec.falls++;
      recs[key] = rec;
      saveRecs(recs);
    }
    this.mode = 'result';
    sfx(r.ok ? 'ok' : 'wrong', 0.7);
    this.showResultCard(r, rec.falls);
    const p = this.x!.panel;
    p.clear();
    p.title(r.ok ? X.okTitle : X.fellTitle, X.kicker);
    p.button(X.retry, () => this.toSetup(), true);
    p.button(X.demo, () => this.go(true));
    p.button(X.auto, () => this.startAuto(false));
    p.button(X.menu, () => this.toMenu());
  }

  // ───────── 자동으로 찾기 ─────────

  private startAuto(cont: boolean): void {
    this.mode = 'auto';
    this.demo = false;
    this.hideCard();
    this.seed = (this.seed * 1103515245 + 12345 + Date.now()) >>> 0;
    const tries = this.task.id === 'stones' ? 40 : 30;
    const list = autoSearch(this.task, this.level, this.seed, tries, cont ? (this.autoBase ?? undefined) : undefined);
    this.attempts = cont ? this.attempts.concat(list) : list;
    this.attIdx = cont ? this.attempts.length - list.length : 0;
    this.startPlay(this.attempts[this.attIdx]!.res);
    this.showGraph(true);
    const p = this.x!.panel;
    p.clear();
    p.title(X.autoHead, X.kicker);
    p.text([X.autoText]);
    this.autoNote = p.text([''], 'mk-exp-small');
    p.button(X.stop, () => this.toSetup());
    sfx('whoosh', 0.5);
  }
  private autoNote: HTMLElement | null = null;

  private autoDone(): void {
    const b = bestOf(this.attempts, this.task);
    this.res = null;
    this.standAtStart();
    this.autoBase = b?.gait ?? null;
    const p = this.x!.panel;
    p.clear();
    p.title(X.autoHead, X.kicker);
    p.text([X.autoText]);
    const falls = this.attempts.filter((a) => !a.res.ok).length;
    p.card().set(`${this.attempts.length}`, X.autoTries, `${X.autoFalls} ${falls}`);
    if (b && b.res.ok) {
      p.text([X.autoFound, this.gaitName(b.gait), `${X.stride} ${Math.round(b.gait.stride * 100)} cm · ${X.speed} ${b.gait.speed}`]);
      this.gait = { ...b.gait, order: b.gait.order.slice() };
      this.orderPick = [];
      p.button(X.go, () => this.go(false), true);
    } else {
      p.text([X.autoNone]);
      p.button(X.autoMore, () => this.startAuto(true), true);
    }
    p.button(X.retry, () => this.toSetup());
    p.button(X.menu, () => this.toMenu());
  }

  // ───────── 매 프레임 ─────────

  update(rawDt: number): void {
    if (!this.x || !this.w) return;
    const dt = Math.min(0.05, rawDt) * this.userK;
    if (this.mode === 'run' || this.mode === 'auto') this.advance(dt);
    else if (this.mode === 'result' && this.fallT >= 0 && this.res) this.fallAnim(dt);
    this.drawTop();
    this.updateCamera(Math.min(0.05, rawDt));
  }

  private advance(dt: number): void {
    const r = this.res;
    if (!r) return;
    const auto = this.mode === 'auto';
    const k = auto ? Math.max(4, r.time / 1.4) : this.playK;
    if (this.fastNote && !auto) this.fastNote.innerHTML = this.playK > 1.05 ? `<p>${X.fast} ×${this.playK.toFixed(1)}</p>` : '';
    if (this.fallT < 0) {
      this.playT += dt * k;
      const fr = this.frameAt(this.playT);
      this.pose(fr, 0);
      if (!auto) this.stepSounds(fr);
      if (this.playT >= r.time) {
        if (r.ok) {
          if (auto) this.nextAttempt();
          else this.finish();
        } else {
          this.fallT = 0;
          if (!auto) sfx('close', 0.8);
        }
      }
    } else {
      this.fallAnim(dt * (auto ? 3 : 1));
      if (this.fallT >= 1) {
        if (auto) this.nextAttempt();
        else if (this.mode === 'run') this.finish();
      }
    }
    if (auto && this.autoNote) {
      const falls = this.attempts.slice(0, this.attIdx + 1).filter((a) => !a.res.ok).length;
      const best = this.attempts[this.attIdx]!.best;
      this.autoNote.innerHTML = `<p>${X.autoTries} ${this.attIdx + 1} / ${this.attempts.length} · ${X.autoFalls} ${falls} · ${X.autoBest} ${best.toFixed(1)} m</p><p>${esc(this.gaitName(this.attempts[this.attIdx]!.gait))}</p>`;
    }
    if (auto) this.drawGraph();
  }

  private nextAttempt(): void {
    this.attIdx++;
    if (this.attIdx >= this.attempts.length) {
      this.attIdx = this.attempts.length - 1;
      this.mode = 'setup';
      this.fallT = -1;
      this.drawGraph();
      this.autoDone();
      return;
    }
    this.startPlay(this.attempts[this.attIdx]!.res);
  }

  private frameAt(t: number): Frame {
    const fr = this.res!.frames;
    const i = Math.min(fr.length - 1, Math.max(0, Math.floor(t * 30)));
    const a = fr[i]!;
    const b = fr[Math.min(fr.length - 1, i + 1)]!;
    const k = THREE.MathUtils.clamp(t * 30 - i, 0, 1);
    if (a === b || b.t <= a.t) return a;
    return {
      t,
      bx: a.bx + (b.bx - a.bx) * k,
      by: a.by + (b.by - a.by) * k,
      f: a.f.map((f, j) => {
        const g = b.f[j]!;
        const jump = Math.abs(g.x - f.x) > 0.5;
        return { x: jump ? g.x : f.x + (g.x - f.x) * k, y: f.y + (g.y - f.y) * k, lift: f.lift + (g.lift - f.lift) * k, on: k < 0.5 ? f.on : g.on, sunk: g.sunk };
      }),
      cx: a.cx + (b.cx - a.cx) * k,
      cy: a.cy + (b.cy - a.cy) * k,
      out: k < 0.5 ? a.out : b.out,
      dx: a.dx + (b.dx - a.dx) * k,
      dy: a.dy + (b.dy - a.dy) * k
    };
  }

  private stepSounds(fr: Frame): void {
    fr.f.forEach((f, i) => {
      if (f.on && !this.stepSound[i]) sfx('step', 0.18);
      this.stepSound[i] = f.on;
    });
  }

  /** 프레임 → 로봇 자세(tip: 넘어지는 정도 0~1) */
  private pose(fr: Frame, tip: number): void {
    const w = this.w!;
    this.lastFrame = fr;
    const feet = this.feetV;
    fr.f.forEach((f, i) => {
      let y = f.lift * 0.09;
      if (f.sunk) y = -0.45 * Math.min(1, tip * 1.4 + 0.2);
      feet[i]!.set(f.x, y, -f.y);
    });
    // 몸: 옆으로 밀린 만큼 살짝 기울인다
    const roll = THREE.MathUtils.clamp(fr.by * 1.4, -0.3, 0.3);
    this.q.setFromEuler(new THREE.Euler(roll, 0, 0, 'YXZ'));
    const body = this.bodyV.set(fr.bx, STAND_H - 0.02, -fr.by);
    if (tip > 0 && this.res) {
      // 넘어지기: 받침 가장자리(무게중심에 가장 가까운 점)를 축으로 돈다
      const pv = this.pivot(this.res);
      const dir = new THREE.Vector3(this.res.failCom.x - pv.x, 0, -(this.res.failCom.y - pv.y));
      if (dir.lengthSq() < 1e-6) dir.set(this.res.tip.x, 0, -this.res.tip.y);
      if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
      dir.normalize();
      const axis = new THREE.Vector3(0, 1, 0).cross(dir).normalize();
      const ang = -tip * 1.25;
      const rq = new THREE.Quaternion().setFromAxisAngle(axis, -ang);
      const p0 = new THREE.Vector3(pv.x, 0, -pv.y);
      body.sub(p0).applyQuaternion(rq).add(p0);
      body.y = Math.max(0.16, body.y);
      this.q.premultiply(rq);
    }
    w.quad.pose(body, this.q, feet);
    const on = fr.f.map((f) => f.on);
    w.viz.update(feet, on, new THREE.Vector3(fr.bx, STAND_H, -fr.by), 0, LEVELS[this.level]!.pad, { x: fr.cx, z: -fr.cy });
  }

  private pivot(r: Result): P2 {
    const h = r.failHull;
    const c = r.failCom;
    if (!h.length) return { ...c };
    if (h.length === 1) return h[0]!;
    let best = h[0]!;
    let bd = Infinity;
    const n = h.length === 2 ? 1 : h.length;
    for (let i = 0; i < n; i++) {
      const q = closestOnSeg(h[i]!, h[(i + 1) % h.length]!, c);
      const d = Math.hypot(q.x - c.x, q.y - c.y);
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
    return best;
  }

  private fallAnim(dt: number): void {
    this.fallT = Math.min(1, this.fallT + dt / 0.9);
    const e = this.fallT * this.fallT;
    const last = this.res!.frames[this.res!.frames.length - 1]!;
    this.pose(last, e);
    if (this.fallT >= 1 && this.mode === 'result') this.fallT = 1;
  }

  // ───────── 카메라 ─────────

  private updateCamera(dt: number): void {
    const w = this.w!;
    const cam = this.kit.camera;
    const fr = this.lastFrame;
    const lx = fr ? fr.bx : 0;
    const local = new THREE.Vector3(lx, 0.35, 0);
    const look = w.course.localToWorld(local.clone());
    const narrow = window.innerWidth < 760;
    const menu = this.mode === 'menu';
    const dist = (menu ? 5.2 : narrow ? 4.6 : 3.6) * this.zoom;
    const yaw = (menu ? 0.9 + Math.sin(performance.now() / 6000) * 0.3 : 0.55) + this.yawOff;
    const pitch = (menu ? 0.42 : 0.3) + this.pitchOff;
    const cp = Math.cos(pitch);
    const want = new THREE.Vector3(look.x + Math.sin(yaw) * cp * dist, look.y + Math.sin(pitch) * dist, look.z + Math.cos(yaw) * cp * dist);
    if (narrow) look.y -= 0.25;
    if (!this.camInit) {
      this.camPos.copy(want);
      this.camLook.copy(look);
      this.camInit = true;
    } else {
      this.camPos.lerp(want, 1 - Math.exp(-dt * 3));
      this.camLook.lerp(look, 1 - Math.exp(-dt * 5));
    }
    cam.position.copy(this.camPos);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.camLook);
    cam.updateMatrixWorld();
    // 그림자 빛이 로봇을 따라간다
    w.sun.target.position.copy(look);
    w.sun.position.copy(look).add(new THREE.Vector3(-3, 8, 5));
  }

  // ───────── 위에서 본 계기 ─────────

  private drawTop(): void {
    const cv = this.topCv;
    const fr = this.lastFrame;
    if (!cv || !fr) return;
    const g = cv.getContext('2d')!;
    const W = cv.width;
    g.clearRect(0, 0, W, cv.height);
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillStyle = '#cfe0f2';
    g.font = `800 26px ${FONT}`;
    g.fillText(X.hudTop, 18, 14);
    const S = 300; // px per m
    const ox = W / 2;
    const oy = 200;
    // 위에서 본 모습: 앞(+x) = 위쪽, 왼쪽(+y) = 왼쪽
    const P = (x: number, y: number): [number, number] => [ox - (y - fr.by) * S, oy - (x - fr.bx) * S];
    // 몸 윤곽
    g.strokeStyle = 'rgba(200,215,235,0.5)';
    g.lineWidth = 3;
    const c0 = P(fr.bx + 0.42, fr.by + 0.15);
    const c1 = P(fr.bx - 0.42, fr.by - 0.15);
    g.strokeRect(Math.min(c0[0], c1[0]), Math.min(c0[1], c1[1]), Math.abs(c1[0] - c0[0]), Math.abs(c1[1] - c0[1]));
    // 받침
    const st = fr.f.filter((f) => f.on).map((f) => ({ x: f.x, y: f.y }));
    const hl = this.w!.viz.lastHull;
    void st;
    const inside = fr.out <= 0;
    const col = inside ? '#3cdc8a' : '#ff5040';
    if (hl.length >= 2) {
      g.beginPath();
      hl.forEach((p, i) => {
        // viz 는 길 좌표(z = −y)로 계산했다
        const [X2, Y2] = P(p.x, -p.y);
        if (i) g.lineTo(X2, Y2);
        else g.moveTo(X2, Y2);
      });
      if (hl.length >= 3) g.closePath();
      g.fillStyle = col + '44';
      if (hl.length >= 3) g.fill();
      g.strokeStyle = col;
      g.lineWidth = 6;
      g.stroke();
    }
    // 발
    fr.f.forEach((f, i) => {
      const [X2, Y2] = P(f.x, f.y);
      g.beginPath();
      g.arc(X2, Y2, 14, 0, Math.PI * 2);
      if (f.on) {
        g.fillStyle = LEG_COL[i]!;
        g.fill();
      } else {
        g.strokeStyle = LEG_COL[i]!;
        g.lineWidth = 4;
        g.stroke();
      }
    });
    // 무게중심
    const [cx, cy] = P(fr.cx, fr.cy);
    g.fillStyle = '#ff3030';
    g.beginPath();
    g.arc(cx, cy, 11, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = 3;
    g.stroke();
    // 아래 글: 받침 안/밖, 기울기·간 거리 막대
    g.font = `800 24px ${FONT}`;
    g.fillStyle = col;
    g.fillText(`${X.hudCom}: ${inside ? X.hudIn : X.hudOut}`, 18, 300);
    const lean = Math.min(1, Math.hypot(fr.dx, fr.dy) / LEVELS[this.level]!.fall);
    const dist = Math.max(0, Math.min(1, fr.bx / this.task.length));
    const bar = (y: number, label: string, k: number, c: string): void => {
      g.fillStyle = '#9fb0c6';
      g.font = `700 20px ${FONT}`;
      g.fillText(label, 18, y);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(120, y + 4, W - 140, 14);
      g.fillStyle = c;
      g.fillRect(120, y + 4, (W - 140) * k, 14);
    };
    bar(336, X.hudLean, lean, lean > 0.7 ? '#ff5040' : '#ffb020');
    bar(366, X.dist, dist, '#5fb4ff');
  }

  // ───────── 그래프 ─────────

  private showGraph(on: boolean): void {
    if (this.graphCv) this.graphCv.style.display = on ? 'block' : 'none';
  }

  private drawGraph(): void {
    const cv = this.graphCv;
    if (!cv) return;
    const g = cv.getContext('2d')!;
    const W = cv.width;
    const H = cv.height;
    g.clearRect(0, 0, W, H);
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillStyle = '#cfe0f2';
    g.font = `800 26px ${FONT}`;
    g.fillText(`${X.autoHead} — ${X.graphY}`, 20, 14);
    const x0 = 60;
    const y0 = H - 46;
    const gw = W - 90;
    const gh = H - 110;
    g.strokeStyle = 'rgba(200,215,235,0.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x0, y0 - gh);
    g.lineTo(x0, y0);
    g.lineTo(x0 + gw, y0);
    g.stroke();
    g.fillStyle = '#9fb0c6';
    g.font = `700 18px ${FONT}`;
    g.fillText(`${this.task.length} m`, 6, y0 - gh - 8);
    g.fillText('0', 36, y0 - 10);
    g.textAlign = 'right';
    g.fillText(X.graphX, x0 + gw, y0 + 12);
    const n = Math.max(this.attempts.length, 10);
    const bw = gw / n;
    const shown = this.mode === 'auto' ? this.attIdx + 1 : this.attempts.length;
    for (let i = 0; i < shown && i < this.attempts.length; i++) {
      const a = this.attempts[i]!;
      const k = a.res.dist / this.task.length;
      const live = i === this.attIdx && this.mode === 'auto' && this.res ? Math.min(k, (this.lastFrame?.bx ?? 0) / this.task.length) : k;
      g.fillStyle = a.res.ok ? '#3cdc8a' : '#5f86b0';
      g.fillRect(x0 + i * bw + 2, y0 - gh * live, Math.max(2, bw - 4), gh * live);
      if (!a.res.ok && (i < this.attIdx || this.mode !== 'auto' || this.fallT >= 0)) {
        g.strokeStyle = '#ff5040';
        g.lineWidth = 3;
        const cx = x0 + i * bw + bw / 2;
        const cy = y0 - gh * k - 12;
        g.beginPath();
        g.moveTo(cx - 6, cy - 6);
        g.lineTo(cx + 6, cy + 6);
        g.moveTo(cx + 6, cy - 6);
        g.lineTo(cx - 6, cy + 6);
        g.stroke();
      }
    }
    // 가장 멀리 간 거리 선
    g.strokeStyle = '#ffb020';
    g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i < shown && i < this.attempts.length; i++) {
      const y = y0 - gh * (this.attempts[i]!.best / this.task.length);
      const xx = x0 + i * bw + bw / 2;
      if (i) g.lineTo(xx, y);
      else g.moveTo(xx, y);
    }
    g.stroke();
    g.textAlign = 'left';
    g.font = `700 18px ${FONT}`;
    g.fillStyle = '#ff5040';
    g.fillText(`✕ ${X.autoFalls}`, x0 + 10, H - 24);
    g.fillStyle = '#3cdc8a';
    g.fillText(`■ ${X.clear}`, x0 + 110, H - 24);
    g.fillStyle = '#ffb020';
    g.fillText(`— ${X.autoBest}`, x0 + 200, H - 24);
  }

  // ───────── 결과 카드 ─────────

  private hideCard(): void {
    if (this.cardEl) this.cardEl.style.display = 'none';
    if (this.noteEl) this.noteEl.style.display = '';
  }

  private showResultCard(r: Result, falls: number): void {
    const el = this.cardEl;
    if (!el) return;
    el.style.display = 'block';
    el.style.pointerEvents = 'auto';
    if (this.noteEl) this.noteEl.style.display = 'none';
    if (r.ok) {
      el.innerHTML = `<div style="font-size:24px;font-weight:900;color:#7dffb0">${esc(X.okTitle)}</div>
        <div style="margin:8px 0 6px;font-size:15px;color:#cfe0f2">${esc(X.okNote)}</div>
        <div style="display:flex;gap:16px;margin-top:8px;font-size:14px">
          <div><div style="color:#9fb0c6">${esc(X.card.time)}</div><b style="font-size:22px">${r.time.toFixed(1)}초</b></div>
          <div><div style="color:#9fb0c6">${esc(X.card.speed)}</div><b style="font-size:22px">${r.v.toFixed(2)} m/s</b></div>
          <div><div style="color:#9fb0c6">${esc(X.card.tries)}</div><b style="font-size:22px">${falls}</b></div>
        </div>`;
      return;
    }
    const why = r.why ?? 'side';
    let tip: string = X.tips[why];
    if ((why === 'side' || why === 'front' || why === 'back') && this.gait.mode === 'two' && this.gait.pair === 'diag' && !this.demo) tip = X.tips.trot;
    el.innerHTML = `<div style="font-size:24px;font-weight:900;color:#ff8a70">${esc(X.fellTitle)}</div>
      <div style="margin-top:6px;font-size:13px;color:#9fb0c6">${esc(X.whyHead)}</div>
      <div style="font-size:17px;font-weight:800;margin:2px 0 8px">${esc(X.reasons[why])}</div>
      <canvas width="560" height="300" style="width:100%;border-radius:10px;background:#0b1016"></canvas>
      <div style="font-size:12px;color:#9fb0c6;margin-top:4px">${esc(X.picNote)}</div>
      <div style="font-size:14px;margin-top:8px;color:#e6eefa">${esc(tip)}</div>`;
    const cv = el.querySelector('canvas')!;
    this.drawFailPic(cv, r);
  }

  /** 넘어진 순간을 위에서 본 그림: 받침(초록)·무게중심(빨강)·든 발·기울어진 방향 */
  private drawFailPic(cv: HTMLCanvasElement, r: Result): void {
    const g = cv.getContext('2d')!;
    const W = cv.width;
    const H = cv.height;
    const last = r.frames[r.frames.length - 1]!;
    const S = 330;
    // 그림 가운데 = 몸 가운데와 받침 사이, 앞(+x) = 오른쪽, 왼쪽(+y) = 위
    const pv0 = this.pivot(r);
    const mx = (last.bx + pv0.x) / 2;
    const my = (last.by + pv0.y) / 2;
    const P = (x: number, y: number): [number, number] => [W / 2 + (x - mx) * S, H / 2 - (y - my) * S];
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    // 몸
    g.strokeStyle = 'rgba(200,215,235,0.45)';
    g.lineWidth = 3;
    const a = P(last.bx - 0.42, last.by + 0.15);
    const b = P(last.bx + 0.42, last.by - 0.15);
    g.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    g.fillStyle = 'rgba(200,215,235,0.6)';
    g.font = `800 18px ${FONT}`;
    g.fillText('→', b[0] + 18, (a[1] + b[1]) / 2);
    // 받침
    const h = r.failHull;
    if (h.length >= 2) {
      g.beginPath();
      h.forEach((p, i) => {
        const [x, y] = P(p.x, p.y);
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      });
      if (h.length >= 3) {
        g.closePath();
        g.fillStyle = 'rgba(60,220,138,0.25)';
        g.fill();
      }
      g.strokeStyle = '#3cdc8a';
      g.lineWidth = 6;
      g.stroke();
    }
    // 발
    last.f.forEach((f, i) => {
      const [x, y] = P(f.x, f.y);
      g.beginPath();
      g.arc(x, y, 13, 0, Math.PI * 2);
      if (f.on) {
        g.fillStyle = LEG_COL[i]!;
        g.fill();
      } else {
        g.setLineDash([5, 4]);
        g.strokeStyle = LEG_COL[i]!;
        g.lineWidth = 4;
        g.stroke();
        g.setLineDash([]);
      }
      g.fillStyle = '#e6eefa';
      g.font = `700 15px ${FONT}`;
      g.fillText(X.legs[i]!, x, y + (f.y > last.by ? -26 : 26));
    });
    // 무게중심과 넘어지는 방향
    const [cx, cy] = P(r.failCom.x, r.failCom.y);
    const pv = this.pivot(r);
    const [px, py] = P(pv.x, pv.y);
    g.strokeStyle = '#ff5040';
    g.lineWidth = 3;
    g.setLineDash([6, 5]);
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(cx, cy);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#ff3030';
    g.beginPath();
    g.arc(cx, cy, 11, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = '#ffb0a0';
    g.font = `800 17px ${FONT}`;
    g.fillText(X.hudCom, cx, cy - 24);
    g.fillStyle = '#9fe0b8';
    g.fillText(X.hudSupport, W - 60, 22);
  }

  // ───────── 검증 훅 ─────────

  private installHook(): void {
    window.__walk = {
      state: () => ({
        mode: this.mode,
        task: this.task.id,
        level: this.level,
        gait: this.gait,
        demo: this.demo,
        playT: +this.playT.toFixed(2),
        fallT: +this.fallT.toFixed(2),
        res: this.res ? { ok: this.res.ok, why: this.res.why, dist: +this.res.dist.toFixed(2), time: +this.res.time.toFixed(2) } : null,
        attempts: this.attempts.length,
        attIdx: this.attIdx,
        found: this.attempts.some((a) => a.res.ok),
        calls: this.kit.renderer.info.render.calls
      }),
      task: (i, level) => {
        this.level = level;
        this.setTask(i, level);
        this.toSetup();
      },
      set: (gp) => {
        this.gait = { ...this.gait, ...gp, order: (gp.order ?? this.gait.order).slice() };
        this.orderPick = [];
        if (this.mode === 'setup') this.setupPanel();
      },
      go: () => this.go(false),
      demo: () => this.go(true),
      auto: () => this.startAuto(false),
      speed: (k) => (this.userK = k),
      menu: () => this.toMenu(),
      cam: (yaw, pitch, zoom) => {
        this.yawOff = yaw;
        this.pitchOff = pitch;
        this.zoom = zoom;
      }
    };
  }
}

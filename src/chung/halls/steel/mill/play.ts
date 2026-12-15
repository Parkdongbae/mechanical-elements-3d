// ★ 「쇳물에서 자동차 문짝까지」 전용 장면 체험(어두운 제철소, 쇳물 빛이 조명).
// 0 고로 쇳물 넣기(자동) → 1 제강(산소 불기·멈추기·붓기) → 2 연속 주조(뽑는 빠르기 맞추기) → 3 압연(가열 온도·롤 간격 네 개)
// → 4 감기·자르기(코일 식히기 → 펴서 자르기 → 프레스로 누르기 → 문짝). 쉬움/보통, 시범 보기, 실패 까닭, 결과 카드.
// 계산은 sim.ts(모두 단순하게 만든 모형 값), 장면은 world.ts, 계기는 hud.ts, 글은 data.ts.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { Drone, sfx } from '../../../../musk/kit/audio';
import { css } from '../../../../musk/kit/text';
import { MILL_TEXT, type MillFail } from './data';
import { BOF, CAST, ROLL, carbonRate, supplyAt, schedule, demoGaps, type Level, type PassResult } from './sim';
import { buildWorld, setStream, setGlow, BOF_X, CAST_X, PRESS_X, TRUNNION_Y, MILL_SPEC, type PlayWorld } from './world';
import { MillHud } from './hud';
import { STRIP_W } from './line';
import { clamp, smooth } from './common';

const T = MILL_TEXT.play;
const REC_KEY = 'chung-mill-v1';
/** 압연: 슬래브가 1번 스탠드에 들어가는 빠르기(m/s, 모형) */
const V0 = 1.1;
/** 압연에 들어가는 슬래브 길이(m, 모형) */
const SLAB_L = 4;

type Mode = 'menu' | 'charge' | 'bof' | 'pour' | 'cast' | 'cut' | 'roll-setup' | 'rolling' | 'finish' | 'fail' | 'result';
type FinishSub = 'cool' | 'uncoilReady' | 'uncoil' | 'pressReady' | 'press' | 'done';

interface Rec {
  tries: number;
  wins: number;
  best?: number;
}

declare global {
  interface Window {
    /** 압연 체험 검증 훅(체험이 열려 있을 때만) */
    __mill?: {
      state(): unknown;
      start(level: number, demo: boolean): void;
      menu(): void;
      speed(k: number): void;
      jump(stage: number): void;
      castSpeed(v: number): void;
      setPlan(heat: number, gaps: number[]): void;
      act(): void;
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
function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

export class MillPlay implements Experience {
  private x: ExperienceCtx | null = null;
  private w: PlayWorld | null = null;
  private hud: MillHud | null = null;
  private mode: Mode = 'menu';
  private stage = 0;
  private level: Level = 0;
  private demo = false;
  private timeMul = 1;
  private modeT = 0;
  private after: { at: number; fn: () => void } | null = null;
  private failReason: MillFail | null = null;
  private failStand = -1;
  private stats = { t0: 0, fails: 0, carbonErr: 0, levelDev: 0, thickErr: 0, thick: 0 };

  // 1. 제강
  private carbon = 100;
  private blowing = false;
  private flameK = 0;
  private lanceY = 13.5;
  private ladleK = 0;
  // 2. 주조
  private castV = 1.2;
  private castLevel = 0.5;
  private ls = 16.8;
  private prog = 0;
  private castT = 0;
  private shift = 0;
  private slabX = 0;
  private speedSlider: { set(v: number): void } | null = null;
  // 3. 압연
  private heatIdx = 2;
  private gaps = [150, 110, 80, 60];
  private plan: PassResult[] = [];
  private sel = 0;
  private head = 0;
  private tail = 0;
  private passed = 0;
  private crackFrom = Infinity;
  private crackT = -1;
  private coilR = 0.42;
  private rollDone = false;
  private gapSliders: { set(v: number): void }[] = [];
  private heatSeg: { set(i: number): void } | null = null;
  private planNote: HTMLElement | null = null;
  // 4. 마무리
  private sub: FinishSub = 'cool';
  private subT = 0;
  private coolK = 0.32;
  private actBtn: HTMLButtonElement | null = null;

  // 카메라
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camInit = false;
  private yawOff = 0;
  private pitchOff = 0;
  private zoom = 1;
  private drag: { id: number; x: number; y: number } | null = null;
  /** 다 찍은 문짝을 프레스 앞 바닥에 세울 때의 높이(한 번 재 둔다) */
  private doorFloorY: number | null = null;
  private shake = 0;

  private roar = new Drone('sawtooth', 0.9);
  private hum = new Drone('triangle', 0.4);
  private pmrem: THREE.PMREMGenerator | null = null;
  private envMap: THREE.Texture | null = null;
  private gaugeT = 0;
  private saved: {
    bg: THREE.Scene['background'];
    fog: THREE.Scene['fog'];
    env: THREE.Texture | null;
    envI: number;
    exposure: number;
    near: number;
    far: number;
    shadow: boolean;
    floors: number[];
  } | null = null;

  constructor(private kit: HallKit) {}

  // ───────── 들어가기·나가기 ─────────

  enter(x: ExperienceCtx): void {
    this.x = x;
    if (!this.w) this.w = buildWorld(this.kit.quality === 'low');
    const w = this.w;
    x.isolate(w.group);
    w.group.visible = true;
    const k = this.kit;
    const scene = k.scene;
    const rnd = k.renderer;
    const cam = k.camera;
    this.saved = {
      bg: scene.background,
      fog: scene.fog,
      env: scene.environment,
      envI: scene.environmentIntensity,
      exposure: rnd.toneMappingExposure,
      near: cam.near,
      far: cam.far,
      shadow: rnd.shadowMap.enabled,
      floors: k.floors.map((f) => f.strength)
    };
    for (const f of k.floors) f.strength = 0;
    scene.background = new THREE.Color(w.bg);
    scene.fog = new THREE.Fog(w.bg, 45, 150);
    if (!this.envMap) {
      this.pmrem = new THREE.PMREMGenerator(rnd);
      this.envMap = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    }
    scene.environment = this.envMap;
    scene.environmentIntensity = 0.22;
    rnd.toneMappingExposure = 1.0;
    rnd.shadowMap.enabled = false;
    cam.near = 0.1;
    cam.far = 600;
    cam.updateProjectionMatrix();
    this.hud = new MillHud(x.layer, css(0xff6a2a));
    window.addEventListener('keydown', this.onKey, true);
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
      k.renderer.toneMappingExposure = sv.exposure;
      k.renderer.shadowMap.enabled = sv.shadow;
      k.camera.near = sv.near;
      k.camera.far = sv.far;
      k.camera.updateProjectionMatrix();
      k.floors.forEach((f, i) => (f.strength = sv.floors[i] ?? f.strength));
    }
    this.saved = null;
    window.removeEventListener('keydown', this.onKey, true);
    const cv = k.renderer.domElement;
    cv.removeEventListener('pointerdown', this.onPD);
    window.removeEventListener('pointermove', this.onPM);
    window.removeEventListener('pointerup', this.onPU);
    cv.removeEventListener('wheel', this.onWheel);
    this.roar.stop();
    this.hum.stop();
    this.hud?.dispose();
    this.hud = null;
    this.x?.panel.el.classList.remove('ml-compact');
    if (window.__mill) delete window.__mill;
    this.timeMul = 1;
    if (this.w) this.w.group.visible = false;
    this.x = null;
  }

  /** 관을 나갈 때(장면은 kit.root 아래라 키트가 버린다 — 환경 지도만) */
  dispose(): void {
    this.envMap?.dispose();
    this.envMap = null;
    this.pmrem?.dispose();
    this.pmrem = null;
    this.roar.stop();
    this.hum.stop();
  }

  // ───────── 입력 ─────────

  private onKey = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (this.demo || this.mode === 'menu' || this.mode === 'result') return;
    let used = true;
    const c = e.code;
    if (c === 'Space') this.act();
    else if (c === 'Enter' || c === 'NumpadEnter') {
      if (this.mode === 'bof') this.pour();
      else if (this.mode === 'roll-setup') this.goRoll();
      else this.act();
    } else if (c === 'ArrowLeft' || c === 'ArrowRight') {
      const d = c === 'ArrowLeft' ? -1 : 1;
      if (this.mode === 'cast') {
        this.setCastV(this.castV + d * 0.1);
      } else if (this.mode === 'roll-setup') {
        const g = this.gaps[this.sel]! + d * (e.shiftKey ? 5 : 1);
        this.setGap(this.sel, g);
      } else used = false;
    } else if (/^Digit[1-4]$/.test(c) && this.mode === 'roll-setup') {
      this.sel = Number(c.slice(5)) - 1;
      this.refreshPlan();
    } else used = false;
    if (used) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
  private onPD = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  private onPM = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    const h = Math.max(320, window.innerHeight);
    this.yawOff = clamp(this.yawOff - ((e.clientX - d.x) / h) * 2.4, -1.3, 1.3);
    this.pitchOff = clamp(this.pitchOff + ((e.clientY - d.y) / h) * 1.6, -0.2, 0.8);
    d.x = e.clientX;
    d.y = e.clientY;
  };
  private onPU = (e: PointerEvent): void => {
    if (this.drag?.id === e.pointerId) this.drag = null;
  };
  private onWheel = (e: WheelEvent): void => {
    this.zoom = clamp(this.zoom * (1 + Math.sign(e.deltaY) * 0.1), 0.5, 2.0);
  };

  /** Space: 단계마다 주된 동작 */
  private act(): void {
    if (this.mode === 'bof') this.toggleBlow();
    else if (this.mode === 'roll-setup') this.goRoll();
    else if (this.mode === 'finish') this.finishAct();
  }

  // ───────── 흐름 ─────────

  private setMode(m: Mode): void {
    this.mode = m;
    this.modeT = 0;
    this.after = null;
  }
  private later(sec: number, fn: () => void): void {
    this.after = { at: this.modeT + sec, fn };
  }

  private toMenu(): void {
    this.setMode('menu');
    this.demo = false;
    this.timeMul = 1;
    this.resetAll();
    this.hud?.show(false);
    this.hud?.message('');
    this.roar.stop();
    this.hum.stop();
    this.menuPanel();
  }

  private resetAll(): void {
    this.resetBof();
    this.resetCast();
    this.resetRoll();
    this.resetFinish();
  }

  private start(demo: boolean): void {
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.demo = demo;
    this.resetAll();
    this.stats = { t0: performance.now(), fails: 0, carbonErr: 0, levelDev: 0, thickErr: 0, thick: 0 };
    this.record(false);
    this.hud?.show(true);
    this.hud?.setAuto(demo);
    this.hud?.message('');
    this.camInit = false;
    this.yawOff = this.pitchOff = 0;
    this.zoom = 1;
    sfx('whoosh');
    this.beginCharge();
  }

  /** 단계로 바로(검증·「이 단계 다시」) */
  private jump(stage: number): void {
    this.hud?.message('');
    if (stage <= 0) {
      this.resetBof();
      this.beginBof();
    } else if (stage === 1) {
      this.resetCast();
      this.beginCast();
    } else if (stage === 2) {
      this.resetRoll(this.stage === 2);
      this.beginRollSetup();
    } else {
      this.resetFinish();
      this.beginFinish();
    }
  }

  private fail(reason: MillFail, stand = -1): void {
    this.failReason = reason;
    this.failStand = stand;
    this.stats.fails++;
    this.blowing = false;
    this.setMode('fail');
    sfx('wrong');
    this.shake = 0.5;
    this.hud?.flash(0.5, 0.5, '#ff5a2a');
    const [t1] = T.fail.reasons[reason];
    this.hud?.message(T.fail.title, t1, false);
    this.hud?.setCue('', '');
    this.failPanel();
    if (this.demo) this.later(2.5, () => this.jump(this.stage));
  }

  private success(big: string, small: string, next: () => void): void {
    sfx('ok');
    this.hud?.message(big, small, true);
    this.later(this.demo ? 1.6 : 2.2, () => {
      this.hud?.message('');
      this.hud?.flash(0.8, 0.7, '#0b0806');
      this.camInit = false;
      next();
    });
  }

  // ── 0·1 제강 ──
  private resetBof(): void {
    this.carbon = BOF.start;
    this.blowing = false;
    this.flameK = 0;
    this.lanceY = 13.5;
    this.ladleK = 0;
    const b = this.w?.bof;
    if (!b) return;
    b.pivot.rotation.z = 0;
    b.bath.visible = false;
    b.ladleFill.visible = false;
    b.stream.visible = false;
    b.charge.rotation.z = 0;
    b.charge.visible = true;
  }
  private beginCharge(): void {
    this.stage = 0;
    this.hud?.setStage(0);
    this.setMode('charge');
    this.hud?.setStep(T.charge.title);
    this.hud?.setCue('', '');
    this.hud?.setLeft(false);
    const p = this.x?.panel;
    if (p) {
      p.el.classList.remove('ml-compact');
      p.clear();
      const card = p.card();
      card.set('0', T.charge.title, '');
      p.text([T.charge.text]);
      p.button(T.skip, () => this.beginBof());
      p.text([T.simple], 'mk-exp-small');
    }
  }
  private beginBof(): void {
    this.stage = 0;
    this.hud?.setStage(0);
    this.setMode('bof');
    const b = this.w!.bof;
    b.pivot.rotation.z = 0;
    b.bath.visible = true;
    b.stream.visible = false;
    b.charge.visible = false;
    this.hud?.setStep(T.step(1, T.stepNames[0]));
    this.hud?.setLeft(true);
    this.bofPanel();
  }
  private toggleBlow(): void {
    if (this.mode !== 'bof') return;
    this.blowing = !this.blowing;
    sfx('blip');
    this.bofPanel();
  }
  private pour(): void {
    if (this.mode !== 'bof') return;
    this.blowing = false;
    const band = BOF.band[this.level]!;
    if (this.carbon > band[1]) {
      this.fail('highCarbon');
      return;
    }
    this.stats.carbonErr = Math.abs(this.carbon - (band[0] + band[1]) / 2);
    this.setMode('pour');
    sfx('whoosh');
    this.hud?.setCue(T.bof.cues.inBand, 'good');
    const p = this.x?.panel;
    if (p) {
      p.clear();
      p.text([T.bof.fact], 'mk-exp-note');
    }
  }
  private bofPanel(): void {
    const p = this.x?.panel;
    if (!p) return;
    p.el.classList.toggle('ml-compact', window.innerWidth < 760);
    p.clear();
    const card = p.card();
    card.set('1', T.bof.title, '');
    p.text(T.bof.text);
    p.text([T.bof.goal], 'mk-exp-note');
    if (!this.demo) {
      const row = document.createElement('div');
      row.className = 'mk-exp-row';
      p.body.appendChild(row);
      row.append(p.button(this.blowing ? T.bof.stop : T.bof.blow, () => this.toggleBlow(), true), p.button(T.bof.pour, () => this.pour()));
      p.text([T.bof.keys], 'mk-exp-small');
    } else p.text([T.demoNote], 'mk-exp-note');
    this.rowCommon(p);
  }
  private rowCommon(p: ExperienceCtx['panel']): void {
    const row = document.createElement('div');
    row.className = 'mk-exp-row';
    p.body.appendChild(row);
    if (!this.demo) row.append(p.button(T.retry, () => this.jump(this.stage)));
    row.append(p.button(T.again, () => this.start(this.demo)), p.button(T.menu, () => this.toMenu()));
  }

  // ── 2 연속 주조 ──
  private resetCast(): void {
    this.castV = CAST.supply;
    this.castLevel = 0.5;
    this.ls = CAST.kSolid * CAST.supply;
    this.prog = 0;
    this.castT = 0;
    this.slabX = 0;
    this.stats.levelDev = 0;
    const c = this.w?.cast;
    if (!c) return;
    c.slab.visible = false;
    c.torchSparks.emitting = false;
    c.leak.emitting = false;
    c.spill.emitting = false;
    (c.torch.userData.glow as THREE.Sprite).material.opacity = 0;
    c.strandMat.uniforms.uFlash!.value = 0;
  }
  private beginCast(): void {
    this.stage = 1;
    this.hud?.setStage(1);
    this.setMode('cast');
    this.hud?.setStep(T.step(2, T.stepNames[1]));
    this.hud?.setLeft(true);
    this.castPanel();
  }
  private setCastV(v: number): void {
    this.castV = clamp(Math.round(v * 100) / 100, CAST.vMin, CAST.vMax);
    this.speedSlider?.set(this.castV);
  }
  private castPanel(): void {
    const p = this.x?.panel;
    if (!p) return;
    p.el.classList.toggle('ml-compact', window.innerWidth < 760);
    p.clear();
    const card = p.card();
    card.set('2', T.cast.title, '');
    p.text(T.cast.text);
    p.text([T.cast.goal], 'mk-exp-note');
    if (!this.demo) {
      this.speedSlider = p.slider({
        label: T.cast.speed,
        min: CAST.vMin,
        max: CAST.vMax,
        step: 0.05,
        value: this.castV,
        format: (v) => v.toFixed(2),
        ends: [T.cast.slow, T.cast.fast],
        onInput: (v) => (this.castV = v)
      });
      p.text([T.cast.keys], 'mk-exp-small');
    } else {
      this.speedSlider = null;
      p.text([T.demoNote], 'mk-exp-note');
    }
    p.text([T.cast.why], 'mk-exp-small');
    this.rowCommon(p);
  }

  // ── 3 압연 ──
  private resetRoll(keepPlan = false): void {
    if (!keepPlan) {
      this.heatIdx = 2;
      this.gaps = this.level === 0 ? [150, 110, 80, 60] : [160, 120, 90, 60];
    }
    this.rollDone = false;
    this.sel = 0;
    this.head = MILL_SPEC.furnace.x1 + 0.4;
    this.tail = this.head - SLAB_L;
    this.passed = 0;
    this.crackFrom = Infinity;
    this.crackT = -1;
    this.coilR = 0.42;
    this.plan = schedule(this.heatIdx, this.gaps);
    if (this.w) {
      this.w.line.setCoil(0.42, 0.3);
      this.w.line.coil.visible = this.w.line.coilCap.visible = false;
      this.applyGaps();
    }
  }
  private beginRollSetup(): void {
    this.stage = 2;
    this.hud?.setStage(2);
    this.setMode('roll-setup');
    this.hud?.setStep(T.step(3, T.stepNames[2]));
    this.hud?.setCue(T.roll.cues.set, '');
    this.hud?.setLeft(true);
    this.head = MILL_SPEC.furnace.x1 + 0.4;
    this.tail = this.head - SLAB_L;
    this.passed = 0;
    this.crackFrom = Infinity;
    this.rollPanel();
    if (this.demo) {
      this.later(1.5, () => {
        this.setPlan(2, demoGaps(2));
        this.later(1.8, () => this.goRoll());
      });
    }
  }
  private setGap(i: number, g: number): void {
    this.gaps[i] = clamp(Math.round(g), 10, 200);
    this.gapSliders[i]?.set(this.gaps[i]!);
    this.refreshPlan();
  }
  private setPlan(heat: number, gaps: number[]): void {
    this.heatIdx = clamp(heat, 0, 4);
    this.heatSeg?.set(this.heatIdx);
    gaps.forEach((g, i) => {
      this.gaps[i] = clamp(Math.round(g), 10, 200);
      this.gapSliders[i]?.set(this.gaps[i]!);
    });
    this.refreshPlan();
  }
  private refreshPlan(): void {
    this.plan = schedule(this.heatIdx, this.gaps);
    this.applyGaps();
    if (this.planNote) {
      const last = this.plan[3]!;
      const vol = T.roll.volume(ROLL.h0, SLAB_L.toFixed(1), Math.round(last.hOut), ((SLAB_L * ROLL.h0) / last.hOut).toFixed(1));
      this.planNote.innerHTML = `<p>${esc(vol)}</p><p>${esc(T.roll.volumeNote)}</p>`;
    }
  }
  private applyGaps(): void {
    const w = this.w;
    if (!w) return;
    w.line.gaps = this.plan.map((p) => p.hOut / 1000);
    w.line.layout();
  }
  private rollPanel(): void {
    const p = this.x?.panel;
    if (!p) return;
    p.el.classList.toggle('ml-compact', window.innerWidth < 760);
    p.clear();
    const card = p.card();
    card.set('3', T.roll.title, T.roll.goal(ROLL.target));
    p.text(T.roll.text, 'mk-exp-small');
    this.gapSliders = [];
    this.heatSeg = null;
    if (!this.demo && this.mode === 'roll-setup') {
      p.text([T.roll.heat], 'mk-exp-note');
      this.heatSeg = p.choices([...T.roll.heatLevels], (i) => {
        this.heatIdx = i;
        sfx('blip', 0.5);
        this.refreshPlan();
      }, this.heatIdx);
      p.text([T.roll.heatNote], 'mk-exp-small');
      for (let i = 0; i < 4; i++) {
        const s = p.slider({
          label: T.roll.gap(i + 1),
          min: 10,
          max: 200,
          step: 1,
          value: this.gaps[i]!,
          format: (v) => `${v} ${T.roll.mm}`,
          onInput: (v) => {
            this.sel = i;
            this.gaps[i] = v;
            this.refreshPlan();
          }
        });
        this.gapSliders.push(s);
      }
      p.button(T.roll.go, () => this.goRoll(), true);
      p.text([T.roll.keys], 'mk-exp-small');
    } else if (this.demo) p.text([T.demoNote], 'mk-exp-note');
    this.planNote = p.text([''], 'mk-exp-note');
    p.text([T.roll.speedNote, T.roll.stretch], 'mk-exp-small');
    this.rowCommon(p);
    this.refreshPlan();
  }
  private goRoll(): void {
    if (this.mode !== 'roll-setup') return;
    this.plan = schedule(this.heatIdx, this.gaps);
    this.applyGaps();
    this.setMode('rolling');
    this.hud?.setCue(T.roll.cues.rolling, '');
    sfx('whoosh');
    this.camInit = false;
    this.rollPanel();
  }

  // ── 4 감기·자르기 → 문짝 ──
  private resetFinish(): void {
    this.sub = 'cool';
    this.subT = 0;
    this.coolK = 0.32;
    const pr = this.w?.press;
    if (!pr) return;
    pr.sheet.scale.x = 0.01;
    pr.blank.visible = false;
    pr.blank.material = pr.rawMat;
    pr.blank.rotation.set(0, 0, 0);
    pr.blank.position.set(PRESS_X, pr.dieY + 0.02, 0);
    this.morph(0);
    pr.slide.position.y = 4.6;
    pr.blade.position.y = 2.4;
    pr.coil.scale.set(0.66, 0.66, 1);
    pr.coilCaps.scale.set(0.66, 0.66, 1);
  }
  private beginFinish(): void {
    this.stage = 3;
    this.hud?.setStage(3);
    this.setMode('finish');
    this.sub = 'cool';
    this.subT = 0;
    this.coolK = 0.32;
    const w = this.w!;
    w.line.coil.visible = w.line.coilCap.visible = true;
    if (this.coilR < 0.5) {
      this.coilR = Math.sqrt(0.42 * 0.42 + ((ROLL.target / 1000) * ((SLAB_L * ROLL.h0) / ROLL.target)) / Math.PI);
    }
    this.hud?.setStep(T.step(4, T.stepNames[3]));
    this.hud?.setCue(T.finish.cues.cooling, '');
    this.hud?.setLeft(false);
    this.finishPanel();
  }
  private finishPanel(): void {
    const p = this.x?.panel;
    if (!p) return;
    p.el.classList.remove('ml-compact');
    p.clear();
    const card = p.card();
    card.set('4', T.finish.title, '');
    p.text(T.finish.text);
    this.actBtn = null;
    if (!this.demo) {
      const label = this.sub === 'cool' || this.sub === 'uncoilReady' || this.sub === 'uncoil' ? T.finish.uncoil : T.finish.press;
      this.actBtn = p.button(label, () => this.finishAct(), true);
      this.actBtn.disabled = !(this.sub === 'uncoilReady' || this.sub === 'pressReady');
      p.text([T.finish.keys], 'mk-exp-small');
    } else p.text([T.demoNote], 'mk-exp-note');
    p.text([T.finish.pressNote, T.more], 'mk-exp-small');
    this.rowCommon(p);
  }
  private finishAct(): void {
    if (this.mode !== 'finish') return;
    if (this.sub === 'uncoilReady') {
      this.sub = 'uncoil';
      this.subT = 0;
      this.camInit = false;
      sfx('whoosh');
      this.finishPanel();
    } else if (this.sub === 'pressReady') {
      this.sub = 'press';
      this.subT = 0;
      sfx('blip');
      this.finishPanel();
    }
  }
  private morph(k: number): void {
    const pr = this.w?.press;
    if (!pr) return;
    const pos = pr.blankGeo.getAttribute('position') as THREE.BufferAttribute;
    const a = pos.array as Float32Array;
    for (let i = 0; i < a.length; i++) a[i] = pr.flat[i]! + (pr.formed[i]! - pr.flat[i]!) * k;
    pos.needsUpdate = true;
    pr.blankGeo.computeVertexNormals();
  }

  // ───────── 조작 칸 ─────────

  private menuPanel(): void {
    const p = this.x?.panel;
    if (!p) return;
    p.el.classList.remove('ml-compact');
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
    p.text([T.simple, T.more], 'mk-exp-small');
  }

  private recordHtml(): string {
    const R = T.result;
    const r = loadRecs()[String(this.level)];
    const lv = T.levels[this.level];
    if (!r) return `<p>${esc(R.best)} · ${esc(lv)}: ${esc(R.none)}</p>`;
    const best = r.best !== undefined ? `${r.best.toFixed(1)} mm` : R.none;
    return `<p>${esc(R.best)} · ${esc(lv)} · ${esc(R.thick)}: ${esc(best)}</p><p>${esc(R.tries(r.tries, r.wins))}</p>`;
  }

  private failPanel(): void {
    const p = this.x?.panel;
    if (!p || !this.failReason) return;
    p.el.classList.remove('ml-compact');
    p.clear();
    const F = T.fail;
    const [t1, t2] = F.reasons[this.failReason];
    const card = p.card();
    const where = this.failStand >= 0 ? ` (${F.at(this.failStand + 1)})` : '';
    card.set(F.title, `${F.why}: ${t1}${where}`, t2);
    if (!this.demo) p.button(T.retry, () => this.jump(this.stage), true);
    p.button(T.again, () => this.start(this.demo));
    p.button(T.menu, () => this.toMenu());
  }

  private resultPanel(): void {
    const p = this.x?.panel;
    if (!p) return;
    p.el.classList.remove('ml-compact');
    p.clear();
    const R = T.result;
    const card = p.card();
    card.set(`${this.stats.thickErr.toFixed(1)} mm`, R.title, `${R.thick} · ${this.demo ? R.demoSub : R.sub}`);
    const secs = Math.round((performance.now() - this.stats.t0) / 1000);
    p.text(
      [
        `${R.thick} ${this.stats.thickErr.toFixed(1)} mm (${Math.round(this.stats.thick)} mm / ${ROLL.target} mm)`,
        `${R.carbon} ${this.stats.carbonErr.toFixed(0)} · ${R.level} ${Math.round(this.stats.levelDev * 100)}%`,
        `${R.fails} ${this.stats.fails} · ${R.time} ${Math.floor(secs / 60)}${R.min} ${secs % 60}${R.sec}`
      ],
      'mk-exp-note'
    );
    const rec = p.text([''], 'mk-exp-small');
    rec.innerHTML = this.recordHtml();
    p.button(T.again, () => this.start(false), true);
    p.button(T.demo, () => this.start(true));
    p.button(T.menu, () => this.toMenu());
    p.text([R.tip, T.more], 'mk-exp-small');
  }

  private record(done: boolean): void {
    if (this.demo) return;
    const all = loadRecs();
    const r = all[String(this.level)] ?? { tries: 0, wins: 0 };
    if (!done) r.tries++;
    else {
      r.wins++;
      if (r.best === undefined || this.stats.thickErr < r.best) r.best = this.stats.thickErr;
    }
    all[String(this.level)] = r;
    saveRecs(all);
  }

  // ───────── 매 프레임 ─────────

  update(rawDt: number, t: number): void {
    if (!this.x || !this.w) return;
    const dt = Math.min(0.05, rawDt);
    const sdt = dt * this.timeMul;
    this.modeT += sdt;
    if (this.after && this.modeT >= this.after.at) {
      const f = this.after.fn;
      this.after = null;
      f();
    }
    switch (this.mode) {
      case 'charge':
        this.updCharge(sdt);
        break;
      case 'bof':
        this.updBof(sdt);
        break;
      case 'pour':
        this.updPour(sdt);
        break;
      case 'cast':
      case 'cut':
        this.updCast(sdt);
        break;
      case 'roll-setup':
      case 'rolling':
        this.updRoll(sdt);
        break;
      case 'finish':
        this.updFinish(sdt);
        break;
      default:
        break;
    }
    this.updFx(dt, t);
    this.updGauge(rawDt);
    this.updCamera(rawDt);
  }

  private updCharge(dt: number): void {
    const b = this.w!.bof;
    const k = this.modeT;
    // 0~1.5 기울이기, 1.5~4 붓기, 4~5.5 세우기
    const tilt = k < 1.5 ? smooth(k / 1.5) : k < 4 ? 1 : 1 - smooth((k - 4) / 1.5);
    b.pivot.rotation.z = 1.0 * tilt;
    b.charge.rotation.z = -1.15 * (k < 1.0 ? 0 : k < 2.0 ? smooth(k - 1.0) : k < 4 ? 1 : 1 - smooth((k - 4) / 1.2));
    const pouring = k > 1.7 && k < 4.1;
    b.stream.visible = pouring;
    if (pouring) {
      const lip = b.lipLocal.clone();
      b.charge.localToWorld(lip);
      const mouth = b.mouthLocal.clone();
      b.pivot.localToWorld(mouth);
      mouth.y += 0.2;
      setStream(b.stream, lip, mouth, 0.9);
    }
    b.bath.visible = k > 2.2;
    this.hum.set(pouring ? 0.5 : 0.15, 55);
    void dt;
    if (k > 5.6) this.beginBof();
  }

  private updBof(dt: number): void {
    const b = this.w!.bof;
    const band = BOF.band[this.level]!;
    if (this.demo && this.modeT > 1.0 && !this.blowing && this.carbon > (band[0] + band[1]) / 2) {
      this.blowing = true;
      this.bofPanel();
    }
    const want = this.blowing ? TRUNNION_Y + 2.1 : 13.5;
    this.lanceY += (want - this.lanceY) * (1 - Math.exp(-dt * 2.2));
    b.lance.position.y = this.lanceY;
    const lanceIn = this.lanceY < TRUNNION_Y + 3.6;
    if (this.blowing && lanceIn) this.carbon = Math.max(0, this.carbon + carbonRate(this.carbon) * dt);
    const blowK = this.blowing && lanceIn ? 0.35 + 0.65 * (this.carbon / 100) : 0;
    this.flameK += (blowK - this.flameK) * (1 - Math.exp(-dt * 3));
    this.roar.set(this.flameK, 60 + this.flameK * 40);
    if (this.demo && this.blowing && this.carbon <= (band[0] + band[1]) / 2) {
      this.blowing = false;
      this.later(0.8, () => this.pour());
    }
    // 판정·안내
    if (this.carbon < band[0] - 1) {
      this.fail('lowCarbon');
      return;
    }
    const inBand = this.carbon <= band[1] && this.carbon >= band[0];
    if (!this.blowing) this.hud?.setCue(inBand ? T.bof.cues.inBand : this.carbon > band[1] && this.carbon < 100 ? T.bof.cues.high : T.bof.cues.idle, inBand ? 'good' : '');
    else if (inBand) this.hud?.setCue(T.bof.cues.inBand, 'good');
    else if (this.carbon < band[1] + 14) this.hud?.setCue(T.bof.cues.near, 'warn');
    else this.hud?.setCue(T.bof.cues.blowing, '');
    setGlow(b.bathMat, 0.92 + 0.08 * this.flameK, 1.1);
  }

  private updPour(dt: number): void {
    const b = this.w!.bof;
    const k = this.modeT;
    const tilt = k < 2 ? smooth(k / 2) : k < 5 ? 1 : 1 - smooth((k - 5) / 1.8);
    b.pivot.rotation.z = -1.62 * tilt;
    b.bath.visible = tilt < 0.5;
    const pouring = k > 1.6 && k < 5.2;
    b.stream.visible = pouring;
    if (pouring) {
      const mouth = b.mouthLocal.clone();
      mouth.y += 0.1;
      b.pivot.localToWorld(mouth);
      const to = new THREE.Vector3(b.ladle.position.x + BOF_X, 1.0 + 2.6 * this.ladleK, 0);
      setStream(b.stream, mouth, to, 1.0);
      this.ladleK = Math.min(1, this.ladleK + dt / 3.4);
    }
    b.ladleFill.visible = this.ladleK > 0.02;
    b.ladleFill.position.y = 1.0 + 2.6 * this.ladleK;
    this.hum.set(pouring ? 0.5 : 0.1, 50);
    this.flameK *= Math.exp(-dt * 4);
    if (k > 7 && this.mode === 'pour' && !this.after) {
      this.success(T.stepNames[0], T.bof.cues.inBand, () => this.beginCast());
    }
  }

  private updCast(dt: number): void {
    const c = this.w!.cast;
    const q = supplyAt(this.level, this.castT);
    if (this.mode === 'cast') {
      this.castT += dt;
      if (this.demo) this.castV = clamp(q + 1.6 * (this.castLevel - 0.5), CAST.vMin, CAST.vMax);
      this.castLevel += (q - this.castV) * CAST.kLevel * dt;
      const lsWant = CAST.kSolid * this.castV;
      this.ls += (lsWant - this.ls) * (1 - Math.exp(-dt * 0.5));
      this.prog += (this.castV * dt) / CAST.target;
      this.shift += this.castV * dt;
      this.stats.levelDev = Math.max(this.stats.levelDev, Math.abs(this.castLevel - 0.5));
      const band = CAST.band[this.level]!;
      if (this.castLevel > 1) {
        c.spill.emitting = true;
        c.spill.burst(60);
        this.fail('overflow');
        return;
      }
      if (this.castLevel < 0 || this.ls > c.sCut) {
        c.leak.position.copy(c.at(Math.min(this.ls, c.len - 0.5)));
        c.leak.emitting = true;
        c.leak.burst(80);
        c.strandMat.uniforms.uFlash!.value = 0.6;
        this.fail('breakout');
        return;
      }
      if (this.ls > c.sCut - 3) this.hud?.setCue(T.cast.cues.soft, 'bad');
      else if (this.castLevel > band[1]) this.hud?.setCue(T.cast.cues.rising, 'warn');
      else if (this.castLevel < band[0]) this.hud?.setCue(T.cast.cues.falling, 'warn');
      else this.hud?.setCue(T.cast.cues.ok, 'good');
      this.roar.set(0.12, 40);
      if (this.prog >= 1) {
        this.setMode('cut');
        this.hud?.setCue(T.cast.cues.cut, 'good');
        sfx('blip');
      }
    } else {
      // 자르기 → 슬래브가 가열로 쪽으로
      const k = this.modeT;
      c.torchSparks.emitting = k < 1.6;
      (c.torch.userData.glow as THREE.Sprite).material.opacity = k < 1.6 ? 0.9 : 0;
      if (k > 1.6) {
        if (!c.slab.visible) {
          c.slab.visible = true;
          this.slabX = 0;
        }
        this.slabX += dt * 5.5;
        const p0 = c.at(c.sCut);
        c.slab.scale.x = 6;
        c.slab.position.set(p0.x + 3 + this.slabX, p0.y, 0);
        const wx = c.slab.position.x + CAST_X;
        if (wx > MILL_SPEC.furnace.x0 - 3.2) c.slab.visible = false;
      }
      if (k > 5.4 && !this.after) {
        this.success(T.stepNames[1], '', () => this.beginRollSetup());
      }
    }
    c.strandMat.uniforms.uLs!.value = this.ls;
    c.strandMat.uniforms.uShift!.value = this.shift;
    c.meniscus.position.y = 8.6 + 0.12 + 0.78 * clamp(this.castLevel, 0, 1);
    setGlow(c.meniscusMat, 0.95, 1.1);
  }

  /** 길 좌표 p 의 판 두께(m) */
  private hAt(p: number): number {
    const st = MILL_SPEC.stands;
    let h = ROLL.h0 / 1000;
    for (let i = 0; i < st.length; i++) {
      const x = st[i]!;
      const out = this.plan[i]!.hOut / 1000;
      if (p >= x) h = out;
      else if (p > x - 0.12) {
        const k = (p - (x - 0.12)) / 0.12;
        h = h + (out - h) * k;
        break;
      } else break;
    }
    return h;
  }
  /** 길 좌표 p 의 판 빠르기 */
  private vAt(p: number): number {
    return (V0 * (ROLL.h0 / 1000)) / this.hAt(p + 0.01);
  }
  /** 핀치 롤 뒤 곡선 길이(코일 꼭대기까지) */
  private bendLen(): number {
    const sp = MILL_SPEC;
    const dx = sp.coiler.x - (sp.coiler.x - 1.05);
    const dy = sp.coiler.y + this.coilR - sp.P;
    return Math.hypot(dx, dy) * 1.04;
  }
  private tempAt(p: number): number {
    const sp = MILL_SPEC;
    const T0 = ROLL.heat[this.heatIdx]!;
    if (p < sp.furnace.x1) return T0;
    let k = T0 - 0.002 * (p - sp.furnace.x1);
    if (p > sp.descaler) k -= ROLL.dropDescale;
    for (const s of sp.stands) if (p > s + 0.05) k -= ROLL.dropStand;
    const { x0, x1 } = sp.cooling;
    if (p > x0) k -= clamp((p - x0) / (x1 - x0), 0, 1) * (k - 0.33);
    return k;
  }

  private updRoll(dt: number): void {
    const w = this.w!;
    const sp = MILL_SPEC;
    const pinch = sp.coiler.x - 1.05;
    let moving = false;
    if (this.mode === 'rolling' && !this.rollDone) {
      moving = true;
      // 머리가 다음 스탠드에 닿을 때 판정
      const next = this.passed;
      if (next < 4) {
        const sx = sp.stands[next]!;
        const pr = this.plan[next]!;
        if (pr.fail === 'bite' && this.head >= sx - 0.42) {
          this.head = sx - 0.42;
          this.fail('bite', next);
          w.line.spin(0, () => 0);
          return;
        }
        if (this.head >= sx) {
          this.passed++;
          sfx('blip', 0.4);
          this.hud?.setCue(T.roll.cues.stand(next + 1), '');
          if (pr.fail === 'crack' && this.crackFrom === Infinity) {
            this.crackFrom = sx;
            this.crackT = 0;
            this.failStand = next;
          }
        }
      }
      if (this.crackT >= 0) {
        this.crackT += dt;
        if (this.crackT > 1.3) {
          this.fail('crack', this.failStand);
          return;
        }
      }
      const vh = this.vAt(this.head);
      const vt = this.vAt(this.tail);
      this.head += vh * dt;
      this.tail += vt * dt;
      if (this.passed >= 4 && this.head > sp.cooling.x0) this.hud?.setCue(T.roll.cues.cooling, '');
      const pc = pinch + this.bendLen();
      if (this.head > pc) {
        const wound = this.head - pc;
        const hEnd = this.plan[3]!.hOut / 1000;
        this.coilR = Math.sqrt(0.42 * 0.42 + (hEnd * wound) / Math.PI);
        w.line.coil.visible = w.line.coilCap.visible = true;
      }
      if (this.tail > pc) {
        const out = this.plan[3]!.hOut;
        this.stats.thick = out;
        this.stats.thickErr = Math.abs(out - ROLL.target);
        moving = false;
        this.rollDone = true;
        const tol = ROLL.tol[this.level]!;
        const ok = this.stats.thickErr <= tol;
        this.hud?.setCue(`${T.roll.now} ${out.toFixed(1)} mm · ${T.roll.target} ${ROLL.target} mm`, ok ? 'good' : 'warn');
        this.success(`${out.toFixed(1)} mm`, T.roll.volumeNote, () => this.beginFinish());
        this.tail = pc + 0.001;
        this.head = Math.max(this.head, pc + 0.001);
      }
      this.hum.set(0.35, 70 + vh * 8);
    } else this.hum.set(0.08, 50);
    w.line.setCoil(this.coilR, 0.3);
    w.line.spin(dt, (x) => (moving && x > this.tail - 0.3 && x < this.head + 0.5 ? this.vAt(x) : moving ? this.vAt(x) * 0.6 : 0));
    this.drawStrip();
  }

  private drawStrip(): void {
    const w = this.w!;
    const sp = MILL_SPEC;
    const s = w.strip;
    const P = sp.P;
    const pinch = sp.coiler.x - 1.05;
    const bl = this.bendLen();
    const pc = pinch + bl;
    const a = this.tail;
    const b = Math.min(this.head, pc);
    s.begin();
    if (b - a > 0.02) {
      const step = Math.max(0.1, (b - a) / 250);
      const pts: number[] = [];
      for (let p = b; p > a; p -= step) pts.push(p);
      pts.push(a);
      // 물림 구간은 촘촘히
      for (const x of sp.stands) if (x - 0.12 > a && x < b) pts.push(x - 0.12, x - 0.06, x);
      pts.sort((u, v) => v - u);
      let m = 0;
      let prev = pts[0]!;
      const items: [number, number, number, number, number, number, number, number][] = [];
      for (const p of pts) {
        const h = this.hAt(p);
        m += (h / (ROLL.h0 / 1000)) * (prev - p);
        prev = p;
        let x = p;
        let y = P;
        let dx = 1;
        let dy = 0;
        if (p > pinch) {
          const u = clamp((p - pinch) / bl, 0, 1);
          const ex = sp.coiler.x;
          const ey = sp.coiler.y + this.coilR + h / 2;
          x = pinch + (ex - pinch) * u;
          y = P + (ey - P) * (3 * u * u - 2 * u * u * u);
          dx = ex - pinch;
          dy = (ey - P) * (6 * u - 6 * u * u);
          const l = Math.hypot(dx, dy);
          dx /= l;
          dy /= l;
        }
        const crack = p > this.crackFrom ? 1 : 0;
        items.push([x, y, h, this.tempAt(p), m, crack, dx, dy]);
      }
      // 꼬리 → 머리 순서로 넣는다
      for (let i = items.length - 1; i >= 0; i--) {
        const [x, y, h, k, mm, c, dx, dy] = items[i]!;
        s.push(x, y, h, STRIP_W, k, mm, c, dx, dy);
      }
    }
    s.end();
    w.stripMesh.visible = s.count >= 2;
  }

  private updFinish(dt: number): void {
    const w = this.w!;
    const pr = w.press;
    this.subT += dt;
    if (this.sub === 'cool') {
      this.coolK = Math.max(0.03, 0.32 - this.subT * 0.075);
      w.line.setCoil(this.coilR, this.coolK);
      if (this.subT > 4.2) {
        this.sub = 'uncoilReady';
        this.subT = 0;
        this.hud?.setCue(T.finish.cues.uncoil, 'good');
        this.finishPanel();
        if (this.demo) this.later(1.0, () => this.finishAct());
      }
    } else if (this.sub === 'uncoil') {
      const k = this.subT;
      this.hud?.setCue(k < 3 ? T.finish.cues.cutting : T.finish.cues.cutting, '');
      pr.sheet.scale.x = Math.max(0.01, Math.min(3.0, k * 1.2));
      const r = 0.66 - 0.04 * Math.min(1, k / 2.5);
      pr.coil.scale.set(r, r, 1);
      pr.coilCaps.scale.set(r, r, 1);
      pr.coil.rotation.z += dt * 1.8;
      // 날 내리기(2.6~3.0 초)
      const bd = k > 2.6 && k < 3.2 ? Math.sin(((k - 2.6) / 0.6) * Math.PI) : 0;
      pr.blade.position.y = 2.4 - 0.85 * bd;
      if (k > 2.9 && !pr.blank.visible) {
        pr.blank.visible = true;
        sfx('blip');
        this.shake = 0.15;
      }
      if (pr.blank.visible) {
        const u = smooth((k - 3.0) / 1.4);
        pr.blank.position.set(PRESS_X - 5.2 + 5.2 * u, pr.dieY + 0.02 + 0.3 * (1 - u), 0);
        pr.sheet.scale.x = Math.max(0.01, 3.0 - 1.6 * smooth((k - 2.9) / 0.4));
      }
      if (k > 4.6) {
        this.sub = 'pressReady';
        this.subT = 0;
        this.hud?.setCue(T.finish.cues.press, 'good');
        this.finishPanel();
        if (this.demo) this.later(1.0, () => this.finishAct());
      }
    } else if (this.sub === 'press') {
      const k = this.subT;
      // 내려오기 1.2 초, 누르기 0.4, 올라가기 1.0
      const down = k < 1.2 ? smooth(k / 1.2) : k < 1.6 ? 1 : 1 - smooth((k - 1.6) / 1.0);
      pr.slide.position.y = 4.6 - (4.6 - (pr.dieY + 0.22 + 0.12)) * down;
      this.hud?.setCue(T.finish.cues.pressing, '');
      if (k > 0.95 && k < 1.6) this.morph(smooth((k - 0.95) / 0.5));
      if (k > 1.2 && k < 1.25) {
        this.shake = 0.5;
        sfx('wrong', 0.4);
      }
      if (k > 2.7 && pr.blank.material !== pr.trimMat) {
        pr.blank.material = pr.trimMat;
        this.hud?.flash(0.4, 0.4);
        sfx('ok', 0.5);
      }
      if (k > 2.8) {
        // 문짝을 세워 보여 주기 — 프레스 앞 바닥에 세운다(공중에 뜨지 않게 아래끝을 바닥에 맞춤)
        if (this.doorFloorY === null) {
          const rx = pr.blank.rotation.x;
          const p0 = pr.blank.position.clone();
          pr.blank.rotation.x = Math.PI / 2;
          pr.blank.position.set(PRESS_X, 0, 3.6);
          pr.blank.updateMatrixWorld(true);
          const minY = new THREE.Box3().setFromObject(pr.blank).min.y;
          const rootY = pr.root.getWorldPosition(new THREE.Vector3()).y;
          this.doorFloorY = rootY - minY + 0.005;
          pr.blank.rotation.x = rx;
          pr.blank.position.copy(p0);
        }
        const u = smooth((k - 2.8) / 1.6);
        const y0 = pr.dieY + 0.02;
        pr.blank.rotation.x = (Math.PI / 2) * u;
        pr.blank.position.set(PRESS_X, y0 + (this.doorFloorY - y0) * u + Math.sin(Math.PI * u) * 0.9, 3.6 * u);
      }
      if (k > 4.6) {
        this.sub = 'done';
        this.subT = 0;
        this.hud?.setCue(T.finish.cues.done, 'good');
      }
    } else if (this.sub === 'done') {
      pr.blank.rotation.y = Math.sin(this.subT * 0.6) * 0.35;
      if (this.subT > 1.8 && this.mode === 'finish') {
        this.setMode('result');
        this.record(true);
        sfx('badge');
        this.hud?.message(T.result.title, this.demo ? T.result.demoSub : T.result.sub, true);
        this.later(3, () => this.hud?.message(''));
        this.resultPanel();
      }
    }
    if (this.actBtn) this.actBtn.disabled = !(this.sub === 'uncoilReady' || this.sub === 'pressReady');
  }

  private updFx(dt: number, t: number): void {
    const w = this.w!;
    const b = w.bof;
    b.flame.throttle = this.flameK;
    b.flame.update(dt, t);
    b.sparks.emitting = this.flameK > 0.05 || (this.mode === 'pour' && b.stream.visible) || (this.mode === 'charge' && b.stream.visible);
    b.sparks.rate = this.flameK > 0.05 ? this.flameK : 0.15;
    if (this.mode === 'pour' && b.stream.visible) {
      const mouth = b.mouthLocal.clone();
      b.pivot.localToWorld(mouth);
      b.sparks.position.set(mouth.x - BOF_X, mouth.y, 0);
    } else b.sparks.position.set(0, TRUNNION_Y + 3.6, 0);
    b.smoke.emitting = this.flameK > 0.08;
    b.smoke.rate = this.flameK;
    b.light.intensity = 25 + 120 * this.flameK + (b.stream.visible ? 40 : 0) + 6 * Math.sin(t * 17);
    // 주조: 안개, 빛 흔들림
    const c = w.cast;
    c.light.intensity = 40 + 5 * Math.sin(t * 11);
    c.mist.emitting = this.mode === 'cast' || this.mode === 'cut';
    // 압연: 물 뿌리기 — 판이 그 자리를 지날 때만, 식히는 김은 판이 물 아래 있을 때
    const sp = MILL_SPEC;
    const onSpray = this.tail < sp.descaler && this.head > sp.descaler - 0.3;
    for (const p of w.spray) p.emitting = this.mode === 'rolling' ? onSpray : this.mode === 'roll-setup';
    const onCool = this.head > sp.cooling.x0 && this.tail < sp.cooling.x1;
    w.steam.emitting = this.mode === 'rolling' && onCool;
    w.millLights.forEach((l, i) => (l.intensity = (i === 0 ? 34 : 22) + 4 * Math.sin(t * 9 + i)));
    w.update(dt);
    this.shake *= Math.exp(-dt * 5);
  }

  private updGauge(dt: number): void {
    const hud = this.hud;
    if (!hud) return;
    this.gaugeT -= dt;
    if (this.gaugeT > 0) return;
    this.gaugeT = 1 / 15;
    if (this.mode === 'bof' || this.mode === 'pour' || (this.mode === 'fail' && this.stage === 0)) {
      hud.drawCarbon(this.carbon, BOF.band[this.level]!);
      hud.setSub('');
    } else if (this.mode === 'cast' || this.mode === 'cut' || (this.mode === 'fail' && this.stage === 1)) {
      const c = this.w!.cast;
      hud.drawCast(this.castLevel, CAST.band[this.level]!, this.ls, c.sCut, c.len, this.castV, supplyAt(this.level, this.castT), this.prog);
      hud.setSub('');
    } else if (this.mode === 'roll-setup' || this.mode === 'rolling' || (this.mode === 'fail' && this.stage === 2)) {
      hud.drawRoll(this.plan, ROLL.target, ROLL.tol[this.level]!, this.level === 0, this.passed, this.mode === 'roll-setup' ? this.sel : -1, this.mode === 'fail' ? this.failStand : -1);
      const last = this.plan[3]!;
      const vol = T.roll.volume(ROLL.h0, SLAB_L.toFixed(1), Math.round(last.hOut), ((SLAB_L * ROLL.h0) / last.hOut).toFixed(1));
      hud.setSub(`<b>${esc(vol)}</b>`);
    }
  }

  // ───────── 카메라 ─────────

  private view(): { look: THREE.Vector3; dist: number; yaw: number; pitch: number } {
    const sp = MILL_SPEC;
    const st = this.stage;
    const m = this.mode;
    if (m === 'menu') return { look: new THREE.Vector3(12, 2.5, 0), dist: 34, yaw: 0.55 + Math.sin(this.modeT * 0.05) * 0.35, pitch: 0.28 };
    if (m === 'charge' || m === 'bof' || (m === 'fail' && st === 0)) return { look: new THREE.Vector3(BOF_X - 1.0, 8.2, 0), dist: 31, yaw: 0.3, pitch: 0.36 };
    if (m === 'pour') return { look: new THREE.Vector3(BOF_X + 2.4, 5.8, 0), dist: 28, yaw: 0.32, pitch: 0.22 };
    if (m === 'cast' || (m === 'fail' && st === 1)) return { look: new THREE.Vector3(CAST_X + 3.5, 6.2, 0), dist: 29, yaw: 0.12, pitch: 0.12 };
    if (m === 'cut') {
      const k = smooth((this.modeT - 1.2) / 3);
      return { look: new THREE.Vector3(CAST_X + 16 + 14 * k, 2.4, 0), dist: 17 + 6 * k, yaw: 0.35, pitch: 0.2 };
    }
    if (m === 'roll-setup') return { look: new THREE.Vector3(10.5, 2.2, 0), dist: 25, yaw: 0.42, pitch: 0.24 };
    if (m === 'rolling' || (m === 'fail' && st === 2)) {
      const hx = clamp(this.head - 2, 2, sp.coiler.x - 2);
      return { look: new THREE.Vector3(hx, 1.8, 0), dist: 15, yaw: 0.5, pitch: 0.26 };
    }
    if (m === 'finish' || m === 'result') {
      if (this.sub === 'cool' || this.sub === 'uncoilReady') return { look: new THREE.Vector3(sp.coiler.x - 1, 1.6, 0), dist: 11, yaw: 0.4, pitch: 0.2 };
      if (this.sub === 'uncoil' || this.sub === 'pressReady') return { look: new THREE.Vector3(PRESS_X - 5, 2.2, 0), dist: 16, yaw: 0.35, pitch: 0.2 };
      if (this.sub === 'press') return { look: new THREE.Vector3(PRESS_X, 2.8, 0.8), dist: 13, yaw: 0.3, pitch: 0.16 };
      return { look: new THREE.Vector3(PRESS_X, 1.6, 3.6), dist: 6.0, yaw: 0.2 + Math.sin(this.modeT * 0.2) * 0.15, pitch: 0.12 };
    }
    return { look: new THREE.Vector3(0, 3, 0), dist: 30, yaw: 0.4, pitch: 0.2 };
  }

  private updCamera(dt: number): void {
    const cam = this.kit.camera;
    const v = this.view();
    const phone = window.innerWidth < 760;
    const dist = v.dist * this.zoom * (phone ? 1.45 : 1);
    const yaw = v.yaw + this.yawOff;
    const pitch = clamp(v.pitch + this.pitchOff, -0.15, 1.2);
    const look = v.look.clone();
    if (phone) {
      look.y += dist * 0.1;
      look.x -= dist * 0.08;
    }
    else look.x += dist * 0.12;
    const cp = Math.cos(pitch);
    const want = new THREE.Vector3(look.x + Math.sin(yaw) * cp * dist, look.y + Math.sin(pitch) * dist, look.z + Math.cos(yaw) * cp * dist);
    want.y = Math.max(0.6, want.y);
    if (!this.camInit) {
      this.camPos.copy(want);
      this.camLook.copy(look);
      this.camInit = true;
    } else {
      this.camPos.lerp(want, 1 - Math.exp(-dt * 2.4));
      this.camLook.lerp(look, 1 - Math.exp(-dt * 3.2));
    }
    cam.position.copy(this.camPos);
    if (this.shake > 0.01) {
      cam.position.x += (Math.random() - 0.5) * this.shake;
      cam.position.y += (Math.random() - 0.5) * this.shake;
    }
    cam.up.set(0, 1, 0);
    cam.lookAt(this.camLook);
    cam.updateMatrixWorld();
  }

  // ───────── 검증 훅 ─────────

  private installHook(): void {
    window.__mill = {
      state: () => ({
        mode: this.mode,
        modeT: +this.modeT.toFixed(2),
        stage: this.stage,
        sub: this.sub,
        level: this.level,
        demo: this.demo,
        carbon: +this.carbon.toFixed(1),
        blowing: this.blowing,
        castV: +this.castV.toFixed(2),
        level01: +this.castLevel.toFixed(3),
        ls: +this.ls.toFixed(2),
        prog: +this.prog.toFixed(3),
        heat: this.heatIdx,
        gaps: [...this.gaps],
        outs: this.plan.map((p) => +p.hOut.toFixed(2)),
        fails: this.plan.map((p) => p.fail),
        head: +this.head.toFixed(2),
        tail: +this.tail.toFixed(2),
        passed: this.passed,
        coilR: +this.coilR.toFixed(3),
        fail: this.failReason,
        failStand: this.failStand,
        stats: { ...this.stats },
        calls: this.kit.renderer.info.render.calls
      }),
      start: (lv, demo) => {
        this.level = (lv ? 1 : 0) as Level;
        this.start(demo);
      },
      menu: () => this.toMenu(),
      speed: (k) => (this.timeMul = Math.max(0.1, k)),
      jump: (s) => this.jump(s),
      castSpeed: (v) => this.setCastV(v),
      setPlan: (h, g) => this.setPlan(h, g),
      act: () => this.act()
    };
  }
}

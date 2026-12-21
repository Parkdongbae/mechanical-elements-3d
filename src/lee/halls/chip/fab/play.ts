// ★ 칩 한 층 만들기 — 전용 장면 체험. 카드 여덟 장(막 입히기 → 감광액 바르기 → 노광 → 현상 → 식각 → 감광액 벗기기 → 이온 주입 → 다시 쌓기)을
// 골라 놓으면 크게 키운 웨이퍼 단면이 그 걸음이 실제로 하는 일대로 바뀐다. 순서가 틀리면 그 결과(무늬가 안 생김)를 보여 주고 까닭을 알려 준다.
// 쉬움: 안내 화살표·자동 맞춤 / 보통: 카드 섞임 + 노광 때 마스크를 밀어 아래층 무늬에 맞추기. 시범 보기, 결과 화면.
// 계산은 sim.ts, 단면 그림은 section.ts, 장면은 world.ts, 계기는 hud.ts, 글은 ../data.ts(TEXT.fab).

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { sfx } from '../../../../musk/kit/audio';
import { TEXT } from '../data';
import { ORDER, ALIGN_TOL, REDUCE, N, colX, apply, freshState, reasonFor, mismatchCols, shuffled, SEC_W, type FailId, type SecState, type StepId } from './sim';
import { dispFrom, type SecDisp } from './section';
import { buildWorld, LAMP_Y, type FabWorld } from './world';
import { FabHud } from './hud';

const T = TEXT.fab.play;
const REC_KEY = 'lee-fab-v1';

type Mode = 'menu' | 'pick' | 'align' | 'anim' | 'fail' | 'result';
type Level = 0 | 1;

interface Rec {
  tries: number;
  wins: number;
  best?: number;
}

declare global {
  interface Window {
    /** 칩 한 층 만들기 검증 훅(체험이 열려 있을 때만) */
    __fab?: {
      state(): unknown;
      start(level: number, demo: boolean): void;
      pick(step: string): void;
      mask(v: number): void;
      shoot(): void;
      retry(): void;
      menu(): void;
      speed(k: number): void;
    };
  }
}

const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const smooth = (x: number): number => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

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

/** 걸음마다 걸리는 시간(초) */
const DUR: Record<StepId, number> = { film: 2.4, coat: 3.0, expose: 3.4, develop: 2.6, etch: 2.8, strip: 2.2, implant: 2.8, restack: 2.4 };

interface Anim {
  step: StepId;
  from: SecState;
  to: SecState;
  t: number;
  dur: number;
  reason: FailId | null;
  fast: boolean;
}

export class FabPlay implements Experience {
  private x: ExperienceCtx | null = null;
  private w: FabWorld | null = null;
  private hud: FabHud | null = null;
  private mode: Mode = 'menu';
  private modeT = 0;
  private level: Level = 0;
  private demo = false;
  private timeMul = 1;
  private sec: SecState = freshState();
  /** 틀린 카드 앞의 단면(「그 걸음 되돌리기」) */
  private undo: { sec: SecState; placed: StepId[] } | null = null;
  private placed: StepId[] = [];
  private deck: StepId[] = [...ORDER];
  private disp: SecDisp = dispFrom(freshState());
  private anim: Anim | null = null;
  /** 노광 맞춤 틀림을 보여 주려고 남은 걸음을 빨리 돌리는 줄 */
  private ffQueue: StepId[] = [];
  private failReason: FailId | null = null;
  private badSlot = -1;
  private maskOff = 0;
  private maskShown = 0;
  private alignSlider: { set(v: number): void } | null = null;
  private alignCue: HTMLElement | null = null;
  private cardEls = new Map<StepId, HTMLButtonElement>();
  private stats = { t0: 0, fails: 0 };
  private demoT = 0;
  private spin = 0;

  // 카메라
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camInit = false;
  private yawOff = 0;
  private pitchOff = 0;
  private zoom = 1;
  private drag: { id: number; x: number; y: number } | null = null;

  private pmrem: THREE.PMREMGenerator | null = null;
  private envMap: THREE.Texture | null = null;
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
    // 숨긴 채로 넘겨야 나갈 때 박물관이 「원래 보임」을 꺼진 채로 되돌린다(방 화면에 남지 않게)
    w.group.visible = false;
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
    scene.fog = new THREE.Fog(w.bg, 60, 160);
    if (!this.envMap) {
      this.pmrem = new THREE.PMREMGenerator(rnd);
      this.envMap = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    }
    scene.environment = this.envMap;
    scene.environmentIntensity = 0.35;
    rnd.toneMappingExposure = 1.0;
    rnd.shadowMap.enabled = false;
    cam.near = 0.1;
    cam.far = 400;
    cam.updateProjectionMatrix();
    this.hud = new FabHud(x.layer);
    x.panel.title(T.title, T.kicker);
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
    this.hud?.dispose();
    this.hud = null;
    if (window.__fab) delete window.__fab;
    this.timeMul = 1;
    this.anim = null;
    this.ffQueue = [];
    if (this.w) this.w.group.visible = false;
    this.cardEls.clear();
    this.x = null;
  }

  /** 관을 나갈 때(장면은 kit.root 아래라 키트가 버린다 — 환경 지도만) */
  dispose(): void {
    this.envMap?.dispose();
    this.envMap = null;
    this.pmrem?.dispose();
    this.pmrem = null;
  }

  // ───────── 입력 ─────────

  private onKey = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (this.demo) return;
    let used = false;
    if (/^Digit[1-8]$/.test(e.code) && this.mode === 'pick') {
      const st = this.deck[Number(e.code.slice(5)) - 1];
      if (st && !this.placed.includes(st)) this.pick(st);
      used = true;
    } else if (this.mode === 'align' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
      this.setMask(this.maskOff + (e.code === 'ArrowLeft' ? -0.04 : 0.04));
      this.alignSlider?.set(this.maskOff);
      used = true;
    } else if (this.mode === 'align' && (e.code === 'Enter' || e.code === 'Space')) {
      this.shoot();
      used = true;
    }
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
    this.yawOff = clamp(this.yawOff - ((e.clientX - d.x) / h) * 2.4, -1.2, 1.2);
    this.pitchOff = clamp(this.pitchOff + ((e.clientY - d.y) / h) * 1.6, -0.25, 0.9);
    d.x = e.clientX;
    d.y = e.clientY;
  };
  private onPU = (e: PointerEvent): void => {
    if (this.drag?.id === e.pointerId) this.drag = null;
  };
  private onWheel = (e: WheelEvent): void => {
    this.zoom = clamp(this.zoom * (1 + Math.sign(e.deltaY) * 0.1), 0.5, 2.0);
  };

  // ───────── 흐름 ─────────

  private setMode(m: Mode): void {
    this.mode = m;
    this.modeT = 0;
  }

  private toMenu(): void {
    this.setMode('menu');
    this.demo = false;
    this.timeMul = 1;
    this.reset();
    this.hud?.show(false);
    this.hud?.message('');
    this.hud?.say('', '');
    this.menuPanel();
  }

  private reset(): void {
    this.sec = freshState();
    this.disp = dispFrom(this.sec);
    this.placed = [];
    this.undo = null;
    this.anim = null;
    this.ffQueue = [];
    this.failReason = null;
    this.badSlot = -1;
    this.maskOff = 0;
    this.maskShown = 0;
    this.spin = 0;
    const w = this.w;
    if (w) {
      w.sec.draw(this.disp);
      w.wafer.paint(this.sec);
      w.beams.set(0, 0, (x) => w.sec.topAt(x));
      w.bath.visible = false;
      w.nozzle.visible = false;
      w.stream.visible = false;
      w.rain.on = false;
      w.marks.visible = false;
      w.mask.position.x = 0;
    }
  }

  private start(demo: boolean): void {
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.demo = demo;
    if (demo) this.level = 0;
    this.reset();
    this.deck = this.level === 1 && !demo ? shuffled(Math.floor(Math.random() * 1e9)) : [...ORDER];
    this.stats = { t0: performance.now(), fails: 0 };
    this.record(false);
    this.hud?.show(true);
    this.hud?.setAuto(demo);
    this.hud?.message('');
    this.camInit = false;
    this.yawOff = this.pitchOff = 0;
    this.zoom = 1;
    if (this.w) this.w.marks.visible = this.level === 1 && !demo;
    sfx('whoosh');
    this.toPick();
  }

  private toPick(): void {
    this.setMode('pick');
    this.demoT = 0;
    const n = this.placed.length;
    this.hud?.setSlots(this.placed.map((s) => T.steps[s].name), n);
    this.hud?.setStep(T.pickStep(n + 1));
    this.hud?.setCue(this.level === 0 || this.demo ? T.easyCue : T.normalCue, '');
    this.pickPanel();
  }

  /** 카드 하나 고르기 */
  private pick(st: StepId): void {
    if (this.mode !== 'pick' || this.placed.includes(st)) return;
    sfx('blip');
    const reason = reasonFor(this.sec, st);
    if (st === 'expose' && !reason && this.level === 1 && !this.demo) {
      this.toAlign();
      return;
    }
    this.run(st, reason, 0, false);
  }

  /** 보통: 노광 전에 마스크를 밀어 아래층 무늬와 맞춘다 */
  private toAlign(): void {
    this.setMode('align');
    const sgn = Math.random() < 0.5 ? -1 : 1;
    this.setMask(sgn * (0.75 + Math.random() * 0.45));
    this.hud?.setStep(T.align.step);
    const p = this.x?.panel;
    if (!p) return;
    p.clear();
    p.text([T.align.note]);
    this.alignSlider = p.slider({
      label: T.align.label,
      min: -1.5,
      max: 1.5,
      step: 0.02,
      value: this.maskOff,
      ends: [T.align.left, T.align.right],
      format: (v) => `${v > 0 ? '+' : ''}${v.toFixed(2)}`,
      onInput: (v) => this.setMask(v)
    });
    this.alignCue = p.text([''], 'mk-exp-note');
    p.button(T.align.shoot, () => this.shoot(), true);
    p.text([T.align.model], 'mk-exp-small');
    this.paintAlign();
  }
  private setMask(v: number): void {
    this.maskOff = clamp(Math.round(v / 0.02) * 0.02, -1.5, 1.5);
    this.paintAlign();
  }
  private aligned(): boolean {
    return Math.abs(this.maskOff * REDUCE) < ALIGN_TOL;
  }
  private paintAlign(): void {
    if (this.mode !== 'align') return;
    const ok = this.aligned();
    this.hud?.setCue(ok ? T.align.ok : T.align.bad, ok ? 'good' : 'bad');
    if (this.alignCue) this.alignCue.innerHTML = `<p style="color:${ok ? '#8dffb8' : '#ff9a8a'};font-weight:800">${esc(ok ? T.align.ok : T.align.bad)}</p>`;
  }
  private shoot(): void {
    if (this.mode !== 'align') return;
    this.run('expose', null, -this.maskOff * REDUCE, false);
  }

  /** 한 걸음 실행(애니메이션). reason 이 있으면 끝난 뒤 실패 화면 */
  private run(st: StepId, reason: FailId | null, shift: number, fast: boolean): void {
    if (!fast) this.undo = { sec: this.sec.clone(), placed: [...this.placed] };
    const from = this.sec;
    const to = apply(from, st, shift);
    this.placed.push(st);
    this.anim = { step: st, from, to, t: 0, dur: DUR[st] * (fast ? 0.4 : 1), reason, fast };
    this.setMode('anim');
    const n = this.placed.length;
    this.hud?.setSlots(this.placed.map((s) => T.steps[s].name), n, reason ? n - 1 : -1);
    this.hud?.setStep(`${n}. ${T.steps[st].name}`);
    this.hud?.setCue(fast ? T.align.ff : '', fast ? 'warn' : '');
    if (!fast) this.hud?.say(T.steps[st].name, T.steps[st].text);
    this.animPanel(st);
  }

  private endAnim(a: Anim): void {
    this.sec = a.to;
    this.disp = dispFrom(this.sec);
    this.anim = null;
    this.fxOff();
    this.w?.wafer.paint(this.sec);
    if (a.reason) {
      this.fail(a.reason);
      return;
    }
    // 보통: 맞춤이 어긋난 채 찍었으면 나머지를 빨리 돌려 결과를 보여 준다
    if (a.step === 'expose' && Math.abs(this.sec.shift) >= ALIGN_TOL && this.ffQueue.length === 0 && !a.fast) {
      this.ffQueue = ['develop', 'etch', 'strip', 'implant'];
      this.undo = { sec: a.from.clone(), placed: this.placed.slice(0, -1) };
    }
    if (this.ffQueue.length) {
      const nx = this.ffQueue.shift()!;
      this.run(nx, null, 0, true);
      if (this.ffQueue.length === 0) this.anim!.reason = 'misalign';
      return;
    }
    if (this.placed.length >= ORDER.length) {
      this.win();
      return;
    }
    sfx('ok');
    this.toPick();
  }

  private fail(reason: FailId): void {
    this.failReason = reason;
    this.stats.fails++;
    this.setMode('fail');
    sfx('wrong');
    this.hud?.flash(0.5, 0.45, '#ff5a2a');
    const [t1] = T.fail.reasons[reason]!;
    this.hud?.message(T.fail.title, t1, false);
    this.hud?.setCue('', '');
    this.hud?.say('', '');
    this.badSlot = this.placed.length - 1;
    if (reason === 'misalign') {
      const bad = mismatchCols(this.sec);
      for (const i of bad) this.disp.bad[i] = 1;
      this.badSlot = this.placed.indexOf('expose');
    }
    this.hud?.setSlots(this.placed.map((s) => T.steps[s].name), -1, this.badSlot);
    this.failPanel();
    if (this.demo) setTimeout(() => this.mode === 'fail' && this.retry(), 2500);
  }

  private retry(): void {
    if (!this.undo) return this.start(this.demo);
    this.hud?.message('');
    this.sec = this.undo.sec.clone();
    this.placed = [...this.undo.placed];
    this.disp = dispFrom(this.sec);
    this.failReason = null;
    this.ffQueue = [];
    this.w?.wafer.paint(this.sec);
    this.toPick();
  }

  private win(): void {
    this.setMode('result');
    this.record(true);
    sfx('ok');
    this.hud?.message(T.result.big, '', true);
    this.hud?.say('', '');
    this.hud?.setStep(T.result.big);
    this.hud?.setCue(T.result.cue, 'good');
    this.hud?.setSlots(this.placed.map((s) => T.steps[s].name), -1);
    setTimeout(() => this.mode === 'result' && this.hud?.message(''), 2600);
    this.resultPanel();
  }

  // ───────── 조작 칸 ─────────

  private menuPanel(): void {
    const p = this.x?.panel;
    if (!p) return;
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
    p.text([T.principle, T.know], 'mk-exp-small');
  }

  private pickPanel(): void {
    const p = this.x?.panel;
    if (!p) return;
    p.clear();
    p.text([this.level === 0 || this.demo ? T.easyHint : T.normalHint], 'mk-exp-note');
    const grid = document.createElement('div');
    grid.className = 'fb-cards';
    this.cardEls.clear();
    const next = ORDER[this.placed.length];
    this.deck.forEach((st, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = `<b>${i + 1}</b>${esc(T.steps[st].name)}`;
      if (this.placed.includes(st)) b.classList.add('is-used');
      if ((this.level === 0 || this.demo) && st === next) b.classList.add('is-next');
      if (this.demo) b.disabled = true;
      b.addEventListener('click', () => this.pick(st));
      grid.appendChild(b);
      this.cardEls.set(st, b);
    });
    p.body.appendChild(grid);
    if (!this.demo) {
      const row = document.createElement('div');
      row.className = 'mk-exp-row';
      p.body.appendChild(row);
      p.button(T.again, () => this.start(false));
    } else p.button(T.stopDemo, () => this.toMenu());
    p.button(T.menu, () => this.toMenu());
  }

  private animPanel(st: StepId): void {
    const p = this.x?.panel;
    if (!p) return;
    p.clear();
    const card = p.card();
    card.set(String(this.placed.length), T.steps[st].name, T.steps[st].text);
    if (this.anim?.fast) p.text([T.align.ff], 'mk-exp-note');
    else p.text([T.steps[st].see], 'mk-exp-note fb-why');
  }

  private recordHtml(): string {
    const R = T.result;
    const r = loadRecs()[String(this.level)];
    const lv = T.levels[this.level]!;
    if (!r) return `<p>${esc(R.record)} · ${esc(lv)}: ${esc(R.none)}</p>`;
    const best = r.best !== undefined ? R.fails(r.best) : R.none;
    return `<p>${esc(R.record)} · ${esc(lv)} · ${esc(R.best)}: ${esc(best)}</p><p>${esc(R.tries(r.tries, r.wins))}</p>`;
  }

  private failPanel(): void {
    const p = this.x?.panel;
    if (!p || !this.failReason) return;
    p.clear();
    const F = T.fail;
    const [t1, t2] = F.reasons[this.failReason]!;
    const card = p.card();
    card.set(F.title, `${F.why}: ${t1}`, t2);
    p.text([F.see[this.failReason]!], 'mk-exp-note');
    if (!this.demo) p.button(T.retry, () => this.retry(), true);
    p.button(T.again, () => this.start(this.demo));
    p.button(T.menu, () => this.toMenu());
  }

  private resultPanel(): void {
    const p = this.x?.panel;
    if (!p) return;
    p.clear();
    const R = T.result;
    const card = p.card();
    card.set(R.big, R.title, this.demo ? R.demoSub : R.fails(this.stats.fails));
    p.text([R.text]);
    const secs = Math.round((performance.now() - this.stats.t0) / 1000);
    p.text([R.time(Math.floor(secs / 60), secs % 60)], 'mk-exp-note');
    const rec = p.text([''], 'mk-exp-small');
    rec.innerHTML = this.recordHtml();
    p.button(T.again, () => this.start(false), true);
    p.button(T.demo, () => this.start(true));
    p.button(T.menu, () => this.toMenu());
    p.text([T.principle, T.know], 'mk-exp-small');
  }

  private record(done: boolean): void {
    if (this.demo) return;
    const all = loadRecs();
    const r = all[String(this.level)] ?? { tries: 0, wins: 0 };
    if (!done) r.tries++;
    else {
      r.wins++;
      if (r.best === undefined || this.stats.fails < r.best) r.best = this.stats.fails;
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
    const w = this.w;
    const top = (x: number): number => w.sec.topAt(x);
    // 시범: 다음 카드를 스스로 고른다
    if (this.demo && this.mode === 'pick') {
      this.demoT += sdt;
      if (this.demoT > 1.3) this.pick(ORDER[this.placed.length]!);
    }
    // 마스크 위치(맞추기 중·노광 중)
    this.maskShown += (this.maskOff - this.maskShown) * (1 - Math.exp(-dt * 10));
    w.mask.position.x = this.maskShown;
    let beamK = 0;
    let lampK = 0;
    if (this.mode === 'align') beamK = 0.35;
    const a = this.anim;
    if (a) {
      a.t += sdt;
      const u = clamp(a.t / a.dur, 0, 1);
      this.animate(a, u, t);
      if (a.step === 'expose') {
        const e = smooth(u / 0.15) * (1 - smooth((u - 0.85) / 0.15));
        beamK = e;
        lampK = e;
      }
      if (a.t >= a.dur) this.endAnim(a);
    }
    w.beams.set(this.maskShown, beamK, top);
    (w.lampGlow.material as THREE.MeshBasicMaterial).color.setHex(lampK > 0.05 ? 0xd9d2ff : 0x4a4270);
    w.lampLight.intensity = lampK * 40;
    // 나쁜 칸 깜박임
    w.sec.blink = t;
    if (this.mode === 'fail' && this.failReason === 'misalign') w.sec.draw(this.disp);
    w.rain.update(sdt, top);
    // 웨이퍼 돌리기(감광액 바르기)
    if (a?.step === 'coat') {
      this.spin += sdt * 9 * smooth(a.t / 0.5) * (1 - smooth((a.t - a.dur + 0.5) / 0.5));
      w.wafer.disk.rotation.y = this.spin;
    }
    this.hud?.update(rawDt);
    this.updCamera(rawDt);
  }

  /** 걸음 애니메이션: 칸마다 진행도를 다르게(바르기는 가운데에서 밖으로) */
  private animate(a: Anim, u: number, t: number): void {
    const w = this.w!;
    const f = a.from;
    const to = a.to;
    const d = this.disp;
    const half = SEC_W / 2;
    for (let i = 0; i < N; i++) {
      let p: number;
      switch (a.step) {
        case 'coat':
          p = clamp((u * 1.35 - (Math.abs(colX(i)) / half) * 0.9) * 3.2, 0, 1);
          break;
        case 'expose':
          p = smooth((u - 0.25) / 0.55);
          break;
        case 'develop':
        case 'etch':
        case 'implant':
          p = smooth((u - 0.18) / 0.7);
          break;
        default:
          p = smooth((u - 0.08) / 0.8);
      }
      d.film[i] = f.film[i]! + (to.film[i]! - f.film[i]!) * p;
      d.resist[i] = f.resist[i]! + (to.resist[i]! - f.resist[i]!) * p;
      d.exposed[i] = f.exposed[i]! + (to.exposed[i]! - f.exposed[i]!) * p;
      d.doped[i] = f.doped[i]! + (to.doped[i]! - f.doped[i]!) * p;
      d.film2[i] = f.film2[i]! + (to.film2[i]! - f.film2[i]!) * p;
      d.lift[i] = f.lift[i]! + (to.lift[i]! - f.lift[i]!) * smooth((u - 0.6) / 0.4);
      d.ion[i] = f.ion[i]! + (to.ion[i]! - f.ion[i]!) * p;
    }
    w.sec.draw(d);
    // 효과
    const live = u < 0.88;
    const bath = w.bath.material as THREE.MeshBasicMaterial;
    w.bath.visible = false;
    w.rain.on = false;
    w.nozzle.visible = false;
    w.stream.visible = false;
    switch (a.step) {
      case 'film':
      case 'restack':
        w.rain.on = live;
        w.rain.style(a.step === 'film' ? 0xbfe8ff : 0xd0c6ff, 0.09, 1.6);
        break;
      case 'coat': {
        w.nozzle.visible = u < 0.9;
        w.stream.visible = u < 0.55;
        const y0 = 3.0;
        const y1 = w.sec.topAt(0);
        w.stream.scale.y = Math.max(0.01, y0 - y1);
        w.stream.position.set(0, (y0 + y1) / 2, 0);
        w.wafer.paint(to, 0.15 + 0.85 * smooth(u / 0.8));
        break;
      }
      case 'develop':
        w.bath.visible = live;
        bath.color.setHex(0x4fb3ff);
        bath.opacity = 0.3 * smooth(u / 0.15) * (1 - smooth((u - 0.75) / 0.13));
        break;
      case 'etch':
        w.bath.visible = live;
        bath.color.setHex(0xb070ff);
        bath.opacity = (0.16 + 0.05 * Math.sin(t * 14)) * smooth(u / 0.15) * (1 - smooth((u - 0.75) / 0.13));
        w.rain.on = live;
        w.rain.style(0xe0b0ff, 0.08, 4.5);
        break;
      case 'strip':
        w.bath.visible = live;
        bath.color.setHex(0x9fe8a8);
        bath.opacity = 0.26 * smooth(u / 0.15) * (1 - smooth((u - 0.75) / 0.13));
        break;
      case 'implant':
        w.rain.on = live;
        w.rain.style(0xff7ad0, 0.07, 8);
        break;
      default:
        break;
    }
  }

  private fxOff(): void {
    const w = this.w;
    if (!w) return;
    w.bath.visible = false;
    w.rain.on = false;
    w.rain.update(0, () => 0);
    w.nozzle.visible = false;
    w.stream.visible = false;
    w.sec.draw(this.disp);
  }

  // ───────── 카메라 ─────────

  private view(): { look: THREE.Vector3; dist: number; yaw: number; pitch: number } {
    const m = this.mode;
    const st = this.anim?.step;
    if (m === 'menu') return { look: new THREE.Vector3(-3.4, 4.0, 0), dist: 36, yaw: 0.3 + Math.sin(this.modeT * 0.06) * 0.2, pitch: 0.34 };
    if (m === 'align' || (st === 'expose' && !this.anim?.fast)) return { look: new THREE.Vector3(0, (LAMP_Y - 2.4) / 2, 0), dist: 32, yaw: 0.26, pitch: 0.1 };
    if (st === 'coat') return { look: new THREE.Vector3(-5.6, 0.4, 0.4), dist: 21, yaw: 0.3, pitch: 0.32 };
    if (m === 'result') return { look: new THREE.Vector3(0, -0.4, 0), dist: 17, yaw: 0.25 + Math.sin(this.modeT * 0.2) * 0.2, pitch: 0.28 };
    return { look: new THREE.Vector3(0, -0.3, 0), dist: 16.5, yaw: 0.22, pitch: 0.3 };
  }

  private updCamera(dt: number): void {
    const cam = this.kit.camera;
    const v = this.view();
    const phone = window.innerWidth < 760;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const dist = v.dist * this.zoom * (phone ? (asp < 0.6 ? 1.6 : 1.35) : 1);
    const yaw = v.yaw + this.yawOff;
    const pitch = clamp(v.pitch + this.pitchOff, -0.2, 1.25);
    const look = v.look.clone();
    if (phone) look.y -= dist * 0.11;
    else look.x += dist * 0.12;
    const cp = Math.cos(pitch);
    const want = new THREE.Vector3(look.x + Math.sin(yaw) * cp * dist, look.y + Math.sin(pitch) * dist, look.z + Math.cos(yaw) * cp * dist);
    want.y = Math.max(-2.6, want.y);
    if (!this.camInit) {
      this.camPos.copy(want);
      this.camLook.copy(look);
      this.camInit = true;
    } else {
      this.camPos.lerp(want, 1 - Math.exp(-dt * 2.4));
      this.camLook.lerp(look, 1 - Math.exp(-dt * 3.2));
    }
    cam.position.copy(this.camPos);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.camLook);
    cam.updateMatrixWorld();
  }

  // ───────── 검증 훅 ─────────

  private installHook(): void {
    window.__fab = {
      state: () => ({
        mode: this.mode,
        level: this.level,
        demo: this.demo,
        placed: [...this.placed],
        deck: [...this.deck],
        anim: this.anim ? { step: this.anim.step, t: +this.anim.t.toFixed(2), reason: this.anim.reason, fast: this.anim.fast } : null,
        fail: this.failReason,
        maskOff: +this.maskOff.toFixed(2),
        aligned: this.aligned(),
        shift: +this.sec.shift.toFixed(3),
        bad: mismatchCols(this.sec).length,
        doped: Array.from(this.sec.doped).filter((v) => v > 0.5).length,
        filmCols: Array.from(this.sec.film).filter((v) => v > 0.5).length,
        resistCols: Array.from(this.sec.resist).filter((v) => v > 0.5).length,
        calls: (window.__museum?.info() as { calls?: number } | undefined)?.calls ?? -1
      }),
      start: (lv, demo) => {
        this.level = (lv ? 1 : 0) as Level;
        this.start(demo);
      },
      pick: (s) => this.pick(s as StepId),
      mask: (v) => {
        this.setMask(v);
        this.alignSlider?.set(this.maskOff);
      },
      shoot: () => this.shoot(),
      retry: () => this.retry(),
      menu: () => this.toMenu(),
      speed: (k) => (this.timeMul = Math.max(0.1, k))
    };
  }
}

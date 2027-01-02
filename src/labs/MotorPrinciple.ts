// 탐구 실험 — 모터의 원리(#/lab/motor): 직류 모터와 브러시 없는 모터
// 단계 단추를 누르면 그 단계만 천천히 재생하고 멈춘다. 각도 스크러버로 직접 돌려 보거나 계속 돌릴 수 있다.
// 전류·자기장·힘의 방향과 회전력은 모두 motor/physics.ts 의 계산에서 나온다. window.__mt 는 검사용.

import * as THREE from 'three';
import type { AppMode, ModeContext } from '../modes/types';
import { el, button } from '../modes/dom';
import { LabLabels, type LabelSpec } from './common/labels';
import { DcModel } from './motor/dcModel';
import { BlModel } from './motor/blModel';
import { buildGraph, type Graph } from './motor/graph';
import {
  COMPARE_ROWS,
  KEY_LINE,
  LEGEND,
  MOTOR_NAME,
  NOTE,
  NO_COMM_LINE,
  QUIZ,
  STAGE_EDGES,
  STAGE_SHORT,
  blStage,
  dcStage,
  loopText,
  stageShort,
  type MotorKind,
  type StageText
} from './motor/data';
import { BL_STEPS, D2R, DC_DEFAULT, blSpin, blState, blStepFor, dcDirection, dcState, dcStep, mod360, type CoilCount, type DcConfig, type MagnetLevel, type Turns } from './motor/physics';

type PlayMode = 'idle' | 'stage' | 'loop';
type ViewId = 'all' | 'near' | 'side';
type SpeedId = 'slow' | 'mid' | 'fast';

const STAGE_SPEED = 38; // °/s
const DEAD_SPEED = 11; // 죽은 점 단계는 더 천천히
const SPEED: Record<SpeedId, { name: string; stage: number; loop: number }> = {
  slow: { name: '느리게', stage: 0.5, loop: 0.35 },
  mid: { name: '보통', stage: 1, loop: 1 },
  fast: { name: '빠르게', stage: 2, loop: 2 }
};
const DOT_SPEED = 0.62; // 3 V 전류일 때 전류 점이 1초에 가는 거리
const VIEWS: Record<MotorKind, [ViewId, string][]> = {
  dc: [
    ['all', '전체'],
    ['near', '정류자 가까이'],
    ['side', '옆에서']
  ],
  bl: [
    ['all', '전체'],
    ['near', '자석 가까이'],
    ['side', '옆에서']
  ]
};

interface Seg<T> {
  el: HTMLElement;
  set(v: T): void;
  disable(on: boolean): void;
}

export class MotorPrinciple implements AppMode {
  private ctx: ModeContext | null = null;
  private dc: DcModel | null = null;
  private bl: BlModel | null = null;
  private kind: MotorKind = 'dc';
  private cfg: DcConfig = { ...DC_DEFAULT };
  private blReverse = false;
  /** 쌓이는 각도(°, 앞에서 볼 때 시계 방향 +). 브러시 없는 모터는 자석 각 = th − 90 */
  private th = 0;
  private om = 0;
  private play: PlayMode = 'idle';
  private stageIdx = 0;
  private speed: SpeedId = 'mid';
  private view: ViewId = 'all';
  private hand = false;
  private stillT = 0;

  private shown = '';
  private quiz = false;
  private quizIdx = 0;
  private quizScore = 0;
  private picked: number | null = null;

  private wrap: HTMLElement | null = null;
  private dock!: HTMLElement;
  private guide!: HTMLElement;
  private ctrl!: HTMLElement;
  private ctrlRow!: HTMLElement;
  private side!: HTMLElement;
  private float!: HTMLElement;
  private floatKey = '';
  private labels: LabLabels | null = null;
  private bounds = { x0: 0, y0: 0, x1: 0, y1: 0 };
  private segBtns: HTMLButtonElement[] = [];
  private stageBtns: HTMLButtonElement[] = [];
  private stageWrap!: HTMLElement;
  private scrub!: HTMLInputElement;
  private angleOut!: HTMLElement;
  private revOut!: HTMLElement;
  private speedSeg!: Seg<SpeedId>;
  private viewBox!: HTMLElement;
  private viewSeg: Seg<ViewId> | null = null;
  private loopBtn: HTMLButtonElement | null = null;
  private status = new Map<string, HTMLElement>();
  private lastStatus = '';
  private graph: Graph | null = null;
  private graphBox: HTMLElement | null = null;
  private syncTune: (() => void) | null = null;
  private dragging = false;

  private savedMinDist = 2;
  private viewKey = '';
  private frameT = 0;
  private lastW = 0;
  private lastH = 0;

  private onKey = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    if (e.key === 'ArrowRight') this.step(1);
    else if (e.key === 'ArrowLeft') this.step(-1);
    else if (e.key === ' ' && !(t && t.tagName === 'BUTTON')) this.setLoop(this.play !== 'loop');
    else return;
    e.preventDefault();
  };

  private onResize = (): void => this.fly(false);

  // ───────────────────────── 생명주기 ─────────────────────────

  enter(ctx: ModeContext): void {
    this.ctx = ctx;
    this.cfg = { ...DC_DEFAULT };
    this.blReverse = false;
    this.speed = 'mid';
    this.view = 'all';
    this.hand = false;
    this.quiz = false;
    this.savedMinDist = ctx.sceneMgr.controls.minDistance;
    ctx.sceneMgr.controls.minDistance = 1.5;
    this.buildDom(ctx.root);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('resize', this.onResize);
    const q = new URLSearchParams(location.search);
    this.setKind(q.get('mtkind') === 'bl' ? 'bl' : 'dc', true);
    this.applyQuery(q);
    this.install();
  }

  exit(): void {
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('resize', this.onResize);
    const ctx = this.ctx;
    if (ctx) {
      ctx.sceneMgr.camera.clearViewOffset();
      ctx.sceneMgr.controls.minDistance = this.savedMinDist;
    }
    this.dropModel();
    this.labels?.dispose();
    this.labels = null;
    this.wrap?.remove();
    this.wrap = null;
    this.segBtns = [];
    this.stageBtns = [];
    this.status.clear();
    this.graph = null;
    this.graphBox = null;
    this.loopBtn = null;
    this.viewSeg = null;
    this.syncTune = null;
    this.viewKey = '';
    this.floatKey = '';
    this.lastW = 0;
    this.shown = '';
    this.lastStatus = '';
    this.play = 'idle';
    delete (window as unknown as Record<string, unknown>).__mt;
    this.ctx = null;
  }

  private dropModel(): void {
    for (const m of [this.dc, this.bl]) {
      if (!m) continue;
      this.ctx?.sceneMgr.remove(m.root);
      m.dispose();
    }
    this.dc = null;
    this.bl = null;
  }

  private setKind(kind: MotorKind, first = false): void {
    const ctx = this.ctx;
    if (!ctx || (!first && kind === this.kind)) return;
    this.kind = kind;
    this.dropModel();
    if (kind === 'dc') {
      this.dc = new DcModel(this.cfg);
      this.dc.setHand(this.hand);
      ctx.sceneMgr.add(this.dc.root);
    } else {
      this.bl = new BlModel();
      this.bl.configure(this.cfg.volt, this.blReverse);
      ctx.sceneMgr.add(this.bl.root);
    }
    this.segBtns.forEach((b, i) => {
      const on = (i === 0) === (kind === 'dc');
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', String(on));
    });
    this.quiz = false;
    this.view = 'all';
    this.buildStages();
    this.buildViews();
    this.buildSide();
    this.setLabels();
    this.playStage(0);
    this.fly(first);
  }

  // ───────────────────────── 각도 ─────────────────────────

  private dir(): 1 | -1 {
    return this.kind === 'dc' ? dcDirection(this.cfg) : this.blReverse ? -1 : 1;
  }

  /** 도는 방향으로 잰 "돌아간 각도" 0~360 */
  private get p(): number {
    return mod360(this.dir() * this.th);
  }

  private setP(p: number): void {
    this.th = this.dir() * p;
    this.om = 0;
  }

  private stageAt(p: number): number {
    const e = STAGE_EDGES[this.kind];
    for (let i = 0; i < e.length - 2; i++) if (p < e[i + 1]!) return i;
    return e.length - 2;
  }

  // ───────────────────────── DOM ─────────────────────────

  private segmented<T extends string | number>(label: string, items: [T, string][], value: T, onPick: (v: T) => void): Seg<T> {
    const box = el('div', 'mt-opts');
    box.setAttribute('role', 'radiogroup');
    box.setAttribute('aria-label', label);
    const btns = items.map(([v, name]) => {
      const b = button('mt-opt', name, () => onPick(v));
      b.setAttribute('role', 'radio');
      box.append(b);
      return { v, b };
    });
    const set = (v: T): void =>
      btns.forEach((x) => {
        x.b.classList.toggle('is-on', x.v === v);
        x.b.setAttribute('aria-checked', String(x.v === v));
      });
    set(value);
    return { el: box, set, disable: (on) => btns.forEach((x) => (x.b.disabled = on)) };
  }

  private buildDom(root: HTMLElement): void {
    const wrap = el('div', 'mt-wrap');
    this.wrap = wrap;
    this.dock = el('div', 'mt-dock');

    const seg = el('div', 'mt-seg mt-panel');
    seg.setAttribute('role', 'radiogroup');
    seg.setAttribute('aria-label', '모터 종류');
    for (const k of ['dc', 'bl'] as MotorKind[]) {
      const b = el('button', 'mt-seg-b', MOTOR_NAME[k]);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.addEventListener('click', () => this.setKind(k));
      this.segBtns.push(b);
      seg.append(b);
    }
    this.guide = el('section', 'mt-guide mt-panel');
    this.guide.setAttribute('aria-live', 'polite');
    this.ctrl = this.buildCtrl();
    this.side = el('aside', 'mt-side mt-panel');
    this.dock.append(seg, this.ctrl, this.guide, this.side);
    this.float = el('div', 'mt-float');
    this.float.hidden = true;
    wrap.append(this.float, this.dock);
    root.append(wrap);
    const labels = new LabLabels(this.ctx!, wrap, { bounds: () => this.bounds });
    this.labels = labels;
    this.ctrlRow.append(labels.button);
  }

  private buildCtrl(): HTMLElement {
    const p = el('section', 'mt-ctrl mt-panel');
    p.setAttribute('aria-label', '단계 선택과 돌리기 조작');
    this.stageWrap = el('div', 'mt-strokes');
    this.stageWrap.setAttribute('role', 'group');
    this.stageWrap.setAttribute('aria-label', '단계');
    p.append(this.stageWrap);

    const row = el('div', 'mt-row');
    const sc = el('label', 'mt-scrub');
    const top = el('span', 'mt-scrub-top');
    this.angleOut = el('span', 'mt-angle');
    this.revOut = el('span', 'mt-rev');
    top.append(el('span', 'mt-field-l', '돌아간 각도'), this.angleOut, this.revOut);
    this.scrub = el('input', 'mt-range');
    this.scrub.type = 'range';
    this.scrub.min = '0';
    this.scrub.max = '360';
    this.scrub.step = '1';
    this.scrub.setAttribute('aria-label', '돌아간 각도 — 끌어서 직접 돌려 보기');
    this.scrub.addEventListener('input', () => {
      this.dragging = true;
      this.setLoop(false);
      this.play = 'idle';
      this.setP(Math.min(Number(this.scrub.value), 359.99));
      if (this.quiz) this.leaveQuiz();
    });
    this.scrub.addEventListener('change', () => (this.dragging = false));
    this.scrub.addEventListener('pointerup', () => (this.dragging = false));
    const ticks = el('span', 'mt-ticks');
    for (const t of ['0°', '90°', '180°', '270°', '360°']) ticks.append(el('span', undefined, t));
    sc.append(top, this.scrub, ticks);

    const sp = el('div', 'mt-speed');
    this.speedSeg = this.segmented<SpeedId>('재생 속도', (Object.keys(SPEED) as SpeedId[]).map((k) => [k, SPEED[k].name]), this.speed, (v) => {
      this.speed = v;
      this.speedSeg.set(v);
    });
    sp.append(el('span', 'mt-field-l', '속도'), this.speedSeg.el);
    this.viewBox = el('div', 'mt-speed mt-views');
    row.append(sc, sp, this.viewBox);
    this.ctrlRow = row;
    p.append(row);
    return p;
  }

  private buildViews(): void {
    const s = this.segmented<ViewId>('보기', VIEWS[this.kind], this.view, (v) => this.setView(v));
    this.viewSeg = s;
    this.viewBox.replaceChildren(el('span', 'mt-field-l', '보기'), s.el);
  }

  private setView(v: ViewId): void {
    this.view = v;
    this.viewSeg?.set(v);
    this.fly(false);
  }

  private buildStages(): void {
    const list = stageShort(this.kind, this.cfg);
    this.stageWrap.replaceChildren();
    this.stageWrap.style.setProperty('--n', String(list.length));
    this.stageBtns = list.map((s, i) => {
      const b = el('button', 'mt-stroke');
      b.type = 'button';
      b.append(el('span', 'mt-stroke-fill'), el('span', 'mt-stroke-n', String(i + 1)), el('span', 'mt-stroke-l', s));
      b.setAttribute('aria-label', `${i + 1}단계 ${s} 재생`);
      b.addEventListener('click', () => this.playStage(i));
      this.stageWrap.append(b);
      return b;
    });
  }

  private buildSide(): void {
    const s = this.side;
    s.replaceChildren();
    const key = el('div', 'mt-key');
    const k = KEY_LINE[this.kind];
    key.append(el('strong', 'mt-key-s', k.strong), el('span', 'mt-key-r', k.rest));
    s.append(key, this.buildTune());

    const lg = el('div', 'mt-legend');
    for (const it of LEGEND[this.kind]) {
      const row = el('span', 'mt-legend-i');
      const dot = el('span', 'mt-dot');
      dot.style.background = `#${it.color.toString(16).padStart(6, '0')}`;
      row.append(dot, el('span', undefined, it.text));
      lg.append(row);
    }
    this.graphBox = el('div', 'mt-graph-box');
    s.append(this.graphBox, lg);
    this.buildGraphBox();

    const cmp = el('details', 'mt-cmp');
    if (window.innerWidth >= 1100) cmp.open = true;
    const tbl = el('div', 'mt-cmp-t');
    tbl.setAttribute('role', 'table');
    const dcCur = this.kind === 'dc' ? 'is-cur' : undefined;
    const blCur = this.kind === 'bl' ? 'is-cur' : undefined;
    const head = el('div', 'mt-cmp-r is-head');
    head.setAttribute('role', 'row');
    head.append(el('span', undefined, ''), el('span', dcCur, '직류 모터(브러시 있음)'), el('span', blCur, '브러시 없는 모터'));
    tbl.append(head);
    for (const r of COMPARE_ROWS) {
      const row = el('div', 'mt-cmp-r');
      row.setAttribute('role', 'row');
      row.append(el('span', 'mt-cmp-l', r.label), el('span', dcCur, r.dc), el('span', blCur, r.bl));
      tbl.append(row);
    }
    cmp.append(el('summary', 'mt-cmp-s', '두 모터 비교'), tbl);
    s.append(cmp, button('mt-btn mt-quiz-b', '확인 문제 풀기', () => this.startQuiz()), el('p', 'mt-note', NOTE[this.kind]));
  }

  private buildGraphBox(): void {
    const b = this.graphBox;
    if (!b) return;
    const dc = this.kind === 'dc';
    this.graph = buildGraph({ kind: this.kind, dc: this.cfg, dir: this.dir(), reverse: this.blReverse });
    const h = el('div', 'mt-h-row');
    h.append(el('h3', 'mt-h3', '각도에 따른 회전력'), el('span', 'mt-pill', '모양 비교'));
    const note = dc
      ? '아래 띠는 보라 띠를 두른 코일 속 전류 방향이에요. 흰 칸에서는 이 코일에 전류가 흐르지 않아요.'
      : '아래 띠는 켜진 코일이에요. 「1S 3N」은 1번 코일이 S극, 3번 코일이 N극이라는 뜻이에요.';
    b.replaceChildren(h, this.graph.el, el('p', 'mt-note', note));
  }

  // ── 직접 바꿔 보기 ──

  private buildTune(): HTMLElement {
    const box = el('div', 'mt-tune');
    box.append(el('h3', 'mt-h3', '직접 바꿔 보기'));
    const row = (label: string, c: HTMLElement): void => {
      const r = el('div', 'mt-tune-r');
      r.append(el('span', 'mt-field-l', label), c);
      box.append(r);
    };
    // 전압
    const v = el('label', 'mt-volt');
    const out = el('span', 'mt-angle');
    const vt = el('span', 'mt-scrub-top');
    vt.append(el('span', 'mt-field-l', '전압'), out);
    const vr = el('input', 'mt-range');
    vr.type = 'range';
    vr.min = '0';
    vr.max = '6';
    vr.step = '1.5';
    vr.setAttribute('aria-label', '전압(볼트) — 1.5 V 전지를 더하기');
    vr.addEventListener('input', () => this.setCfg({ volt: Number(vr.value) }));
    v.append(vt, vr);
    box.append(v);

    const syncs: (() => void)[] = [
      () => {
        const n = Math.round(this.cfg.volt / 1.5);
        vr.value = String(this.cfg.volt);
        out.textContent = n ? `${this.cfg.volt} V · 전지 ${n}개` : '0 V · 스위치 끔';
      }
    ];
    const toggle = (text: string, get: () => boolean, set: (on: boolean) => void): HTMLButtonElement => {
      const b = button('mt-tog', text, () => set(!get()));
      syncs.push(() => {
        b.classList.toggle('is-on', get());
        b.setAttribute('aria-pressed', String(get()));
      });
      return b;
    };
    if (this.kind === 'dc') {
      const flips = el('div', 'mt-togs');
      flips.append(
        toggle('전지 뒤집기', () => this.cfg.battFlip, (on) => this.setCfg({ battFlip: on }, true)),
        toggle('자석 뒤집기', () => this.cfg.magFlip, (on) => this.setCfg({ magFlip: on }, true))
      );
      box.append(flips);
      const coils = this.segmented<CoilCount>('코일 수', [[1, '1개'], [2, '2개'], [3, '3개']], this.cfg.coils, (x) => this.setCfg({ coils: x }));
      const turns = this.segmented<Turns>('감은 수', [[1, '적게'], [2, '보통'], [4, '많이']], this.cfg.turns, (x) => this.setCfg({ turns: x }));
      const mag = this.segmented<MagnetLevel>('자석 세기', [['weak', '약'], ['mid', '보통'], ['strong', '강']], this.cfg.magnet, (x) => this.setCfg({ magnet: x }));
      row('코일 수', coils.el);
      row('감은 수', turns.el);
      row('자석 세기', mag.el);
      syncs.push(() => {
        coils.set(this.cfg.coils);
        coils.disable(!this.cfg.commutator);
        turns.set(this.cfg.turns);
        mag.set(this.cfg.magnet);
      });
      const more = el('div', 'mt-togs');
      more.append(
        toggle('정류자 없애 보기', () => !this.cfg.commutator, (on) => this.setNoComm(on)),
        toggle('왼손 법칙 보기', () => this.hand, (on) => this.setHand(on))
      );
      box.append(more);
    } else {
      const t = el('div', 'mt-togs is-1');
      t.append(
        toggle('켜는 차례 거꾸로(반대로 돌리기)', () => this.blReverse, (on) => this.setReverse(on))
      );
      box.append(t);
    }
    this.syncTune = () => syncs.forEach((f) => f());
    this.syncTune();
    return box;
  }

  /** 값을 바꾼다. spin = 바꾸자마자 계속 돌려 도는 방향을 보여 준다 */
  private setCfg(patch: Partial<DcConfig>, spin = false): void {
    const was = this.cfg;
    this.cfg = { ...this.cfg, ...patch };
    this.dc?.configure(this.cfg);
    this.bl?.configure(this.cfg.volt, this.blReverse);
    const shape = (c: DcConfig): string => `${c.coils}|${c.commutator}|${c.battFlip}|${c.magFlip}`;
    if (shape(was) !== shape(this.cfg)) {
      this.buildGraphBox();
      this.setLabels();
      stageShort(this.kind, this.cfg).forEach((t, i) => {
        const e = this.stageBtns[i]?.querySelector('.mt-stroke-l');
        if (e) e.textContent = t;
      });
    }
    this.syncTune?.();
    this.shown = '';
    this.stillT = 0;
    if (spin && this.cfg.volt > 0) this.setLoop(true);
  }

  private setNoComm(on: boolean): void {
    this.setP(0);
    this.setCfg({ commutator: !on, coils: on ? 1 : this.cfg.coils }, true);
  }

  private setHand(on: boolean): void {
    this.hand = on;
    this.dc?.setHand(on);
    this.syncTune?.();
    this.setView('all');
  }

  private setReverse(on: boolean): void {
    this.blReverse = on;
    this.bl?.configure(this.cfg.volt, on);
    this.buildGraphBox();
    this.syncTune?.();
    this.shown = '';
    if (this.cfg.volt > 0) this.setLoop(true);
  }

  // ───────────────────────── 재생 ─────────────────────────

  private playStage(i: number): void {
    const n = STAGE_SHORT[this.kind].length;
    const k = ((i % n) + n) % n;
    if (this.quiz) this.leaveQuiz();
    this.setLoop(false);
    this.stageIdx = k;
    this.setP(STAGE_EDGES[this.kind][k]!);
    this.shown = '';
    if (this.cfg.volt > 0) this.play = 'stage';
    else {
      this.play = 'idle';
      this.ctx?.toast('전압이 0 V라서 돌지 않아요. 전압을 올려 보세요.', 'info');
    }
  }

  private step(d: number): void {
    this.playStage(this.stageAt(this.p) + d);
  }

  private setLoop(on: boolean): void {
    if (on) {
      if (this.quiz) this.leaveQuiz();
      this.play = 'loop';
      this.stillT = 0;
    } else if (this.play === 'loop') {
      this.play = 'idle';
      this.om = 0;
    }
    if (this.loopBtn) {
      this.loopBtn.classList.toggle('is-on', on);
      this.loopBtn.setAttribute('aria-pressed', String(on));
      this.loopBtn.textContent = on ? '멈춤' : '계속 돌리기';
    }
  }

  /** 멈춘 코일을 손으로 살짝 밀기 */
  private push(): void {
    this.om = this.dir() * 2.2;
    this.stillT = 0;
    this.setLoop(true);
  }

  // ───────────────────────── 안내 패널 ─────────────────────────

  private stageText(i: number): StageText {
    if (this.kind === 'dc') return dcStage(i, { dir: this.dir(), coils: this.cfg.coils, commutator: this.cfg.commutator });
    const poles = BL_STEPS[blStepFor(this.th - 90, this.blReverse)]!;
    return blStage(i, { reverse: this.blReverse, s: poles.indexOf(-1) + 1, n: poles.indexOf(1) + 1 });
  }

  private renderGuide(i: number): void {
    const g = this.guide;
    g.replaceChildren();
    this.status.clear();
    this.lastStatus = '';
    this.loopBtn = null;
    if (this.quiz) {
      this.renderQuiz();
      if (window.innerWidth < 1100) {
        const sticky = this.stageWrap.getBoundingClientRect().height;
        this.dock.scrollTo({ top: Math.max(0, this.guide.offsetTop - sticky - 8) });
      }
      return;
    }
    const loopNow = i < 0;
    const s = loopNow ? loopText(this.kind, this.cfg) : this.stageText(i);
    const head = el('div', 'mt-head');
    head.append(el('span', 'mt-badge', loopNow ? '↻' : String(i + 1)));
    const ht = el('div', 'mt-head-t');
    ht.append(el('span', 'mt-eyebrow', loopNow ? MOTOR_NAME[this.kind] : `${MOTOR_NAME[this.kind]} · 단계 ${i + 1} / ${STAGE_SHORT[this.kind].length}`), el('h2', 'mt-title', s.title));
    head.append(ht);
    g.append(head, el('p', 'mt-body', s.body), el('p', 'mt-point', s.key));

    const grid = el('dl', 'mt-status');
    const rows: [string, string][] =
      this.kind === 'dc'
        ? [['cur', '보라 띠 코일의 전류'], ['tq', '회전력'], ['l', '왼쪽 변이 받는 힘'], ['r', '오른쪽 변이 받는 힘'], ['dir', '도는 방향'], ['rpm', '빠르기']]
        : [['s', 'S극이 된 코일'], ['n', 'N극이 된 코일'], ['dir', '도는 방향'], ['rpm', '빠르기']];
    for (const [key, label] of rows) {
      const row = el('div', 'mt-st');
      const v = el('dd', 'mt-st-v');
      row.append(el('dt', 'mt-st-l', label), v);
      grid.append(row);
      this.status.set(key, v);
    }
    g.append(grid);
    if (this.kind === 'dc' && !this.cfg.commutator) g.append(el('p', 'mt-warn', NO_COMM_LINE));

    const nav = el('div', 'mt-nav');
    const on = this.play === 'loop';
    const loop = button(`mt-btn${on ? ' is-on' : ''}`, on ? '멈춤' : '계속 돌리기', () => this.setLoop(this.play !== 'loop'));
    loop.setAttribute('aria-pressed', String(on));
    this.loopBtn = loop;
    nav.append(button('mt-btn', '이전 단계', () => this.step(-1)), loop, button('mt-btn is-primary', '다음 단계', () => this.step(1)));
    g.append(nav);
  }

  private refreshStatus(): void {
    const v: Record<string, [string, string]> = {};
    const on = this.cfg.volt > 0;
    const dirTxt = (d: number): string => (d > 0 ? '↻ 시계 방향' : '↺ 시계 반대 방향');
    if (this.kind === 'dc') {
      const st = this.dc!.st;
      const d = this.dir();
      const c0 = st.coils[0]!;
      const fwd = dcState(0, { ...this.cfg, volt: 3, coils: 1 }).coils[0]!.sign;
      v.cur = !on ? ['스위치 꺼짐', 'is-closed'] : c0.sign === 0 ? [this.cfg.coils > 1 ? '다른 코일로 흐름' : '끊김', 'is-closed'] : c0.sign === fwd ? ['정방향', 'is-open'] : ['역방향', 'is-rev'];
      const t = st.shape * d;
      v.tq = !on || Math.abs(t) < 0.035 ? ['0', 'is-closed'] : t < 0 ? ['거꾸로 민다', 'is-fire'] : t > 0.93 ? ['가장 큼', 'is-open'] : t > 0.5 ? ['큼', 'is-open'] : ['작음', 'is-move'];
      // 지금 왼쪽·오른쪽에 와 있는 변의 힘(전류를 가장 많이 받는 코일)
      const s = st.coils.reduce((a, b) => (b.share > a.share ? b : a));
      const aLeft = Math.cos(s.t * D2R) >= 0;
      const ft = (y: number): [string, string] => (!on || Math.abs(y) < 1e-6 ? ['없음', 'is-closed'] : y > 0 ? ['↑ 위로', 'is-fire'] : ['↓ 아래로', 'is-fire']);
      v.l = ft(aLeft ? s.fa[1] : s.fb[1]);
      v.r = ft(aLeft ? s.fb[1] : s.fa[1]);
    } else {
      const poles = this.bl!.st.poles;
      v.s = on ? [`${poles.indexOf(-1) + 1}번(당김)`, 'is-move'] : ['없음', 'is-closed'];
      v.n = on ? [`${poles.indexOf(1) + 1}번(밀기)`, 'is-fire'] : ['없음', 'is-closed'];
    }
    const loop = this.play === 'loop';
    const moving = loop ? Math.abs(this.om) > 0.05 : this.play === 'stage';
    v.dir = moving ? [dirTxt(loop ? this.om : this.dir()), 'is-move'] : ['멈춤', 'is-closed'];
    v.rpm = !moving ? ['—', 'is-closed'] : loop ? [`1초에 ${(Math.round((Math.abs(this.om) / (2 * Math.PI)) * 10) / 10).toFixed(1)}바퀴`, 'is-move'] : ['천천히 보는 중', 'is-move'];
    const key = JSON.stringify(v);
    if (key === this.lastStatus) return;
    this.lastStatus = key;
    for (const [k, [t, cls]] of Object.entries(v)) {
      const e = this.status.get(k);
      if (!e) continue;
      e.textContent = t;
      e.className = `mt-st-v ${cls}`;
    }
  }

  /** 3D 위에 뜨는 짧은 알림: 죽은 점에 멈춤 / 정류자 없음 / 전압 0 */
  private updateFloat(): void {
    let key = '';
    if (this.play === 'loop' && !this.quiz) {
      if (this.cfg.volt <= 0) key = Math.abs(this.om) < 0.05 ? 'volt' : '';
      else if (this.kind === 'dc' && !this.cfg.commutator) key = this.stillT > 0.5 ? 'nocomm' : 'nocomm-run';
      else if (this.stillT > 0.5) key = 'dead';
    }
    if (key === this.floatKey) return;
    this.floatKey = key;
    const f = this.float;
    f.hidden = key === '';
    this.frameT = 1;
    f.replaceChildren();
    if (key === 'volt') f.append(el('span', undefined, '전압이 0 V예요. 전압을 올리면 돌아요.'));
    if (key === 'dead') f.append(el('span', undefined, '죽은 점에 멈춰 있어요. 살짝 밀어 주세요.'), button('mt-btn is-primary', '살짝 밀기', () => this.push()));
    if (key === 'nocomm-run') f.append(el('span', undefined, '정류자가 없으면 코일이 되돌아와 흔들려요.'));
    if (key === 'nocomm')
      f.append(
        el('span', undefined, `수직으로 선 채 멈췄어요. ${NO_COMM_LINE}.`),
        button('mt-btn', '살짝 밀기', () => this.push()),
        button('mt-btn is-primary', '정류자 달기', () => this.setNoComm(false))
      );
  }

  // ───────────────────────── 확인 문제 ─────────────────────────

  private startQuiz(): void {
    this.setLoop(false);
    this.play = 'idle';
    this.quiz = true;
    this.quizIdx = 0;
    this.quizScore = 0;
    this.picked = null;
    this.renderGuide(0);
    this.guide.scrollTop = 0;
  }

  private leaveQuiz(): void {
    this.quiz = false;
    this.shown = '';
  }

  private renderQuiz(): void {
    const g = this.guide;
    const head = el('div', 'mt-head');
    head.append(el('span', 'mt-badge', '?'));
    const ht = el('div', 'mt-head-t');
    ht.append(el('span', 'mt-eyebrow', '모터의 원리'), el('h2', 'mt-title', '확인 문제'));
    head.append(ht);
    g.append(head);
    const q = QUIZ[this.quizIdx];
    if (!q) {
      g.append(el('p', 'mt-score', `${QUIZ.length}문제 중 ${this.quizScore}문제 맞혔어요`));
      g.append(el('p', 'mt-body', this.quizScore === QUIZ.length ? '완벽해요! 모터가 도는 까닭을 잘 알고 있어요.' : '틀린 문제는 단계 단추를 눌러 다시 살펴보세요.'));
      const nav = el('div', 'mt-nav is-2');
      nav.append(
        button('mt-btn', '다시 풀기', () => this.startQuiz()),
        button('mt-btn is-primary', '모터로 돌아가기', () => {
          this.leaveQuiz();
          this.playStage(0);
        })
      );
      g.append(nav);
      return;
    }
    const done = this.picked !== null;
    g.append(el('p', 'mt-quiz-n', `문제 ${this.quizIdx + 1} / ${QUIZ.length}`), el('p', 'mt-quiz-q', q.q));
    const list = el('div', 'mt-choices');
    q.choices.forEach((c, i) => {
      const b = el('button', 'mt-choice');
      b.type = 'button';
      b.append(el('span', 'mt-choice-k', String(i + 1)), el('span', undefined, c));
      if (done) {
        b.disabled = true;
        if (i === q.answer) b.classList.add('is-correct');
        else if (i === this.picked) b.classList.add('is-wrong');
      }
      b.addEventListener('click', () => {
        if (this.picked !== null) return;
        this.picked = i;
        const ok = i === q.answer;
        if (ok) this.quizScore++;
        this.ctx?.playSound(ok ? 'ok' : 'wrong');
        this.renderGuide(0);
      });
      list.append(b);
    });
    g.append(list);
    if (done) {
      const ok = this.picked === q.answer;
      const fb = el('div', `mt-fb ${ok ? 'is-ok' : 'is-bad'}`);
      fb.append(el('strong', undefined, ok ? '정답이에요!' : `아쉬워요. 정답: ${q.choices[q.answer] ?? ''}`), el('span', undefined, q.explain));
      const nx = button('mt-btn is-primary mt-next', this.quizIdx + 1 >= QUIZ.length ? '결과 보기' : '다음 문제', () => {
        this.quizIdx++;
        this.picked = null;
        this.renderGuide(0);
      });
      g.append(fb, nx);
      nx.focus({ preventScroll: true });
    }
    g.append(button('mt-btn mt-small', '모터로 돌아가기', () => this.leaveQuiz()));
  }

  // ───────────────────────── 카메라 ─────────────────────────

  private fly(immediate: boolean): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const dc = this.kind === 'dc';
    // [방위각, 높이각, 거리, 바라보는 점]
    const V: Record<ViewId, [number, number, number, [number, number, number]]> = dc
      ? {
          all: this.hand ? [31, 26, 11.2, [-0.2, 1.5, 0.6]] : [20, 34, 10.2, [0, 1.0, 0.75]],
          near: [20, 24, 4.3, [0, 1.5, 1.55]],
          side: [58, 27, 10.2, [0, 0.9, 1.0]]
        }
      : {
          all: [13, 24, 10.4, [0, 1.45, 0.6]],
          near: [8, 9, 5.2, [0, 2.0, 0.2]],
          side: [52, 20, 10, [0, 1.45, 0.6]]
        };
    const [az, elv, dist, t] = V[this.view];
    const a = az * D2R;
    const e = elv * D2R;
    // 패널을 뺀 자리에 모형이 다 들어오도록 거리를 맞춘다(기준: 1440×900 에서 760×664)
    this.updateFrame();
    const H = window.innerHeight;
    const k = H / Math.tan((ctx.sceneMgr.camera.fov * D2R) / 2);
    const b = this.bounds;
    const top = window.innerWidth < 1100 ? 84 : 70;
    const fit = Math.max((k / Math.max(120, b.y1 - top)) * (664 / 2473), (k / Math.max(160, b.x1 - b.x0)) * (760 / 2473) * 0.9);
    const d = dist * Math.min(1.6, Math.max(0.85, fit));
    const pos = new THREE.Vector3(...t).add(new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(d));
    ctx.sceneMgr.flyTo({ pos: [pos.x, pos.y, pos.z], target: t }, immediate);
    this.viewKey = '';
  }

  /** 패널이 가리지 않는 영역 한가운데로 투영 중심을 옮긴다 */
  private updateFrame(): void {
    const ctx = this.ctx;
    if (!ctx || !this.wrap) return;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const portrait = W < H;
    let x0 = 0;
    let x1 = W;
    let y0 = 56;
    let y1: number;
    if (W >= 1100) {
      x0 = this.guide.getBoundingClientRect().right;
      x1 = this.side.getBoundingClientRect().left;
      y0 = 70;
      y1 = this.ctrl.getBoundingClientRect().top;
    } else y1 = this.dock.getBoundingClientRect().top;
    const fh = this.float.hidden ? 0 : this.float.offsetHeight + (W < 1100 ? 44 : 14); // 알림이 떠 있으면 이름표가 비켜 선다
    this.bounds = { x0, y0: y0 + fh, x1, y1 };
    this.float.style.left = `${(x0 + x1) / 2}px`;
    this.float.style.top = `${W < 1100 ? 92 : y0 + 8}px`;
    this.float.style.maxWidth = `${Math.max(200, x1 - x0 - 24)}px`;
    const cx = (x0 + x1) / 2;
    const cy = ((portrait && W < 1100 ? 96 : y0) + y1) / 2;
    const key = `${W}x${H}:${Math.round(cx)},${Math.round(cy)}`;
    if (key === this.viewKey && W === this.lastW && H === this.lastH) return;
    this.viewKey = key;
    this.lastW = W;
    this.lastH = H;
    ctx.sceneMgr.camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
  }

  // ───────────────────────── 3D 이름표 ─────────────────────────

  private setLabels(): void {
    const m = this.dc ?? this.bl;
    if (!m || !this.labels) return;
    const specs: LabelSpec[] = m.tags().map((d) => ({
      key: d.key,
      text: d.label,
      side: d.side ?? 'above',
      priority: d.priority ?? 2,
      tone: d.tone ?? 'accent',
      at: (out) => {
        if (!d.at(out)) return false;
        out.applyMatrix4(m.root.matrixWorld);
        return true;
      }
    }));
    this.labels.set(specs);
  }

  // ───────────────────────── 프레임 ─────────────────────────

  update(dt: number): void {
    const ctx = this.ctx;
    if (!ctx || (!this.dc && !this.bl)) return;
    const sp = SPEED[this.speed];
    const edges = STAGE_EDGES[this.kind];
    let flowDt = dt * sp.stage;
    if (this.play === 'stage') {
      const dead = this.kind === 'dc' && this.stageIdx === 1;
      const end = edges[this.stageIdx + 1]! - 0.01;
      const next = this.p + (dead ? DEAD_SPEED : STAGE_SPEED) * sp.stage * dt;
      if (next >= end || next < edges[this.stageIdx]! - 1) {
        this.th = this.dir() * end;
        this.play = 'idle';
      } else this.th = this.dir() * next;
    } else if (this.play === 'loop') {
      flowDt = dt * sp.loop;
      const s = { th: this.th, om: this.om };
      const n = this.kind === 'dc' ? dcStep(s, this.cfg, flowDt) : blSpin({ th: this.th - 90, om: this.om }, this.cfg.volt, this.blReverse, flowDt);
      this.th = this.kind === 'dc' ? n.th : n.th + 90;
      this.om = n.om;
      this.stillT = this.om === 0 ? this.stillT + dt : 0;
      if (Math.abs(this.th) > 36000) this.th %= 360;
    }
    const travel = DOT_SPEED * flowDt;
    if (this.dc) {
      this.dc.update(this.th, travel);
      const c = ctx.sceneMgr.camera.position;
      const t = ctx.sceneMgr.controls.target;
      const d = Math.hypot(c.x - t.x, c.z - t.z) || 1;
      this.dc.setCamera((c.x - t.x) / d);
    } else this.bl!.update(this.th - 90, travel);

    const p = this.p;
    const si = this.stageAt(p);
    if (!this.quiz) {
      // 계속 돌리는 동안은 단계가 너무 빨리 바뀌므로 설명을 하나로 붙박아 둔다
      const loop = this.play === 'loop';
      const sig = loop ? 'loop' : this.kind === 'dc' ? String(si) : `${si}|${blStepFor(this.th - 90, this.blReverse)}`;
      if (sig !== this.shown) {
        this.shown = sig;
        this.renderGuide(loop ? -1 : si);
      }
      this.refreshStatus();
    }
    this.stageBtns.forEach((b, i) => {
      const a = edges[i]!;
      const q = Math.min(1, Math.max(0, (p - a) / (edges[i + 1]! - a)));
      b.style.setProperty('--p', q.toFixed(3));
      b.classList.toggle('is-on', i === si);
      b.classList.toggle('is-done', q >= 0.999 && i !== si);
      if (i === si) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
    if (!this.dragging) this.scrub.value = String(Math.round(p));
    this.angleOut.textContent = `${Math.round(p)}°`;
    this.revOut.textContent = this.kind === 'dc' ? '0° = 코일 면이 자기장과 나란한 자리' : '60°마다 켜는 코일을 넘긴다';
    this.graph?.set(p);
    this.updateFloat();

    this.frameT += dt;
    if (this.frameT > 0.2 || window.innerWidth !== this.lastW || window.innerHeight !== this.lastH) {
      this.frameT = 0;
      this.updateFrame();
    }
    this.labels?.update();
  }

  // ───────────────────────── 쿼리 · 검사용 ─────────────────────────

  private applyQuery(q: URLSearchParams): void {
    const num = (k: string): number | null => {
      const v = q.get(k);
      const n = v === null || v === '' ? NaN : Number(v);
      return Number.isFinite(n) ? n : null;
    };
    const patch: Partial<DcConfig> = {};
    const v = num('mtv');
    if (v !== null) patch.volt = Math.min(6, Math.max(0, Math.round(v / 1.5) * 1.5));
    const c = num('mtcoils');
    if (c === 1 || c === 2 || c === 3) patch.coils = c;
    const t = num('mtturns');
    if (t === 1 || t === 2 || t === 4) patch.turns = t;
    const m = q.get('mtmag');
    if (m === 'weak' || m === 'mid' || m === 'strong') patch.magnet = m;
    if (q.get('mtbatt') === '1') patch.battFlip = true;
    if (q.get('mtmagflip') === '1') patch.magFlip = true;
    if (Object.keys(patch).length) this.setCfg(patch);
    if (q.get('mtrev') === '1') this.setReverse(true);
    if (q.get('mtnocom') === '1') this.setNoComm(true);
    if (q.get('mthand') === '1') this.setHand(true);
    const sp = q.get('mtspeed');
    if (sp === 'slow' || sp === 'mid' || sp === 'fast') {
      this.speed = sp;
      this.speedSeg.set(sp);
    }
    const view = q.get('mtview');
    if (view === 'all' || view === 'near' || view === 'side') this.setView(view);
    const stage = num('mtstage');
    if (stage !== null && stage >= 1 && stage <= STAGE_SHORT[this.kind].length) this.playStage(Math.round(stage) - 1);
    const deg = num('mtdeg');
    if (deg !== null) {
      this.setLoop(false);
      this.play = 'idle';
      this.setP(Math.min(359.99, mod360(deg)));
      this.shown = '';
    }
    if (q.get('mtplay') === '1') this.setLoop(true);
    if (q.get('mtplay') === '0') {
      this.setLoop(false);
      this.play = 'idle';
    }
    const lab = q.get('mtlabel');
    if (lab === '0' || lab === '1') this.labels?.setVisible(lab === '1');
    if (q.get('mtquiz') === '1') this.startQuiz();
    this.fly(true);
  }

  private install(): void {
    const sm = this.ctx!.sceneMgr;
    (window as unknown as Record<string, unknown>).__mt = {
      /** 장면에 남은 것(나간 뒤 찌꺼기 검사용) */
      mem: () => ({ ...sm.renderer.info.memory, kids: sm.scene.children.length, dom: document.querySelectorAll('#mode-root *').length }),
      state: () => ({
        kind: this.kind,
        cfg: this.cfg,
        play: this.play,
        p: this.p,
        th: this.th,
        om: this.om,
        dir: this.dir(),
        stage: this.stageAt(this.p) + 1,
        float: this.floatKey,
        dc: this.dc ? { st: this.dc.st, ...this.dc.check() } : null,
        bl: this.bl ? { st: blState(this.th - 90, this.cfg.volt, this.blReverse), ...this.bl.check() } : null
      }),
      /** 한 프레임의 그리기 호출 수(그림자·후처리 포함) */
      drawCalls: async (): Promise<number> => {
        const info = this.ctx?.sceneMgr.renderer.info;
        if (!info) return -1;
        const raf = (): Promise<void> => new Promise((res) => requestAnimationFrame(() => res()));
        await raf();
        info.autoReset = false;
        info.reset();
        await raf();
        const n = info.render.calls;
        info.autoReset = true;
        return n;
      }
    };
  }
}

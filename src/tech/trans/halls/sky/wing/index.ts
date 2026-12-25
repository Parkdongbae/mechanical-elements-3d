// ★ sky-wing-test 「날개 바람 시험」 — 셋째 구역 북쪽 벽의 바람 굴 시험실(booth.ts) + 체험.
// 세 단계(창 위 단추): 1 받음각과 양력 · 2 실속 · 3 네 가지 힘 맞추기. 쉬움/보통, 단계마다 「시범 보기」(끝에 성공 글).
// 1단계 실패 까닭: 실속(15도 넘음) / 위아래가 같은 날개를 0도로 / 바람이 느려 어떤 각으로도 모자람 / 받음각이 작음.
// 2단계: 쉬움 — 15도 넘게 올려 흐름이 떨어지는 것을 보고(물음에 답하고) 다시 줄이면 성공. 보통 — 「여기가 가장 커요」로 가장 큰 각(14 ~ 16도)을 찾고 물음에 답하면 성공.
//   틀린 답: 「계속 커져요」 · 「엔진이 멈춰서」(실속은 엔진과 상관없음). 너무 이른 곳·지난 곳에서 누르면 까닭 글.
// 3단계 실패 까닭: 양력 > 무게(올라감) / 양력 < 무게(내려감) / 추력 > 항력(빨라짐) / 추력 < 항력(느려짐) / 추력을 끝까지 올려도 양력이 모자람(기관은 항력을 이김, T2-140).
// 사고·추락은 그리지 않는다 — 내려가는 것은 「내려가요」까지만. 꼬리표 「체험용 숫자예요」「단순하게 그린 모형이에요」「계산한 값이에요」와 실속 각 문장(STALL_NOTE).
// 개발 중에는 window.__skyWing 으로 상태를 읽고(검증 스크립트), fast 로 시간을 빠르게 돌린다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, ensureCss, el, resultLine, photosInto, holdLamp, C_COLOR, LIFT as LIFT_C, DRAG as DRAG_C, WEIGHT as WEIGHT_C, THRUST as THRUST_C } from '../common';
import { WING, UI, STALL_NOTE, fill } from '../data';
import type { Slot } from '../zone';
import { BOOTH_FRONT } from '../zone';
import { WingRig, WX, WY, WZ } from './booth';
import { cl, clMax, STALL, type Shape } from './sim';
import { noteEl } from '../../../../shared/note';
import { FONT, css } from '../../../../../musk/kit/text';

const G = WING;
/** 1단계 목표 양력(양력 계수 × (빠르기/5)²) */
const GOAL = 0.5;
/** 3단계: 힘 단위 상수(무게 = 1) */
const K3 = 2.0;
const TOL_L = 0.05;
const TOL_T = 0.02;
const T_STEP = 0.03;
const SPEED3 = [4, 3.5];

export function buildWingBooth(c: Ctx, s: Slot): Part {
  const rig = new WingRig(c);
  const exp = new WingExp(rig);
  c.kit.station({ id: G.id, title: G.title, pos: [s.pos[0], BOOTH_FRONT + 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.3, verb: G.verb, experience: exp, desc: G.desc });
  // 시험실 안 조명(늘 켜 둔다 — 체험에 들어갈 때 조명 수가 바뀌지 않게)
  const key = new THREE.SpotLight(0xf4f8ff, c.bright ? 120 : 70, 0, 0.7, 0.5, 2);
  key.position.set(WX + 0.6, 3.1, BOOTH_FRONT - 0.3);
  key.target.position.set(WX, WY, WZ);
  c.kit.root.add(key, key.target);
  return {
    update(dt) {
      exp.tick(dt);
      rig.update(dt * exp.fast);
    },
    dispose() {
      exp.exit();
    }
  };
}

type Stage = 0 | 1 | 2;

/** 3단계 힘(무게 = 1) */
function forces3(alpha: number, thrust: number, easy: boolean): { L: number; W: number; T: number; D: number } {
  const q = (SPEED3[easy ? 0 : 1]! / 5) ** 2;
  const c0 = cl('cam', alpha);
  return { L: c0 * q * K3, W: 1, T: thrust * T_STEP, D: (0.06 + 0.06 * c0 * c0) * q * K3 };
}

/** 3단계에서 짝이 맞는 받음각·추력(시범과 검증이 쓴다) */
export function balance3(easy: boolean): { alpha: number; thrust: number } {
  let best = 0;
  let be = 9;
  for (let a = 0; a <= 12; a += 0.5) {
    const e = Math.abs(forces3(a, 0, easy).L - 1);
    if (e < be) {
      be = e;
      best = a;
    }
  }
  const D = forces3(best, 0, easy).D;
  return { alpha: best, thrust: Math.round(D / T_STEP / 0.5) * 0.5 };
}

class WingExp implements Experience {
  private x: ExperienceCtx | null = null;
  private host: HTMLElement | null = null;
  private stageEl: HTMLElement | null = null;
  private graph: HTMLCanvasElement | null = null;
  private live: HTMLElement | null = null;
  private tip: HTMLElement | null = null;
  private res: ReturnType<typeof resultLine> | null = null;
  private resultBox: HTMLElement | null = null;
  private stage: Stage = 0;
  private easy = true;
  private done = [false, false, false];
  private sl: Record<string, { set(v: number): void }> = {};
  // 2단계
  private sawStall = false;
  private answered = false;
  private peakOk = false;
  // 3단계
  private alpha3 = 0;
  private thrust = 0;
  private flyT = -1;
  private flyBad = false;
  private vel: [number, number] = [0, 0];
  // 시범
  private demoT = -1;
  private demoStep = -1;
  /** 검증용 시간 배속(개발 중만) */
  fast = 1;

  constructor(private rig: WingRig) {
    if (import.meta.env.DEV) (window as unknown as { __skyWing?: WingExp }).__skyWing = this;
  }

  /** 매 틀 일은 전시대(Part)의 update 가 tick 으로 한다 */
  update(): void {}

  // ───── 검증용 ─────
  state(): Record<string, unknown> {
    const st = this.rig.st;
    const f = forces3(this.alpha3, this.thrust, this.easy);
    return {
      open: !!this.x,
      stage: this.stage,
      easy: this.easy,
      done: [...this.done],
      shape: st.shape,
      alpha: st.alpha,
      speed: st.speed,
      lift: +this.rig.liftNow().toFixed(3),
      drag: +this.rig.dragNow().toFixed(3),
      goalHit: this.rig.goalHit,
      sawStall: this.sawStall,
      answered: this.answered,
      peakOk: this.peakOk,
      alpha3: this.alpha3,
      thrust: this.thrust,
      L: +f.L.toFixed(3),
      T: +f.T.toFixed(3),
      D: +f.D.toFixed(3),
      flying: this.flyT >= 0,
      fly: st.fly.map((v) => +v.toFixed(3)),
      demo: this.demoT >= 0,
      kind: this.res?.kind() ?? '',
      text: this.res?.el.textContent ?? '',
      tip: this.tip?.textContent ?? '',
      live: this.live?.textContent ?? '',
      result: this.resultBox?.textContent ?? ''
    };
  }
  /** 검증용: 손잡이·단추를 화면 없이 */
  set(k: 'alpha' | 'speed' | 'shape' | 'alpha3' | 'thrust', v: number): void {
    if (k === 'shape') this.setShape(v ? 'sym' : 'cam');
    else if (k === 'alpha') this.setAlpha(v);
    else if (k === 'speed') this.setSpeed(v);
    else if (k === 'alpha3') this.setAlpha3(v);
    else this.setThrust(v);
    this.sl[k]?.set(v);
  }
  balance(): { alpha: number; thrust: number } {
    return balance3(this.easy);
  }

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    holdLamp(x.kit.root, true);
    const p = x.panel;
    p.title(G.title, G.line);
    p.choices(UI.levels, (i) => {
      this.easy = i === 0;
      this.render();
    });
    this.stageEl = el('div', 'sk-stages');
    G.stages.forEach((label, i) => {
      const b = el('button', '', label);
      b.type = 'button';
      b.dataset.stage = String(i);
      b.addEventListener('click', () => {
        this.stage = i as Stage;
        this.render();
      });
      this.stageEl!.appendChild(b);
    });
    p.body.appendChild(this.stageEl);
    this.host = el('div');
    p.body.appendChild(this.host);
    this.graph = el('canvas', 'sk-cv');
    this.graph.width = 640;
    this.graph.height = 320;
    p.body.appendChild(this.graph);
    this.live = el('p', 'sk-live');
    p.body.appendChild(this.live);
    this.tip = el('div', 'sk-tip');
    p.body.appendChild(this.tip);
    this.res = resultLine(p.body);
    const row = el('div', 'sk-row');
    const demo = el('button', 'mk-btn', UI.demo);
    demo.type = 'button';
    demo.dataset.act = 'demo';
    demo.addEventListener('click', () => this.startDemo());
    const again = el('button', 'mk-btn', UI.reset);
    again.type = 'button';
    again.dataset.act = 'reset';
    again.addEventListener('click', () => this.render());
    row.append(demo, again);
    p.body.appendChild(row);
    this.resultBox = el('div');
    p.body.appendChild(this.resultBox);
    p.text(G.desc);
    const notes = el('p', 'mk-exp-note');
    notes.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('calc'));
    p.body.appendChild(notes);
    p.text([STALL_NOTE, G.calcNote], 'mk-exp-note');
    const also = el('p', 'tm-six-also');
    also.append(el('b', '', '함께 알아 둘 것'), el('span', '', G.also));
    p.body.appendChild(also);
    photosInto(p.body, G.id);
    p.text(G.more, 'mk-exp-note');
    this.stage = 0;
    this.easy = true;
    this.render();
    this.view();
  }

  exit(): void {
    if (!this.x) return;
    holdLamp(this.x.kit.root, false);
    this.x = null;
    this.host = this.graph = this.live = this.tip = this.resultBox = this.stageEl = null;
    this.res = null;
    this.demoT = -1;
    this.flyT = -1;
    this.sl = {};
    // 걸을 때 보이는 모습으로
    const st = this.rig.st;
    st.stage = 0;
    st.alpha = 6;
    st.speed = 4;
    st.shape = 'cam';
    st.easy = true;
    st.showGoal = false;
    st.fly = [0, 0];
    this.rig.setVisibleStage(0);
  }

  private view(): void {
    const x = this.x;
    if (!x) return;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.12 : 1.2;
    const side = asp >= 1.3 ? 0.62 : asp < 0.7 ? 0.1 : 0.3;
    const tgt: [number, number, number] = [WX + side, WY + 0.05, WZ + 0.3];
    if (asp < 0.7) tgt[1] -= 0.55;
    const dist = 3.7;
    x.focus({ pos: [tgt[0] + 0.25 * k, tgt[1] + 0.3 * k, tgt[2] + dist * k], target: tgt }, 1.0);
    x.setOrbitLimits(1.6, 6.5);
  }

  // ───── 단계 화면 ─────

  private stageLabels(): void {
    this.stageEl?.querySelectorAll('button').forEach((b, i) => {
      b.classList.toggle('on', i === this.stage);
      b.classList.toggle('done', this.done[i]!);
    });
  }

  private slider(p: HTMLElement, key: string, o: { label: string; min: number; max: number; step: number; value: number; format: (v: number) => string; ends?: [string, string]; on: (v: number) => void }): void {
    const xp = this.x!.panel;
    const s = xp.slider({ label: o.label, min: o.min, max: o.max, step: o.step, value: o.value, format: o.format, ends: o.ends, onInput: (v) => {
      this.demoT = -1;
      o.on(v);
    } });
    s.el.dataset.key = key;
    p.appendChild(s.el);
    this.sl[key] = s;
  }

  private btn(p: HTMLElement, label: string, act: string, on: () => void, primary = false): HTMLButtonElement {
    const b = el('button', primary ? 'mk-btn mk-btn-primary' : 'mk-btn', label);
    b.type = 'button';
    b.dataset.act = act;
    b.addEventListener('click', () => {
      this.demoT = -1;
      on();
    });
    p.appendChild(b);
    return b;
  }

  render(): void {
    if (!this.host || !this.x) return;
    const h = this.host;
    h.innerHTML = '';
    this.sl = {};
    this.demoT = -1;
    this.flyT = -1;
    this.res?.set('', '');
    if (this.tip) this.tip.textContent = '';
    if (this.live) this.live.textContent = '';
    const st = this.rig.st;
    st.easy = this.easy;
    st.stage = this.stage;
    st.fly = [0, 0];
    this.rig.setVisibleStage(this.stage);
    this.stageLabels();
    const S1 = G.s1;
    const S2 = G.s2;
    const S3 = G.s3;
    if (this.stage === 0) {
      h.appendChild(el('div', 'sk-sec', S1.title));
      h.appendChild(el('p', 'mk-exp-note', S1.how));
      h.appendChild(el('p', 'mk-exp-note', this.easy ? S1.easy : S1.normal));
      st.alpha = 0;
      st.speed = this.easy ? 4 : 2;
      st.showGoal = true;
      st.goal = GOAL;
      const seg = el('div', 'sk-row');
      G.shapes.forEach((nm, i) => {
        const b = el('button', 'mk-btn', nm);
        b.type = 'button';
        b.dataset.shape = String(i);
        b.classList.toggle('sk-on', (st.shape === 'sym') === (i === 1));
        b.addEventListener('click', () => {
          this.setShape(i ? 'sym' : 'cam');
          seg.querySelectorAll('button').forEach((q, k) => q.classList.toggle('sk-on', k === i));
        });
        seg.appendChild(b);
      });
      h.appendChild(seg);
      this.slider(h, 'alpha', { label: G.alpha, min: 0, max: 20, step: 1, value: 0, format: (v) => fill(G.deg, { 도: v }), on: (v) => this.setAlpha(v) });
      this.slider(h, 'speed', { label: G.speed, min: 1, max: 5, step: 1, value: st.speed, format: (v) => fill(G.speedStep, { 단: v }), ends: G.speedEnds, on: (v) => this.setSpeed(v) });
      this.btn(h, S1.check, 'check', () => this.check1(), true);
      h.appendChild(el('p', 'mk-exp-note', G.arrowNote));
    } else if (this.stage === 1) {
      h.appendChild(el('div', 'sk-sec', S2.title));
      h.appendChild(el('p', 'mk-exp-note', this.easy ? S2.how : S2.howNormal));
      h.appendChild(el('p', 'mk-exp-note', this.easy ? S2.easy : S2.normal));
      if (this.done[0] === false) h.appendChild(el('p', 'mk-exp-note', G.filled));
      st.alpha = 8;
      st.speed = 4;
      st.showGoal = false;
      this.sawStall = false;
      this.answered = false;
      this.peakOk = false;
      this.slider(h, 'alpha', { label: G.alpha, min: 0, max: 20, step: 1, value: 8, format: (v) => fill(G.deg, { 도: v }), on: (v) => this.setAlpha(v) });
      if (!this.easy) this.btn(h, S2.peak, 'peak', () => this.peak(), true);
      h.appendChild(el('div', 'sk-sec', S2.ask));
      const pick = el('div', 'sk-pick');
      S2.answers.forEach((a, i) => {
        const b = el('button', '', a);
        b.type = 'button';
        b.dataset.ans = String(i);
        b.addEventListener('click', () => {
          this.demoT = -1;
          this.answer(i);
          pick.querySelectorAll('button').forEach((q, k) => q.classList.toggle('sel', k === i));
        });
        pick.appendChild(b);
      });
      h.appendChild(pick);
      h.appendChild(el('p', 'mk-exp-note', G.arrowNote));
      if (this.easy && this.tip) this.tip.textContent = S2.tipGo;
    } else {
      h.appendChild(el('div', 'sk-sec', S3.title));
      h.appendChild(el('p', 'mk-exp-note', S3.how));
      h.appendChild(el('p', 'mk-exp-note', S3.four));
      h.appendChild(el('p', 'mk-exp-note', this.easy ? S3.easy : S3.normal));
      if (!this.done[0] || !this.done[1]) h.appendChild(el('p', 'mk-exp-note', G.filled));
      this.alpha3 = 0;
      this.thrust = 0;
      st.shape = 'cam';
      this.slider(h, 'thrust', { label: G.thrust, min: 0, max: 10, step: 0.5, value: 0, format: (v) => String(v), ends: G.thrustEnds, on: (v) => this.setThrust(v) });
      this.slider(h, 'alpha3', { label: G.alpha, min: 0, max: 12, step: 0.5, value: 0, format: (v) => fill(G.deg, { 도: v }), on: (v) => this.setAlpha3(v) });
      this.btn(h, S3.fly, 'fly', () => this.fly(), true);
      h.appendChild(el('p', 'mk-exp-note', S3.scaleNote));
      this.sync3();
    }
  }

  // ───── 조작 ─────

  private setShape(sh: Shape): void {
    this.rig.st.shape = sh;
    this.res?.set('', '');
    if (this.tip) this.tip.textContent = sh === 'cam' ? G.zeroTip : G.symTip;
  }
  private setSpeed(v: number): void {
    this.rig.st.speed = v;
    this.res?.set('', '');
  }
  private setAlpha(v: number): void {
    this.rig.st.alpha = v;
    if (this.stage === 0) {
      this.res?.set('', '');
      return;
    }
    if (this.stage !== 1) return;
    const S2 = G.s2;
    if (v > STALL) {
      this.sawStall = true;
      if (this.tip) this.tip.textContent = `${S2.tipStall} ${this.answered ? S2.tipBack : S2.tipAsk}`;
      return;
    }
    if (this.easy && this.sawStall) {
      if (this.answered) this.finish2();
      else if (this.tip) this.tip.textContent = `${S2.tipBackDone} ${S2.tipAsk}`;
    }
  }
  private setAlpha3(v: number): void {
    if (this.flyT >= 0) return;
    this.alpha3 = v;
    this.sync3();
  }
  private setThrust(v: number): void {
    if (this.flyT >= 0) return;
    this.thrust = v;
    this.sync3();
  }

  private check1(): void {
    const st = this.rig.st;
    const S1 = G.s1;
    const q = (st.speed / 5) ** 2;
    const L = this.rig.liftNow();
    if (st.alpha > STALL) this.res?.set('bad', G.failStall);
    else if (st.shape === 'sym' && st.alpha < 0.5) this.res?.set('bad', G.failSym0);
    else if (L >= GOAL) {
      this.res?.set('ok', fill(S1.success, { 도: st.alpha }));
      this.complete(0);
    } else if (clMax(st.shape) * q < GOAL) this.res?.set('bad', G.failSlow);
    else this.res?.set('bad', G.failSmall);
  }

  private peak(): void {
    const a = this.rig.st.alpha;
    const S2 = G.s2;
    if (a < 14) this.res?.set('bad', S2.failEarly);
    else if (a > 16) this.res?.set('bad', S2.failPast);
    else {
      this.peakOk = true;
      this.res?.set('info', S2.peakOk);
      if (this.answered) this.finish2();
    }
  }

  private answer(i: number): void {
    const S2 = G.s2;
    if (i === 0) {
      this.res?.set('bad', S2.failMore);
      return;
    }
    if (i === 2) {
      this.res?.set('bad', G.failStall);
      return;
    }
    this.answered = true;
    this.res?.set('info', S2.rightAnswer);
    if (this.easy) {
      if (this.sawStall && this.rig.st.alpha <= STALL) this.finish2();
      else if (this.tip) this.tip.textContent = this.sawStall ? S2.tipBack : S2.tipGo;
    } else if (this.peakOk) this.finish2();
    else if (this.tip) this.tip.textContent = S2.howNormal;
  }

  private finish2(): void {
    const S2 = G.s2;
    if (this.tip) this.tip.textContent = this.easy ? S2.tipBackDone : '';
    this.res?.set('ok', this.easy ? S2.success : S2.successNormal);
    this.complete(1);
  }

  private sync3(): void {
    const f = forces3(this.alpha3, this.thrust, this.easy);
    const st = this.rig.st;
    st.alpha = this.alpha3;
    st.thrust = f.T;
    st.lift3 = f.L;
    st.weight3 = f.W;
    st.drag3 = f.D;
    st.speed = SPEED3[this.easy ? 0 : 1]!;
    // 쉬움: 짝이 같으면 초록
    const okV = Math.abs(f.L - f.W) <= TOL_L;
    const okH = Math.abs(f.T - f.D) <= TOL_T;
    const pa = this.rig.pA;
    pa.L.color(this.easy && okV ? 0x7dff9a : LIFT_C);
    pa.W.color(this.easy && okV ? 0x7dff9a : WEIGHT_C);
    pa.T.color(this.easy && okH ? 0x7dff9a : THRUST_C);
    pa.D.color(this.easy && okH ? 0x7dff9a : DRAG_C);
    if (this.live) {
      if (!this.easy) this.live.textContent = '';
      else {
        const P = G.s3.pairs;
        const N = G.graph.pairs;
        const cmp = (a: number, b: number, tol: number, na: string, nb: string): string => fill(Math.abs(a - b) <= tol ? P.same : a > b ? P.more : P.less, { 가: na, 나: nb });
        this.live.textContent = `${cmp(f.L, f.W, TOL_L, N[0]!, N[1]!)} · ${cmp(f.T, f.D, TOL_T, N[2]!, N[3]!)}`;
      }
    }
  }

  private fly(): void {
    if (this.flyT >= 0) return;
    this.flyT = 0;
    this.flyBad = false;
    this.vel = [0, 0];
    this.rig.st.fly = [0, 0];
    this.res?.set('', '');
    if (this.tip) this.tip.textContent = G.s3.flying;
  }

  private judge3(): void {
    const f = forces3(this.alpha3, this.thrust, this.easy);
    const S3 = G.s3;
    const okV = Math.abs(f.L - f.W) <= TOL_L;
    const okH = Math.abs(f.T - f.D) <= TOL_T;
    if (this.tip) this.tip.textContent = '';
    if (okV && okH && !this.flyBad) {
      this.res?.set('ok', S3.success);
      this.complete(2);
      return;
    }
    if (this.thrust >= 9.5 && f.L < f.W - TOL_L) this.res?.set('bad', S3.failEngine);
    else if (f.L > f.W + TOL_L) this.res?.set('bad', S3.failUp);
    else if (f.L < f.W - TOL_L) this.res?.set('bad', S3.failDown);
    else if (f.T > f.D + TOL_T) this.res?.set('bad', S3.failFast);
    else this.res?.set('bad', S3.failSlower);
  }

  private complete(i: number): void {
    if (this.demoT >= 0) return;
    this.done[i] = true;
    this.stageLabels();
    if (this.done.every(Boolean) && this.resultBox && !this.resultBox.textContent) {
      const d = el('div', 'sk-res ok');
      d.style.display = 'block';
      d.append(el('b', '', G.resultTitle), el('br'), el('span', '', G.result));
      this.resultBox.appendChild(d);
    }
  }

  // ───── 시범 ─────

  private startDemo(): void {
    this.render();
    this.demoT = 0;
    this.demoStep = -1;
    if (this.stage === 1 && this.tip) this.tip.textContent = '';
  }

  private demoTick(): void {
    const t = this.demoT;
    const st = this.rig.st;
    const say = (k: number, text: string): void => {
      if (this.demoStep >= k) return;
      this.demoStep = k;
      if (this.tip) this.tip.textContent = text;
    };
    const setA = (v: number): void => {
      st.alpha = v;
      this.sl.alpha?.set(v);
    };
    const end = (text: string): void => {
      this.demoT = -1;
      this.res?.set('ok', text);
    };
    if (this.stage === 0) {
      const D = G.demo[0]!;
      const seq = [0, 5, 10, 14];
      seq.forEach((a, i) => {
        if (t >= 0.2 + i * 1.6 && this.demoStep < i) {
          setA(a);
          say(i, D[i]!);
        }
      });
      if (t > 0.2 + seq.length * 1.6 + 0.4) end(G.demoDone[0]!);
    } else if (this.stage === 1) {
      const D = G.demo[1]!;
      if (t >= 0.3 && this.demoStep < 0) {
        setA(18);
        say(0, D[0]!);
      }
      if (t >= 3.2 && this.demoStep < 1) {
        setA(12);
        say(1, D[1]!);
      }
      if (t > 5.4) end(G.demoDone[1]!);
    } else {
      const D = G.demo[2]!;
      if (t >= 0.3 && this.demoStep < 0) {
        const b = balance3(this.easy);
        this.alpha3 = b.alpha;
        this.thrust = b.thrust;
        this.sl.alpha3?.set(b.alpha);
        this.sl.thrust?.set(b.thrust);
        this.sync3();
        say(0, D[0]!);
      }
      if (t >= 1.6 && this.demoStep < 1) {
        say(1, D[1]!);
        this.flyT = 0;
        this.flyBad = false;
        this.vel = [0, 0];
      }
      if (t > 1.6 + (this.easy ? 3 : 5) + 0.3 && this.flyT < 0) end(G.demoDone[2]!);
    }
  }

  /** 매 틀(창이 열려 있을 때) */
  tick(dt0: number): void {
    if (!this.x) return;
    const dt = dt0 * this.fast;
    if (this.demoT >= 0) {
      this.demoT += dt;
      this.demoTick();
    }
    if (this.stage === 2 && this.flyT >= 0) {
      this.flyT += dt;
      const f = forces3(this.alpha3, this.thrust, this.easy);
      const st = this.rig.st;
      if (Math.abs(f.L - f.W) > TOL_L || Math.abs(f.T - f.D) > TOL_T) this.flyBad = true;
      this.vel[1] += (f.L - f.W) * 1.2 * dt;
      this.vel[0] += (f.D - f.T) * 6 * dt;
      st.fly = [Math.max(-0.9, Math.min(0.9, st.fly[0] + this.vel[0] * dt)), Math.max(-0.42, Math.min(0.42, st.fly[1] + this.vel[1] * dt))];
      const len = this.easy ? 3 : 5;
      if (this.flyT >= len) {
        this.flyT = -1;
        if (this.demoT < 0) this.judge3();
        st.fly = [0, 0];
      }
    }
    this.drawGraph();
  }

  private drawGraph(): void {
    const cv = this.graph;
    if (!cv) return;
    const q = cv.getContext('2d')!;
    const w = cv.width;
    const h = cv.height;
    q.clearRect(0, 0, w, h);
    q.fillStyle = 'rgba(10,20,34,.85)';
    q.fillRect(0, 0, w, h);
    const st = this.rig.st;
    if (this.stage === 2) {
      // 네 힘 막대(짝끼리 나란히)
      const f = forces3(this.alpha3, this.thrust, this.easy);
      const N = G.graph.pairs;
      const vals = [f.L, f.W, f.T * 3, f.D * 3];
      const cols = [LIFT_C, WEIGHT_C, THRUST_C, DRAG_C];
      const max = 1.8;
      q.font = `800 22px ${FONT}`;
      q.textBaseline = 'middle';
      vals.forEach((v, i) => {
        const y = 40 + i * 62 + (i >= 2 ? 16 : 0);
        q.fillStyle = '#dce8f4';
        q.textAlign = 'left';
        q.fillText(N[i]!, 16, y);
        q.fillStyle = css(cols[i]!);
        q.fillRect(110, y - 16, Math.min(1, v / max) * (w - 140), 32);
      });
      return;
    }
    const x0 = 64;
    const x1 = w - 20;
    const y0 = h - 62;
    const y1 = 30;
    const CM = 1.9;
    const X = (a: number): number => x0 + ((x1 - x0) * a) / 20;
    const Y = (c: number): number => y0 - ((y0 - y1) * c) / CM;
    q.strokeStyle = 'rgba(200,220,240,.6)';
    q.lineWidth = 2;
    q.beginPath();
    q.moveTo(x0, y1);
    q.lineTo(x0, y0);
    q.lineTo(x1, y0);
    q.stroke();
    q.fillStyle = '#cfe0f0';
    q.font = `700 18px ${FONT}`;
    q.textAlign = 'center';
    q.textBaseline = 'top';
    for (let a = 0; a <= 20; a += 5) q.fillText(String(a), X(a), y0 + 6);
    q.fillText(G.graph.x, (x0 + x1) / 2, y0 + 32);
    q.save();
    q.translate(18, (y0 + y1) / 2);
    q.rotate(-Math.PI / 2);
    q.fillText(G.graph.y, 0, 0);
    q.restore();
    q.textAlign = 'left';
    q.fillText(G.graph.title, x0 + 10, 4);
    // 15도 경계선(쉬움)
    if (this.easy) {
      q.strokeStyle = 'rgba(255,122,90,.8)';
      q.setLineDash([6, 6]);
      q.beginPath();
      q.moveTo(X(STALL), y1);
      q.lineTo(X(STALL), y0);
      q.stroke();
      q.setLineDash([]);
      q.fillStyle = '#ff9a7a';
      q.fillText(G.graph.stall, X(STALL) + 6, y1 + 2);
    }
    // 목표선(1단계): 양력 계수로 바꾼 값
    if (this.stage === 0) {
      const qq = (st.speed / 5) ** 2;
      const cg = GOAL / qq;
      if (cg <= CM) {
        q.strokeStyle = this.rig.goalHit ? '#7dff9a' : '#ffd25a';
        q.setLineDash([10, 6]);
        q.beginPath();
        q.moveTo(x0, Y(cg));
        q.lineTo(x1, Y(cg));
        q.stroke();
        q.setLineDash([]);
        q.fillStyle = q.strokeStyle;
        q.fillText(G.graph.goal, x1 - 70, Y(cg) - 22);
      }
    }
    // 곡선: 15도까지 실선, 그 뒤 흔들리는 점선
    const now = performance.now() / 1000;
    q.strokeStyle = css(C_COLOR);
    q.lineWidth = 4;
    q.beginPath();
    for (let a = 0; a <= STALL; a += 0.25) {
      const v = cl(st.shape, a);
      if (a === 0) q.moveTo(X(a), Y(v));
      else q.lineTo(X(a), Y(v));
    }
    q.stroke();
    q.setLineDash([5, 7]);
    q.beginPath();
    for (let a = STALL; a <= 20; a += 0.25) {
      const v = cl(st.shape, a) + Math.sin(now * 6 + a * 3) * 0.04;
      if (a === STALL) q.moveTo(X(a), Y(v));
      else q.lineTo(X(a), Y(v));
    }
    q.stroke();
    q.setLineDash([]);
    q.fillStyle = '#ffcf9a';
    q.fillText(G.graph.shake, X(17.2), Y(cl(st.shape, 18)) - 30);
    // 5도·10도 값(위아래가 같은 날개)
    if (st.shape === 'sym') {
      q.fillStyle = '#e8f4ff';
      for (const [a, label] of [
        [5, G.graph.p5],
        [10, G.graph.p10]
      ] as const) {
        q.beginPath();
        q.arc(X(a), Y(cl('sym', a)), 5, 0, Math.PI * 2);
        q.fill();
        q.fillText(label, X(a) + 8, Y(cl('sym', a)) + 4);
      }
    }
    // 지금 점
    const v = cl(st.shape, st.alpha, st.alpha > STALL ? Math.sin(now * 7.3) * 0.6 : 0);
    q.fillStyle = st.alpha > STALL ? '#ffb070' : '#7fe0a8';
    q.beginPath();
    q.arc(X(st.alpha), Y(v), 9, 0, Math.PI * 2);
    q.fill();
  }
}

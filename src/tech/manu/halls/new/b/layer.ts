// new-layer 층 두께와 받침 — 기둥에서 팔이 비스듬히 튀어나온 모형을 층 두께·기울기·받침(서포트)을 바꿔 가며 쌓는다.
// 층이 얇으면 계단이 작고 층 수가 많다(오래 걸린다). 팔이 많이 누우면 아래에 받쳐 줄 것이 없어 처진다. 받침은 함께 쌓고 다 만든 뒤 떼어 낸다.
// 목표 셋(매끈하게 · 빨리 · 많이 튀어나온 모양)을 모두 이루면 끝.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, clamp, el, lerp } from '../common';
import { LAYER, UI, X_LAYER as X, fill } from '../data';
import { DEV, Lab, Moves, addRow, bar, blinkOnly, picks, setText, type Bar, type Frame, type Picks } from '../kit';
import { COL, RAD, frameG, join, pbox, type V2 } from '../mech';
import { LayerStack, headG, sliceAll } from '../print';

const BED = 0.1;
/** 0.1 mm 를 그림에서 이만큼으로 */
const DRAW = 0.0125;
const DEPTH = 0.12;
/** 받침 없이 버티는 기울기(체험용) */
const HOLD = 50;
const STEEP = 65;
const AX = -0.14;
const AY = 0.15;
const LEN = 0.36;
const HT = 0.043;

function armPoly(tilt: number): V2[] {
  const s = Math.sin(tilt * RAD);
  const c = Math.cos(tilt * RAD);
  const at = (l: number, w: number): V2 => [AX + s * l + c * w, AY + c * l - s * w];
  return [at(0, -HT), at(LEN, -HT), at(LEN, HT), at(0, HT)];
}
const POST: V2[] = [[AX - 0.05, 0], [AX + 0.05, 0], [AX + 0.05, AY + 0.03], [AX - 0.05, AY + 0.03]];
const FOOT: V2[] = [[AX - 0.1, 0], [AX + 0.1, 0], [AX + 0.1, 0.03], [AX - 0.1, 0.03]];

class LayerLab extends Lab {
  private mv = new Moves();
  private goal = 0;
  private got = [false, false, false];
  private mm = 0.2;
  private tilt = 30;
  private sup = false;
  /** 쌓아 둔 것: 어떤 목표·설정으로 쌓았나 */
  /** 마지막에 쌓은 것에 받침을 함께 쌓았나(떼어 낸 뒤에도 걸린 시간의 까닭으로 남는다) */
  private propped = false;
  private made: { goal: number; mm: number; tilt: number; sup: boolean } | null = null;
  private body: LayerStack;
  private prop: LayerStack;
  private head: THREE.Mesh;
  private rail: THREE.Mesh;
  private hp: V2 = [0.2, 0.62];
  private vals: [number, number] = [0, 0];
  private goalP: Picks | null = null;
  private thickS: { input: HTMLInputElement; set(v: number): void } | null = null;
  private tiltS: { input: HTMLInputElement; set(v: number): void } | null = null;
  private supB: HTMLButtonElement | null = null;
  private printB: HTMLButtonElement | null = null;
  private offB: HTMLButtonElement | null = null;
  private bars: Bar[] = [];
  private busyWas = false;
  /** 쌓은 것이 있을 때만 보이는 이름표 */
  private armTag: THREE.Mesh;
  private supTag: THREE.Mesh;

  constructor(f: Frame) {
    super(f, LAYER, X);
    f.still(join([...frameG(1.0, 0.86, 0.5, 0.034, COL.steel), pbox(COL.steelDark, 0.4, 0.04, 0.3, 0, 0.06, 0), pbox(COL.bed, 0.72, 0.025, 0.4, 0, BED - 0.0125, 0)]));
    this.body = new LayerStack(f.g, f.c.M.vc);
    this.prop = new LayerStack(f.g, f.c.M.vc);
    this.body.mesh.position.y = this.prop.mesh.position.y = BED;
    this.head = f.solid(headG(1.05));
    this.rail = f.solid(join([pbox(COL.steelDark, 0.98, 0.026, 0.03, 0, 0.12, -0.055), pbox(COL.dark, 0.05, 0.05, 0.08, -0.5, 0.12, -0.05), pbox(COL.dark, 0.05, 0.05, 0.08, 0.5, 0.12, -0.05)]));
    const L = X.labels;
    // 기계 앞 기둥에 가리지 않게 기둥보다 앞에 둔다
    f.tag(this.head, L.nozzle, 0.24, 0.0, 0.3);
    this.armTag = f.tag(f.g, L.arm, -0.3, BED + 0.36, 0.3);
    this.supTag = f.tag(f.g, L.support, 0.34, BED + 0.05, 0.3);
    f.label(L.bed, 0, 0.04, 0.29);
    DEV.report[LAYER.id] = () => ({ 이룸: this.got.map(Number).join(''), 목표: this.goal, 두께: this.mm, 기울기: this.tilt, 받침: this.sup, 만든것: this.made, 층: this.body.layers, busy: this.mv.busy, 시범: this.script.on, res: this.res?.kind() });
  }
  private set(f: () => void): void {
    this.act(() => {
      if (this.mv.busy) {
        this.sync();
        return this.res?.set('info', UI.wait);
      }
      f();
      this.draw();
    });
  }
  protected build(p: ExpPanel): void {
    p.body.appendChild(el('p', 'mnw-sec', X.goal));
    this.goalP = picks(p.body, 'goal', X.goals, 0, (i) => this.set(() => this.pick(i)));
    const a = p.slider({ label: X.thick, min: 1, max: 5, value: 2, format: (v) => fill(X.mm, { 수: (v / 10).toFixed(1) }), onInput: (v) => this.set(() => (this.mm = v / 10)) });
    a.input.dataset.k = 'thick';
    this.thickS = a;
    const b = p.slider({ label: X.tilt, min: 0, max: 80, step: 5, value: 30, ends: X.tiltEnds as [string, string], format: (v) => fill(X.deg, { 수: v }), onInput: (v) => this.set(() => (this.tilt = v)) });
    b.input.dataset.k = 'tilt';
    this.tiltS = b;
    this.supB = btn(X.support[0]!, 'support', () => this.set(() => (this.sup = !this.sup)));
    addRow(p.body, this.supB);
    this.printB = btn(X.print, 'print', () => this.set(() => this.print()), 'mk-btn mk-btn-primary');
    this.offB = btn(X.remove, 'remove', () => this.set(() => this.remove()));
    addRow(p.body, this.printB, this.offB);
    this.bars = [bar(p.body, X.smooth), bar(p.body, X.time)];
  }
  protected closed(): void {
    this.goalP = null;
    this.thickS = this.tiltS = null;
    this.supB = this.printB = this.offB = null;
    this.bars = [];
  }
  protected keep(): void {
    this.sync();
  }
  private sync(): void {
    this.thickS?.set(Math.round(this.mm * 10));
    this.tiltS?.set(this.tilt);
    this.goalP?.set(this.goal);
    setText(this.supB, X.support[this.sup ? 1 : 0]!);
    this.supB?.setAttribute('aria-pressed', String(this.sup));
  }
  protected reset(): void {
    this.mv.clear();
    this.goal = 0;
    this.got = [false, false, false];
    this.mm = 0.2;
    this.tilt = 30;
    this.sup = false;
    this.made = null;
    this.vals = [0, 0];
    this.hp = [0.24, 0.56];
    if (this.open) {
      this.body.progress(0);
      this.prop.progress(0);
    } else {
      // 다가가기 전에는 다 쌓은 모형을 보여 준다
      this.slices(0.2, 55, true);
      this.body.progress(999);
      this.prop.progress(999);
    }
    this.draw();
  }
  private pick(i: number): void {
    this.goal = i;
    this.res?.set(this.got[i] ? 'info' : '', this.got[i] ? X.already : '');
  }
  /** 모형과 받침을 층으로 나눈다 */
  private slices(mm: number, tilt: number, sup: boolean): void {
    const h = mm * 10 * DRAW;
    const arm = armPoly(tilt);
    const top = Math.max(...arm.map((p) => p[1]));
    const n = Math.floor(top / h);
    const rows: { spans: V2[] }[] = [];
    for (let i = 0; i < n; i++) {
      rows.push({ spans: sliceAll([FOOT, POST, arm], (i + 0.5) * h, 0.002) });
    }
    this.body.set(rows, h, DEPTH, COL.melt);
    const right = Math.max(...arm.map((p) => p[0]));
    const cols: number[] = [];
    if (sup) for (let x = AX + 0.125; x < right - 0.006; x += 0.036) cols.push(x);
    const under = rows.map((_, i) => {
      const y = (i + 1.2) * h;
      // 이 층 바로 위 어딘가에 팔이 있는 자리에만 받침 기둥을 세운다
      return { spans: cols.filter((x) => arm.some((p, k) => {
        const q = arm[(k + 1) % 4]!;
        return (p[0] - x) * (q[0] - x) <= 0 && lerp(p[1], q[1], (x - p[0]) / (q[0] - p[0] || 1e-9)) > y;
      }) && !rows.slice(0, i + 1).some((r) => r.spans.some((s) => x > s[0] - 0.008 && x < s[1] + 0.008))).map((x): V2 => [x - 0.006, x + 0.006]) };
    });
    this.prop.set(under, h, DEPTH * 0.9, COL.support);
  }
  private print(): void {
    if (this.mm > 0.301) return this.res?.set('bad', X.badNozzle);
    if (this.got[this.goal]) return this.res?.set('info', X.already);
    const m = (this.made = { goal: this.goal, mm: this.mm, tilt: this.tilt, sup: this.sup });
    this.propped = m.sup;
    this.slices(m.mm, m.tilt, m.sup);
    this.prop.mesh.position.x = 0;
    this.prop.mesh.visible = false;
    const n = this.body.layers;
    const h = m.mm * 10 * DRAW;
    const q = Math.round(m.mm * 10);
    const T = [0, 1, 0.55, 0.36][q]!;
    const S = [0, 1, 0.6, 0.28][q]!;
    this.res?.set('info', X.printing);
    const steep = m.tilt > HOLD && !m.sup;
    const arm = armPoly(m.tilt);
    const tip = Math.max(...arm.map((p) => p[0]));
    const drop = steep ? 0.05 + ((m.tilt - HOLD) / 30) * 0.09 : 0;
    this.mv.add(1.4 + T * 3.4, (k) => {
      const u = k * n;
      this.body.progress(u);
      this.prop.progress(u);
      this.hp = [clamp(AX + 0.06 + Math.sin(u * 4) * 0.14 + (tip - AX) * 0.5 * k, -0.4, 0.42), (Math.ceil(u) + 0.2) * h];
      this.vals = [S * k, T * k + (m.sup ? 0.08 * k : 0)];
      // 쌓이는 동안 이미 내려앉기 시작한다
      if (steep) this.body.sag((x, y) => (y > AY && x > AX + 0.06 ? drop * k * Math.pow((x - AX - 0.06) / (tip - AX - 0.06), 1.6) : 0));
    });
    this.mv.add(0.4, (k) => (this.hp = [this.hp[0], lerp(n * h, 0.56, k)]), () => {
      if (steep) this.res?.set('bad', X.badSag);
      else if (m.goal === 0 && m.mm > 0.11) this.res?.set('bad', X.badThick);
      else if (m.goal === 1 && m.mm < 0.29) this.res?.set('bad', X.badThin);
      else if (m.goal === 2 && m.tilt < STEEP) this.res?.set('info', X.steep);
      else if (m.sup) this.res?.set('info', X.needOff);
      else this.pass(m.goal);
      this.draw();
    });
  }
  /** 이 시제품이 목표에 맞게 나왔나(받침은 빼고) */
  private fits(): boolean {
    const m = this.made;
    if (!m || (m.tilt > HOLD && !m.sup)) return false;
    return m.goal === 0 ? m.mm < 0.11 : m.goal === 1 ? m.mm > 0.29 : m.tilt >= STEEP;
  }
  private remove(): void {
    const m = this.made;
    if (!m?.sup) return this.res?.set('info', X.noSupport);
    this.res?.set('', '');
    this.mv.add(1.0, (k) => {
      this.prop.mesh.position.set(0.5 * k * k, BED + Math.sin(k * 2.6) * 0.03, 0.1 * k);
      this.vals[1] = Math.min(1, this.vals[1] + 0.0012);
    }, () => {
      this.prop.progress(0);
      this.prop.mesh.position.set(0, BED, 0);
      const good = this.fits() && !this.got[m.goal];
      m.sup = false;
      if (good) this.pass(m.goal);
      this.draw();
    });
    // 받침을 뗀 팔은 이미 굳어서 처지지 않는다
  }
  private pass(i: number): void {
    this.got[i] = true;
    const t = X.ok[i]!;
    if (this.got.every(Boolean)) this.finish(`${t} ${X.done}`);
    else this.res?.set('ok', `${t} ${X.next}`);
  }
  private draw(): void {
    if (!this.open) return;
    this.sync();
    this.goalP?.buttons.forEach((b, i) => b.classList.toggle('good', this.got[i]!));
    const pend = !!this.made?.sup && this.fits();
    this.todo(this.mv.busy ? '' : pend ? X.goalOff : this.got[this.goal] ? X.next : X.goalSay[this.goal]!);
    let on: HTMLElement | null | undefined = null;
    if (this.easy && !this.mv.busy && !this.done) {
      const g = this.goal;
      if (pend) on = this.offB;
      else if (this.got[g]) on = this.goalP?.buttons[this.got.findIndex((v) => !v)];
      else if (g === 0 && this.mm > 0.11) on = this.thickS?.input;
      else if (g === 1 && Math.abs(this.mm - 0.3) > 0.01) on = this.thickS?.input;
      else if (g === 2 && this.mm > 0.301) on = this.thickS?.input;
      else if (g === 2 && this.tilt < STEEP) on = this.tiltS?.input;
      else if (this.tilt > HOLD && !this.sup) on = this.supB;
      else on = this.printB;
    }
    blinkOnly([...(this.goalP?.buttons ?? []), this.thickS?.input, this.tiltS?.input, this.supB, this.printB, this.offB], on);
  }
  protected demoSteps(): [number, () => void][] {
    const put = (goal: number, mm: number, tilt: number, sup: boolean) => (): void => {
      Object.assign(this, { goal, mm, tilt, sup });
      this.draw();
    };
    const go = (): void => {
      this.print();
      this.draw();
    };
    return [
      [0.4, put(0, 0.1, 30, false)], [1, go],
      [7.2, put(1, 0.3, 30, false)], [8, go],
      [12.4, put(2, 0.2, 70, false)], [13.2, go],
      [18.4, put(2, 0.2, 70, true)], [19.4, go],
      [24.4, () => {
        this.remove();
        this.draw();
      }]
    ];
  }
  tick(dt: number): void {
    this.mv.step(dt);
    this.head.position.set(this.hp[0], BED + this.hp[1], 0);
    this.rail.position.set(0, BED + this.hp[1], 0);
    this.armTag.visible = this.body.mesh.visible && !this.mv.busy;
    this.supTag.visible = this.prop.mesh.visible && !this.mv.busy && (!this.open || !!this.made?.sup);
    if (!this.open) return;
    const [s, t] = this.vals;
    const lv = (v: number): number => (v < 0.42 ? 0 : v < 0.75 ? 1 : 2);
    const say = (v: number, a: string[], b: string[]): string => (v < 0.02 || this.mv.busy ? '' : a[lv(v)]! + (this.easy ? ` — ${b[lv(v)]!}` : ''));
    this.bars[0]?.set(s, say(s, X.smooths, X.whySmooth));
    this.bars[1]?.set(t, say(t, X.times, this.propped ? X.times.map(() => X.whyTimeProp) : X.whyTime),'rgba(210,150,60,.8)');
    if (this.mv.busy !== this.busyWas) {
      this.busyWas = this.mv.busy;
      this.draw();
    }
  }
}

export function buildLayer(f: Frame): Part {
  const l = new LayerLab(f);
  l.mount({ dist: 2.2, h: 0.55, look: 0.42, notes: ['exp', X.noteLayer, X.noteTilt], bubbleY: 2.15 });
  return { update: (dt, t) => l.update(dt, t) };
}

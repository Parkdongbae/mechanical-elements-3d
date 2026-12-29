// city-process 건설 과정 네 단계 — 네 단계를 차례로 놓고, 설계 셋 → 시공(건물 여섯/다리 넷) → 점검하고 고치기까지 따라간다.
// 왼쪽 판에는 도면이 점점 자세해지고, 가운데 터에서는 구조물이 한 걸음씩 지어진다. 다리는 현수교(주탑 → 케이블 → 매단 상판).

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import type { Part } from '../common';
import { PROCESS, PROCESS_CARDS } from '../data';
import { AskRun, DEV, Lab, Order, cards, picks, setText, show, type Frame, type Picks, type Step } from '../kit';
import { X_PROCESS as X } from '../labs';
import { COL, box, cylY, join, paint, personG, rodG, type V3 } from '../mech';

const G = 0.14; // 땅 윗면
const LINE = 0x3c4046;
const BX = 0.55; // 터의 가운데

/** 도면 판 위의 선(판 가운데 기준 x, y) */
const ln = (a: [number, number], b: [number, number], r: number): THREE.BufferGeometry => paint(rodG([a[0], a[1], 0], [b[0], b[1], 0], r, 6), LINE);

class ProcessLab extends Lab {
  private kind = 0;
  private signs: THREE.Object3D[];
  private plans: THREE.Mesh[];
  private bridgePlan: THREE.Mesh;
  /** [건물, 다리][걸음] */
  private sites: THREE.Mesh[][];
  private plug: THREE.Mesh;
  private ground: THREE.Mesh[];
  private crane: THREE.Mesh;
  private cracks: THREE.Mesh[];
  private steps: Order | null = null;
  private design: Order | null = null;
  private work: Order[] = [];
  private asks = new AskRun([X.ask]);
  private ui: { head: HTMLElement; kinds: Picks } | null = null;

  constructor(f: Frame) {
    super(f, PROCESS, X);
    f.still(paint(box(3.9, 0.04, 1.2, 0, 0.02, 0), COL.concreteDark));
    // 도면 판(이젤)
    const px = -1.45;
    f.still(join([paint(box(0.86, 0.62, 0.02, px, 0.62, -0.2), COL.white), paint(box(0.92, 0.03, 0.05, px, 0.3, -0.19), COL.wood), ...[-0.36, 0.36].map((x) => paint(cylY(0.014, 0.92, px + x, 0.5, -0.225, 8), COL.wood))]));
    const plan = (g: THREE.BufferGeometry[]): THREE.Mesh => f.solid(join(g), px, 0.62, -0.186);
    this.plans = [
      plan([ln([-0.3, -0.2], [0.3, -0.2], 0.005), ln([-0.18, -0.2], [-0.18, 0.12], 0.005), ln([0.18, -0.2], [0.18, 0.12], 0.005), ln([-0.18, 0.12], [0.18, 0.12], 0.005)]),
      plan([ln([-0.18, 0.01], [0.18, 0.01], 0.004), ln([-0.18, -0.1], [0.18, -0.1], 0.004), ln([-0.06, -0.2], [-0.06, 0.12], 0.004), ln([0.06, -0.2], [0.06, 0.12], 0.004)]),
      plan([ln([-0.18, 0.19], [0.18, 0.19], 0.003), ln([-0.18, 0.16], [-0.18, 0.22], 0.003), ln([0.18, 0.16], [0.18, 0.22], 0.003), ln([0.26, -0.2], [0.26, 0.12], 0.003), ln([0.23, 0.12], [0.29, 0.12], 0.003), ...[-0.12, 0, 0.12].flatMap((x) => [-0.05, 0.065].map((y) => paint(box(0.05, 0.05, 0.004, x, y, 0), 0x8fb7a8)))])
    ];
    // 다리를 고르면 도면도 다리로 바뀐다
    const sag = (x: number): number => 0.2 - 0.27 * (1 - (x / 0.18) ** 2);
    const cab: [number, number][] = Array.from({ length: 9 }, (_, i) => [-0.18 + i * 0.045, sag(-0.18 + i * 0.045)]);
    this.bridgePlan = plan([
      ln([-0.38, -0.1], [0.38, -0.1], 0.005),
      ...[-0.18, 0.18].map((x) => ln([x, -0.22], [x, 0.21], 0.006)),
      ...cab.slice(1).map((q, i) => ln(cab[i]!, q, 0.003)),
      ln([-0.38, -0.1], [-0.18, 0.2], 0.003),
      ln([0.38, -0.1], [0.18, 0.2], 0.003),
      ...cab.slice(1, -1).map(([x, y]) => ln([x, y], [x, -0.1], 0.0018))
    ]);
    // 네 단계 팻말
    this.signs = X.signs.map((s, i) => {
      const sx = -1.62 + i * 0.36;
      const m = f.solid(join([paint(box(0.3, 0.05, 0.1, sx, 0.065, 0.42), [0x8a6fd0, 0x2a9d8f, 0xc98a35, 0x5e9c46][i]!)]));
      f.tags(m, [[s, sx, 0.13 + (i % 2) * 0.08, 0.47]], 0.054);
      return m;
    });
    // 터: 구덩이가 있는 땅과 그 자리를 메운 흙 / 물이 있는 땅
    const W = 2.4;
    const hole = 1.0;
    const side = (W - hole) / 2;
    this.ground = [
      f.solid(join([paint(box(side, 0.1, 0.9, BX - (hole + side) / 2, 0.09, -0.1), COL.grass), paint(box(side, 0.1, 0.9, BX + (hole + side) / 2, 0.09, -0.1), COL.grass), paint(box(hole, 0.1, 0.18, BX, 0.09, 0.26), COL.grass), paint(box(hole, 0.1, 0.18, BX, 0.09, -0.46), COL.grass), paint(box(hole, 0.012, 0.54, BX, 0.048, -0.1), COL.soilDark)])),
      f.solid(join([paint(box(0.42, 0.1, 0.9, BX - 0.99, 0.09, -0.1), COL.grass), paint(box(0.42, 0.1, 0.9, BX + 0.99, 0.09, -0.1), COL.grass), paint(box(1.56, 0.03, 0.9, BX, 0.055, -0.1), COL.clean)]))
    ];
    this.plug = f.solid(paint(box(hole, 0.086, 0.54, BX, 0.095, -0.1), COL.grass));
    const fence = (x0: number, x1: number): THREE.BufferGeometry[] => [
      paint(box(x1 - x0, 0.015, 0.012, (x0 + x1) / 2, G + 0.09, 0.32), COL.gold),
      ...Array.from({ length: 5 }, (_, i) => paint(cylY(0.009, 0.1, x0 + ((x1 - x0) * i) / 4, G + 0.05, 0.32, 8), COL.iron)),
      paint(box(0.26, 0.14, 0.16, BX + 1.02, G + 0.07, 0.1), COL.white),
      paint(box(0.28, 0.015, 0.18, BX + 1.02, G + 0.147, 0.1), COL.roof)
    ];
    const s = (g: THREE.BufferGeometry[]): THREE.Mesh => f.solid(join(g));
    // 건물
    const cols: V3[] = [-0.36, 0, 0.36].flatMap((x) => [-0.28, 0.08].map((z): V3 => [BX + x, 0, z]));
    const frame: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 3; k++) {
      const y = G + 0.01 + k * 0.24;
      for (const [x, , z] of cols) frame.push(paint(box(0.045, 0.21, 0.045, x, y + 0.105, z), COL.concrete));
      frame.push(paint(box(0.84, 0.03, 0.48, BX, y + 0.225, -0.1), COL.concreteDark));
    }
    const wall: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 3; k++) {
      const y = G + 0.115 + k * 0.24;
      for (const x of [-0.18, 0.18]) wall.push(paint(box(0.3, 0.2, 0.012, BX + x, y, 0.09), COL.plaster), paint(box(0.16, 0.11, 0.008, BX + x, y + 0.01, 0.099), COL.glass));
      wall.push(paint(box(0.012, 0.2, 0.31, BX + 0.37, y, -0.1), COL.plaster), paint(box(0.012, 0.2, 0.31, BX - 0.37, y, -0.1), COL.plaster), paint(box(0.7, 0.2, 0.012, BX, y, -0.29), COL.plaster));
    }
    wall.push(paint(box(0.18, 0.1, 0.14, BX + 0.2, G + 0.8, -0.15), COL.steel), paint(cylY(0.03, 0.1, BX - 0.2, G + 0.8, -0.15), COL.steel));
    // 다리(현수교): 기초·앵커 → 주탑과 큰 케이블 → 매단 줄과 상판
    const T = 0.5;
    const top = 1.0;
    const cable = (x: number): number => (Math.abs(x) <= T ? 0.48 + (top - 0.48) * (x / T) ** 2 : top - ((top - 0.2) * (Math.abs(x) - T)) / 0.5);
    const seg = (z: number): THREE.BufferGeometry[] => {
      const xs = Array.from({ length: 21 }, (_, i) => -1 + i * 0.1);
      return xs.slice(1).map((x, i) => paint(rodG([BX + xs[i]!, cable(xs[i]!), z], [BX + x, cable(x), z], 0.011, 8), COL.steel));
    };
    const deckY = 0.38;
    this.sites = [
      [
        s(fence(BX - 0.8, BX + 0.8)),
        s([paint(new THREE.ConeGeometry(0.16, 0.14, 14).translate(BX - 0.92, G + 0.07, -0.3), COL.soil)]),
        s([paint(box(0.92, 0.086, 0.48, BX, 0.099, -0.1), COL.concrete)]),
        s(frame),
        s(wall),
        s([...personG(0.2, COL.person, BX - 0.62, 0.0), ...personG(0.19, COL.person2, BX - 0.5, 0.06)].map((g) => g.translate(0, G, 0)))
      ],
      [
        s(fence(BX - 1.15, BX - 0.8)),
        s([...[-T, T].map((x) => paint(box(0.22, 0.16, 0.42, BX + x, 0.12, -0.1), COL.concrete)), ...[-1, 1].map((x) => paint(box(0.16, 0.14, 0.44, BX + x, 0.2, -0.1), COL.concrete))]),
        s([...[-T, T].flatMap((x) => [-0.26, 0.06].map((z) => paint(box(0.05, top - 0.2, 0.05, BX + x, (top + 0.2) / 2, z), COL.concrete))), ...[-T, T].map((x) => paint(box(0.05, 0.05, 0.36, BX + x, top - 0.1, -0.1), COL.concrete)), ...seg(-0.26), ...seg(0.06)]),
        s([
          paint(box(2.3, 0.035, 0.25, BX, deckY, -0.1), COL.concreteDark),
          paint(box(2.3, 0.008, 0.2, BX, deckY + 0.021, -0.1), COL.asphalt),
          ...[-1.05, 1.05].map((x) => paint(box(0.2, deckY - G - 0.02, 0.24, BX + x * 1.02, (deckY + G) / 2 - 0.01, -0.1), COL.concrete)),
          ...[-0.4, -0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.4].flatMap((x) => [-0.26, 0.06].map((z) => paint(rodG([BX + x, cable(x), z], [BX + x, deckY, z === 0.06 ? 0.02 : -0.22], 0.004, 6), COL.steel)))
        ])
      ]
    ];
    const zig = (x: number, y: number, z: number): THREE.Mesh => s([paint(rodG([x, y, z], [x + 0.02, y - 0.03, z], 0.004, 6), 0x2b2320), paint(rodG([x + 0.02, y - 0.03, z], [x + 0.005, y - 0.055, z], 0.004, 6), 0x2b2320), paint(rodG([x + 0.005, y - 0.055, z], [x + 0.03, y - 0.09, z], 0.004, 6), 0x2b2320)]);
    this.cracks = [zig(BX - 0.02, G + 0.2, 0.106), zig(BX - T - 0.01, 0.7, 0.088)];
    // 타워 크레인: 지을 때만 서 있다
    this.crane = s([paint(box(0.2, 0.04, 0.2, BX + 0.72, G + 0.02, -0.38), COL.concrete), paint(box(0.045, 1.2, 0.045, BX + 0.72, G + 0.62, -0.38), COL.gold), paint(box(1.1, 0.035, 0.035, BX + 0.36, G + 1.2, -0.38), COL.gold), paint(box(0.12, 0.09, 0.09, BX + 0.86, G + 1.16, -0.38), COL.concreteDark), paint(cylY(0.004, 0.16, BX + 0.1, G + 1.1, -0.38, 6), COL.dark)]);
    DEV.report[PROCESS.id] = () => ({ stage: this.stage, kind: this.kind, n: [this.steps?.n, this.design?.n, ...this.work.map((w) => w.n)], done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement, _p: ExpPanel): void {
    const head = document.createElement('p');
    head.className = 'cty-tip';
    b.appendChild(head);
    this.steps = new Order(b, 'step', X.steps, X.stepMix, (i) => this.act(() => this.putStep(i)));
    this.design = new Order(b, 'plan', X.design, X.designMix, (i) => this.act(() => this.putPlan(i)));
    const kinds = picks(b, 'kind', X.kinds, 0, (i) => this.act(() => this.setKind(i)), X.kindHead);
    this.work = X.work.map((w, k) => new Order(b, k ? 'bridge' : 'work', w, X.workMix[k]!, (i) => this.act(() => this.putWork(i))));
    this.asks.mount(b, (i) => this.stay(() => this.answer(i)));
    this.ui = { head, kinds };
  }
  protected extra(b: HTMLElement): void {
    cards(b, PROCESS_CARDS);
  }
  protected closed(): void {
    this.ui = null;
    this.steps = this.design = null;
    this.work = [];
  }
  protected reset(): void {
    this.steps?.reset();
    this.design?.reset();
    for (const w of this.work) w.reset();
    this.asks.reset();
    this.kind = 0;
  }
  /** 0 네 단계 · 1 설계 · 2 시공 · 3 점검 물음 */
  private get stage(): number {
    if (!this.open || !this.steps || !this.design) return 3;
    return !this.steps.over ? 0 : !this.design.over ? 1 : !this.work[this.kind]!.over ? 2 : 3;
  }
  private putStep(i: number): void {
    const o = this.steps!;
    const w = X.stepWrong;
    if (o.pick(i)) this.res?.set('info', X.stepTell[i]!);
    else this.res?.set('bad', i === 3 ? w.care : i === 2 ? w.build : w.plan);
  }
  // 시범에 끼어들어 첫 단계로 돌아갔으면, 아직 보이지 않는 단계의 단추는 아무 일도 하지 않는다(stage 확인)
  private putPlan(i: number): void {
    if (this.stage !== 1) return;
    if (this.design!.pick(i)) this.res?.set('info', X.designTell[i]!);
    else this.res?.set('bad', X.designWrong);
  }
  private setKind(i: number): void {
    if (i === this.kind || this.stage !== 2) return;
    this.kind = i;
    for (const w of this.work) w.reset();
    this.res?.set('info', X.switched);
  }
  private putWork(i: number): void {
    if (this.stage !== 2) return;
    const o = this.work[this.kind]!;
    if (o.pick(i)) return void this.res?.set('info', X.workTell[this.kind]![i]!);
    this.res?.set('bad', this.why(o.n, i));
  }
  private why(n: number, i: number): string {
    const w = X.workWrong;
    if (n === 0) return w.start;
    if (this.kind === 1) return i === 2 ? w.tower : n === 1 ? w.deckBase : w.deck;
    if (i === 5) return w.end;
    if (i === 4) return w.finish;
    if (i === 3) return n === 1 ? w.frameDig : w.frame;
    return w.base;
  }
  private answer(i: number): void {
    const r = this.asks.pick(i);
    if (r.ok) this.finish(`${r.why} ${X.done}`);
    else this.res?.set('bad', r.why);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u || !this.steps || !this.design) return;
    const hint = this.easy && !this.showing && !this.done;
    const st = this.stage;
    setText(u.head, X.heads[st]!);
    show(u.head, !this.done);
    show(this.steps.root, st === 0);
    this.steps.update(hint, !this.showing);
    show(this.design.root, st === 1);
    this.design.update(hint, !this.showing);
    show(u.kinds.root, st === 2);
    u.kinds.set(this.kind);
    this.work.forEach((w, k) => {
      show(w.root, st === 2 && k === this.kind);
      w.update(hint, !this.showing);
    });
    this.asks.view(st === 3 && !this.done);
  }
  protected demoSteps(): Step[] {
    const s: Step[] = [];
    let t = 0.6;
    const add = (f: () => void, wait: number): void => {
      s.push([t, f]);
      t += wait;
    };
    X.steps.forEach((_, i) => add(() => this.putStep(i), 2.4));
    X.design.forEach((_, i) => add(() => this.putPlan(i), 2.2));
    X.work[0]!.forEach((_, i) => add(() => this.putWork(i), 2.6));
    add(() => this.answer(X.ask.ok), 1);
    return s;
  }
  tick(): void {
    const shut = !this.open;
    const k = this.kind;
    const steps = shut ? 4 : (this.steps?.n ?? 0);
    const plans = shut ? 3 : (this.design?.n ?? 0);
    const n = shut ? 6 : (this.work[k]?.n ?? 0);
    const all = X.work[k]!.length;
    this.signs.forEach((m, i) => (m.visible = i < steps));
    this.plans.forEach((m, i) => (m.visible = k === 0 && i < plans));
    this.bridgePlan.visible = k === 1 && plans > 2;
    this.ground.forEach((m, i) => (m.visible = i === k));
    this.plug.visible = k === 0 && n < 2;
    // 울타리와 흙더미·크레인은 공사가 끝나면 치운다
    this.sites.forEach((list, q) => list.forEach((m, i) => (m.visible = q === k && i < n && !(n === all && (i === 0 || (q === 0 && i === 1))))));
    this.crane.visible = n >= (k ? 2 : 3) && n < all;
    this.cracks.forEach((m, i) => (m.visible = !shut && i === k && n === all && !this.asks.over));
  }
}

export function buildProcess(f: Frame): Part {
  const lab = new ProcessLab(f);
  lab.mount({ dist: 4.1, h: 1.3, look: 0.55, notes: ['simple', 'size'] });
  return { update: (dt, t) => lab.update(dt, t) };
}

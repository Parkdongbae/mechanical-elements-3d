// city-energy 에너지를 아끼는 집 — 겨울 집을 앞에서 자른 모습. 단열재 두께·벌어진 틈·공기 바꾸는 방법을 바꿔 나가는 열을 줄인다.
// 셈은 force.ts heat(벽 = 40 ÷ 겹 수, 틈 20, 창 열기 24 · 열 회수 6 — 체험용 숫자). 햇빛 장치는 빛의 길만 보인다(셈에 넣지 않는다).

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, type Part } from '../common';
import { ENERGY, ENERGY_CARDS, fill } from '../data';
import { heat } from '../force';
import { AskRun, DEV, Lab, bar, blinkOnly, cards, picks, setText, show, slide, type Bar, type Frame, type Picks, type Slide, type Step } from '../kit';
import { X_ENERGY as X } from '../labs';
import { Arrows, Boxes, COL, Rods, box, cylY, join, paint, personG, type V3 } from '../mech';

const GOAL = 22;
const MAX = 84;
const HEAT = new THREE.Color(COL.ember);
const FRESH = new THREE.Color(0xe9fffb);
const WARMED = new THREE.Color(0xf6c98a);
const FOAM = new THREE.Color(COL.foam);
const GLASS = new THREE.Color(COL.glass);
const WALL = new THREE.Color(COL.brick);
const LIGHT = new THREE.Color(0xffd34a);
const METAL = new THREE.Color(COL.steel);
/** 방 안쪽: 왼·오른 벽 안쪽 면, 바닥, 천장 */
const L = -0.8;
const R = 0.8;
const F = 0.12;
const C = 0.92;
const D = 0.62;
const LAYER = 0.035;

class EnergyLab extends Lab {
  private thick = 1;
  private gap = true;
  private vent: 0 | 1 = 0;
  private day = 0;
  private boxes: Boxes;
  private arrows: Arrows;
  private rods: Rods;
  private tags: Record<'ins' | 'gap' | 'hrv' | 'win' | 'sky' | 'shelf' | 'tube', THREE.Mesh>;
  private asks = new AskRun([X.ask]);
  private ui: { tip: HTMLElement; thick: Slide; gap: HTMLButtonElement; vents: Picks; days: Picks; bars: Bar[] } | null = null;

  constructor(f: Frame) {
    super(f, ENERGY, X);
    f.still(
      join([
        paint(box(2.9, 0.05, 1.2, 0, 0.025, 0), 0xe6ecee),
        paint(box(R - L + 0.02, F - 0.05, D, 0, (F + 0.05) / 2, 0), COL.woodLight),
        paint(box(R - L, C - F, 0.02, 0, (C + F) / 2, -D / 2 + 0.01), COL.plaster),
        // 방 안: 탁자와 바닥 난방 관, 사람
        paint(box(0.34, 0.02, 0.24, 0.16, F + 0.2, -0.04), COL.wood),
        ...[0.03, 0.29].map((x) => paint(cylY(0.012, 0.2, x, F + 0.1, -0.04, 8), COL.woodDark)),
        ...personG(0.42, COL.person, -0.22, 0.02).map((g) => g.translate(0, F, 0))
      ])
    );
    this.boxes = new Boxes(40, f.c.M.bar, [0, 0.6, 0], 1.8);
    this.arrows = new Arrows(26, f.c.M.bar, [0, 0.6, 0], 2, 0.012);
    this.rods = new Rods(24, f.c.M.rod, [0, 0.7, 0], 2, 8);
    f.g.add(this.boxes.mesh, this.arrows.group, this.rods.mesh);
    const tag = (s: string, p: V3): THREE.Mesh => f.tags(f.g, [[s, ...p]]);
    const T = X.labels;
    this.tags = { ins: tag(T.ins, [-1.12, 0.78, 0.34]), gap: tag(T.gap, [-1.2, 0.98, 0.34]), hrv: tag(T.hrv, [0.36, 0.62, 0.3]), win: tag(T.win, [1.16, 0.36, 0.34]), sky: tag(T.sky, [-0.3, 1.24, 0.3]), shelf: tag(T.shelf, [0.62, 0.74, 0.34]), tube: tag(T.tube, [-0.3, 1.34, 0.3]) };
    DEV.report[ENERGY.id] = () => ({ thick: this.thick, gap: this.gap, vent: this.vent, day: this.day, heat: this.heat, ask: this.asks.i, done: this.done, res: this.res?.kind() });
  }
  private get heat(): ReturnType<typeof heat> {
    return heat({ thick: this.thick, gap: this.gap, vent: this.vent });
  }
  protected build(b: HTMLElement, p: ExpPanel): void {
    b.appendChild(Object.assign(document.createElement('p'), { className: 'cty-sec', textContent: X.goal }));
    const tip = Object.assign(document.createElement('p'), { className: 'cty-tip' });
    b.appendChild(tip);
    const thick = slide(p, 'thick', { label: X.thick, min: 1, max: 4, value: 1, format: (v) => fill(X.thickFmt, { 수: v }), onInput: (v) => this.act(() => this.setThick(v)) });
    const gap = btn(X.gap[0]!, 'gap', () => this.act(() => this.setGap(!this.gap)));
    b.appendChild(gap);
    const vents = picks(b, 'vent', X.vents, 0, (i) => this.act(() => this.setVent(i ? 1 : 0)), X.ventHead);
    const bars = X.bars.map((s, i) => bar(b, s, i === 3 ? [0, GOAL / MAX] : undefined));
    const days = picks(b, 'day', X.days, 0, (i) => this.act(() => this.setDay(i), true), X.dayHead);
    this.asks.mount(b, (i) => this.stay(() => this.answer(i)));
    this.ui = { tip, thick, gap, vents, days, bars };
  }
  protected extra(b: HTMLElement): void {
    cards(b, ENERGY_CARDS);
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.thick = this.open ? 1 : 3;
    this.gap = this.open;
    this.vent = this.open ? 0 : 1;
    this.day = 0;
    this.asks.reset();
  }
  /** 바꾼 뒤 알리는 말. 목표에 들면 쉬움은 마치고 보통은 물음으로 */
  private say(text: string): void {
    if (this.heat.all > GOAL) return void this.res?.set('info', text);
    if (this.easy || this.showing) this.finish(`${text} ${X.done}`);
    else this.res?.set('info', this.asks.over ? text : `${text} ${X.askGo}`);
  }
  private setThick(v: number): void {
    const up = v > this.thick;
    this.thick = v;
    this.say(up ? X.tell.thick : X.tell.thin);
  }
  private setGap(on: boolean): void {
    this.gap = on;
    this.say(on ? X.tell.open : X.tell.shut);
  }
  private setVent(v: 0 | 1): void {
    if (v === this.vent) return;
    this.vent = v;
    this.say(v ? X.tell.hrv : X.tell.window);
  }
  private setDay(i: number): void {
    this.day = i;
    this.res?.set(this.done ? 'ok' : 'info', X.dayTell[i]!);
  }
  private answer(i: number): void {
    const r = this.asks.pick(i);
    if (r.ok) this.finish(`${r.why} ${X.done}`);
    else this.res?.set('bad', r.why);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    const h = this.heat;
    const list = [h.wall, h.gap, h.vent];
    const worst = list.indexOf(Math.max(...list));
    const ok = h.all <= GOAL;
    const hint = this.easy && !this.showing && !this.done && !ok;
    show(u.tip, hint);
    setText(u.tip, X.worst[worst]!);
    u.thick.set(this.thick);
    setText(u.gap, X.gap[this.gap ? 0 : 1]!);
    u.vents.set(this.vent);
    u.days.set(this.day);
    [...list, h.all].forEach((v, i) => u.bars[i]!.set(v / (i < 3 ? 40 : MAX), '', i === 3 && ok ? 'rgba(94,156,70,.85)' : 'rgba(240,138,44,.8)'));
    blinkOnly([u.thick.input, u.gap, u.vents.buttons[1]], hint ? [u.thick.input, u.gap, u.vents.buttons[1]!][worst]! : null);
    this.asks.view(ok && !this.easy && !this.done);
  }
  protected demoSteps(): Step[] {
    return [
      [0.8, () => this.setThick(2)],
      [3.2, () => this.setVent(1)],
      [6.0, () => this.setGap(false)],
      [8.6, () => this.setThick(3)]
    ];
  }
  tick(_dt: number, t: number): void {
    const h = this.heat;
    const b = this.boxes;
    const n = this.thick;
    const th = n * LAYER;
    const win = 0.5; // 창 가운데 높이
    const wh = 0.26;
    b.begin();
    // 바깥벽(벽돌)은 단열재 바깥에
    const gapH = this.gap ? 0.07 : 0;
    const ly = C - gapH;
    for (let i = 0; i < n; i++) {
      const o = LAYER * (i + 0.5);
      const c = FOAM;
      const s = LAYER * 0.88;
      b.put([L - o, (F + ly) / 2, 0], [s, ly - F, D], c);
      b.put([R + o, (F + win - wh / 2) / 2, 0], [s, win - wh / 2 - F, D], c);
      b.put([R + o, (C + win + wh / 2) / 2, 0], [s, C - win - wh / 2, D], c);
      // 지붕(천창·튜브 자리는 비운다)
      const hole = this.day === 1 ? 0.24 : this.day === 3 ? 0.1 : 0;
      const hx = -0.3;
      if (hole) {
        b.put([(L - th + hx - hole / 2) / 2, C + 0.02 + o, 0], [hx - hole / 2 - L + th, s, D], c);
        b.put([(R + th + hx + hole / 2) / 2, C + 0.02 + o, 0], [R + th - hx - hole / 2, s, D], c);
      } else b.put([0, C + 0.02 + o, 0], [R - L + 2 * th, s, D], c);
    }
    const wx = 0.04;
    b.put([L - th - wx / 2, (0.05 + ly) / 2, 0], [wx, ly - 0.05, D], WALL);
    b.put([R + th + wx / 2, (0.05 + win - wh / 2) / 2, 0], [wx, win - wh / 2 - 0.05, D], WALL);
    b.put([R + th + wx / 2, (C + win + wh / 2) / 2, 0], [wx, C - win - wh / 2, D], WALL);
    const roofY = C + 0.02 + th + 0.02;
    const hole = this.day === 1 ? 0.24 : this.day === 3 ? 0.1 : 0;
    if (hole) {
      b.put([(L - th - 0.1 - 0.3 - hole / 2) / 2, roofY, 0], [-0.3 - hole / 2 - L + th + 0.1, 0.04, D + 0.06], ROOF);
      b.put([(R + th + 0.1 - 0.3 + hole / 2) / 2, roofY, 0], [R + th + 0.1 + 0.3 - hole / 2, 0.04, D + 0.06], ROOF);
    } else b.put([0, roofY, 0], [R - L + 2 * th + 0.2, 0.04, D + 0.06], ROOF);
    // 창: 열면 밖으로 기울어 벌어진다
    const wz = R + th + wx / 2;
    if (this.vent) b.put([wz, win, 0], [0.02, wh, D], GLASS);
    else b.put([wz + 0.075, win + 0.03, 0], [0.02, wh, D], GLASS, 0.62);
    if (this.day === 1) b.put([-0.3, roofY + 0.012, 0], [0.24, 0.02, D], GLASS);
    if (this.day === 2) b.put([R - 0.09, win + 0.05, 0], [0.2, 0.014, D * 0.9], METAL);
    // 열 회수 환기 장치: 천장에 매단 상자, 두 길 사이의 판
    if (this.vent) {
      b.put([0.5, 0.8, -0.18], [0.36, 0.17, 0.2], METAL);
      b.put([0.5, 0.8, -0.074], [0.3, 0.012, 0.012], WALL);
      // 벽을 지나 밖으로 이어지는 관 둘(나가는 길·들어오는 길)
      const end = R + th + wx + 0.05;
      for (const y of [0.84, 0.755]) b.put([(0.68 + end) / 2, y, -0.12], [end - 0.68, 0.05, 0.06], METAL);
    }
    b.end();
    const a = this.arrows;
    a.begin();
    const j = 0.02 * Math.sin(t * 3);
    const k = 0.5 + h.wall / 22;
    const len = 0.1 + h.wall * 0.0045;
    const ox = L - th - wx;
    for (const y of [0.3, 0.54]) a.add([ox - 0.01 - j, y, 0.2], [ox - 0.01 - len - j, y, 0.2], HEAT, k);
    a.add([-ox + 0.01 + j, 0.2, 0.2], [-ox + 0.01 + len + j, 0.2, 0.2], HEAT, k);
    for (const x of [-0.62, 0.05, 0.5]) a.add([x, roofY + 0.03 + j, 0.2], [x, roofY + 0.03 + len + j, 0.2], HEAT, k);
    if (this.gap) a.add([L + 0.14 + j, C - 0.035, 0.22], [ox - 0.2 + j, C - 0.035, 0.22], HEAT, 1.5);
    if (!this.vent) {
      a.add([R - 0.2 + j, win + 0.05, 0.22], [-ox + 0.24 + j, win + 0.05, 0.22], HEAT, 1.8);
      a.add([-ox + 0.24 - j, win - 0.09, 0.22], [R - 0.2 - j, win - 0.09, 0.22], FRESH, 1.2);
    } else {
      // 나가는 공기: 방 → 장치 → 밖(열을 건네 옅어짐), 들어오는 공기: 밖 → 장치(데워짐) → 방
      const z = 0.0;
      a.add([0.12 + j, 0.84, z], [0.34 + j, 0.84, z], HEAT, 1.4);
      a.add([0.68 + j, 0.84, z], [-ox + 0.2 + j, 0.84, z], WARMED, 0.8);
      a.add([-ox + 0.2 - j, 0.755, z], [0.68 - j, 0.755, z], FRESH, 1.2);
      a.add([0.34 - j, 0.755, z], [0.12 - j, 0.755, z], WARMED, 1.2);
      a.add([0.56, 0.835, 0.02], [0.5, 0.765, 0.02], HEAT, 0.7);
    }
    a.end();
    // 햇빛의 길
    const r = this.rods;
    r.begin();
    const ray = (...p: V3[]): void => r.line(p, 0.007, LIGHT);
    if (this.day === 1) for (const x of [-0.38, -0.3, -0.22]) ray([x + 0.34, 1.5, 0.1], [x - 0.24, F + 0.01, 0.1]);
    if (this.day === 2) for (const z of [0.05, 0.12, 0.19]) ray([1.36, 0.95 + z * 0.3, z], [R - 0.08, win + 0.058, z], [0.2, C - 0.01, z], [-0.35, F + 0.4, z]);
    if (this.day === 3) {
      r.line([[-0.3, roofY + 0.05, 0.12], [-0.3, C - 0.03, 0.12]], 0.05, GLASS);
      for (const x of [-0.02, 0.02]) ray([-0.02 + x, 1.5, 0.175], [-0.27 + x, roofY + 0.04, 0.175], [-0.33 - x, C + 0.02, 0.175], [-0.3 + x * 9, F + 0.02, 0.175]);
    }
    r.end();
    const T = this.tags;
    T.gap.visible = this.gap;
    T.hrv.visible = this.vent === 1;
    T.win.visible = true;
    T.sky.visible = this.day === 1;
    T.shelf.visible = this.day === 2;
    T.tube.visible = this.day === 3;
    T.ins.position.x = -th + LAYER;
  }
}
const ROOF = new THREE.Color(COL.roof);

export function buildEnergy(f: Frame): Part {
  const lab = new EnergyLab(f);
  lab.mount({ dist: 3.1, h: 1.0, look: 0.55, notes: ['exp', 'simple', X.note] });
  return { update: (dt, t) => lab.update(dt, t) };
}

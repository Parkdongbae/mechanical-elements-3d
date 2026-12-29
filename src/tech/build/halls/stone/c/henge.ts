// stone-henge 스톤헨지 돌 맞추기 — 기둥과 가로 돌 사이(평평 / 촉과 구멍), 가로 돌끼리(맞대기 / 홈과 혀)를 골라 얹고 밀어 본다.
// 앞쪽을 z = 0 에서 잘라 낸 모습이라 촉·구멍·혀가 드러난다. 가로 돌은 전시용 틀에 매달아 옮긴다(옛 방법을 보이는 것이 아니다).

import * as THREE from 'three';
import { btn, clamp01, smooth, toward, type Part } from '../common';
import { HENGE } from '../data';
import { DEV, Lab, addRow, picks, setText, type Frame, type Hint, type Picks, type Step } from '../kit';
import { X_HENGE as X } from '../labs';
import { Arrows, Blocks, COL, box, join, paint, slab, unitRod, type V2 } from '../mech';

const G = 0.06;
const HP = 0.72;
const PW = 0.4;
const D = 0.32;
const HL = 0.24;
const POSTS = [-0.98, 0, 0.98];
const END = 1.18;
/** 촉: 반 너비·높이 */
const TW = 0.055;
const TH = 0.085;
/** 촉의 자리(가로 돌마다 둘) */
const TX = [[-0.98, -0.1], [0.1, 0.98]];
const TONGUE = 0.055;
const YB = G + HP;
/** 내려놓은 자리: 앞으로 dz, 아랫면 높이 */
const DZ = 0.56;
const YD = G + 0.07;
const RAIL = 1.62;

class HengeLab extends Lab {
  private top = -1;
  private end = -1;
  private placed = false;
  /** 0 = 내려놓음 … 1 = 얹음 */
  private u = 0;
  private push = 0;
  private pushing = false;
  private tenons: THREE.Mesh;
  /** [왼쪽·오른쪽][위아래 이음][옆 이음] */
  private lintels: THREE.Mesh[][][];
  private hang: THREE.Group;
  private carrier: THREE.Mesh;
  private ropes: Blocks;
  private arrows: Arrows;
  private tagT: THREE.Mesh;
  private tagE: THREE.Mesh;
  private ui: { top: Picks; end: Picks; place: HTMLButtonElement; push: HTMLButtonElement } | null = null;

  constructor(f: Frame) {
    super(f, HENGE, X);
    const still: THREE.BufferGeometry[] = [paint(box(2.9, G, 1.3, 0, G / 2, 0), COL.grass)];
    POSTS.forEach((x, i) => still.push(paint(box(PW, HP, D, x, G + HP / 2, -D / 2), i === 1 ? COL.stone : COL.stoneLight)));
    // 가로 돌을 내려놓는 받침 나무
    for (const x of [-0.9, -0.3, 0.3, 0.9]) still.push(paint(box(0.09, 0.07, 0.4, x, G + 0.035, DZ - D / 2), COL.wood));
    // 전시용 매다는 틀
    for (const k of [-1, 1]) {
      for (const z of [-0.45, 0.58]) still.push(paint(box(0.035, RAIL, 0.035, k * 1.42, RAIL / 2, z), COL.woodDark));
      still.push(paint(box(0.04, 0.04, 1.1, k * 1.42, RAIL, 0.065), COL.woodDark));
    }
    f.still(join(still));
    this.tenons = f.solid(join(TX.flat().map((x) => paint(box(TW * 2, TH, D, x, YB + TH / 2, -D / 2), COL.stoneLight))));
    this.hang = new THREE.Group();
    f.g.add(this.hang);
    const lintel = (side: number, top: number, end: number): THREE.Mesh => {
      const [a, b] = side ? [0, END] : [-END, 0];
      const pts: V2[] = [[a, 0]];
      if (top) for (const x of TX[side]!) pts.push([x - TW - 0.008, 0], [x - TW - 0.008, TH + 0.012], [x + TW + 0.008, TH + 0.012], [x + TW + 0.008, 0]);
      pts.push([b, 0], [b, HL], [a, HL]);
      const c = side ? COL.stone : COL.stoneDark;
      const list: THREE.BufferGeometry[] = [];
      if (!end || !side) list.push(paint(slab(pts, -D, 0), c));
      else {
        // 홈: 앞쪽(잘린 면 쪽) 절반의 끝을 혀 두께만큼 비운다
        const cut: V2[] = pts.map(([x, y]) => [x === 0 ? TONGUE + 0.006 : x, y]);
        list.push(paint(slab(cut, -D * 0.34, 0), c), paint(slab(pts, -D, -D * 0.34), c));
      }
      if (end && !side) list.push(paint(box(TONGUE, HL, D * 0.32, TONGUE / 2, HL / 2, -D * 0.16), COL.stoneLight));
      const m = new THREE.Mesh(join(list), f.c.M.vc);
      this.hang.add(m);
      return m;
    };
    this.lintels = [0, 1].map((s) => [0, 1].map((t) => [0, 1].map((e) => lintel(s, t, e))));
    this.carrier = f.solid(paint(box(2.84, 0.045, 0.045), COL.woodDark));
    this.ropes = new Blocks(4, unitRod(8), f.c.M.many, [0, 1.2, 0], 2);
    for (let i = 0; i < 4; i++) this.ropes.color(i, new THREE.Color(COL.rope));
    this.arrows = new Arrows(3, f.c.M.sign, [0, 1, 0], 2, 0.022);
    f.g.add(this.ropes.mesh, this.arrows.group);
    this.tagT = f.tags(f.g, [[X.labels.tenon, -0.66, YB + 0.05, 0.03]], 0.044);
    this.tagE = f.tags(this.hang, [[X.labels.groove, 0.05, HL + 0.05, 0.03]], 0.044);
    f.label(X.labels.post, -0.98, G + 0.12, 0.03);
    DEV.report[HENGE.id] = () => ({ top: this.top, end: this.end, placed: this.placed, u: this.u, push: this.push });
  }
  protected build(b: HTMLElement): void {
    this.ui = {
      top: picks(b, 'top', X.top, (i) => this.act(() => this.choose(() => (this.top = i))), X.topHead),
      end: picks(b, 'end', X.end, (i) => this.act(() => this.choose(() => (this.end = i))), X.endHead),
      place: btn('', 'place', () => this.act(() => this.place()), 'mk-btn mk-btn-primary'),
      push: btn(X.push, 'push', () => this.act(() => this.shove()))
    };
    addRow(b, this.ui.place, this.ui.push);
  }
  protected reset(): void {
    this.top = this.end = this.open ? -1 : 1;
    this.placed = !this.open;
    if (!this.open) this.u = 1;
    this.push = 0;
    this.pushing = false;
  }
  protected closed(): void {
    this.ui = null;
  }
  private choose(f: () => void): void {
    const before = `${this.top}${this.end}`;
    f();
    if (before === `${this.top}${this.end}`) return;
    this.push = 0;
    this.pushing = false;
    this.res?.set(this.placed ? 'info' : '', this.placed ? X.downFirst : '');
    this.placed = false;
  }
  private place(): void {
    if (this.top < 0 || this.end < 0) return this.info(X.pickFirst);
    this.placed = !this.placed;
    this.push = 0;
    this.pushing = false;
    this.res?.set(this.placed ? 'info' : '', this.placed ? X.placed[this.top]! : '');
  }
  private shove(): void {
    if (this.pushing) return;
    if (!this.placed) return this.info(X.placeFirst);
    this.push = 0;
    this.pushing = true;
  }
  private judge(): void {
    this.pushing = false;
    if (this.top && this.end) this.complete(X.ok);
    else this.bad(this.top ? X.slipEnd : this.end ? X.slipTop : X.slipBoth);
    this.refresh();
  }
  protected sync(): void {
    const u = this.ui!;
    u.top.set(this.top);
    u.end.set(this.end);
    setText(u.place, X.place[Number(this.placed)]!);
    u.place.disabled = this.top < 0 || this.end < 0;
    u.push.disabled = !this.placed;
  }
  protected hint(): Hint | null {
    const u = this.ui!;
    if (this.top !== 1) return [X.tips[0]!, u.top.buttons[1]];
    if (this.end !== 1) return [X.tips[1]!, u.end.buttons[1]];
    if (!this.placed) return [X.tips[2]!, u.place];
    return this.pushing ? null : [X.tips[3]!, u.push];
  }
  protected demoSteps(): Step[] {
    return [
      [0.6, () => this.choose(() => (this.top = this.end = 0))],
      [1.6, () => this.place()],
      [5.2, () => this.shove()],
      [8.6, () => this.choose(() => (this.top = this.end = 1))],
      [12.0, () => this.place()],
      [15.6, () => this.shove()]
    ];
  }
  tick(dt: number): void {
    if (dt) this.u = toward(this.u, this.placed ? 1 : 0, dt / 2.4);
    // 돌이 다 내려앉은 다음에 민다
    if (this.pushing && this.u >= 1) {
      this.push =clamp01(this.push + dt / 1.6);
      if (this.push >= 1) this.judge();
    }
    const [tp, en] = [Math.max(0, this.top), Math.max(0, this.end)];
    this.lintels.forEach((q, s) => q.forEach((r, i) => r.forEach((m, k) => (m.visible = i === tp && k === en && s >= 0))));
    this.tenons.visible = tp === 1;
    // 매달아 옮기기: 위로 들고 → 뒤로 → 내려놓기
    const hi = YB + 0.2;
    const [a, b, c] = [smooth(0, 0.35, this.u), smooth(0.35, 0.65, this.u), smooth(0.65, 1, this.u)];
    const y = YD + (hi - YD) * a - (hi - YB) * c;
    const z = DZ * (1 - b);
    // 밀기: 촉이 없으면 기둥 위에서 옆으로, 혀가 없으면 맞댄 자리가 앞뒤로
    const p = smooth(0, 1, this.push);
    const dx = this.top === 0 ? p * 0.13 : 0;
    const dz = this.end === 0 ? p * 0.07 : 0;
    this.hang.position.set(dx, y, z);
    // 앞에서 민 오른쪽 돌만 뒤로 밀린다
    this.lintels.forEach((q, s) => q.forEach((r) => r.forEach((m) => (m.position.z = s ? -dz : 0))));
    const moving = this.u > 0 && this.u < 1;
    this.carrier.position.set(0, RAIL, z - D / 2);
    [-0.8, -0.35, 0.35, 0.8].forEach((x, i) => {
      if (moving) this.ropes.rod(i, [x, y + HL - 0.01, z - D / 2], [x, RAIL, z - D / 2], 0.007);
      else this.ropes.hide(i);
    });
    this.arrows.begin();
    const on = this.placed && this.u >= 1 && (this.pushing || this.push > 0) && this.open;
    if (on) {
      this.arrows.add([-END - 0.27 + dx, YB + HL / 2, -0.05], [-END - 0.02 + dx, YB + HL / 2, -0.05], this.way);
      this.arrows.add([0.45, YB + HL / 2, 0.3], [0.45, YB + HL / 2, 0.03 - dz], this.way);
    }
    this.arrows.end();
    this.tagT.visible = tp === 1 && !(this.placed && this.u >= 1);
    this.tagE.visible = en === 1 && this.u >= 1;
  }
  /** 미는 방향 표시 색(눌림·당김과 헷갈리지 않게 초록) */
  private way = new THREE.Color(COL.green);
}

export function buildHenge(f: Frame): Part {
  const lab = new HengeLab(f);
  lab.mount({ dist: 3.2, h: 1.6, look: 0.4, side: 0.3, bubbleY: 2.6 });
  return { update: (dt, t) => lab.update(dt, t) };
}

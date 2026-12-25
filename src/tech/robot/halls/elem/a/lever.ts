// elem-lever 「지레」 — 막대(눈금 10칸) 왼쪽 끝 칸에 돌, 오른쪽 끝 칸을 손이 누른다. 받침점을 돌에서 1~5칸 자리로 옮긴다.
// 필요한 힘 = 무게 × a ÷ (10 − a), 돌이 오르는 길이 = 손이 내려가는 길이 × a ÷ (10 − a). 막대는 길이가 변하지 않고 받침점 위에서 돌기만 한다.
// 쉬움(무게 6, 목표 8 cm)은 3칸만, 보통(무게 9, 목표 5 cm)은 2칸만 성공.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { A_COLOR, Arrow3, btn, ease, photoStand, tagSheet } from '../common';
import { LEVER, X_LEVER as X, fill } from '../data';
import { type Frame, type Bar, Lab, addRow, bar, DEV, n1 } from '../kit';
import { COL, box, cylZ, join, paint, rodG } from '../mech';

const U = 0.15;
/** 받침점 높이(막대 아랫면) */
const H = 0.36;
const T = 0.03;
/** 막대 아랫면에서 돌 꼭대기까지 */
const STONE_TOP = T + 0.095 + 0.13 * 0.82;
/** 손이 내려가는 길이(m) */
const DOWN = 0.24;
const HAND = 3;

class LeverLab extends Lab {
  private a = 5;
  private x = 0;
  private k = 0;
  private want = 0;
  private wob = 0;
  private plank: THREE.Group;
  private wedge: THREE.Mesh;
  private goal: THREE.Mesh;
  private push: Arrow3;
  private load: Arrow3;
  private slider: { set(v: number): void } | null = null;
  private bf: Bar | null = null;
  private bh: Bar | null = null;
  private bs: Bar | null = null;

  constructor(f: Frame) {
    super(f, LEVER, X);
    const M = f.c.M;
    // 막대 + 눈금 + 돌(함께 기운다). 묶음의 원점 = 받침점(막대 아랫면)
    this.plank = new THREE.Group();
    f.g.add(this.plank);
    const g: THREE.BufferGeometry[] = [paint(box(U * 11, T, 0.16, 0, T / 2, 0), COL.wood)];
    for (let i = -5; i <= 5; i++) g.push(paint(box(0.006, 0.004, 0.165, i * U, T, 0), COL.dark), paint(box(0.006, T, 0.004, i * U, T / 2, 0.081), COL.dark));
    const stone = new THREE.IcosahedronGeometry(0.13, 1);
    stone.scale(1, 0.82, 0.85);
    g.push(paint(stone.translate(-5 * U, T + 0.095, 0), 0x9a968c));
    g.push(paint(box(0.24, 0.012, 0.15, -5 * U, T + 0.006, 0), COL.dark));
    g.push(paint(cylZ(0.02, 0.19, 5 * U, T + 0.018, 0), COL.red));
    this.plank.add(new THREE.Mesh(join(g), M.vc));
    // 받침점(세모 토막) — 레일 위를 미끄러진다
    const tri = new THREE.Shape([new THREE.Vector2(-0.075, 0), new THREE.Vector2(0.075, 0), new THREE.Vector2(0.008, H - 0.05), new THREE.Vector2(-0.008, H - 0.05)]);
    this.wedge = f.solid(join([paint(new THREE.ExtrudeGeometry(tri, { depth: 0.16, bevelEnabled: false }).translate(0, 0.05, -0.08), COL.brass), paint(box(0.17, 0.02, 0.2, 0, 0.05, 0), COL.dark)]));
    // 받침 레일과 돌 쪽 받침 토막(움직이지 않음): 처음에 막대가 수평으로 놓인다
    f.S(box(1.76, 0.04, 0.26, 0, 0.02, 0), M.woodDark);
    f.S(box(0.1, H - 0.04, 0.14, -5 * U - 0.02, 0.04 + (H - 0.04) / 2, 0), M.wood);
    // 목표 줄(돌 옆 기둥에 달린 초록 판)
    f.S(rodG([-1.0, 0, 0], [-1.0, 0.8, 0], 0.012), M.steelDark);
    this.goal = f.solid(join([paint(box(0.16, 0.012, 0.03, -0.92, 0, 0), COL.green), paint(cylZ(0.02, 0.03, -1.0, 0, 0), COL.green)]));
    this.push = new Arrow3(M.push, 0.014);
    this.load = new Arrow3(M.load, 0.014);
    f.g.add(this.push.group, this.load.group);
    const L = X.labels;
    f.label(L.bar, 0.02, 0.58, 0);
    f.label(L.effort, 5 * U + 0.24, 0.52, 0);
    f.label(L.loadPt, -5 * U + 0.28, 0.62, 0);
    // 받침점 이름표는 토막과 함께 움직인다
    const pt = tagSheet([{ text: L.pivot, pos: [0, 0, 0], color: A_COLOR }], 0.05);
    pt.position.set(0, 0.1, 0.13);
    this.wedge.add(pt);
    f.label(L.goal, -0.9, 0.87, 0);
    photoStand(f.c, f.slot, f.top, { lx: 0.55, lz: -0.5, y: 0.62, width: 0.5 });
    DEV.report[LEVER.id] = () => {
      const s = new THREE.Vector3(-5 * U, 0, 0).applyMatrix4(this.plank.matrix);
      const h = new THREE.Vector3(5 * U, 0, 0).applyMatrix4(this.plank.matrix);
      return { a: this.a, stoneUp: s.y - H, handDown: H - h.y, plankLen: s.distanceTo(h), handY: h.y, result: this.res?.kind() };
    };
    this.x = (-5 + this.a) * U;
    this.pose();
    this.mount({ dist: 2.25, h: 0.7, look: 0.42 });
  }
  private get W(): number {
    return this.easy ? 6 : 9;
  }
  private get target(): number {
    return this.easy ? 0.08 : 0.05;
  }
  private need(): number {
    return (this.W * this.a) / (10 - this.a);
  }
  private rise(): number {
    return (DOWN * this.a) / (10 - this.a);
  }
  protected build(p: ExpPanel): void {
    this.slider = p.slider({
      label: X.slider,
      min: 1,
      max: 5,
      step: 1,
      value: this.a,
      ends: X.sliderEnds,
      format: (v: number) => `${v}${X.unit}`,
      onInput: (v: number) => {
        this.hand();
        this.setA(v);
      }
    });
    addRow(
      p.body,
      btn(X.press, 'press', () => {
        this.hand();
        this.press();
      }, 'mk-btn mk-btn-primary')
    );
    this.bf = bar(p.body, X.force);
    this.bh = bar(p.body, X.hand);
    this.bs = bar(p.body, X.stone);
  }
  protected closed(): void {
    this.slider = null;
    this.bf = this.bh = this.bs = null;
  }
  private setA(v: number): void {
    this.a = v;
    this.want = 0;
    this.wob = 0;
    this.res?.set('', '');
    this.bars();
  }
  private press(): void {
    const need = this.need();
    if (need > HAND + 1e-6) {
      this.want = 0;
      this.wob = 1;
      this.res?.set('bad', fill(X.weak, { 힘: n1(need) }));
      return;
    }
    this.want = 1;
    const up = this.rise();
    if (up < this.target) this.res?.set('bad', fill(X.low, { 높이: n1(up * 100) }));
    else this.res?.set('ok', fill(X.success, { 높이: n1(up * 100), 힘: n1(need), 손: Math.round(DOWN * 100) }));
  }
  private bars(): void {
    const need = this.need();
    this.bf?.set(need / 9, fill(X.formula, { 무게: this.W, 가: this.a, 나: 10 - this.a, 힘: n1(need) }), need > HAND ? 'rgba(220,90,60,.6)' : 'rgba(90,170,110,.6)');
    this.bh?.set(this.k, `${n1(this.k * DOWN * 100)} ${X.cm}`);
    this.bs?.set((this.k * this.rise()) / DOWN, `${n1(this.k * this.rise() * 100)} ${X.cm}`);
  }
  protected reset(): void {
    this.a = 5;
    this.want = 0;
    this.wob = 0;
    this.slider?.set(this.a);
    this.bars();
  }
  protected demoSteps(): [number, () => void][] {
    const to = (v: number) => (): void => {
      this.slider?.set(v);
      this.setA(v);
    };
    const good = this.easy ? 3 : 2;
    return [
      [0.5, () => this.press()],
      [3.6, to(1)],
      [4.8, () => this.press()],
      [8.2, to(good)],
      [9.6, () => this.press()]
    ];
  }
  private pose(): void {
    const arm = (10 - this.a) * U;
    // 손 쪽이 DOWN·k 만큼 내려가게 기울인다(막대 길이는 그대로)
    const ang = -Math.asin(Math.min(0.9, (this.k * DOWN) / arm));
    this.plank.position.set(this.x, H, 0);
    this.plank.rotation.z = ang;
    // 막대 그림은 방 가운데를 0칸으로 그렸으므로 받침점만큼 되돌린다
    this.plank.children[0]!.position.x = -this.x;
    this.plank.updateMatrix();
    this.wedge.position.x = this.x;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const hx = 5 * U - this.x;
    const hy = H + hx * s;
    const ex = this.x + hx * c;
    this.push.set(new THREE.Vector3(ex, hy + 0.34, 0), new THREE.Vector3(ex, hy + 0.09, 0));
    const lx = -5 * U - this.x;
    const sy = H + lx * s;
    // 돌의 무게는 돌 가운데에서 아래로(돌 바로 앞에 그린다)
    this.load.set(new THREE.Vector3(this.x + lx * c, sy + 0.13, 0.16), new THREE.Vector3(this.x + lx * c, sy - 0.1, 0.16));
  }
  tick(dt: number, t: number): void {
    const tx = (-5 + this.a) * U;
    if (Math.abs(tx - this.x) > 1e-3 && this.k > 0.01) this.k = ease(this.k, 0, dt, 9);
    else this.x = ease(this.x, tx, dt, 7);
    this.wob = Math.max(0, this.wob - dt * 0.8);
    const w = this.wob > 0 ? 0.03 * Math.abs(Math.sin(t * 22)) * this.wob : 0;
    // 아무도 열지 않았을 때는 천천히 오르내려 움직임을 보여 준다
    const idle = !this.open ? 0.5 - 0.5 * Math.cos(t * 0.9) : 0;
    this.k = ease(this.k, this.open ? this.want : idle, dt, 3.5);
    const kk = this.k;
    this.k = Math.min(1, kk + w);
    this.pose();
    this.k = kk;
    // 초록 줄은 돌 꼭대기가 목표만큼 올랐을 때의 높이(처음에는 돌 위로 떨어져 보인다)
    this.goal.position.y = H + STONE_TOP + this.target;
    if (this.open) this.bars();
  }
}

export const buildLever = (f: Frame): Lab => new LeverLab(f);

// elem-pulley 「도르래와 거중기」 — 들보에 매단 고정 도르래와 짐에 달린 움직도르래. 줄 1·2·4가닥 짜임 셋을 바꿔 건다.
// 짐이 h 오르면 손잡이 줄은 가닥 수 × h 만큼 내려온다(줄 길이는 변하지 않음). 도르래 각속도도 줄 빠르기 ÷ 반지름 그대로다:
//   고정 도르래는 시계 방향으로 2h'/r·4h'/r, 움직도르래는 반시계 방향으로 1h'/r·3h'/r (가닥 1 은 고정 도르래 하나, 1h'/r).
// 쉬움(힘 3)은 4가닥, 보통(힘 5, 줄 50 cm)은 2가닥만 성공.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { A_COLOR, Arrow3, btn, photoStand, tagSheet } from '../common';
import { PULLEY, X_PULLEY as X, fill } from '../data';
import { type Frame, type Bar, Lab, addRow, bar, picks, DEV, n1 } from '../kit';
import { COL, box, cylY, cylZ, join, paint, rodG, sheaveG } from '../mech';

const R = 0.072;
const ROPE = 0.0075;
const Y_FIX = 1.12;
const Y_MOV = 0.52;
const LIFT = 0.2;
const HAND_Y = 0.98;
const W = 8;
const KS = [1, 2, 4] as const;

interface Rig {
  k: number;
  g: THREE.Group;
  /** 고정 도르래 가운데 x 와 줄 빠르기 배수(시계 방향) */
  fixed: { m: THREE.Mesh; w: number }[];
  moving: { m: THREE.Mesh; w: number }[];
  block: THREE.Group;
  strands: THREE.InstancedMesh;
  /** 가닥마다 [x, 위 끝(고정), 아래 끝이 움직도르래면 true] */
  st: { x: number; top: number; hand: boolean }[];
  handle: THREE.Mesh;
  loadX: number;
}

class PulleyLab extends Lab {
  private rigs: Rig[] = [];
  /** 걸어 볼 때 보이는 짜임(2가닥 — 움직도르래가 있다). 창을 열면 1가닥에서 시작한다 */
  private cur = 1;
  /** 「움직도르래」 이름표 — 움직도르래가 있을 때만 보이고 함께 오른다 */
  private movTag: THREE.Mesh;
  private h = 0;
  private want = 0;
  private wob = 0;
  private seg: ReturnType<typeof picks> | null = null;
  private bf: Bar | null = null;
  private br: Bar | null = null;
  private arrow: Arrow3;

  constructor(f: Frame) {
    super(f, PULLEY, X);
    const M = f.c.M;
    // 틀: 기둥 둘 + 들보 + 발(움직이지 않음)
    for (const s of [-1, 1]) {
      f.S(box(0.07, 1.3, 0.1, s * 0.62, 0.65, 0), M.wood);
      f.S(box(0.12, 0.05, 0.5, s * 0.62, 0.025, 0), M.woodDark);
      f.S(rodG([s * 0.62, 0.95, 0], [s * 0.4, 1.24, 0], 0.018), M.woodDark);
    }
    f.S(box(1.42, 0.09, 0.12, 0, 1.3, 0), M.woodDark);
    // 목표 줄
    f.S(box(0.02, 0.014, 0.16, 0.575, 0.13 + LIFT, 0), M.brass);
    this.goalLine();
    for (const k of KS) this.rigs.push(this.makeRig(k));
    this.arrow = new Arrow3(M.push, 0.012);
    f.g.add(this.arrow.group);
    const L = X.labels;
    f.label(L.fixed, 0.02, 1.42, 0.07);
    this.movTag = tagSheet([{ text: L.moving, pos: [0, 0, 0], color: A_COLOR }], 0.05);
    f.g.add(this.movTag);
    f.label(L.load, -0.42, 0.2, 0.14);
    f.label(L.goal, 0.5, 0.13 + LIFT + 0.05, 0.12);
    photoStand(f.c, f.slot, f.top, { lx: -0.9, lz: -0.42, y: 0.52, width: 0.34 });
    photoStand(f.c, f.slot, f.top, { lx: 0.9, lz: -0.42, y: 0.52, width: 0.34, index: 1 });
    DEV.report[PULLEY.id] = () => {
      const r = this.rigs[this.cur]!;
      return { k: r.k, h: this.h, pulled: HAND_Y - r.handle.position.y, fixed: r.fixed.map((q) => q.m.rotation.z), moving: r.moving.map((q) => q.m.rotation.z), r: R, lowest: r.block.position.y - 0.39, result: this.res?.kind() };
    };
    this.show();
    this.pose();
    this.mount({ dist: 2.35, h: 0.75, look: 0.68, bubbleY: 2.75 });
  }
  private goalLine(): void {
    this.f.S(box(0.36, 0.008, 0.008, 0.4, 0.13 + LIFT, 0.08), this.f.c.P.get('elem:goal', () => new THREE.MeshStandardMaterial({ color: COL.green, emissive: COL.green, emissiveIntensity: 0.5 })));
  }
  private makeRig(k: number): Rig {
    const M = this.f.c.M;
    const g = new THREE.Group();
    this.f.g.add(g);
    // 가닥 1: 짐 줄 하나 → 고정 도르래 → 손. 가닥 2·4: 들보에 맨 줄이 움직도르래와 고정 도르래를 번갈아 지난다
    const nf = k === 4 ? 2 : 1;
    const nm = Math.floor(k / 2);
    const x0 = k === 1 ? -0.12 : k === 2 ? -0.18 : -0.3;
    const fixed: Rig['fixed'] = [];
    const moving: Rig['moving'] = [];
    const still: THREE.BufferGeometry[] = [];
    const block = new THREE.Group();
    g.add(block);
    const hang = (x: number): void => {
      // 고정 도르래를 들보에 매단 쇠 집게(앞뒤 판 + 축)
      for (const s of [-1, 1]) still.push(paint(box(0.03, 0.16, 0.006, x, Y_FIX + 0.066, s * 0.024), COL.dark));
      still.push(paint(cylZ(0.009, 0.064, x, Y_FIX, 0, 12), COL.steel));
    };
    const half = (x: number, y: number, up: boolean): THREE.BufferGeometry => paint(new THREE.TorusGeometry(R, ROPE, 8, 20, Math.PI).rotateZ(up ? 0 : Math.PI).translate(x, y, 0), COL.cream);
    const st: Rig['st'] = [];
    let loadX = 0;
    if (k === 1) {
      const x = x0 + R;
      hang(x);
      still.push(half(x, Y_FIX, true));
      fixed.push({ m: this.sheave(g, x, Y_FIX), w: 1 });
      st.push({ x: x0, top: Y_FIX, hand: false }, { x: x0 + 2 * R, top: Y_FIX, hand: true });
      loadX = x0;
    } else {
      for (let i = 0; i < nm; i++) {
        const mx = x0 + R + i * 4 * R;
        moving.push({ m: this.sheave(block, mx, 0), w: 2 * i + 1 });
        st.push({ x: x0 + i * 4 * R, top: i === 0 ? 1.255 : Y_FIX, hand: false }, { x: x0 + 2 * R + i * 4 * R, top: Y_FIX, hand: false });
      }
      for (let i = 0; i < nf; i++) {
        const x = x0 + 3 * R + i * 4 * R;
        hang(x);
        still.push(half(x, Y_FIX, true));
        fixed.push({ m: this.sheave(g, x, Y_FIX), w: 2 * i + 2 });
      }
      st.push({ x: x0 + 2 * k * R, top: Y_FIX, hand: true });
      loadX = x0 + (k - 1) * R;
      still.push(paint(cylY(0.012, 0.03, x0, 1.25, 0, 12), COL.dark));
    }
    g.add(new THREE.Mesh(join(still), M.vc));
    // 짐과 움직도르래 집게(함께 오른다). 묶음 원점 = 움직도르래 가운데
    const b: THREE.BufferGeometry[] = [];
    for (const q of moving) {
      const x = q.m.position.x;
      for (const s of [-1, 1]) b.push(paint(box(0.03, 0.14, 0.006, x, -0.055, s * 0.024), COL.dark));
      b.push(paint(cylZ(0.009, 0.064, x, 0, 0, 12), COL.steel), half(x, 0, false));
    }
    if (nm) b.push(paint(box(0.06 + (nm - 1) * 4 * R, 0.03, 0.06, loadX, -0.125, 0), COL.dark));
    b.push(paint(rodG([loadX, nm ? -0.13 : -0.02, 0], [loadX, -0.2, 0], 0.007), COL.steel));
    b.push(paint(box(0.26, 0.19, 0.22, loadX, -0.295, 0), 0x9a968c), paint(box(0.27, 0.02, 0.03, loadX, -0.295, 0.1), COL.dark), paint(box(0.03, 0.2, 0.225, loadX, -0.294, 0), COL.dark));
    block.add(new THREE.Mesh(join(b), M.vc));
    const strands = new THREE.InstancedMesh(paint(cylY(ROPE, 1, 0, 0, 0, 10), COL.cream), M.vc, st.length);
    strands.frustumCulled = false;
    g.add(strands);
    const handle = this.f.solid(join([paint(cylZ(0.014, 0.12, 0, -0.014, 0, 16), COL.red), paint(new THREE.TorusGeometry(0.014, 0.005, 8, 16).translate(0, 0, 0), COL.cream)]));
    g.add(handle);
    return { k, g, fixed, moving, block, strands, st, handle, loadX };
  }
  private sheave(p: THREE.Object3D, x: number, y: number): THREE.Mesh {
    const m = new THREE.Mesh(this.sg(), this.f.c.M.vc);
    m.position.set(x, y, 0);
    p.add(m);
    return m;
  }
  private geo: THREE.BufferGeometry | null = null;
  private sg(): THREE.BufferGeometry {
    return (this.geo ??= sheaveG(R, ROPE, COL.brass, COL.red));
  }
  private show(): void {
    this.rigs.forEach((r, i) => (r.g.visible = i === this.cur));
    this.movTag.visible = this.cur > 0;
  }
  private get hand0(): number {
    return this.easy ? 3 : 5;
  }
  private get ropeMax(): number {
    return this.easy ? 0.85 : 0.5;
  }
  protected build(p: ExpPanel): void {
    this.seg = picks(p.body, 'strand', X.strands, this.cur, (i) => {
      this.hand();
      this.setK(i);
    });
    addRow(
      p.body,
      btn(X.pull, 'pull', () => {
        this.hand();
        this.pull();
      }, 'mk-btn mk-btn-primary')
    );
    this.bf = bar(p.body, X.force);
    this.br = bar(p.body, X.rope);
  }
  protected closed(): void {
    this.seg = null;
    this.bf = this.br = null;
  }
  private setK(i: number): void {
    this.cur = i;
    this.seg?.set(i);
    this.h = this.want = this.wob = 0;
    this.show();
    this.res?.set('', '');
    this.bars();
  }
  private pull(): void {
    const k = KS[this.cur]!;
    const F = W / k;
    if (F > this.hand0) {
      this.wob = 1;
      this.want = 0;
      this.res?.set('bad', fill(X.weak, { 가닥: k, 힘: n1(F) }));
      return;
    }
    this.want = Math.min(LIFT, this.ropeMax / k);
    if (this.want < LIFT - 1e-6) this.res?.set('bad', fill(X.short, { 가닥: k }));
    else this.res?.set('ok', fill(X.success, { 가닥: k, 힘: n1(F), 줄: Math.round(LIFT * k * 100) }));
  }
  private bars(): void {
    const k = KS[this.cur]!;
    const F = W / k;
    this.bf?.set(F / W, `${n1(F)} / ${this.hand0}`, F > this.hand0 ? 'rgba(220,90,60,.6)' : 'rgba(90,170,110,.6)');
    this.br?.set((this.h * k) / 0.85, `${Math.round(this.h * k * 100)} ${X.cm}${this.easy ? '' : ` / ${Math.round(this.ropeMax * 100)} ${X.cm}`}`);
  }
  protected reset(): void {
    this.cur = this.open ? 0 : 1;
    this.seg?.set(this.cur);
    this.h = this.want = this.wob = 0;
    this.show();
    this.bars();
  }
  protected demoSteps(): [number, () => void][] {
    const good = this.easy ? 2 : 1;
    const mid = this.easy ? 1 : 2;
    return [
      [0.5, () => this.pull()],
      [3.4, () => this.setK(mid)],
      [4.4, () => this.pull()],
      [8.4, () => this.setK(good)],
      [9.4, () => this.pull()]
    ];
  }
  private pose(): void {
    const r = this.rigs[this.cur]!;
    const h = this.h;
    r.block.position.y = Y_MOV + h;
    this.movTag.position.set(-0.43, Y_MOV + h, 0.12);
    for (const q of r.fixed) q.m.rotation.z = (-q.w * h) / R;
    for (const q of r.moving) q.m.rotation.z = (q.w * h) / R;
    const hy = HAND_Y - r.k * h;
    const last = r.st[r.st.length - 1]!;
    r.handle.position.set(last.x, hy, 0);
    const m = new THREE.Matrix4();
    r.st.forEach((s, i) => {
      const bot = s.hand ? hy : r.k === 1 ? Y_MOV + h - 0.02 : Y_MOV + h;
      m.makeScale(1, s.top - bot, 1).setPosition(s.x, (s.top + bot) / 2, 0);
      r.strands.setMatrixAt(i, m);
    });
    r.strands.instanceMatrix.needsUpdate = true;
    this.arrow.set(new THREE.Vector3(last.x + 0.07, hy + 0.02, 0.03), new THREE.Vector3(last.x + 0.07, hy - 0.05 - 0.02 * (W / r.k), 0.03));
  }
  tick(dt: number, t: number): void {
    this.wob = Math.max(0, this.wob - dt * 0.8);
    if (this.open) {
      const step = dt * (0.34 / KS[this.cur]!);
      this.h = this.h < this.want ? Math.min(this.want, this.h + step) : Math.max(this.want, this.h - step * 3);
      const keep = this.h;
      if (this.wob > 0) this.h += 0.002 * Math.abs(Math.sin(t * 24)) * this.wob;
      this.pose();
      this.h = keep;
      this.bars();
    } else {
      this.h = LIFT * (0.5 - 0.5 * Math.cos(t * 0.7));
      this.pose();
    }
  }
}

export const buildPulley = (f: Frame): Lab => new PulleyLab(f);

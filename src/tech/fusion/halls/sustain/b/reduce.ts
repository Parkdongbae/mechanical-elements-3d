// sustain-reduce 「줄이기: 쓰레기 종량제」 — 비치는 봉투에 담긴 물건을 나누어 버리기 상자로 옮기거나 처음부터 안 쓰면, 봉투에 담긴 양과 봉투 값(동전)이 함께 준다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { ease } from '../common';
import { REDUCE, X_REDUCE as X, fill, josa } from '../data';
import { COL, type V3, ball, box, cylY, join, lathe, paint } from '../geo';
import { type Bar, Deck, type Frame, Lab, DEV, bar } from '../kit';
import { bottleG, cartonG } from '../things';

const TOTAL = X.items.reduce((s, q) => s + q.v, 0);
/** 봉투 가운데 · 나누어 버리기 상자 가운데 · 내 컵 · 동전 */
const BX = -0.62;
const SX = 0.42;
/** 봉투 안 자리(봉투 가운데에서). 깡통과 컵은 종이 상자 위에 얹힌다 */
const IN: V3[] = [
  [0.16, 0.015, -0.02],
  [-0.07, 0.015, -0.06],
  [0.0, 0.172, -0.04],
  [-0.12, 0.172, -0.07],
  [-0.03, 0.062, 0.14],
  [0.07, 0.02, 0.13],
  [-0.13, 0.02, 0.11]
];
const ON_BOX = [2, 3];
/** 나누어 버리기 상자 칸(유리 · 종이 · 깡통) */
const SORT: V3[] = [
  [SX - 0.29, 0.03, -0.1],
  [SX, 0.03, -0.1],
  [SX + 0.27, 0.03, -0.1]
];
const MUG: V3 = [0.12, 0, 0.42];

const itemGeo = (i: number): THREE.BufferGeometry => {
  if (i === 0) return bottleG();
  if (i === 1) return cartonG();
  if (i === 2) return join([paint(cylY(0.036, 0.13, 0, 0.068, 0, 26), COL.red), paint(cylY(0.033, 0.14, 0, 0.07, 0, 26), COL.steel), paint(cylY(0.0365, 0.03, 0, 0.07, 0, 26), COL.cream)]);
  if (i === 3) return join([paint(lathe([[0, 0], [0.03, 0], [0.042, 0.11], [0.045, 0.112], [0.042, 0.116], [0.039, 0.11], [0.028, 0.006]], 26), COL.white), paint(lathe([[0.0335, 0.035], [0.0385, 0.075]], 26), COL.teal)]);
  if (i === 4) return join([ball(0.045, 0, 0, 0, 14), ball(0.03, 0.03, 0.012, 0.012, 10), ball(0.028, -0.028, 0.014, 0.01, 10), ball(0.026, 0, 0.03, -0.012, 10)].map((g) => paint(g, 0xe9e6da)));
  if (i === 5) return join([paint(box(0.012, 0.2, 0.01, 0, 0.1, 0), COL.blue), ...[0, 1, 2, 3].map((k) => paint(box(0.01, 0.007, 0.016, 0, 0.165 + k * 0.01, 0.012), COL.white))]).rotateZ(-0.2);
  return join([paint(cylY(0.009, 0.1, 0, 0.066, 0, 6), COL.gold), paint(new THREE.ConeGeometry(0.009, 0.02, 6).translate(0, 0.126, 0), COL.woodLight), paint(cylY(0.0095, 0.014, 0, 0.012, 0, 10), COL.red)]).rotateZ(0.22);
};

class ReduceLab extends Lab {
  /** 봉투에 담겼나 */
  private bag = X.items.map(() => true);
  private k = X.items.map(() => 0);
  private meshes: THREE.Mesh[];
  private coins: THREE.InstancedMesh;
  private mug: THREE.Mesh;
  private shown = TOTAL;
  private won = false;
  private deck: Deck | null = null;
  private meter: (Bar & { mark(k: number): void }) | null = null;
  private idle = 0;

  constructor(f: Frame) {
    super(f, REDUCE, X);
    const M = f.c.M;
    f.S(box(2.5, 0.012, 1.3, 0, 0.006, 0), M.woodLight);
    // ── 봉투 ──
    const bagM = f.c.P.get('sustain:bag', () => new THREE.MeshStandardMaterial({ color: 0xe6efc4, transparent: true, opacity: 0.36, roughness: 0.5, side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true }));
    const pts = [[0.01, 0], [0.24, 0.004], [0.29, 0.05], [0.3, 0.2], [0.28, 0.38], [0.3, 0.44]].map(([a, b]) => new THREE.Vector2(a, b));
    const bg = new THREE.LatheGeometry(pts, 40);
    // 비닐 주름
    const pos = bg.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const a = Math.atan2(pos.getZ(i), pos.getX(i));
      const q = 1 + 0.03 * Math.sin(a * 9) * Math.min(1, pos.getY(i) / 0.2);
      pos.setXYZ(i, pos.getX(i) * q, pos.getY(i) + (pos.getY(i) > 0.42 ? 0.014 * Math.sin(a * 5) : 0), pos.getZ(i) * q);
    }
    bg.computeVertexNormals();
    const bag = new THREE.Mesh(bg, bagM);
    bag.position.set(BX, 0.013, 0);
    bag.renderOrder = 2;
    f.g.add(bag);
    f.solid(paint(new THREE.TorusGeometry(0.301, 0.007, 8, 48).rotateX(Math.PI / 2), COL.olive), BX, 0.453, 0);
    // ── 나누어 버리기 상자 세 칸 ──
    const crate: THREE.BufferGeometry[] = [];
    [COL.green, COL.cardDark, COL.steel].forEach((c, i) => {
      const x = [-0.29, 0, 0.27][i]!;
      crate.push(paint(box(0.25, 0.015, 0.26, x, 0.0205, -0.1), c), paint(box(0.25, 0.15, 0.012, x, 0.088, -0.224), c), paint(box(0.25, 0.06, 0.012, x, 0.043, 0.024), c));
      for (const s of [-1, 1]) crate.push(paint(box(0.012, 0.11, 0.24, x + s * 0.119, 0.068, -0.1), c));
    });
    f.solid(join(crate), SX, 0, 0);
    // ── 내 컵 ──
    this.mug = f.solid(join([paint(lathe([[0, 0], [0.045, 0], [0.05, 0.01], [0.05, 0.1], [0.045, 0.1], [0.043, 0.012], [0, 0.012]], 30), COL.orange), paint(new THREE.TorusGeometry(0.03, 0.008, 10, 24).translate(0.066, 0.052, 0), COL.orange)]), ...MUG);
    this.mug.position.y = 0.013;
    // ── 동전 더미 ──
    this.coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.052, 0.052, 0.016, 30), f.c.P.get('sustain:coin', () => new THREE.MeshStandardMaterial({ color: 0xe6b43c, roughness: 0.42, metalness: 0.25 })), TOTAL);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < TOTAL; i++) this.coins.setMatrixAt(i, m4.makeTranslation(0.0025 * Math.sin(i * 2.4), 0.022 + (i % 7) * 0.0185, 0.0025 * Math.cos(i * 1.7)).multiply(new THREE.Matrix4().makeTranslation(i < 7 ? -0.062 : 0.062, 0, 0)));
    this.coins.frustumCulled = false;
    this.coins.position.set(-0.13, 0, 0.42);
    f.g.add(this.coins);
    this.meshes = X.items.map((_, i) => f.solid(itemGeo(i)));
    const B = X.labels;
    f.label(B.bag, BX, 0.55, 0);
    f.label(B.sort, SX, 0.24, -0.23);
    f.label(B.coin, -0.13, 0.215, 0.42);
    f.label(B.cup, MUG[0] + 0.11, 0.165, 0.42);
    DEV.report[REDUCE.id] = () => ({ 봉투값: this.value, 담김: this.bag.map(Number), 동전: this.coins.count, err: 0 });
    this.reset();
    this.mount({ dist: 2.0, h: 1.05, look: 0.22, notes: [X.note, 'simple'] });
  }
  private get value(): number {
    return X.items.reduce((s, q, i) => s + (this.bag[i] ? q.v : 0), 0);
  }
  /** 이보다 적어야 한다 */
  private get goal(): number {
    return this.easy ? 8 : 5;
  }
  protected build(p: ExpPanel): void {
    this.meter = bar(p.body, X.val, 0.5);
    this.deck = new Deck(p.body, 'item', X.items.length, this.act((i: number) => this.move(i)), 'two');
  }
  protected closed(): void {
    this.deck = null;
    this.meter = null;
  }
  protected reset(): void {
    this.bag = X.items.map(() => true);
    this.won = false;
    this.paint();
    this.res?.set('info', X.full);
  }
  private paint(): void {
    X.items.forEach((q, i) => this.deck?.set(i, { text: q.name, sub: this.bag[i] ? X.inBag : q.to === 'less' ? X.less : X.inSort, cls: this.bag[i] ? '' : 'good', blink: this.easy && !this.won && this.bag[i]! && !!q.to }));
    this.meter?.set(this.value / TOTAL, fill(X.num, { 수: this.value, 목: this.goal }), this.value < this.goal ? 'rgba(80,175,100,.85)' : 'rgba(224,150,50,.85)');
    this.meter?.mark(this.goal / TOTAL);
  }
  private move(i: number): void {
    const q = X.items[i]!;
    if (!q.to) {
      this.res?.set('bad', X.cant[i]!);
      return;
    }
    this.bag[i] = !this.bag[i];
    const w = { 이름: q.name, 을: josa(q.name, '을', '를') };
    const v = this.value;
    if (!this.bag[i] && v < this.goal) {
      this.won = true;
      // 마지막에 컵을 빼도 「줄이기」 풀이가 사라지지 않게 함께 보인다
      const ok = fill(X.ok, { 수: v });
      this.res?.set('ok', q.to === 'less' ? `${X.lessed} ${ok}` : ok);
    } else this.res?.set('info', this.bag[i] ? fill(X.back, w) : q.to === 'less' ? X.lessed : fill(X.sorted, w));
    this.paint();
  }
  protected demoSteps(): [number, () => void][] {
    return [
      [1.2, () => this.move(4)],
      [4, () => this.move(0)],
      [6, () => this.move(1)],
      [8, () => this.move(2)],
      [10.5, () => this.move(3)]
    ];
  }
  tick(dt: number): void {
    if (!this.open) {
      // 닫혀 있을 때: 물건이 하나씩 상자로 갔다가 돌아온다
      this.idle = (this.idle + dt) % 14;
      [0, 1, 2, 3].forEach((i) => (this.bag[i] = !(this.idle > 1.5 + i * 1.6 && this.idle < 12)));
    }
    this.meshes.forEach((m, i) => {
      const q = X.items[i]!;
      this.k[i] = ease(this.k[i]!, this.bag[i] ? 0 : 1, dt, 4.2);
      const k = this.k[i]!;
      const a = IN[i]!;
      const drop = ON_BOX.includes(i) ? 0.157 * Math.min(1, this.k[1]! * 1.4) : 0;
      const b: V3 = q.to === 'less' ? [MUG[0], 0.05, MUG[2]] : (SORT[i] ?? a);
      m.position.set(BX + a[0] + (b[0] - BX - a[0]) * k, 0.013 + a[1] - drop + (b[1] - 0.013 - a[1] + drop) * k + Math.sin(Math.PI * k) * 0.42, a[2] + (b[2] - a[2]) * k);
      // 안 쓰기로 한 컵은 사라지고 내 컵만 남는다
      m.scale.setScalar(q.to === 'less' ? Math.max(0.001, 1 - k) : 1);
      m.visible = m.scale.x > 0.03;
    });
    this.mug.scale.setScalar(1 + 0.18 * this.k[3]!);
    this.shown = ease(this.shown, this.value, dt, 6);
    this.coins.count = Math.round(this.shown);
  }
}

export const buildReduce = (f: Frame): Lab => new ReduceLab(f);

// space-compare 견줌: 위로 올라가기와 옆으로 달리기 — 왼쪽: 곧게 올랐다가 내려오는 작은 로켓과 높이 자, 오른쪽: 지구를 도는 위성과 옆으로 달리는 화살표.
// 숫자 카드 여섯 장을 「얼마나 높이」와 「얼마나 빨리」 두 칸에 나눈다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { Arrow3, type Part } from '../common';
import { COMPARE, X_CMP as X, fill } from '../data';
import { Asker, DEV, Lab, Sorter, type Frame } from '../kit';
import { COL, box, cylY, join, paint, TAU } from '../mech';
import { bell, flame, northGlobe, satG } from '../props';

const LX = -0.68;
const RX = 0.56;
const RY = 0.62;
const ER = 0.3;
const EO = 0.42;
const TOP = 1.0;

class CompareLab extends Lab {
  private rocket = new THREE.Group();
  private fire: THREE.Mesh;
  private sat: THREE.Mesh;
  private up: Arrow3;
  private side: Arrow3;
  private t = 0;
  private put = X.cards.map(() => false);
  private sel = -1;
  private asked = false;
  private ui: { sorter: Sorter; ask: Asker } | null = null;

  constructor(f: Frame) {
    super(f, COMPARE, X);
    const { c } = f;
    const g: THREE.BufferGeometry[] = [paint(cylY(0.2, 0.03, LX, 0.015, 0, 36), COL.dark), paint(box(0.03, 1.32, 0.03, LX - 0.24, 0.66, -0.08), COL.steel), paint(cylY(0.17, 0.03, RX, 0.015, -0.08, 32), COL.dark), paint(cylY(0.022, RY - ER + 0.04, RX, (RY - ER + 0.04) / 2, -0.08, 16), COL.steel), paint(new THREE.TorusGeometry(EO, 0.0034, 8, 80).translate(RX, RY, 0), COL.violet)];
    for (let i = 0; i <= 10; i++) g.push(paint(box(i % 5 ? 0.05 : 0.09, 0.008, 0.032, LX - 0.24 + (i % 5 ? 0.025 : 0.045), 0.12 + i * 0.115, -0.08), i % 5 ? COL.cream : COL.gold));
    f.solid(join(g)).castShadow = true;
    this.rocket.add(new THREE.Mesh(join([paint(cylY(0.034, 0.2, 0, 0.1, 0, 26), COL.white), paint(new THREE.ConeGeometry(0.034, 0.075, 26).translate(0, 0.2375, 0), COL.red), paint(cylY(0.035, 0.018, 0, 0.16, 0, 26), COL.red), paint(bell(0.026, 0.034), COL.dark), ...[0, 1, 2, 3].map((i) => paint(box(0.034, 0.055, 0.005, 0.047, 0.03, 0).rotateY((i * TAU) / 4), COL.red))]), c.M.vc));
    this.fire = flame(c, this.rocket, 0.02, 0.11);
    this.fire.position.y = -0.034;
    f.g.add(this.rocket);
    const e = northGlobe(c, ER, 52);
    e.root.position.set(RX, RY, 0);
    e.spin.rotation.y = 0.6;
    f.g.add(e.root);
    this.sat = f.solid(join(satG(0.032)));
    this.up = new Arrow3(c.M.push, 0.012);
    this.side = new Arrow3(c.M.push, 0.01);
    f.g.add(this.up.group, this.side.group);
    f.label(X.labels.up, LX + 0.02, 1.52, 0);
    f.label(X.labels.side, RX, RY + EO + 0.17, 0.02);
    DEV.report[COMPARE.id] = () => ({ put: this.put, sel: this.sel, 로켓: this.rocket.position.y, 위성: this.sat.position.toArray(), result: this.res?.kind() });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const sorter = new Sorter(p.body, X.cards, X.bins, (i) => this.act(() => this.pick(i)), (k) => this.act(() => this.drop(k)));
    const ask = new Asker(p.body, 3, (i) => this.stay(() => this.answer(i)));
    this.ui = { sorter, ask };
  }
  protected sync(): void {
    this.ui?.sorter.update(this.easy, this.sel, this.put, !this.showing);
  }
  protected reset(): void {
    this.put = X.cards.map(() => false);
    this.sel = -1;
    this.asked = false;
    this.ui?.ask.show(null);
    this.sync();
  }
  protected closed(): void {
    this.ui = null;
  }
  private pick(i: number): void {
    if (this.put[i]) return;
    this.sel = this.sel === i ? -1 : i;
    if (!this.asked) this.res?.set('', '');
    this.sync();
  }
  private drop(k: number): void {
    if (this.sel < 0) {
      if (!this.asked) this.res?.set('info', X.pick);
      return;
    }
    const q = X.cards[this.sel]!;
    if (q.bin !== k) {
      this.res?.set('bad', X.wrong[k]!);
      return;
    }
    this.put[this.sel] = true;
    this.sel = -1;
    this.sync();
    if (!this.put.every(Boolean)) {
      this.res?.set('info', fill(X.right, { 글: X.tell[k]! }));
      return;
    }
    if (this.easy) this.finish(X.ok);
    else {
      this.asked = true;
      this.res?.set('info', X.ok);
      this.ui?.ask.show(X.ask);
    }
  }
  private answer(i: number): void {
    const good = X.ask.ok.includes(i);
    this.ui?.ask.show(X.ask, good ? [i] : [], good ? -1 : i);
    if (good) this.finish(X.ask.why[i]!);
    else this.res?.set('bad', X.ask.why[i]!);
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [];
    X.cards.forEach((q, i) => out.push([0.5 + i * 1.7, () => this.pick(i)], [1.3 + i * 1.7, () => this.drop(q.bin)]));
    if (!this.easy) out.push([12.5, () => this.answer(1)]);
    return out;
  }
  tick(dt: number): void {
    this.t += dt;
    // 왼쪽: 6초에 한 번 곧게 올랐다가 같은 길로 내려온다(위로만 던진 것은 되돌아온다)
    const q = (this.t % 6) / 6;
    const k = q < 0.72 ? q / 0.72 : 0;
    const h = 4 * k * (1 - k) * TOP;
    this.rocket.position.set(LX, 0.09 + h, 0);
    this.fire.visible = k > 0 && k < 0.2;
    if (k > 0.02 && k < 0.98) this.up.set(new THREE.Vector3(LX + 0.13, 0.2 + h, 0.02), new THREE.Vector3(LX + 0.13, 0.2 + h + 0.24 * (1 - 2 * k), 0.02));
    else this.up.group.visible = false;
    // 오른쪽: 위성은 7초에 한 바퀴, 화살표는 나아가는 쪽
    const a = (this.t / 7) * TAU;
    const x = RX - Math.sin(a) * EO;
    const y = RY + Math.cos(a) * EO;
    this.sat.position.set(x, y, 0);
    this.sat.rotation.z = a;
    const dx = -Math.cos(a);
    const dy = -Math.sin(a);
    this.side.set(new THREE.Vector3(x + dx * 0.09, y + dy * 0.09, 0.02), new THREE.Vector3(x + dx * 0.26, y + dy * 0.26, 0.02));
  }
}

export function buildCompare(f: Frame): Part {
  const l = new CompareLab(f);
  l.mount({ dist: 2.6, h: 0.75, look: 0.74, lookX: 0, notes: X.notes, bubbleY: 2.55 });
  return { update: (dt, t) => l.update(dt, t) };
}

// new-recycle 재활용과 다시 쓰기 — 가운데 뜨거운 판 위에 시험 조각을 올려 열을 가하면, 열가소성은 녹아 퍼지고 열경화성은 그대로 남는다.
// 카드 여덟 장을 두 칸으로 가른 뒤(조각이 두 상자로 옮겨진다), 삼각형 속 숫자의 뜻을 묻는다. 분리배출 도안은 그리지 않고 테두리만 둔다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, clamp01, ease, lerp, photoStand } from '../common';
import { RECYCLE, X_RECYCLE as X, fill, josa } from '../data';
import { Asker, DEV, Lab, Moves, Sorter, blinkOnly, type Frame } from '../kit';
import { COL, box, join, paint, pbox, plate, type V2 } from '../mech';

const CC = [0xdfe6ee, 0xd9a441, 0x6fa8dc, 0x9aa3ad, 0xf0e6d2, 0x8fd0c8, 0x7a4a2c, COL.carbon];
const PLATE_Y = 0.17;
/** 받침 앞에 늘어놓인 처음 자리 */
const home = (i: number): [number, number, number] => [-0.77 + i * 0.22, 0.03, 0.52];

class RecycleLab extends Lab {
  private mv = new Moves();
  private sel = -1;
  private bad = -1;
  private put: boolean[] = Array(8).fill(false);
  private badAns = -1;
  private chips: THREE.Mesh[] = [];
  private hot = 0;
  private heat = 0;
  private plateMat: THREE.MeshStandardMaterial;
  private sorter: Sorter | null = null;
  private asker: Asker | null = null;

  constructor(f: Frame) {
    super(f, RECYCLE, X);
    const bin = (x: number, c: number): THREE.BufferGeometry[] => [
      pbox(c, 0.6, 0.02, 0.4, x, 0.01, -0.06),
      ...[-1, 1].flatMap((s) => [pbox(c, 0.6, 0.14, 0.016, x, 0.08, -0.06 + s * 0.2), pbox(c, 0.016, 0.14, 0.4, x + s * 0.3, 0.08, -0.06)])
    ];
    // 뜨거운 판 아래 몸통
    f.still(join([...bin(-0.98, 0x4f8a5a), ...bin(0.98, 0x7a6a9a), pbox(COL.dark, 0.6, 0.12, 0.42, 0, 0.06, -0.02), pbox(COL.steelDark, 0.62, 0.02, 0.44, 0, 0.13, -0.02)]));
    this.plateMat = new THREE.MeshStandardMaterial({ color: 0x40464e, metalness: 0.4, roughness: 0.5, emissive: 0xff4a10, emissiveIntensity: 0 });
    const top = new THREE.Mesh(box(0.54, 0.03, 0.36, 0, 0.155, -0.02), this.plateMat);
    f.g.add(top);
    // 시험 조각: 모서리가 있는 작은 판(가운데가 아랫면)
    CC.forEach((c, i) => {
      const m = f.solid(join([pbox(c, 0.13, 0.05, 0.09, 0, 0.025, 0), pbox(i === 7 ? COL.carbonHi : c, 0.05, 0.03, 0.05, 0, 0.065, 0)]));
      this.chips.push(m);
    });
    // 삼각형 표시(테두리만)
    const tri = (r: number): V2[] => [0, 1, 2].map((k): V2 => [Math.cos(Math.PI / 2 + (k * 2 * Math.PI) / 3) * r, Math.sin(Math.PI / 2 + (k * 2 * Math.PI) / 3) * r]);
    f.still(join([paint(plate(tri(0.17), 0.02, [tri(0.115)]).translate(0.42, 0.5, -0.42), 0x3a6fb8), pbox(COL.steelDark, 0.02, 0.42, 0.02, 0.42, 0.21, -0.44)]));
    const L = X.labels;
    f.label(L.soft, -0.98, 0.09, 0.17);
    f.label(L.hard, 0.98, 0.09, 0.17);
    f.label(L.plate, 0, 0.065, 0.22);
    f.label(L.mark, 0.42, 0.74, -0.4);
    photoStand(f.c, f.slot, f.top, { id: 'new-recycle-busan', lx: -0.62, lz: -0.5, y: 0.52, width: 0.6 });
    DEV.report[RECYCLE.id] = () => ({ 가름: this.put.filter(Boolean).length, 고름: this.sel, busy: this.mv.busy, 시범: this.script.on, res: this.res?.kind() });
  }

  protected build(p: ExpPanel): void {
    this.sorter = new Sorter(p.body, X.cards, X.bins, (i) => this.act(() => this.pick(i)), (b) => this.act(() => this.drop(b)));
    this.asker = new Asker(p.body, 3, (i) => this.act(() => this.answer(i)));
  }
  protected closed(): void {
    this.sorter = null;
    this.asker = null;
  }
  protected reset(): void {
    this.mv.clear();
    this.sel = this.bad = this.badAns = -1;
    this.put = Array(8).fill(false);
    this.heat = 0;
    this.chips.forEach((m, i) => {
      m.position.set(...home(i));
      m.scale.set(1, 1, 1);
    });
    this.draw();
  }
  private bin(i: number): [number, number, number] {
    // 같은 칸에 든 차례대로 두 줄로
    const list = X.cards.map((c, k) => (this.put[k] && c.bin === X.cards[i]!.bin ? k : -1)).filter((k) => k >= 0);
    const n = Math.max(0, list.indexOf(i));
    const x = X.cards[i]!.bin ? 0.98 : -0.98;
    return [x - 0.18 + (n % 3) * 0.18, 0.02, -0.14 + Math.floor(n / 3) * 0.14];
  }
  private pick(i: number): void {
    if (this.put[i]) return;
    this.settle();
    this.sel = i;
    this.bad = -1;
    this.res?.set('', '');
    this.draw();
  }
  /** 옮기던 조각을 제자리에 놓고 움직임을 끝낸다(기다리지 않고 다음 카드를 고를 수 있게) */
  private settle(): void {
    if (!this.mv.busy) return;
    this.mv.clear();
    this.heat = 0;
    this.chips.forEach((m, i) => {
      if (!this.put[i]) return;
      m.position.set(...this.bin(i));
      if (X.cards[i]!.bin) m.scale.set(1, 1, 1);
      else m.scale.set(1.05, 0.7, 1.2);
    });
  }
  private drop(b: number): void {
    if (this.put.every(Boolean)) return;
    if (this.sel < 0) return this.res?.set('info', X.pickFirst);
    const i = this.sel;
    const q = X.cards[i]!;
    if (q.bin !== b) {
      this.bad = i;
      this.res?.set('bad', q.bin === 0 ? fill(X.badThermo, { 이름: q.name, 은: josa(q.name, '은', '는') }) : i === 7 ? X.badCfrp : X.badSet);
      return this.draw();
    }
    this.settle();
    this.put[i] = true;
    this.sel = this.bad = -1;
    const m = this.chips[i]!;
    const from = home(i);
    const to = this.bin(i);
    this.mv.add(0.6, (k) => m.position.set(lerp(from[0], 0, k), lerp(from[1], PLATE_Y, k) + Math.sin(k * Math.PI) * 0.2, lerp(from[2], -0.02, k)));
    this.mv.add(1.3, (k) => {
      this.heat = 1;
      // 녹으면 납작하게 퍼진다. 열경화성은 모양이 그대로
      if (q.bin === 0) m.scale.set(1 + 0.75 * k, 1 - 0.8 * k, 1 + 0.9 * k);
    }, () => {
      if (!this.put.every(Boolean)) this.res?.set('ok', fill(q.bin ? X.stayed : X.melted, { 이름: q.name }));
    });
    if (q.bin === 0) this.mv.add(0.6, (k) => {
      this.heat = 0;
      // 틀에 찍은 듯 새 모양으로
      m.scale.set(lerp(1.75, 1.05, k), lerp(0.2, 0.7, k), lerp(1.9, 1.2, k));
    });
    this.mv.add(0.6, (k) => {
      this.heat = 0;
      m.position.set(lerp(0, to[0], k), lerp(PLATE_Y, to[1], k) + Math.sin(k * Math.PI) * 0.2, lerp(-0.02, to[2], k));
    }, () => this.draw());
    this.res?.set('ok', fill(q.bin ? X.stayed : X.melted, { 이름: q.name }));
    this.draw();
  }
  private answer(i: number): void {
    if (!this.put.every(Boolean)) return;
    if (i === X.ask.ok) {
      this.badAns = -1;
      this.finish(`${X.ask.why[i]} ${X.done}`);
    } else {
      this.badAns = i;
      this.res?.set('bad', X.ask.why[i]!);
    }
    this.draw();
  }
  private draw(): void {
    if (!this.open) return;
    const n = this.put.filter(Boolean).length;
    this.sorter?.update(this.easy, this.sel, this.put, this.bad, !this.byDemo);
    this.asker?.show(n === 8 ? X.ask : null, this.done ? X.ask.ok : -1, this.badAns);
    const name = this.sel >= 0 ? X.cards[this.sel]!.name : '';
    this.todo(n === 8 ? X.goalMark : this.sel >= 0 ? fill(X.goalBin, { 이름: name, 은: josa(name, '은', '는') }) : fill(X.goal, { 수: n }));
    // 쉬움: 고른 카드가 없으면 첫 카드가 반짝인다
    blinkOnly(this.sorter?.cards ?? [], this.easy && n === 0 && this.sel < 0 ? this.sorter?.cards[0] : null);
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [];
    X.cards.forEach((c, i) => out.push([0.4 + i * 3.8, () => this.pick(i)], [1.0 + i * 3.8, () => this.drop(c.bin)]));
    out.push([31.6, () => this.answer(X.ask.ok)]);
    return out;
  }
  tick(dt: number): void {
    this.mv.step(dt);
    this.hot = ease(this.hot, clamp01(this.heat), dt, 5);
    this.plateMat.emissiveIntensity = 0.12 + this.hot * 0.9;
    this.chips.forEach((m, i) => {
      if (!this.put[i]) m.position.y = ease(m.position.y, i === this.sel ? 0.12 : 0.03, dt, 8);
    });
  }
}

export function buildRecycle(f: Frame): Part {
  const l = new RecycleLab(f);
  l.mount({ dist: 2.6, h: 1.0, look: 0.28, notes: ['simple'], bubbleY: 2.25 });
  return { update: (dt, t) => l.update(dt, t) };
}

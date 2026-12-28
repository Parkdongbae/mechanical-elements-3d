// wood-gudeul-why 움집의 화덕에서 구들까지 — 방 셋(화덕 · 쪽구들 · 전면 구들)에 카드를 나눠 넣는다. 다 넣은 방에는 불이 붙고 데워지는 곳의 색이 바뀐다.

import * as THREE from 'three';
import { clamp01, ease, photoStand, type Part } from '../common';
import { WHY } from '../data';
import { DEV, Lab, Sorter, type Frame, type Step } from '../kit';
import { X_WHY as X } from '../labs';
import { Beads, COL, TAU, box, cylY, flameG, join, paint, rodG, type V3 } from '../mech';

const CX = [-1.15, 0, 1.15];
const HOT = new THREE.Color(0xf0701e);
const COLD = new THREE.Color(COL.clay);
const SMOKE = new THREE.Color(COL.smoke);
const mix = new THREE.Color();

/** 데워지는 바닥 조각: 방 번호, 가운데 x·y·z, 크기 */
const TILES: [number, V3, V3][] = [
  [0, [CX[0]!, 0.052, 0.02], [0.4, 0.012, 0.4]],
  [1, [CX[1]! - 0.33, 0.215, 0], [0.24, 0.03, 0.8]],
  [1, [CX[1]! + 0.12, 0.215, -0.28], [0.66, 0.03, 0.24]],
  [2, [CX[2]!, 0.215, 0], [0.9, 0.03, 0.8]]
];

class WhyLab extends Lab {
  private put = X.cards.map(() => false);
  private sel = -1;
  private heat = [0, 0, 0];
  private tiles: THREE.InstancedMesh;
  private flames: THREE.Mesh[];
  private smoke: Beads;
  private sorter: Sorter | null = null;

  constructor(f: Frame) {
    super(f, WHY, X);
    const g: THREE.BufferGeometry[] = [paint(box(3.42, 0.04, 1.2, 0, 0.02, 0), COL.grass)];
    // ── 움집: 땅을 판 자리, 기운 서까래(앞은 비움), 가운데 화덕 돌 ──
    const x0 = CX[0]!;
    g.push(paint(cylY(0.46, 0.01, x0, 0.041, 0, 32), COL.soil));
    for (let i = 0; i < 12; i++) {
      const a = Math.PI * 0.9 + (i / 11) * Math.PI * 1.2; // 뒤쪽 반 바퀴 남짓
      g.push(paint(rodG([x0 + Math.cos(a) * 0.5, 0.04, Math.sin(a) * 0.5], [x0 + Math.cos(a) * 0.03, 0.86, Math.sin(a) * 0.03], 0.013, 8), COL.wood));
    }
    for (let i = 0; i < 4; i++) {
      const a = Math.PI * 1.05 + (i / 3) * Math.PI * 0.9;
      g.push(paint(rodG([x0 + Math.cos(a) * 0.27, 0.04, Math.sin(a) * 0.27], [x0 + Math.cos(a) * 0.27, 0.45, Math.sin(a) * 0.27], 0.016, 8), COL.woodDark));
    }
    for (let i = 0; i < 8; i++) g.push(paint(box(0.06, 0.04, 0.04, x0 + Math.cos((i * TAU) / 8) * 0.1, 0.066, 0.02 + Math.sin((i * TAU) / 8) * 0.1), COL.stone));
    // ── 구들 방 둘: 바닥, 뒤쪽·왼쪽 벽, 아궁이와 굴뚝 ──
    for (const k of [1, 2]) {
      const x = CX[k]!;
      g.push(paint(box(0.98, 0.04, 0.86, x, 0.06, 0), COL.soil));
      g.push(paint(box(0.98, 0.52, 0.04, x, 0.34, -0.42), COL.plaster), paint(box(0.04, 0.52, 0.82, x - 0.47, 0.34, 0.01), COL.plaster));
      g.push(paint(box(0.12, 0.62, 0.12, x + 0.4, 0.35, -0.5), COL.brick));
      if (k === 1) {
        // ㄱ자 꼴 고래(한쪽 벽을 따라 뒤로 돈다): 옆 둑과 윗돌
        g.push(paint(box(0.24, 0.1, 0.02, x - 0.33, 0.13, 0.39), COL.stoneDark), paint(box(0.02, 0.12, 0.54, x - 0.22, 0.14, 0.13), COL.stone), paint(box(0.65, 0.12, 0.02, x + 0.115, 0.14, -0.17), COL.stone), paint(box(0.02, 0.12, 0.22, x + 0.44, 0.14, -0.28), COL.stone));
      } else {
        // 바닥 전체의 고래: 앞에서 고래둑과 빈 길이 번갈아 보인다
        for (let i = 0; i < 6; i++) g.push(paint(box(0.05, 0.12, 0.8, x - 0.425 + i * 0.17, 0.14, 0), COL.stone));
        g.push(paint(box(0.88, 0.1, 0.02, x, 0.13, -0.3), COL.soilDark));
      }
      // 아궁이(방 밖 앞쪽)
      const ax = x - 0.33;
      g.push(paint(box(0.05, 0.14, 0.12, ax - 0.11, 0.11, 0.48), COL.stone), paint(box(0.05, 0.14, 0.12, ax + 0.11, 0.11, 0.48), COL.stone), paint(box(0.28, 0.035, 0.13, ax, 0.198, 0.48), COL.stoneLight));
    }
    f.still(join(g));
    this.tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), f.c.M.bar, TILES.length);
    const m = new THREE.Matrix4();
    TILES.forEach(([, p, s], i) => {
      this.tiles.setMatrixAt(i, m.makeScale(...s).setPosition(...p));
      this.tiles.setColorAt(i, COLD);
    });
    this.tiles.computeBoundingSphere();
    f.g.add(this.tiles);
    this.flames = [[x0, 0.058, 0.02], [CX[1]! - 0.33, 0.045, 0.49], [CX[2]! - 0.33, 0.045, 0.49]].map(([x, y, z], i) => f.solid(join(flameG(i ? 0.8 : 1)), x, y, z));
    this.smoke = new Beads(60, f.c.M.mist, [0, 0.8, 0], 2, 0.022);
    f.g.add(this.smoke.mesh);
    X.labels.forEach((t, i) => f.label(t, CX[i]!, 1.0, -0.1));
    photoStand(f.c, f.slot, f.top, { lx: 0, lz: -0.56, y: 1.5, width: 0.86 });
    DEV.report[WHY.id] = () => ({ put: this.put, sel: this.sel, heat: this.heat, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement): void {
    this.sorter = new Sorter(b, X.cards, X.bins, (i) => this.act(() => ((this.sel = i), this.res?.set('', ''))), (k) => this.act(() => this.drop(k)), true);
  }
  protected reset(): void {
    this.put = X.cards.map(() => false);
    this.sel = -1;
  }
  protected closed(): void {
    this.sorter = null;
  }
  private drop(k: number): void {
    if (this.sel < 0) return void this.res?.set('info', X.pick);
    const i = this.sel;
    if (X.cards[i]!.bin !== k) return void this.res?.set('bad', X.wrong[i]!);
    this.put[i] = true;
    this.sel = -1;
    if (this.put.every(Boolean)) this.finish(`${X.right[i]!} ${X.ok}`);
    else this.res?.set('info', X.right[i]!);
  }
  protected sync(): void {
    this.sorter?.update(this.easy, this.sel, this.put, !this.showing);
  }
  protected demoSteps(): Step[] {
    return X.cards.flatMap((q, i): Step[] => [
      [0.6 + i * 2.4, () => (this.sel = i)],
      [1.4 + i * 2.4, () => this.drop(q.bin)]
    ]);
  }
  tick(dt: number, t: number): void {
    // 창이 닫혀 있을 때는 세 방 모두 불을 지펴 진열한다
    const lit = [0, 1, 2].map((k) => !this.open || X.cards.every((q, i) => q.bin !== k || this.put[i]!));
    this.heat = this.heat.map((h, k) => ease(h, lit[k] ? 1 : 0, dt, 1.4));
    TILES.forEach(([k], i) => this.tiles.setColorAt(i, mix.copy(COLD).lerp(HOT, clamp01(this.heat[k]!) * 0.8)));
    this.tiles.instanceColor!.needsUpdate = true;
    this.flames.forEach((m, k) => {
      m.visible = lit[k]!;
      m.scale.setScalar(1 + 0.08 * Math.sin(t * 9 + k * 2));
    });
    this.smoke.begin();
    lit.forEach((on, k) => {
      if (!on) return;
      const from: V3 = k ? [CX[k]! + 0.4, 0.68, -0.5] : [CX[0]!, 0.24, 0.02];
      for (let i = 0; i < 9; i++) {
        const u = (t * 0.22 + i / 9) % 1;
        this.smoke.put([from[0] + 0.04 * Math.sin(u * 5 + i), from[1] + u * (k ? 0.4 : 0.62), from[2]], SMOKE, 0.6 + u * 1.1);
      }
    });
    this.smoke.end();
  }
}

export function buildWhy(f: Frame): Part {
  const lab = new WhyLab(f);
  lab.mount({ dist: 3.45, h: 1.2, look: 0.62, words: true, notes: ['simple', 'size', '데워지는 색은 이해를 돕는 그림이에요'] });
  return { update: (dt, t) => lab.update(dt, t) };
}

// 구들 단면 모형(구들 뜯어 보기 · 불길과 연기 길이 함께 쓴다). 왼쪽 = 아궁이, 오른쪽 = 굴뚝. 앞쪽을 잘라 내어 고래 속이 보인다.
// 고래 바닥의 기울기(다섯 단계)·부넘기·바람막이·개자리·구들장·방바닥을 따로 켜고 끈다. 방바닥은 칸마다 색이 바뀐다.

import * as THREE from 'three';
import { clamp01, lerp } from '../common';
import type { Frame } from '../kit';
import { Beads, COL, box, cylX, flameG, join, paint, pathAt, pathLen, slab, type V3 } from '../mech';

/** 고래가 시작하는 곳과 끝나는 곳(x) */
export const X0 = -0.95;
export const X1 = 0.84;
const PIT = 1.04;
const ZB = -0.44;
const ZF = 0.42;
const ZM = (ZB + ZF) / 2;
const DEEP = ZF - ZB;
/** 방바닥 윗면 */
export const FLOOR = 0.52;
const CELLS = 16;
/** 고래 바닥 높이: s = 0~4(2 = 평평, 클수록 아궁이 쪽이 낮다) */
export const bedY = (x: number, s: number): number => 0.2 + ((x - (X0 + X1) / 2) / (X1 - X0)) * (s - 2) * 0.05;
/** 구들장 밑면: 아랫목(왼쪽)이 낮다 */
const slabY = (x: number): number => lerp(0.36, 0.42, clamp01((x - X0) / (PIT - X0)));

const EMBER = new THREE.Color(COL.ember);
const SMOKE = new THREE.Color(COL.smoke);
const COLD = new THREE.Color(COL.clay);
const HOT = new THREE.Color(0xf0701e);
const mix = new THREE.Color();

export class Gudeul {
  readonly beds: THREE.Mesh[] = [];
  readonly bu: THREE.Mesh[] = [];
  readonly wind: THREE.Mesh[] = [];
  readonly fill: THREE.Mesh;
  readonly stones: THREE.Mesh;
  readonly clay: THREE.InstancedMesh;
  readonly flame: THREE.Mesh;
  readonly beads: Beads;
  /** 칸마다 데워진 정도(0~1) */
  readonly heat = new Array<number>(CELLS).fill(0);
  slope = 3;
  hasBu = true;
  hasWind = true;
  hasPit = true;

  /** levels = 만들어 둘 기울기 단계 */
  constructor(f: Frame, levels: readonly number[]) {
    const g: THREE.BufferGeometry[] = [paint(box(3.3, 0.06, 1.16, 0, 0.03, -0.02), COL.grass)];
    // 고래 밑의 흙(개자리 밑까지), 아궁이 바닥, 굴뚝 밑
    g.push(paint(box(0.38, 0.02, DEEP, -1.14, 0.07, ZM), COL.soilDark));
    g.push(paint(box(0.26, 0.14, ZF, 1.21, 0.13, ZF / 2), COL.stoneDark));
    // 아궁이: 뒤쪽 막음돌과 이맛돌
    g.push(paint(box(0.31, 0.3, 0.07, -1.165, 0.21, -0.035), COL.stone), paint(box(0.33, 0.06, ZF + 0.01, -1.165, 0.39, ZF / 2), COL.stoneLight));
    g.push(paint(box(0.06, 0.36, -ZB, -0.98, 0.24, ZB / 2), COL.stone));
    // 집: 왼쪽 벽 · 뒤쪽 벽 · 오른쪽 벽(앞은 잘라 냄)
    g.push(paint(box(0.06, 0.8, DEEP, -0.98, 0.82, ZM), COL.plaster), paint(box(0.06, 0.8, DEEP, 1.07, 0.82, ZM), COL.plaster), paint(box(0.06, 0.36, -ZB, 1.07, 0.24, ZB / 2), COL.stone));
    g.push(paint(box(2.11, 1.16, 0.05, 0.045, 0.64, ZB - 0.026), COL.plaster));
    for (const x of [-0.98, 1.07]) g.push(paint(box(0.075, 1.18, 0.07, x, 0.65, ZB - 0.02), COL.wood));
    g.push(paint(box(2.2, 0.07, 0.08, 0.045, 1.255, ZB - 0.02), COL.wood));
    // 창(살을 댄 한지 창)
    g.push(paint(box(0.46, 0.36, 0.014, -0.35, 0.92, ZB + 0.008), COL.white));
    for (let i = 0; i <= 4; i++) g.push(paint(box(0.014, 0.38, 0.02, -0.58 + i * 0.115, 0.92, ZB + 0.012), COL.woodDark));
    for (let j = 0; j <= 3; j++) g.push(paint(box(0.474, 0.014, 0.02, -0.35, 0.74 + j * 0.12, ZB + 0.012), COL.woodDark));
    // 굴뚝(앞을 잘라 속이 보인다)
    g.push(paint(box(0.04, 0.82, ZF, 1.12, 0.83, ZF / 2), COL.brick), paint(box(0.04, 1.04, ZF, 1.32, 0.72, ZF / 2), COL.brick), paint(box(0.24, 1.04, 0.04, 1.22, 0.72, -0.02), COL.brick));
    // 땔나무
    g.push(paint(cylX(0.018, 0.2, -1.17, 0.098, 0.2, 8), COL.woodDark), paint(cylX(0.018, 0.2, -1.13, 0.098, 0.26, 8), COL.woodDark));
    f.still(join(g));

    for (const s of levels) {
      const y = (x: number): number => bedY(x, s);
      const b: THREE.BufferGeometry[] = [paint(slab([[X0, 0.06], [X1, 0.06], [X1, y(X1)], [X0, y(X0)]], DEEP, ZM), COL.soil)];
      // 고래둑 셋(위는 구들장 밑면에 꼭 닿는다)
      for (const z of [-0.4, -0.12, 0.15]) b.push(paint(slab([[-0.7, y(-0.7)], [0.7, y(0.7)], [0.7, slabY(0.7)], [-0.7, slabY(-0.7)]], 0.07, z), COL.stoneDark));
      this.beds[s] = f.solid(join(b));
      this.bu[s] = f.solid(paint(slab([[-0.95, y(-0.95)], [-0.73, y(-0.73)], [-0.84, y(-0.84) + 0.1]], DEEP, ZM), 0x8f5f3a));
      this.wind[s] = f.solid(paint(slab([[0.71, y(0.71)], [X1, y(X1)], [0.79, y(0.79) + 0.08]], DEEP, ZM), 0x8f5f3a));
    }
    this.fill = f.solid(paint(box(PIT - X1, 1, DEEP, (PIT + X1) / 2, 0.5, ZM), COL.soil), 0, 0.06, 0);
    const st: THREE.BufferGeometry[] = [];
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = lerp(X0, PIT, i / n);
      const c = lerp(X0, PIT, (i + 1) / n);
      st.push(paint(slab([[a, slabY(a)], [c, slabY(c)], [c, slabY(c) + 0.04], [a, slabY(a) + 0.04]], DEEP, ZM), i % 2 ? COL.stone : COL.stoneLight));
    }
    this.stones = f.solid(join(st));
    this.clay = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), f.c.M.bar, CELLS);
    const w = (PIT - X0) / CELLS;
    const m = new THREE.Matrix4();
    for (let i = 0; i < CELLS; i++) {
      const x = X0 + (i + 0.5) * w;
      const y0 = slabY(x) + 0.041;
      this.clay.setMatrixAt(i, m.makeScale(w, FLOOR - y0, DEEP).setPosition(x, (FLOOR + y0) / 2, ZM));
      this.clay.setColorAt(i, COLD);
    }
    this.clay.computeBoundingSphere();
    f.g.add(this.clay);
    this.flame = f.solid(join(flameG(1.1)), -1.15, 0.115, 0.22);
    this.beads = new Beads(150, f.c.M.rod, [0, 0.6, 0], 2, 0.02);
    f.g.add(this.beads.mesh);
  }

  /** 켜고 끈 것을 모형에 옮긴다 */
  place(): void {
    this.beds.forEach((m, s) => (m.visible = s === this.slope));
    this.bu.forEach((m, s) => (m.visible = this.hasBu && s === this.slope));
    this.wind.forEach((m, s) => (m.visible = this.hasWind && s === this.slope));
    this.fill.visible = !this.hasPit;
    this.fill.scale.y = bedY(X1, this.slope) - 0.06;
  }

  /** 불길과 연기의 길(고래 셋). back = 아궁이 쪽으로 되돌아 나온다 */
  path(back: boolean, lane = 0): V3[] {
    const y = (x: number): number => bedY(x, this.slope) + 0.09;
    const z = [0.29, 0.015, -0.26][lane]!;
    const start: V3[] = [[-1.15, 0.16, 0.22], [-1.0, 0.27, lane ? 0.12 : 0.25]];
    if (back) return [...start, [-0.6, y(-0.6), z], [-0.35, y(-0.35) + 0.03, z], [-0.7, 0.33, z], [-1.02, 0.335, 0.2], [-1.36, 0.33, 0.24], [-1.46, 0.62, 0.24], [-1.5, 1.1, 0.24]];
    const over = this.hasBu ? 0.315 : y(-0.84);
    return [...start, [-0.84, over, z], [-0.68, y(-0.68), z], [0.68, y(0.68), z], [0.79, this.hasWind ? 0.365 : y(0.79), z], [0.94, this.hasPit ? 0.24 : 0.33, z], [1.08, 0.31, 0.24], [1.22, 0.46, 0.22], [1.22, 1.22, 0.22], [1.27, 1.5, 0.22], [1.36, 1.72, 0.22]];
  }

  /** 연기를 흘린다. reach = 0~1 까지 뻗은 만큼만 */
  smoke(t: number, reach: number, back = false, speed = 0.34): void {
    this.beads.begin();
    if (reach > 0)
      for (let k = 0; k < 3; k++) {
        const p = this.path(back, k);
        const L = pathLen(p);
        const gap = 0.085;
        for (let s = (t * speed + k * 0.03) % gap; s < L * reach; s += gap) {
          const u = s / L;
          // 아궁이에서는 불빛, 멀어질수록 잿빛
          this.beads.put(pathAt(p, s), mix.copy(EMBER).lerp(SMOKE, clamp01(u * 2.6)), 0.8 + 0.5 * u);
        }
      }
    this.beads.end();
  }

  /** 방바닥 칸의 색을 데워진 정도에 맞춘다 */
  tint(): void {
    for (let i = 0; i < CELLS; i++) this.clay.setColorAt(i, mix.copy(COLD).lerp(HOT, clamp01(this.heat[i]!) * 0.8));
    this.clay.instanceColor!.needsUpdate = true;
  }
}

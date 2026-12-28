// 흔들리는 뼈대 건물 하나 — 바닥판(Boxes)과 기둥·빗대·댐퍼(Rods)를 층마다의 옆 자리 x[] 대로 놓는다. 전시대(흔들리는 시간·세 방법)와 ★ 이 함께 쓴다.
// 빗대는 뼈대가 옆으로 밀리면 하나는 눌리고(붉음) 하나는 당겨진다(푸름). 기둥 속의 무게(눌림)는 따로 칠하지 않는다 — 무게 길은 노란 구슬로 보인다.

import * as THREE from 'three';
import { clamp01 } from '../common';
import { Boxes, C_PULL, C_PUSH, COL, Rods, type V3 } from '../mech';

const CONC = new THREE.Color(COL.concrete);
const SLAB = new THREE.Color(0xb3a3dc);
const PILLAR = new THREE.Color(0x837a9c);
const WRAP = new THREE.Color(0x6a7f6e);
const BRACE = new THREE.Color(COL.idle);
const WALL = new THREE.Color(0xc9b48e);
const BARREL = new THREE.Color(0xe0a838);
const ROD = new THREE.Color(0xe8edf0);
const MASS = new THREE.Color(0x4b5560);
const SPRING = new THREE.Color(0x8f98a0);
const RUBBER = new THREE.Color(COL.rubber);
const STEEL = new THREE.Color(0x7f8a94);
const CRACK = new THREE.Color(0x2b2320);
const REBAR = new THREE.Color(0x8a5a35);

export interface TowerSpec {
  floors: number;
  /** 너비 · 깊이 · 층 높이 */
  w: number;
  d: number;
  h: number;
  /** 가운데 바닥 자리 */
  at: V3;
  /** 기둥 굵기 */
  r?: number;
}
export interface TowerLook {
  /** 바닥판과 층의 옆 자리(그림 크기). x[0] = 맨 아래 판, 길이 = 층 수 + 1 */
  x: readonly number[];
  /** 땅의 옆 자리 */
  ground: number;
  walls?: boolean;
  /** 빗대: 0 없음 · 1 빗대 · 2 댐퍼 달린 빗대 */
  brace?: 0 | 1 | 2;
  wrap?: boolean;
  rebar?: boolean;
  /** 면진 받침 */
  iso?: boolean;
  /** 옥상의 추: 옆 자리(없으면 추 없음) */
  mass?: number;
  /** 금 0 · 1 가는 금 · 2 굵은 금 */
  crack?: number;
}
export const ISO_H = 0.09;

export class Tower {
  readonly slabs: Boxes;
  readonly rods: Rods;
  private col = new THREE.Color();
  constructor(
    parent: THREE.Object3D,
    slabMat: THREE.Material,
    rodMat: THREE.Material,
    readonly s: TowerSpec
  ) {
    const n = s.floors;
    const mid: V3 = [s.at[0], s.at[1] + (n * s.h) / 2, s.at[2]];
    const span = n * s.h + s.w;
    this.slabs = new Boxes(n * 4 + 40, slabMat, mid, span);
    this.rods = new Rods(n * 26 + 24, rodMat, mid, span, 10);
    parent.add(this.slabs.mesh, this.rods.mesh);
  }
  /** 층 k 바닥판의 가운데 높이 */
  y(k: number, iso = false): number {
    return this.s.at[1] + (iso ? ISO_H : 0) + 0.03 + k * this.s.h;
  }
  draw(o: TowerLook): void {
    const { slabs, rods, s } = this;
    const n = o.x.length - 1;
    const iso = !!o.iso;
    const [X, , Z] = s.at;
    const r = s.r ?? 0.016;
    slabs.begin();
    rods.begin();
    const hw = s.w / 2 - 0.035;
    const hd = s.d / 2 - 0.035;
    if (iso) {
      // 받침: 고무와 강판이 번갈아 층층이, 위로 갈수록 건물 쪽으로 밀린다
      for (const px of [-hw, hw])
        for (const pz of [-hd, hd])
          for (let k = 0; k < 7; k++) {
            const u = (k + 0.5) / 7;
            slabs.put([X + px + o.ground + (o.x[0]! - o.ground) * u, s.at[1] + ISO_H * u, Z + pz], [k % 2 ? 0.092 : 0.082, ISO_H / 7, k % 2 ? 0.092 : 0.082], k % 2 ? STEEL : RUBBER);
          }
    }
    for (let k = 0; k <= n; k++) slabs.put([X + o.x[k]!, this.y(k, iso), Z], [s.w, k ? 0.035 : 0.06, s.d], k ? SLAB : CONC);
    for (let k = 0; k < n; k++) {
      const a = o.x[k]!;
      const b = o.x[k + 1]!;
      const y0 = this.y(k, iso) + 0.015;
      const y1 = this.y(k + 1, iso) - 0.015;
      const drift = (b - a) / s.h;
      for (const px of [-hw, hw])
        for (const pz of [-hd, hd]) {
          rods.line([[X + a + px, y0, Z + pz], [X + b + px, y1, Z + pz]], o.wrap ? r * 1.45 : r, o.wrap ? WRAP : PILLAR);
          if (o.rebar && pz > 0) rods.line([[X + a + px, y0, Z + pz + r], [X + b + px, y1, Z + pz + r]], r * 0.35, REBAR);
        }
      const zf = Z + hd;
      if (o.walls) slabs.put([X + (a + b) / 2, (y0 + y1) / 2, Z - hd], [s.w - 0.1, y1 - y0, 0.02], WALL, -Math.atan2(b - a, y1 - y0) * 0.5);
      if (o.brace) {
        for (const e of [-1, 1]) {
          const p: V3 = [X + a + e * hw, y0 + 0.01, zf];
          const q: V3 = [X + b - e * hw, y1 - 0.01, zf];
          // 오른쪽(+)으로 밀리면 왼쪽 아래에서 오른쪽 위로 가는 빗대가 늘어난다
          const f = clamp01(Math.abs(drift) * 9);
          const c = this.col.copy(BRACE).lerp(e * drift < 0 ? C_PULL : C_PUSH, f);
          if (o.brace === 1) rods.line([p, q], r * 0.75, c);
          else if (e < 0) {
            // 댐퍼: 아래쪽은 통, 위쪽은 드나드는 막대
            const at = (u: number): V3 => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, zf];
            rods.line([p, at(0.3)], r * 0.7, BRACE);
            rods.line([at(0.3), at(0.62)], r * 1.7, BARREL);
            rods.line([at(0.62), q], r * 0.6, ROD);
          }
        }
      }
      if (o.crack) {
        const big = o.crack > 1;
        // 기둥 끝과 바닥판 앞면의 금
        for (const px of [-hw, hw])
          for (let q = 0; q < (big ? 3 : 1); q++) {
            const y = y0 + 0.02 + q * 0.022;
            const cx = X + a + px;
            rods.line([[cx - r, y, zf + r * 1.1], [cx - r * 0.2, y + 0.009, zf + r * 1.3], [cx + r, y - 0.003, zf + r * 1.1]], big ? 0.0034 : 0.0018, CRACK);
          }
      }
    }
    if (o.mass !== undefined) {
      const y = this.y(n, iso);
      const top = X + o.x[n]!;
      const m = X + o.mass;
      slabs.put([m, y + 0.085, Z], [s.w * 0.34, 0.1, s.d * 0.5], MASS);
      for (const e of [-1, 1]) {
        slabs.put([top + e * s.w * 0.44, y + 0.07, Z], [0.02, 0.12, s.d * 0.5], CONC);
        // 용수철(지그재그)
        const x0 = top + e * s.w * 0.43;
        const x1 = m + e * s.w * 0.17;
        const pts: V3[] = Array.from({ length: 6 }, (_, i): V3 => [x0 + ((x1 - x0) * i) / 5, y + 0.085 + (i % 2 ? 0.018 : -0.018) * (i === 0 || i === 5 ? 0 : 1), Z + s.d * 0.15]);
        rods.line(pts, 0.005, SPRING);
      }
    }
    slabs.end();
    rods.end();
  }
}

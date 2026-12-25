// 다섯 갈래 색 띠(로비 「꼬이는 띠」와 같은 색): 남북 벽 위를 흐르는 띠(frieze)와, 전시대마다 그 띠가 내려와 한 가닥으로 꼬인 기둥(bandPost).
// 띠의 높이(bandY)는 한곳에서 정한다 — 기둥으로 내려오는 띠가 벽의 같은 색 띠에서 그대로 갈라져 나온다.

import * as THREE from 'three';
import { type BandKey, type Ctx, BAND, paint, smooth } from './common';
import { type Pt, SMALL, mergeGeos, pBall, pCyl, pRod, strandG, worldOf } from './kit';
import { ROOM_D, ROOM_W, X_B, X_C, X_D, type Slot } from './zone';

export const BAND_ORDER: BandKey[] = ['make', 'build', 'move', 'info', 'life'];
const HALF = ROOM_D / 2;
const Y0 = 4.36;
const GAP = 0.2;
const W = 0.15;
/** 구역마다 띠 다섯의 줄 차례(아래에서 위로 몇째 줄) — 구역 경계에서 서로 엇갈린다 */
const ROWS = [
  [0, 1, 2, 3, 4],
  [1, 0, 3, 2, 4],
  [1, 2, 0, 4, 3],
  [2, 1, 4, 0, 3]
];
const EDGE = [X_B, X_C, X_D];

function row(i: number, x: number): number {
  let r = ROWS[0]![i]!;
  EDGE.forEach((e, k) => {
    r += (ROWS[k + 1]![i]! - ROWS[k]![i]!) * smooth(e - 1.3, e + 1.3, x);
  });
  return r;
}
/** 벽 위 띠 i 의 가운데 높이(방 좌표 x) */
export const bandY = (i: number, x: number): number => Y0 + row(i, x) * GAP;

/** 남북 벽 위를 흐르는 다섯 색 띠 */
export function frieze(c: Ctx): void {
  const geos: THREE.BufferGeometry[] = [];
  const n = 300;
  const L = ROOM_W - 0.3;
  for (const s of [-1, 1])
    BAND_ORDER.forEach((key, i) => {
      const pos: number[] = [];
      const nor: number[] = [];
      const idx: number[] = [];
      for (let j = 0; j <= n; j++) {
        const x = -L / 2 + (L * j) / n;
        const y = bandY(i, x);
        // 엇갈리는 곳에서 올라가는 띠는 앞으로, 내려가는 띠는 뒤로
        const slope = bandY(i, x + 0.05) - bandY(i, x - 0.05);
        const z = s * (HALF - 0.12 - Math.max(-0.045, Math.min(0.045, slope * 3)));
        pos.push(x, y - W / 2, z, x, y + W / 2, z);
        nor.push(0, 0, -s, 0, 0, -s);
        if (j < n) {
          const a = j * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setIndex(idx);
      geos.push(paint(g, BAND[key].color));
    });
  c.statics.add(new THREE.Mesh(mergeGeos(geos), c.M.ribbon));
}

/** 전시대 곁의 띠 기둥: 합쳐진 갈래의 띠가 벽에서 내려와 한 가닥으로 꼬인다 + 갈래 이름 */
export function bandPost(c: Ctx, s: Slot, keys: BandKey[], lx = 1.58, lz = -0.95): void {
  const at = worldOf(s, 0);
  const wx = at(lx, 0, 0)[0];
  const wall = -(HALF - Math.abs(s.pos[1]) - 0.17);
  const own = [...new Set(keys)];
  const ys = own.map((k) => bandY(BAND_ORDER.indexOf(k), wx));
  const mid = ys.reduce((a, b) => a + b, 0) / ys.length;
  const g = strandG({
    axis: [
      at(lx, mid, wall),
      at(lx, mid - 0.12, wall + 0.7),
      at(lx, 3.7, wall * 0.62),
      at(lx, 2.95, lz - 0.7),
      at(lx, 2.45, lz),
      at(lx, 1.4, lz),
      at(lx, 0.12, lz)
    ],
    colors: own.map((k) => BAND[k].color),
    starts: ys.map((y) => at(lx, y, wall)),
    R: 0.052,
    w: 0.085,
    w0: W,
    turns: 2.6,
    join: 0.6,
    seg: 90
  });
  c.statics.add(new THREE.Mesh(mergeGeos([g]), c.M.ribbon));
  const P = (y: number): Pt => at(lx, y, lz);
  c.statics.add(new THREE.Mesh(mergeGeos([pRod(0x7a553a, P(0.02), P(2.5), 0.024, 10), pCyl(0x7a553a, 0.17, 0.05, 'y', ...P(0.025), 24), pBall(0x7a553a, 0.045, ...P(2.52))]), c.M.paint));
  own.forEach((k, i) => SMALL.bag.add(BAND[k].name, at(lx + 0.34, 1.92 - i * 0.13, lz + 0.05), { yaw: s.yaw, color: BAND[k].color }));
  const p = P(0);
  c.kit.collider.addCircle(p[0], p[2], 0.2);
}

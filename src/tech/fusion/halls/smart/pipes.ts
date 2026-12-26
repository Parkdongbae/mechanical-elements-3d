// 다섯 갈래 색 관(로비 「꼬이는 띠」와 같은 색): 남북 벽 위를 나란히 지나는 관(wallPipes)과, 전시대마다 합쳐진 갈래의 관만 벽에서 갈라져 내려와
// 소식 상자 하나로 모이는 기둥(pipePost). 관의 높이(pipeY)는 한곳에서 정한다 — 기둥으로 내려오는 관이 벽의 같은 색 관에서 그대로 갈라져 나온다.

import * as THREE from 'three';
import { type BandKey, type Ctx, BAND } from './common';
import { type Pt, SMALL, mergeGeos, pBox, pCyl, pRod, pTube, worldOf } from './kit';
import { ROOM_D, ROOM_W, type Slot } from './zone';

export const BAND_ORDER: BandKey[] = ['make', 'build', 'move', 'info', 'life'];
const HALF = ROOM_D / 2;
const R = 0.055;
/** 벽 위 관 i 의 높이 */
export const pipeY = (i: number): number => 5.16 - i * 0.19;
/** 벽에서 관 가운데까지 */
const OUT = 0.16;

/** 남북 벽 위를 지나는 다섯 색 관 + 잡아 주는 쇠 띠 */
export function wallPipes(c: Ctx): void {
  const g: THREE.BufferGeometry[] = [];
  const L = ROOM_W - 0.4;
  for (const s of [-1, 1]) {
    const z = s * (HALF - OUT);
    BAND_ORDER.forEach((k, i) => g.push(pCyl(BAND[k].color, R, L, 'x', 0, pipeY(i), z, 12)));
    for (let x = -24; x <= 24; x += 3) {
      g.push(pBox(0xb9c6cc, 0.07, 1.0, 0.03, x, pipeY(2), s * (HALF - 0.02)));
      BAND_ORDER.forEach((_, i) => g.push(pCyl(0xdfe7ea, R + 0.012, 0.05, 'x', x, pipeY(i), z, 12)));
    }
  }
  c.statics.add(new THREE.Mesh(mergeGeos(g), c.M.paint));
}

/** 전시대 곁의 관 기둥: 합쳐진 갈래의 관이 벽에서 내려와 소식 상자로 모인다 + 갈래 이름 */
export function pipePost(c: Ctx, s: Slot, keys: BandKey[], lx = 1.6, lz = -0.95, up = 0): void {
  const at = worldOf(s, 0);
  const wall = -(HALF - Math.abs(s.pos[1]) - OUT);
  const g: THREE.BufferGeometry[] = [];
  const n = keys.length;
  keys.forEach((k, i) => {
    const y = pipeY(BAND_ORDER.indexOf(k));
    const x = lx + (i - (n - 1) / 2) * 0.14;
    // 위로 지나는 다른 관을 건너려고 먼저 앞으로 나온 뒤 내려온다
    const pts: Pt[] = [at(x, y, wall), at(x, y, wall + 0.45), at(x, y - 0.12, wall + 0.75 + i * 0.02), at(x, 3.1, (wall + lz) / 2 - 0.2), at(x, 2.35, lz - 0.12), at(x, 2.0, lz), at(x, 1.3 + up, lz)];
    g.push(pTube(BAND[k].color, pts, 0.04, 44), pCyl(0xdfe7ea, 0.052, 0.05, 'y', ...at(x, 2.0, lz), 12), pCyl(0xdfe7ea, 0.075, 0.03, 'z', ...at(x, y, wall + 0.07), 12));
    SMALL.bag.add(BAND[k].name, at(lx, 1.13 + up - i * 0.12, lz + 0.115), { yaw: s.yaw, color: BAND[k].color });
  });
  // 소식 상자와 기둥
  const box = (hex: number, w: number, h: number, d: number, p: Pt): THREE.BufferGeometry => pBox(hex, w, h, d, ...p);
  g.push(box(0xeaf1f3, 0.52, 0.5, 0.2, at(lx, 1.05 + up, lz)), box(0x2a9aa8, 0.52, 0.03, 0.21, at(lx, 1.29 + up, lz)), pRod(0x9fb0b7, at(lx, 0.04, lz), at(lx, 0.82 + up, lz), 0.05, 12), pCyl(0x7f9098, 0.2, 0.05, 'y', ...at(lx, 0.025, lz), 24));
  c.statics.add(new THREE.Mesh(mergeGeos(g), c.M.paint));
  const p = at(lx, 0, lz);
  c.kit.collider.addCircle(p[0], p[2], 0.3);
}

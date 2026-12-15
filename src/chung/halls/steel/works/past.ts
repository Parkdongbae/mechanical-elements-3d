// 제철관 — 「그때」(서쪽 띠): 인천제철을 인수하다(1978년 5월, 값 T01). 받침 위 옛 제철소 축소 모형(톱니 지붕 공장·굴뚝·작은 옛 고로·쇳덩이)과
// 따뜻한 빛, 쇳덩이 더미. 이 관의 나머지는 「지금」이라는 안내.

import * as THREE from 'three';
import { type Ctx, light, tagSheet, latheOf, rng, STEEL_COLOR2 } from '../common';
import { mergeStatic } from '../../../../musk/kit/merge';
import { TEXT } from '../data';
import type { Part } from './index';

const PX = -19.4;
const PZ = 7.2;

export function buildPast(c: Ctx): Part {
  const kit = c.kit;
  const T = TEXT.past;
  const M = c.M;
  const S = c.statics;
  const brick = c.P.get('st:pBrick', () => new THREE.MeshStandardMaterial({ color: 0x9a5236, roughness: 0.9 }));
  const roofM = c.P.get('st:pRoof', () => new THREE.MeshStandardMaterial({ color: 0x5b4a3e, roughness: 0.8, metalness: 0.2 }));
  const ingotM = c.P.get('st:pIngot', () => new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.5, metalness: 0.7 }));
  const sepia = c.P.get('st:pSepia', () => new THREE.MeshStandardMaterial({ color: 0xc9b79c, roughness: 0.9 }));

  // 받침 위 모형(받침 윗면 = y 0)
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    g.add(m);
    return m;
  };
  add(new THREE.BoxGeometry(1.7, 0.03, 1.3), sepia, 0, 0.015, 0);
  // 톱니 지붕 공장 둘
  for (const [x, z, w] of [
    [-0.35, 0.25, 0.8],
    [-0.35, -0.3, 0.8]
  ] as const) {
    add(new THREE.BoxGeometry(w, 0.2, 0.42), brick, x, 0.13, z);
    for (let i = 0; i < 4; i++) {
      const wedge = new THREE.Mesh(new THREE.CylinderGeometry(0.001, 0.001, 0.001), roofM);
      void wedge;
      const sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.lineTo(w / 4, 0);
      sh.lineTo(w / 4, 0.09);
      sh.closePath();
      const r = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.42, bevelEnabled: false }), roofM);
      r.position.set(x - w / 2 + (i * w) / 4, 0.23, z + 0.21);
      r.rotation.y = Math.PI;
      r.position.x += w / 4;
      g.add(r);
    }
  }
  // 굴뚝
  add(new THREE.CylinderGeometry(0.035, 0.055, 0.85, 12), brick, 0.4, 0.45, 0.35);
  add(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 12), roofM, 0.4, 0.88, 0.35);
  // 작은 옛 고로(병 모양)
  add(
    latheOf(
      [
        [0.1, 0],
        [0.1, 0.12],
        [0.17, 0.26],
        [0.17, 0.33],
        [0.1, 0.5],
        [0.09, 0.56],
        [0.04, 0.6]
      ],
      18
    ),
    brick,
    0.45,
    0.03,
    -0.2
  );
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 6), roofM, 0.28, 0.3, -0.2);
  // 쇳덩이 더미
  const R = rng(9);
  for (let i = 0; i < 9; i++) add(new THREE.BoxGeometry(0.14, 0.05, 0.08), ingotM, 0.55 + (i % 3) * 0.16 - 0.2, 0.06 + Math.floor(i / 3) * 0.05, 0.45 + R() * 0.02);

  mergeStatic(g);
  kit.station({
    id: T.id,
    title: T.title,
    pos: [PX, PZ],
    object: g,
    pedestal: 'round',
    size: 1.15,
    height: 0.75,
    spot: false,
    reach: 3.0,
    bubbleY: 2.2,
    desc: T.desc,
    view: { pos: [PX + 2.2, 2.4, PZ + 3.6], target: [PX, 1.0, PZ] }
  });
  kit.root.add(tagSheet([{ text: T.plaque, pos: [PX, 2.25, PZ + 1.25], color: STEEL_COLOR2 }], 0.18));
  light(c, [PX + 1.2, 9.2, PZ + 3], [PX, 0.9, PZ], { intensity: 260, angle: 0.34, lens: 'warm', color: 0xffe2bd });

  // 쇳덩이 더미(그때 띠 북쪽)
  const ix = -19.8;
  const iz = -4.5;
  for (let layer = 0; layer < 5; layer++)
    for (let a = 0; a < 6 - layer; a++)
      for (let b = 0; b < 3; b++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 0.36), ingotM);
        m.position.set(ix + (a - (5 - layer) / 2) * 0.66, 0.1 + layer * 0.205, iz + (b - 1) * 0.4 + (layer % 2 ? 0.05 : 0));
        S.add(m);
      }
  kit.collider.addBox(ix, iz, 2.2, 0.8);
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.03, 1.6), M.ink);
  base.position.set(ix, 0.015, iz);
  S.add(base);
  kit.root.add(tagSheet([{ text: TEXT.show.ingot, pos: [ix, 1.5, iz + 0.9], color: STEEL_COLOR2 }], 0.16));
  return { stations: 1, update() {} };
}

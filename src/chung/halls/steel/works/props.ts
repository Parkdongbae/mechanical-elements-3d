// 제철관 — 입구 쪽 바닥 볼거리(전시대 아님): 슬래브 더미, 고철 더미. 크기를 몸으로 느끼게 사람 키보다 높게 쌓는다.
// 모두 움직이지 않으므로 정적 묶음으로 합친다.

import * as THREE from 'three';
import { type Ctx, tagSheet, rng, STEEL_COLOR2 } from '../common';
import { TEXT } from '../data';
import type { Part } from './index';

export function buildProps(c: Ctx): Part {
  const kit = c.kit;
  const S = c.statics;
  const slabM = c.P.get('st:slab', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8c939c : 0x6a7079, metalness: 0.75, roughness: 0.45 }));
  const scrapA = c.P.get('st:scrapA', () => new THREE.MeshStandardMaterial({ color: 0x7c828a, metalness: 0.6, roughness: 0.6, flatShading: true }));
  const scrapB = c.P.get('st:scrapB', () => new THREE.MeshStandardMaterial({ color: 0x8a5a42, metalness: 0.4, roughness: 0.8, flatShading: true }));
  const pad = c.P.get('st:padInk', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xa7adb5 : 0x1a1d22, roughness: 0.85 }));
  const R = rng(31);

  // 슬래브 더미: 가로로 긴 네모 쇠 덩이를 엇갈려 쌓는다(높이 약 1.9 m)
  {
    const x0 = -14.6;
    const z0 = 12.4;
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.05, 2.0), pad);
    base.position.set(x0, 0.025, z0);
    S.add(base);
    for (let layer = 0; layer < 7; layer++)
      for (let k = 0; k < 2; k++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(layer % 2 ? 1.0 : 2.9, 0.26, layer % 2 ? 2.7 : 0.9), slabM);
        m.position.set(x0 + (layer % 2 ? (k - 0.5) * 1.5 : 0), 0.05 + 0.13 + layer * 0.27, z0 + (layer % 2 ? 0 : (k - 0.5) * 1.0));
        S.add(m);
      }
    kit.collider.addBox(x0, z0, 1.7, 1.0);
    kit.root.add(tagSheet([{ text: TEXT.show.slab, pos: [x0, 2.25, z0 - 0.5], color: STEEL_COLOR2 }], 0.16));
  }
  // 고철 더미(문 오른쪽)
  {
    const x0 = 3.0;
    const z0 = 12.8;
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 1.8), pad);
    base.position.set(x0, 0.02, z0);
    S.add(base);
    for (let i = 0; i < 34; i++) {
      const s = 0.16 + R() * 0.3;
      const m = new THREE.Mesh(new THREE.BoxGeometry(s * (0.9 + R() * 1.4), s * (0.35 + R() * 0.5), s * (0.8 + R())), i % 3 ? scrapA : scrapB);
      const a = R() * 6.28;
      const d = R() * 0.95;
      m.position.set(x0 + Math.cos(a) * d * 1.1, 0.12 + (1 - d) * 0.5 + R() * 0.25, z0 + Math.sin(a) * d * 0.75);
      m.rotation.set(R() * 3, R() * 3, R() * 3);
      S.add(m);
    }
    kit.collider.addBox(x0, z0, 1.35, 0.9);
    kit.root.add(tagSheet([{ text: TEXT.show.scrap, pos: [x0, 1.4, z0 + 0.2], color: STEEL_COLOR2 }], 0.15));
  }
  return { stations: 0, update() {} };
}

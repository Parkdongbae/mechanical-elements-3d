// 가운데 조형(전시대 아님): 약 성분(항체를 닮은 단백질)을 아주 크게 키운 모형 — Y 꼴, 긴 사슬(진한 파랑)과 짧은 사슬(옅은 파랑)의 마디들.
// 확대 원 속 파란 Y 점과 같은 색이다. 천천히 돈다(묶음 둘 = 그리기 호출 2).

import * as THREE from 'three';
import { COOL, light, roundPlinth, type Ctx } from '../common';
import { BIO } from '../data';
import { tagSheet2 } from './util';

export const AB_POS: [number, number] = [10.4, -3.4];

export function buildAntibody(c: Ctx): { update(dt: number): void } {
  const [ox, oz] = AB_POS;
  const H = 0.4;
  roundPlinth(c, ox, oz, 0.75, H);
  const heavy: THREE.BufferGeometry[] = [];
  const light2: THREE.BufferGeometry[] = [];
  const dom = (list: THREE.BufferGeometry[], x: number, y: number, z: number, rot: number): void => {
    const g = new THREE.SphereGeometry(1, 20, 14);
    g.scale(0.15, 0.21, 0.14);
    g.rotateZ(rot);
    g.translate(x, y, z);
    list.push(g);
  };
  // 줄기(긴 사슬 두 가닥, 마디 둘씩)
  for (const sx of [-0.13, 0.13]) {
    dom(heavy, sx, 0.25, 0, 0);
    dom(heavy, sx, 0.66, 0, 0);
  }
  // 팔 둘: 긴 사슬 마디 둘(안쪽) + 짧은 사슬 마디 둘(바깥쪽)
  for (const side of [-1, 1]) {
    const a = side * 0.85; // 세로에서 기운 각
    const ux = Math.sin(a);
    const uy = Math.cos(a);
    const nx = uy * side; // 바깥쪽
    const ny = -ux * side;
    const bx = side * 0.12;
    const by = 0.98;
    for (let k = 0; k < 2; k++) {
      const d = 0.24 + k * 0.42;
      dom(heavy, bx + ux * d - nx * 0.06, by + uy * d - ny * 0.06, 0, -a);
      dom(light2, bx + ux * d + nx * 0.25, by + uy * d + ny * 0.25, 0.02, -a);
    }
  }
  const merge = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => {
    let n = 0;
    for (const g of list) n += g.toNonIndexed().attributes.position!.count;
    const pos = new Float32Array(n * 3);
    const nor = new Float32Array(n * 3);
    let o = 0;
    for (const g0 of list) {
      const g = g0.toNonIndexed();
      pos.set(g.attributes.position!.array as Float32Array, o * 3);
      nor.set(g.attributes.normal!.array as Float32Array, o * 3);
      o += g.attributes.position!.count;
      g.dispose();
      g0.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    return out;
  };
  const S = 1.45; // 모형 키 약 2 m
  const grp = new THREE.Group();
  const mh = new THREE.Mesh(merge(heavy), new THREE.MeshPhysicalMaterial({ color: 0x3f8fe8, roughness: 0.35, metalness: 0.05, clearcoat: 0.6 }));
  const ml = new THREE.Mesh(merge(light2), new THREE.MeshPhysicalMaterial({ color: 0x9cc8ff, roughness: 0.35, metalness: 0.05, clearcoat: 0.6 }));
  grp.add(mh, ml);
  grp.scale.setScalar(S);
  grp.position.set(ox, H + 0.02, oz);
  c.kit.root.add(grp);
  const tags = tagSheet2(
    [
      { text: BIO.antibody, pos: [ox, 0.62, oz + 0.8] },
      { text: BIO.notes.big, pos: [ox, 0.45, oz + 0.8], color: 0x3f8fe8 }
    ],
    0.1
  );
  c.kit.root.add(tags);
  light(c, [ox + 1.2, 6.6, oz + 3.0], [ox, 1.4, oz], { color: COOL, intensity: 220, angle: 0.35, lens: 'cool' });
  return {
    update(dt) {
      grp.rotation.y += dt * 0.35;
    }
  };
}

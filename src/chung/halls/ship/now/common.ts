// 지금의 조선소 구역 공용 부품: 긴 받침, 이름표, 색, 카메라 도움.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { BRIGHT } from '../../../../musk/kit/theme';
import { emissive } from '../../../../musk/kit/mats';
import { textSprite } from '../../../../musk/kit/text';
import { Bag } from './hull';

/** 이 구역 주제색(밝고 차가운 하늘색) */
export const COOL = 0x5fb8ff;
/** 전시 조명 색(차갑게) */
export const SPOT = 0xe4f2ff;
export const SEA = 0x2b84b8;

/** 네모 긴 받침: 몸통 + 윗판 + 빛 줄. 윗면 높이 = h. 원점 = 받침 가운데, 바닥 y = 0 */
export function longPlinth(kit: HallKit, w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const bag = new Bag();
  const bright = kit.bright;
  bag.box(w - 0.12, 0.08, d - 0.12, 0, 0, 0, bright ? 0x8a9099 : 0x111317);
  bag.box(w, h - 0.14, d, 0, 0.08, 0, bright ? BRIGHT.plinth : 0x1d2128);
  bag.box(w + 0.04, 0.06, d + 0.04, 0, h - 0.06, 0, bright ? BRIGHT.plinthTop : 0x0e1116);
  const body = bag.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.06 }));
  if (body) g.add(body);
  const t = new Bag();
  for (const [sx, sz, px, pz] of [
    [w - 0.14, 0.025, 0, d / 2 + 0.002],
    [w - 0.14, 0.025, 0, -d / 2 - 0.002],
    [0.025, d - 0.14, w / 2 + 0.002, 0],
    [0.025, d - 0.14, -w / 2 - 0.002, 0]
  ] as const)
    t.box(sx, 0.02, sz, px, 0.07, pz, 0xffffff);
  const glow = t.mesh(emissive(COOL, bright ? 2.2 : 4));
  if (glow) {
    // 정점 색이 아니라 재질 색을 쓰도록
    (glow.material as THREE.MeshStandardMaterial).vertexColors = false;
    g.add(glow);
  }
  return g;
}

/** 이름표(스프라이트) — 체험 안에서만 만든다 */
export function tag(text: string, h = 0.14, color = '#e8f4ff'): THREE.Sprite {
  return textSprite(text, h, { size: 52, bg: 'rgba(10,22,36,0.94)', color, pad: 22, radius: 22, weight: 800 });
}

export function disposeTree(o: THREE.Object3D): void {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (mat) (Array.isArray(mat) ? mat : [mat]).forEach((x) => {
      const mm = x as THREE.SpriteMaterial;
      mm.map?.dispose();
      x.dispose();
    });
  });
}

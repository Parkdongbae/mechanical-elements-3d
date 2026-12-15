// 자동차관 「지금」 구역 공용: 낮은 큰 받침, 이름표, 색, 방 좌표.
// 받침 높이 PH 는 이 구역이 정한 값(전시대를 pedestal 'none' 으로 두고 이 받침을 직접 그린다). 차는 받침 윗면 위에 선다.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { BRIGHT } from '../../../../musk/kit/theme';
import { emissive } from '../../../../musk/kit/mats';
import { textSprite } from '../../../../musk/kit/text';
import { Bag } from './bag';

/** 이 구역 주제색(밝고 차가운 하늘색) */
export const COOL = 0x5fb8ff;
/** 전시 조명 색(차갑게) */
export const SPOT = 0xe4f2ff;
/** 받침 윗면 높이(m) */
export const PH = 0.12;
/** 방 동쪽 안쪽 벽 x(주인이 방 폭을 62 m 로 정했다) */
export const WALL_X = 30.94;
/** 전시대 가운데 x */
export const CX = 25.3;

/**
 * 네모 받침 여러 개를 한 번에(세계 좌표): 몸통 한 메시 + 빛 줄 한 메시 = 그리기 2회.
 * 윗면 높이 = PH, 바닥 y = 0. 전시대마다 따로 만들면 그리기 호출이 전시대 수의 두 배가 된다.
 */
export function buildPlinths(kit: HallKit, list: { x: number; z: number; w: number; d: number }[]): THREE.Group {
  const g = new THREE.Group();
  g.name = 'car-now-plinths';
  const bright = kit.bright;
  const bag = new Bag();
  const t = new Bag();
  for (const { x, z, w, d } of list) {
    bag.box(w - 0.12, 0.04, d - 0.12, x, 0, z, bright ? 0x8a9099 : 0x111317);
    bag.box(w, PH - 0.07, d, x, 0.04, z, bright ? BRIGHT.plinth : 0x1d2128);
    bag.box(w + 0.04, 0.03, d + 0.04, x, PH - 0.03, z, bright ? BRIGHT.plinthTop : 0x0e1116);
    for (const [sx, sz, px, pz] of [
      [w - 0.14, 0.025, 0, d / 2 + 0.002],
      [w - 0.14, 0.025, 0, -d / 2 - 0.002],
      [0.025, d - 0.14, w / 2 + 0.002, 0],
      [0.025, d - 0.14, -w / 2 - 0.002, 0]
    ] as const)
      t.box(sx, 0.02, sz, x + px, 0.045, z + pz, 0xffffff);
  }
  const body = bag.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.06 }));
  if (body) g.add(body);
  const glow = t.mesh(emissive(COOL, bright ? 2.2 : 4));
  if (glow) {
    (glow.material as THREE.MeshStandardMaterial).vertexColors = false;
    g.add(glow);
  }
  kit.root.add(g);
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
    if (mat)
      (Array.isArray(mat) ? mat : [mat]).forEach((x) => {
        const mm = x as THREE.SpriteMaterial;
        mm.map?.dispose();
        x.dispose();
      });
  });
}

export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
export const smooth01 = (t: number): number => {
  const k = clamp01(t);
  return k * k * (3 - 2 * k);
};

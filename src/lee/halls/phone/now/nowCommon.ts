// 휴대전화관 「지금」 구역 공용: 좌표, 받침 높이, 전시대 틀, 작은 도우미. 이 폴더 안에서만 쓴다.

import * as THREE from 'three';
import type { Experience } from '../../../../musk/types';

/** 받침 윗면 높이(m) */
export const PH = 0.2;
/** 전시대 가운데 x */
export const CX = 20.5;
/** 동쪽 벽 안쪽 면 x (방 폭 50 m, 벽 두께 0.06) */
export const WALL_X = 24.94;
/** 북쪽 벽 안쪽 면 z */
export const WALL_Z = -14.94;

/** 전시대 다섯 개의 자리와 받침 크기(반 너비 hw, 반 깊이 hd) */
export const SPOTS = {
  hinge: { x: CX, z: -11.7, hw: 2.9, hd: 2.55 },
  thin: { x: CX, z: -6.15, hw: 2.9, hd: 1.7 },
  camera: { x: CX, z: -0.75, hw: 2.9, hd: 2.35 },
  ap: { x: CX, z: 4.9, hw: 2.9, hd: 1.95 },
  ships: { x: CX, z: 10.5, hw: 2.9, hd: 1.8 }
} as const;

/** 전시대 하나가 돌려주는 것 */
export interface Disp {
  object: THREE.Object3D;
  experience: Experience;
  update(dt: number, t: number): void;
  dispose(): void;
}

export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** 정점 색 + 약한 광택(상자 모음용 기본 재질) */
export function vcMat(rough = 0.5, metal = 0.2): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal });
}

/** 위치 이동 조각을 물체에서 세계 좌표로 */
export function worldOf(o: THREE.Object3D, x: number, y: number, z: number): THREE.Vector3 {
  return o.localToWorld(new THREE.Vector3(x, y, z));
}

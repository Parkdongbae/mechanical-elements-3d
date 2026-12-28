// 도가니와 화덕 — fire-bronze-mix · fire-bronze-cast · fire-ingot 가 함께 쓰는 꼴.
// 도가니: 원점 = 바닥 가운데, 붓는 입 = +x, 자루(나무)는 −x 쪽으로 길게(손에 들린 것처럼 옮길 때 떠 보이지 않게).

import * as THREE from 'three';
import { COL, box, cylY, join, lathe, lumps, paint, rodG } from '../shape';

/** 녹은 금속 윗면의 높이 */
export const MELT_Y = 0.122;

export function crucibleGeo(grip = true): THREE.BufferGeometry {
  const list = [
    paint(lathe([[0.001, 0], [0.07, 0.0], [0.115, 0.05], [0.125, 0.15], [0.11, 0.15], [0.1, 0.055], [0.001, 0.02]], 30), 0x8d6a52),
    paint(box(0.05, 0.02, 0.04, 0.13, 0.142, 0), 0x8d6a52)
  ];
  if (grip) list.push(paint(rodG([-0.115, 0.1, 0], [-0.4, 0.14, 0], 0.012, 10), COL.wood));
  return join(list);
}

/** 앞이 트인 흙 화덕(원점 = 바닥 가운데, 높이 0.17 에 도가니가 얹힌다) */
export const HEARTH_H = 0.17;
export function hearthGeo(seed = 12): THREE.BufferGeometry {
  return join([
    paint(cylY(0.27, 0.012, 0, 0.006, 0, 36), COL.stoneDark),
    paint(lathe([[0.2, 0], [0.24, 0], [0.22, HEARTH_H], [0.105, HEARTH_H]], 30, 0.75, Math.PI * 2 - 1.5), COL.clay),
    paint(lathe([[0.105, HEARTH_H], [0.17, HEARTH_H - 0.03], [0.19, 0.01]], 30, 0.75, Math.PI * 2 - 1.5), 0x5a3a28),
    ...lumps(22, 0.3, 0.3, 0.026, COL.charcoal, seed, 0.02)
  ]);
}

export function meltMat(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: 0xc0603a, emissive: 0xff6a20, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.4 });
}
export const meltGeo = (): THREE.BufferGeometry => new THREE.CylinderGeometry(0.108, 0.108, 0.006, 30).translate(0, MELT_Y, 0);

/** 도가니를 a 만큼 오른쪽으로 기울였을 때(rotation.z = −a) 붓는 입 끝의 자리(도가니 원점 기준) */
export function lipAt(a: number): [number, number] {
  return [0.155 * Math.cos(a) + 0.142 * Math.sin(a), -0.155 * Math.sin(a) + 0.142 * Math.cos(a)];
}

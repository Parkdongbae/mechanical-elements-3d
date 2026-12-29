// 대장간 살림 — 모루(나무 그루터기에 얹은 쇳덩이), 낮은 화로, 집게, 메질 움직임. fire-ingot · fire-forge · ★ 쇠 부리기가 함께 쓴다.

import * as THREE from 'three';
import type { Moves } from '../kit';
import { COL, box, cylY, join, lumps, paint, rodG } from '../shape';

/** 모루 윗면 높이 */
export const ANVIL_Y = 0.21;
export function anvilGeo(): THREE.BufferGeometry {
  return join([
    paint(cylY(0.135, 0.14, 0, 0.07, 0, 22), COL.wood),
    paint(cylY(0.137, 0.014, 0, 0.02, 0, 22), COL.woodDark),
    paint(cylY(0.137, 0.014, 0, 0.12, 0, 22), COL.woodDark),
    paint(box(0.24, ANVIL_Y - 0.14, 0.15, 0, 0.14 + (ANVIL_Y - 0.14) / 2, 0), COL.ironDark),
    paint(box(0.23, 0.003, 0.14, 0, ANVIL_Y - 0.001, 0), 0x858b90)
  ]);
}

/** 숯이 담긴 낮은 화로(윗면이 트임). 숯 윗면 높이 = HEARTH_Y */
export const HEARTH_Y = 0.13;
export function hearthBox(w = 0.42, d = 0.34): THREE.BufferGeometry {
  const t = 0.045;
  return join([
    paint(box(w, 0.06, d, 0, 0.03, 0), COL.clay),
    paint(box(w, 0.1, t, 0, 0.1, d / 2 - t / 2), COL.clay),
    paint(box(w, 0.24, t, 0, 0.17, -d / 2 + t / 2), COL.clay),
    paint(box(t, 0.1, d - 2 * t, w / 2 - t / 2, 0.1, 0), 0xa87650),
    paint(box(t, 0.1, d - 2 * t, -w / 2 + t / 2, 0.1, 0), 0xa87650)
  ]);
}
export function hearthCoals(seed: number, w = 0.42, d = 0.34): THREE.BufferGeometry {
  return join([paint(box(w - 0.09, 0.05, d - 0.09, 0, 0.08, 0), COL.charcoal), ...lumps(26, w - 0.13, d - 0.13, 0.025, COL.charcoal, seed, 0.006).map((g) => g.translate(0, 0.1, 0))]);
}

/** 집게(물린 끝이 원점, 손잡이 = +z) */
export function tongsGeo(): THREE.BufferGeometry {
  return join([
    paint(rodG([-0.012, 0.012, 0], [0.012, 0.004, 0.09], 0.006, 8), COL.ironDark),
    paint(rodG([0.012, -0.012, 0], [-0.012, 0.0, 0.09], 0.006, 8), COL.ironDark),
    paint(rodG([0.012, 0.004, 0.09], [0.03, 0.004, 0.36], 0.006, 8), COL.ironDark),
    paint(rodG([-0.012, 0.0, 0.09], [-0.03, 0.0, 0.36], 0.006, 8), COL.ironDark),
    paint(box(0.026, 0.02, 0.014, 0, 0.002, 0.09), COL.iron)
  ]);
}

export interface Hammering {
  mesh: THREE.Object3D;
  /** 쉬는 자리·돌림 */
  rest: THREE.Vector3;
  rot: THREE.Euler;
}
/** 메를 들어 at(닿는 점 — 메 머리 밑면)에 n 번 내리친다. onHit(번째, 0~1) 는 닿는 순간부터 짧게 */
export function strike(mv: Moves, h: Hammering, at: THREE.Vector3, hh: number, n: number, onHit: (i: number, k: number) => void): void {
  const top = at.clone().add(new THREE.Vector3(0, hh + 0.24, 0));
  const low = at.clone().add(new THREE.Vector3(0, hh, 0));
  const q0 = new THREE.Quaternion().setFromEuler(h.rot);
  const q1 = new THREE.Quaternion();
  const up = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.45));
  mv.add(0.5, (k) => {
    h.mesh.position.lerpVectors(h.rest, top, k);
    h.mesh.quaternion.slerpQuaternions(q0, up, k);
  });
  for (let i = 0; i < n; i++) {
    if (i)
      mv.add(0.3, (k) => {
        h.mesh.position.lerpVectors(low, top, k);
        h.mesh.quaternion.slerpQuaternions(q1, up, k);
      });
    mv.add(0.14, (k) => {
      h.mesh.position.lerpVectors(top, low, k * k);
      h.mesh.quaternion.slerpQuaternions(up, q1, k);
    });
    mv.add(0.14, (k) => onHit(i, k));
  }
  mv.add(0.5, (k) => {
    h.mesh.position.lerpVectors(low, h.rest, k);
    h.mesh.position.y += Math.sin(k * Math.PI) * 0.12;
    h.mesh.quaternion.slerpQuaternions(q1, q0, k);
  });
}
export function restHammer(h: Hammering): void {
  h.mesh.position.copy(h.rest);
  h.mesh.rotation.copy(h.rot);
}

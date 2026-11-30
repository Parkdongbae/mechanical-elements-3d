// 431 아래타식 물레방아 전용 키트 — 상수 K431, 닫힌 식 자세(state431)·물 알갱이 길(dropPos431), 흐름·도는 방향 화살표.
// 설계표 docs/mm507-sheets/431.md 의 치수·식 그대로. 바퀴 각 θ = 0.785398·t 하나만 시간표, 물 알갱이 자리는 시간 t 만의 닫힌 식.
import * as THREE from 'three';
import { glow } from '../../models/materials';
import { annularSector, extrude, mesh } from '../../models/parts/geom';
import { setMM } from './mm';

const PI = Math.PI;
const D2R = PI / 180;

export const K431 = {
  C: [0.2, 1.72] as [number, number],
  OMEGA: 0.785398,
  PERIOD: 8,
  TP: 0.5,
  RO: 1.32,
  RP: 1.02,
  V_IN: 1.6,
  V_OUT: 1.3,
  AGE: 4.0,
  C0: 0.033128,
  E: 0.111111,
  LANES: [0.02, 0.14, 0.26, 0.38],
  /** 길 조각 S1~S5 가 끝나는 나이 */
  ENDS: [0.34586, 0.858751, 1.116461, 1.366461, 1.866461, 2.116461] as [number, number, number, number, number, number],
  PHI_A: 222.10216,
  PHI_IN: 240,
  X7: 0.541641,
  Y7: 0.444978,
  X_HIDE: 1.88
};

export interface State431 {
  theta: number;
}

export function state431(t: number): State431 {
  return { theta: K431.OMEGA * t };
}

/** 물 알갱이 길(나이 a → 자리). 보이지 않을 때 visible=false */
export function dropPos431(age: number): { x: number; y: number; visible: boolean } {
  const { C, RO, RP, V_IN, V_OUT, ENDS, PHI_A, PHI_IN, X7, Y7, X_HIDE } = K431;
  const a = age;
  if (a < ENDS[0]) {
    const u = a / ENDS[0];
    return { x: -1.9 + 0.3 * u, y: 1.3 + (0.835 - 1.3) * u, visible: true };
  }
  if (a < ENDS[1]) return { x: -1.6 + V_IN * (a - ENDS[0]), y: 0.835, visible: true };
  if (a < ENDS[2]) {
    const ph = PHI_A * D2R + (V_IN * (a - ENDS[1])) / RO;
    return { x: C[0] + RO * Math.cos(ph), y: C[1] + RO * Math.sin(ph), visible: true };
  }
  if (a < ENDS[5]) {
    const q = a - ENDS[2];
    const ph = (PHI_IN + 45 * q) * D2R;
    let r: number;
    if (a < ENDS[3]) r = RO - (0.3 * q) / 0.25;
    else if (a < ENDS[4]) r = RP;
    else r = RP + (0.3 * (a - ENDS[4])) / 0.25;
    return { x: C[0] + r * Math.cos(ph), y: C[1] + r * Math.sin(ph), visible: true };
  }
  const x = X7 + V_OUT * (a - ENDS[5]);
  return { x, y: Y7, visible: x <= X_HIDE };
}

/** +x 방향 곧은 화살표(원점 = 꼬리) — 파란 발광 */
export function flowArrow431(len: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(0x2f7fe0, 0.8);
  const shaftLen = len - 0.12;
  const shaft = mesh(new THREE.CylinderGeometry(0.025, 0.025, shaftLen, 16), mat);
  shaft.rotation.z = -PI / 2;
  shaft.position.x = shaftLen / 2;
  const head = mesh(new THREE.ConeGeometry(0.06, 0.12, 16), mat);
  head.rotation.z = -PI / 2;
  head.position.x = len - 0.06;
  g.add(shaft, head);
  setMM(g, { kind: 'arrow' });
  return g;
}

/** 반시계 도는 방향 호 화살표(원점 = 호 가운데, 각 a0 → a1) — 빨간 발광 */
export function arcArrow431(r: number, a0Deg: number, a1Deg: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(0xd8362f, 0.85);
  const a0 = a0Deg * D2R;
  const a1 = a1Deg * D2R;
  const arc = mesh(extrude(annularSector(r - 0.02, r + 0.02, a0, a1), 0.014), mat);
  const head = mesh(new THREE.ConeGeometry(0.05, 0.14, 16), mat);
  // 끝점에서 접선(반시계) 방향으로 0.07 더 나간 자리에 원뿔 가운데
  head.position.set(r * Math.cos(a1) - 0.07 * Math.sin(a1), r * Math.sin(a1) + 0.07 * Math.cos(a1), 0);
  head.rotation.z = a1;
  g.add(arc, head);
  setMM(g, { kind: 'arrow' });
  return g;
}

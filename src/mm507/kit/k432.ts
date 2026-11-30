// 432 가슴식 물레방아 전용 키트 — 상수 K432, 닫힌 식 자세(state432)·물 입자 길(dropPos432), 흐름 화살표·도는 방향 화살표.
// 설계표 docs/mm507-sheets/432.md 의 치수·식 그대로. 바퀴 각 θ = −OMEGA·t(시계) 하나만 입력.
import * as THREE from 'three';
import { glow } from '../../models/materials';
import { annularSector, extrude, mesh } from '../../models/parts/geom';
import { setMM } from './mm';

export const K432 = {
  C: [-0.45, 1.68] as [number, number],
  OMEGA: 0.785398,
  PERIOD: 8,
  TP: 0.5,
  RP: 1.07,
  AGE: 4.5,
  C0: 0.479817,
  E: 0.111111,
  LANES: [0.02, 0.14, 0.26, 0.38] as number[],
  /** 조각 끝 나이: S1 끝, 칸 속으로 들어감 끝, 칸에 갇혀 내려감 끝, 칸 밖으로 빠짐 끝 */
  ENDS: [0.833333, 0.933333, 3.06315, 3.396483] as number[],
  PHI_IN: -4.65825,
  RHO_IN: 1.354474,
  X5: -1.115,
  Y5: 0.528186,
  X_HIDE: -1.88
};

export interface State432 {
  theta: number;
}

export function state432(t: number): State432 {
  return { theta: -K432.OMEGA * t };
}

const DEG = Math.PI / 180;

/** 물 입자 길: age(0 ≤ age < 4.5) → 세계 x·y, 안 보이면 visible false */
export function dropPos432(age: number): { x: number; y: number; visible: boolean } {
  const { C, RP, ENDS, PHI_IN, X5, Y5, X_HIDE } = K432;
  const [e1, e2, e3, e4] = ENDS as [number, number, number, number];
  if (age < e1) return { x: 1.9 - 1.2 * age, y: 1.57, visible: true };
  if (age < e4) {
    const phi = (PHI_IN - 45 * (age - e1)) * DEG;
    let r: number;
    if (age < e2) r = 1.354474 - 2.84474 * (age - e1);
    else if (age < e3) r = RP;
    else r = RP + 0.78 * (age - e3);
    return { x: C[0] + r * Math.cos(phi), y: C[1] + r * Math.sin(phi), visible: true };
  }
  const x = X5 - 1.2 * (age - e4);
  return { x, y: Y5, visible: x >= X_HIDE };
}

const markArrow = (g: THREE.Group): THREE.Group => {
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(g, { kind: 'arrow' });
  return g;
};

/** +x 로 곧은 파란 흐름 화살표(원점 = 꼬리, 길이 len) */
export function flowArrow432(len: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(0x2f7fe0, 0.8);
  const hl = 0.14;
  const shaft = new THREE.CylinderGeometry(0.025, 0.025, len - hl, 14);
  shaft.rotateZ(-Math.PI / 2);
  shaft.translate((len - hl) / 2, 0, 0);
  const head = new THREE.ConeGeometry(0.065, hl, 18);
  head.rotateZ(-Math.PI / 2);
  head.translate(len - hl / 2, 0, 0);
  g.add(mesh(shaft, mat), mesh(head, mat));
  return markArrow(g);
}

/** a0 → a1 도(°)로 도는 빨간 호 화살표(a1 < a0 이면 시계). 가운데 원점, 반지름 r */
export function arcArrow432(r: number, a0Deg: number, a1Deg: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(0xd8362f, 0.85);
  const ccw = a1Deg > a0Deg;
  const lo = Math.min(a0Deg, a1Deg) * DEG;
  const hi = Math.max(a0Deg, a1Deg) * DEG;
  g.add(mesh(extrude(annularSector(r - 0.025, r + 0.025, lo, hi), 0.014, 0.004, 24), mat));
  const ae = a1Deg * DEG;
  const tx = ccw ? -Math.sin(ae) : Math.sin(ae);
  const ty = ccw ? Math.cos(ae) : -Math.cos(ae);
  const head = new THREE.ConeGeometry(0.07, 0.17, 18);
  head.rotateX(Math.PI / 2);
  head.rotateY(Math.PI / 2);
  head.rotateZ(Math.atan2(ty, tx));
  head.translate(Math.cos(ae) * r, Math.sin(ae) * r, 0);
  g.add(mesh(head, mat));
  return markArrow(g);
}

// 433 수평 위타식 수차 — 키트. 설계표 docs/mm507-sheets/433.md
import * as THREE from 'three';
import { glow } from '../../models/materials';
import { extrude, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { setMM } from './mm';

const PI = Math.PI;
const D2R = PI / 180;

export const K433 = {
  ZC: 0.27,
  OMEGA: 2.094395,
  PERIOD: 3,
  TP: 0.1875,
  U: [-0.5142, -0.766, 0.3857] as [number, number, number],
  W: [0.6, 0, 0.8] as [number, number, number],
  N: [-0.6128, 0.6428, 0.4596] as [number, number, number],
  BETA_H: -53.1301,
  RIDE: 30,
  LANES: [0.26, 0.36, 0.46] as readonly number[],
  AGE: 1.6875,
  C0: 0.13711,
  DJ: 0.861111,
  DR: 0.25,
  VJ: 1.8,
  VF: 1.2,
  YT: 1.145,
  YB: 0.975,
  Y_HIDE: 0.3,
  E_LOW: [0.3446, 1.3365, 0.4616] as [number, number, number],
  S_TOP: [1.0645, 2.409, -0.0784] as [number, number, number]
} as const;

/** 시간 t → 바퀴 각 θ(rad, 위에서 보아 시계 = 음) */
export function state433(t: number): { theta: number } {
  return { theta: -K433.OMEGA * t };
}

/** 물 입자 자리 — 나이 age, 반지름 갈래 r. 결정적 닫힌 식 */
export function dropPos433(age: number, r: number): { x: number; y: number; z: number; visible: boolean } {
  const { ZC, U, W, DJ, VJ, VF, YT, YB, Y_HIDE, BETA_H } = K433;
  const a = age;
  const hx = W[0] * r;
  const hz = ZC + W[2] * r;
  if (a < DJ) {
    const s = VJ * (DJ - a);
    return { x: hx - U[0] * s, y: YT - U[1] * s, z: hz - U[2] * s, visible: true };
  }
  const aR = DJ + 30 / 120; // 1.111111
  if (a < aR) {
    const b = (BETA_H - 120 * (a - DJ)) * D2R;
    const y = YT - 0.68 * (a - DJ);
    return { x: r * Math.cos(b), y, z: ZC - r * Math.sin(b), visible: true };
  }
  const b = (BETA_H - 30) * D2R;
  const y = YB - VF * (a - aR);
  return { x: r * Math.cos(b), y, z: ZC - r * Math.sin(b), visible: y >= Y_HIDE };
}

/** 기저 (w, n, u) 와 위치 p 의 행렬 */
export function basis433(p: readonly [number, number, number]): THREE.Matrix4 {
  const { W, N, U } = K433;
  const m = new THREE.Matrix4();
  m.makeBasis(new THREE.Vector3(...W), new THREE.Vector3(...N), new THREE.Vector3(...U));
  m.setPosition(p[0], p[1], p[2]);
  return m;
}

/** 홈통 — U 단면(가로 w, 위 n)을 길이 1.40 압출해 기저 (W, N, U), 위치 S_TOP 으로 옮김 */
export function chute433(): THREE.BufferGeometry {
  const pts: V2[] = [
    [-0.17, 0.05],
    [-0.15, 0.05],
    [-0.15, -0.04],
    [0.15, -0.04],
    [0.15, 0.05],
    [0.17, 0.05],
    [0.17, -0.06],
    [-0.17, -0.06]
  ];
  const geo = extrude(shapeFrom(pts), 1.4, 0);
  geo.translate(0, 0, 0.7);
  geo.applyMatrix4(basis433(K433.S_TOP));
  return geo;
}

/** +x 곧은 파란 화살표 — 원점 = 꼬리 */
export function flowArrow433(len: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(0x2f7fe0, 0.8);
  const headLen = 0.14;
  const shaftLen = len - headLen;
  const shaft = mesh(new THREE.CylinderGeometry(0.02, 0.02, shaftLen, 16).rotateZ(-PI / 2).translate(shaftLen / 2, 0, 0), mat);
  const head = mesh(new THREE.ConeGeometry(0.06, headLen, 20).rotateZ(-PI / 2).translate(shaftLen + headLen / 2, 0, 0), mat);
  shaft.castShadow = false;
  head.castShadow = false;
  g.add(shaft, head);
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(g, { kind: 'arrow' });
  return g;
}

// 410 이등분 게이지 전용 키트 — 상수 K410, 닫힌 식 자세(state410), 원기둥면 조절 뺨(cheekMove410), 구멍 둘 막대(link410).
// 설계표 docs/mm507-sheets/410.md 의 치수·식 그대로. 입력은 가로대 자리 x_g 하나(구동 표).
import * as THREE from 'three';
import { brass, paint } from '../../models/materials';
import { circlePath, extrude, merge, mesh, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import { ss } from './k322';

export const K410 = {
  ZB: -0.14, // 판 뒤 옆면(곧음)
  ZF0: 0.38, // 판 앞 옆면(평행 구간)
  X_BEND: -0.2, // 앞 옆면이 넓어지기 시작하는 x
  K: 0.06, // 넓어지는 기울기
  RHO: 0.3, // 조절 뺨 안쪽 원기둥면 반지름
  ELL: 0.34, // 막대 길이(둘 같음)
  E: 0.015, // 축이 뺨 안쪽 면에서 떨어진 거리
  GAP: 0.002,
  XG: [-1.25, 1.05] as [number, number],
  PERIOD: 12,
  Z_FIX_IN: -0.142, // 고정 뺨 안쪽 면
  Q1Z: -0.127
} as const;

/** 판 앞 옆면 z(x) */
export const zf410 = (x: number): number => Math.max(K410.ZF0, K410.ZF0 + K410.K * (x - K410.X_BEND));

export interface Geo410 { zAxis: number; zIn: number; q1z: number; q2z: number; D: number; h: number; zM: number; mx: number }

/** 가로대 자리 xg 에서의 기하(닫힌 식) */
export function geo410(xg: number): Geo410 {
  const { K, RHO, ZF0, X_BEND, E, ELL, Z_FIX_IN, Q1Z } = K410;
  const zAxis = Math.max(ZF0 + RHO, ZF0 + K * (xg - X_BEND) + RHO * Math.sqrt(1 + K * K)) + K410.GAP;
  const zIn = zAxis - RHO;
  const q2z = zIn - E;
  const D = q2z - Q1Z;
  const h = Math.sqrt(ELL * ELL - (D / 2) * (D / 2));
  const zM = (Z_FIX_IN + zIn) / 2;
  return { zAxis, zIn, q1z: Q1Z, q2z, D, h, zM, mx: xg + h };
}

export interface State410 extends Geo410 {
  xg: number;
  M: [number, number];
  loose: boolean;
  drawing: boolean;
  /** 금이 그어진 끝의 x_g(없으면 null) */
  reach: number | null;
  /** 금 투명도 */
  fade: number;
}

/** t 에서의 자세 — 닫힌 식(구동 표, 주기 12 s) */
export function state410(t: number): State410 {
  const P = K410.PERIOD;
  const u = ((t % P) + P) % P;
  const [x0, x1] = K410.XG;
  let xg: number;
  if (u < 1) xg = x0;
  else if (u < 7) xg = x0 + (x1 - x0) * ss((u - 1) / 6);
  else if (u < 8) xg = x1;
  else if (u < 11.5) xg = x1 - (x1 - x0) * ss((u - 8) / 3.5);
  else xg = x0;
  const g = geo410(xg);
  let reach: number | null = null;
  if (u >= 1 && u < 7) reach = xg;
  else if (u >= 7) reach = x1;
  const fade = u >= 11.5 ? Math.max(0, 1 - (u - 11.5) / 0.5) : 1;
  return { ...g, xg, M: [g.mx, g.zM], loose: xg > K410.X_BEND, drawing: u >= 1 && u <= 7, reach, fade };
}

/** xz 다각형(x, z)을 y0~y1 기둥으로 */
function slab(pts: V2[], y0: number, y1: number, c = 0): THREE.BufferGeometry {
  const geo = extrude(shapeFrom(pts.map(([x, z]): V2 => [x, -z])), y1 - y0, c);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, (y0 + y1) / 2, 0);
  return geo;
}

/** 나무판 같은 xz 다각형 평판 */
export function board410(pts: V2[], y0: number, y1: number): THREE.BufferGeometry {
  return slab(pts, y0, y1, 0.002);
}

/** 조절 뺨 몸통 다각형(로컬 xz) — x 구간 [xa, xb] 만 */
function cheekPoly(xa: number, xb: number, n: number): V2[] {
  const arc = (x: number): V2 => [x, K410.RHO - Math.sqrt(K410.RHO * K410.RHO - x * x)];
  const pts: V2[] = [[xa, 0.1], [xb, 0.1]];
  for (let i = 0; i <= n; i++) pts.push(arc(xb + ((xa - xb) * i) / n));
  return pts;
}

/** 원기둥면 조절 뺨 — 원점 = 안쪽 면 가장 안쪽 점(+z 가 바깥). 몸통 `cheekMove`·턱 `lipMove`·손나사 `thumbScrew`(머리 `thumbHead`) */
export function cheekMove410(): THREE.Group {
  const g = new THREE.Group();
  const cheekMat = paint(0x5a3a22);
  const H = 0.037; // 구멍 반폭(가로대 0.035 + 틈 0.002)
  const body = merge([
    slab(cheekPoly(-0.09, 0.09, 8), 0.24, 0.448),
    slab(cheekPoly(-0.09, 0.09, 8), 0.522, 0.56),
    slab(cheekPoly(-0.09, -H, 3), 0.448, 0.522),
    slab(cheekPoly(H, 0.09, 3), 0.448, 0.522)
  ]);
  const cheek = mesh(body, cheekMat);
  cheek.name = 'cheekMove';
  const lip = mesh(new THREE.BoxGeometry(0.18, 0.058, 0.06).translate(0, 0.371, -0.01), cheekMat);
  lip.name = 'lipMove'; // z −0.04~0.02, y 0.342~0.40
  g.add(cheek, lip);

  const screw = new THREE.Group();
  screw.name = 'thumbScrew';
  const brassMat = brass();
  const shaft = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.062, 20).translate(0, 0.589, 0.05), brassMat);
  shaft.name = 'thumbShaft'; // y 0.558~0.62
  const headParts: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.045, 0.045, 0.025, 36).translate(0, 0.6125, 0.05)];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const rib = new THREE.BoxGeometry(0.006, 0.025, 0.006);
    rib.translate(0.0465, 0.6125, 0);
    rib.rotateY(-a);
    rib.translate(0, 0, 0.05);
    headParts.push(rib);
  }
  const head = mesh(merge(headParts), brassMat);
  head.name = 'thumbHead';
  screw.add(shaft, head);
  g.add(screw);
  return g;
}

/** 구멍 둘 달린 막대(0.34) — 로컬 +x 가 막대 방향, 두께는 y(중심 0), 구멍 중심 (0,0)·(0.34,0) */
export function link410(): THREE.Mesh {
  const s = stadiumShape(0, 0, K410.ELL, 0, 0.015);
  s.holes.push(circlePath(0, 0, 0.011), circlePath(K410.ELL, 0, 0.011));
  const geo = extrude(s, 0.015, 0.002);
  geo.rotateX(-Math.PI / 2);
  return mesh(geo, paint(0xd9a531));
}

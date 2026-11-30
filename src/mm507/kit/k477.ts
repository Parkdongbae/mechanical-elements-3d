// 477 증기 트랩(1) 전용 키트 — 시간표(state477)·뒤 반쪽 회전체(halfLathe477)·자른 면 판(cutPlate477)·
// 막(diaphragm477)·속 액체(liquid477)·흐름 화살표(flowArrow477)
// 설계표 docs/mm507-sheets/477.md 의 치수·식 그대로.
import * as THREE from 'three';
import { extrude, lathe, merge, shapeFrom, type V2 } from '../../models/parts/geom';
import { glow } from '../../models/materials';
import { setMM } from './mm';

export const K477 = {
  ZCUT: 0.448, // 회전체 자른 면(앞은 잘라 냄)
  LIFT: 0.10, // 밸브 오르내림
  YF0: 1.13, // 밸브 막 물림면 최저(열림)
  BRIDGE_TOP: 1.27,
  R_RIM: 0.42, // 막 볼록 반지름
  R_OUT: 0.57 // 막·고리 바깥 반지름
} as const;

const TAU2 = Math.PI * 2;
const gS = (s: number): number => s - Math.sin(TAU2 * s) / TAU2;
export const mod477 = (a: number, m: number): number => ((a % m) + m) % m;

export interface State477 {
  tc: number; // t mod 12
  tau: number; // 밸브 속 액체 온도 0~1
  lift: number; // 들림 0~0.10
  yF: number; // 밸브 막 물림면 높이
  b: number; // 막 볼록 높이 = 1.27 − yF
  f: number; // 관 A 고인 물 비율
  yL: number; // 고인 물 윗면
  q: number; // 상자 속 증기 양
  closed: boolean;
}

export function state477(t: number): State477 {
  const tc = mod477(t, 12);
  let tau: number;
  if (tc < 3) tau = 1;
  else if (tc < 5.5) tau = 1 - gS((tc - 3) / 2.5);
  else if (tc < 7.5) tau = 0;
  else if (tc < 10.5) tau = gS((tc - 7.5) / 3);
  else tau = 1;
  const lift = Math.min(K477.LIFT, (K477.LIFT * tau) / 0.9);
  const yF = K477.YF0 + lift;
  const b = K477.BRIDGE_TOP - yF;
  let f: number;
  if (tc >= 10) f = (tc - 10) / 5.65;
  else if (tc < 3.65) f = (tc + 2) / 5.65;
  else if (tc < 6.5) f = (1 - (tc - 3.65) / 2.85) ** 2;
  else f = 0;
  const yL = 2.15 + 0.65 * f;
  let q: number;
  if (tc < 3.65) q = 0.4;
  else if (tc < 4.5) q = (0.4 * (4.5 - tc)) / 0.85;
  else if (tc < 6.5) q = 0;
  else if (tc < 8) q = (tc - 6.5) / 1.5;
  else if (tc < 9.72) q = 1;
  else q = 1 - (0.6 * (tc - 9.72)) / 2.28;
  return { tc, tau, lift, yF, b, f, yL, q, closed: lift >= 0.0999 };
}

/** 뒤 반쪽 회전체: profile = (반지름, y). 앞(z > 0.448)은 잘라 냄 */
export function halfLathe477(profile: V2[]): THREE.BufferGeometry {
  const g = lathe(profile, 72, Math.PI / 2, Math.PI);
  g.translate(0, 0, K477.ZCUT);
  return g;
}

/** 다각형들을 z0~z1 얇은 판으로(한 지오메트리) */
export function cutPlate477(polys: V2[][], z0: number, z1: number): THREE.BufferGeometry {
  const geos = polys.map((p) => {
    const g = extrude(shapeFrom(dedupe(p)), z1 - z0);
    g.translate(0, 0, (z0 + z1) / 2);
    return g;
  });
  return geos.length === 1 ? geos[0]! : merge(geos);
}

function dedupe(p: V2[]): V2[] {
  const out: V2[] = [];
  for (const q of p) {
    const l = out[out.length - 1];
    if (l === undefined || Math.hypot(l[0] - q[0], l[1] - q[1]) > 1e-7) out.push(q);
  }
  const a = out[0]!;
  const z = out[out.length - 1]!;
  if (out.length > 1 && Math.hypot(a[0] - z[0], a[1] - z[1]) <= 1e-7) out.pop();
  return out;
}

/** 막 아랫면 높이(밸브 그룹 좌표) */
const mem = (b: number, r: number): number => b * (1 - (r / K477.R_RIM) ** 2);

/** 안쪽 종 높이(밸브 그룹 좌표) */
export const innerBell477 = (r: number): number => 0.012 + 0.21 * Math.sqrt(Math.max(0, 1 - (r / 0.42) ** 2));

/** 막 몸(뒤 반쪽 회전체)과 자른 면 지오메트리 */
export function diaphragm477(b: number): { body: THREE.BufferGeometry; cut: THREE.BufferGeometry } {
  const N = 14;
  const rs: number[] = [];
  for (let k = 0; k <= N; k++) rs.push((K477.R_RIM * k) / N);
  const prof: V2[] = rs.map((r) => [r, mem(b, r)] as V2);
  prof.push([K477.R_OUT, 0], [K477.R_OUT, 0.012]);
  for (let k = N; k >= 0; k--) prof.push([rs[k]!, mem(b, rs[k]!) + 0.012]);
  const body = halfLathe477(prof);

  const cut = cutPlate477([cutPoly(b, rs)], 0.448, 0.456);
  return { body, cut };
}

/** 막 자른 면 다각형: 아랫면 왼쪽→오른쪽, 윗면 오른쪽→왼쪽 */
function cutPoly(b: number, rs: number[]): V2[] {
  const N = rs.length - 1;
  const p: V2[] = [[-K477.R_OUT, 0]];
  for (let k = N; k >= 1; k--) p.push([-rs[k]!, mem(b, rs[k]!)]);
  for (let k = 0; k <= N; k++) p.push([rs[k]!, mem(b, rs[k]!)]);
  p.push([K477.R_OUT, 0], [K477.R_OUT, 0.012]);
  for (let k = N; k >= 0; k--) p.push([rs[k]!, mem(b, rs[k]!) + 0.012]);
  for (let k = 1; k <= N; k++) p.push([-rs[k]!, mem(b, rs[k]!) + 0.012]);
  p.push([-K477.R_OUT, 0.012]);
  return p;
}

/** 속 액체: 두께 없는 판(z 0.444) — 안쪽 종과 막 윗면 사이 */
export function liquid477(b: number): THREE.BufferGeometry {
  const pts: V2[] = [
    [0.061, 1.578],
    [-0.061, 1.578]
  ];
  const nL = 12;
  for (let i = 0; i <= nL; i++) {
    const r = 0.063 + ((0.41 - 0.063) * i) / nL;
    pts.push([-r, innerBell477(r) - 0.002]);
  }
  const nM = 16;
  for (let i = 0; i <= nM; i++) {
    const x = -0.41 + (0.82 * i) / nM;
    pts.push([x, mem(b, Math.abs(x)) + 0.013]);
  }
  for (let i = nL; i >= 0; i--) {
    const r = 0.063 + ((0.41 - 0.063) * i) / nL;
    pts.push([r, innerBell477(r) - 0.002]);
  }
  const g = new THREE.ShapeGeometry(shapeFrom(dedupe(pts)));
  g.translate(0, 0, 0.444);
  return g;
}

/** 흐름 화살표: 관 r 0.015 + 끝 원뿔(반지름 0.04, 길이 0.1). points = [꼬리, 머리] */
export function flowArrow477(points: [THREE.Vector3, THREE.Vector3], color: number): THREE.Group {
  const [a, b] = points;
  const dir = b.clone().sub(a);
  const len = dir.length();
  dir.normalize();
  const mat = glow(color, 0.9);
  const shaftLen = Math.max(0.01, len - 0.1);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, shaftLen, 12), mat);
  shaft.position.y = shaftLen / 2;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 16), mat);
  head.position.y = len - 0.05;
  const g = new THREE.Group();
  g.add(shaft, head);
  g.position.copy(a);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  setMM(g, { kind: 'arrow' });
  return g;
}

// 485 보통의 풍차 전용 키트 — 날개 격자·아치(문·창)·바람 화살표와 바람 점의 닫힌 식(t 만의 함수)
// 설계표 docs/mm507-sheets/485.md 의 치수·식 그대로. 좌표는 모두 머리 좌표(바람이 불어오는 쪽 = +z′).
import * as THREE from 'three';
import { merge } from '../../models/parts/geom';
import { glow } from '../../models/materials';
import { setMM } from './mm';

const DEG = Math.PI / 180;
export const SAIL_ANGLE485 = 20 * DEG;
/** 바람이 불어오는 쪽(머리 +z′)이 정면(+z)에서 왼쪽으로 벌어진 각 */
export const PSI485 = 60 * DEG;
/** 탑 축에서 날개바퀴까지(세계 거리) */
export const D485 = 0.44;
const OMEGA485 = Math.PI / 4;
const frac = (x: number): number => x - Math.floor(x);

/** 날개 폭 절반 w(r) — r = 반지름 자리 */
export function sailHalfW485(r: number): number {
  return 0.08 + ((r - 0.16) / 0.39) * 0.06;
}

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 날개 격자: 가로대 9 + 세로대 6, 앞뒤 두 벌(날개 좌표). 세로대는 가로대보다 0.0005 낮아 같은 면이 겹치지 않는다 */
export function lattice485(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const y = 0.16 + 0.04875 * i;
    const w = sailHalfW485(y);
    parts.push(box(-w, w, y - 0.004, y + 0.004, 0.005, 0.010));
    parts.push(box(-w, w, y - 0.004, y + 0.004, -0.010, -0.005));
  }
  for (const q of [-1, -0.6, -0.2, 0.2, 0.6, 1]) {
    const dx = 0.06 * q;
    const dy = 0.39;
    const len = Math.hypot(dx, dy);
    const phi = -Math.atan2(dx, dy);
    const cx = (0.08 * q + 0.14 * q) / 2;
    const cy = (0.16 + 0.55) / 2;
    for (const [z0, z1] of [[0.005, 0.0095], [-0.0095, -0.005]] as const) {
      const g = box(-0.004, 0.004, -len / 2, len / 2, z0, z1);
      g.rotateZ(phi);
      g.translate(cx, cy, 0);
      parts.push(g);
    }
  }
  return merge(parts);
}

/** 밑변 가운데가 원점인 아치(폭 w, 곧은 높이 a, 위 반원) */
export function archShape485(w: number, a: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, a);
  s.absarc(0, a, w / 2, 0, Math.PI, false);
  s.closePath();
  return s;
}

/** −z 쪽을 보는 곧은 화살표(원점이 꼬리). 대 r 0.014, 촉 r 0.042 길이 0.10 */
export function arrow485(len: number, color: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(color, 0.9);
  const shaftLen = len - 0.1;
  const shaft = new THREE.CylinderGeometry(0.014, 0.014, shaftLen, 14);
  shaft.rotateX(-Math.PI / 2); // +y → −z
  shaft.translate(0, 0, -shaftLen / 2);
  const head = new THREE.ConeGeometry(0.042, 0.1, 18);
  head.rotateX(-Math.PI / 2);
  head.translate(0, 0, -shaftLen - 0.05);
  const a = new THREE.Mesh(shaft, mat);
  const b = new THREE.Mesh(head, mat);
  g.add(a, b);
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(g, { kind: 'arrow' });
  return g;
}

type V3 = [number, number, number];
const S = (c: number, r: number, e: number): V3 => [
  c * Math.cos(SAIL_ANGLE485) + e * Math.sin(SAIL_ANGLE485),
  r,
  -c * Math.sin(SAIL_ANGLE485) + e * Math.cos(SAIL_ANGLE485)
];
const R = (p: V3, phi: number): V3 => [p[0] * Math.cos(phi) - p[1] * Math.sin(phi), p[0] * Math.sin(phi) + p[1] * Math.cos(phi), p[2]];

/** 부딪히는 바람 점(날개 k 0~3, 줄 m 0~2, 번호 j 0~3) — 머리 좌표 위치와 꺾인 뒤인지 */
export function windDot485(k: number, m: number, j: number, t: number): { p: V3; turned: boolean } {
  const r = [0.26, 0.36, 0.46][m]!;
  const tau = 1.9 * frac(j / 4 + m / 12 + k / 16 + t / 1.9);
  const ph = (x: number): number => OMEGA485 * x + (k * Math.PI) / 2;
  if (tau < 1.2) {
    const ti = t - tau + 1.2;
    const q = R(S(0, r, 0.028), ph(ti));
    return { p: [q[0], q[1], q[2] + 0.5 * (1.2 - tau)], turned: false };
  }
  if (tau < 1.6) {
    const c = (sailHalfW485(r) + 0.02) * ((tau - 1.2) / 0.4);
    return { p: R(S(c, r, 0.028), ph(t)), turned: true };
  }
  const te = t - tau + 1.6;
  const q2 = R(S(sailHalfW485(r) + 0.02, r, 0.028), ph(te));
  const d = R([0.5, 0, -0.866], ph(te));
  const L = 0.5 * (tau - 1.6);
  return { p: [q2[0] + d[0] * L, q2[1] + d[1] * L, q2[2] + d[2] * L], turned: true };
}

const FREE_LANES: [number, number][] = [
  [-0.25, 0.61],
  [0, 0.65],
  [0.25, 0.61]
];
/** 지나가는 바람 점(길 i 0~2, 번호 j 0~9) — 머리 좌표 */
export function freeDot485(i: number, j: number, t: number): V3 {
  const [x, y] = FREE_LANES[i]!;
  return [x, y, 0.6 - 1.15 * frac(j / 10 + i / 30 + (0.5 * t) / 1.15)];
}

/** 머리 좌표 점의 세계 z (hz = 머리 위치 z) */
export function worldZ485(p: V3, hz: number): number {
  return hz + Math.sin(PSI485) * p[0] + Math.cos(PSI485) * p[2];
}

export function state485(t: number): { theta: number } {
  return { theta: OMEGA485 * t };
}

// 383 천 다듬는 기계 전용 키트 — 상수 K383, 엇걸이 접선(crossTangent383), 천 점열(clothPath383), 자세(state383),
// 가운데 원통(cylinder383), A 자 틀(frame383). 설계표 docs/mm507-sheets/383.md 의 치수·식 그대로.
import * as THREE from 'three';
import { castIron, paint, wood } from '../../models/materials';
import { annularSector, extrude, lathe, merge, mesh, tubeProfile, type V2 } from '../../models/parts/geom';

export const K383 = {
  T_C: [0, 2.7] as V2,
  C_C: [0, 1.65] as V2,
  B_C: [0, 0.6] as V2,
  TAU: 0.016, // 천 두께
  RT0: 0.36, // 위 롤러 처음 묶음 반지름
  RB0: 0.265, // 아래 롤러 처음 묶음 반지름
  CORE: 0.245, // 롤러 심 반지름
  RHO_C: 0.565, // 원통 위 천 중심 반지름
  LS: 11.6583, // 위 → 아래 다 넘어가는 천 길이 π(RT0² − RB0²)/τ
  PERIOD: 20,
  Z0: -0.05, // 천 폭 범위
  Z1: 0.55
} as const;

const D2R = Math.PI / 180;
const wrap360 = (a: number): number => ((a % 360) + 360) % 360;

/** 엇걸이 접선: 원 1(c1, r1) → 원 2(c2, r2). a1 = γ + σ·acos((r1 + r2)/D), p1 = c1 + r1·n1, p2 = c2 − r2·n1 */
export function crossTangent383(c1: V2, r1: number, c2: V2, r2: number, sigma: 1 | -1): { a1: number; p1: V2; p2: V2 } {
  const dx = c2[0] - c1[0];
  const dy = c2[1] - c1[1];
  const D = Math.hypot(dx, dy);
  const a1 = Math.atan2(dy, dx) + sigma * Math.acos((r1 + r2) / D);
  const nx = Math.cos(a1);
  const ny = Math.sin(a1);
  return { a1, p1: [c1[0] + r1 * nx, c1[1] + r1 * ny], p2: [c2[0] - r2 * nx, c2[1] - r2 * ny] };
}

/** 천 점열 개수(늘 같다) */
export const CLOTH_N383 = 7 + 3 + 24 + 3 + 7;

/** 천 점열: 위 묶음 호(시계 7) → 위 가닥(안쪽 3) → 원통 호(반시계 24) → 아래 가닥(안쪽 3) → 아래 묶음 호(시계 7) */
export function clothPath383(Rt: number, Rb: number): V2[] {
  const [tx, ty] = K383.T_C;
  const [cx, cy] = K383.C_C;
  const [bx, by] = K383.B_C;
  const r1 = Rt + 0.008;
  const r3 = Rb + 0.008;
  const up = crossTangent383(K383.T_C, r1, K383.C_C, K383.RHO_C, 1);
  const lo = crossTangent383(K383.C_C, K383.RHO_C, K383.B_C, r3, -1);
  const pts: V2[] = [];
  // 1. 위 롤러 호: a1 + 30° → a1
  for (let i = 0; i < 7; i++) {
    const a = up.a1 + (30 * D2R * (6 - i)) / 6;
    pts.push([tx + r1 * Math.cos(a), ty + r1 * Math.sin(a)]);
  }
  // 2. 위 가닥(p1 → p2) 안쪽 점
  for (let i = 1; i <= 3; i++) {
    const u = i / 4;
    pts.push([up.p1[0] + (up.p2[0] - up.p1[0]) * u, up.p1[1] + (up.p2[1] - up.p1[1]) * u]);
  }
  // 3. 원통 호: a2 = a1 + 180° → a3 + 360°(반시계)
  const a2 = up.a1 + Math.PI;
  const wrapDeg = wrap360((lo.a1 - a2) / D2R);
  for (let i = 0; i < 24; i++) {
    const a = a2 + (wrapDeg * D2R * i) / 23;
    pts.push([cx + K383.RHO_C * Math.cos(a), cy + K383.RHO_C * Math.sin(a)]);
  }
  // 4. 아래 가닥(p3 → p4) 안쪽 점
  for (let i = 1; i <= 3; i++) {
    const u = i / 4;
    pts.push([lo.p1[0] + (lo.p2[0] - lo.p1[0]) * u, lo.p1[1] + (lo.p2[1] - lo.p1[1]) * u]);
  }
  // 5. 아래 롤러 호: a4 = a3 + 180° → a4 − 30°(시계)
  const a4 = lo.a1 + Math.PI;
  for (let i = 0; i < 7; i++) {
    const a = a4 - (30 * D2R * i) / 6;
    pts.push([bx + r3 * Math.cos(a), by + r3 * Math.sin(a)]);
  }
  return pts;
}

export interface State383 {
  tc: number;
  s: number; // 천 이동 길이
  Rt: number;
  Rb: number;
  thT: number;
  thB: number;
  thC: number;
  back: boolean; // 되감는 중(tc 10 ~ 20)
}

const g383 = (u: number): number => u - Math.sin(2 * Math.PI * u) / (2 * Math.PI);

/** t → 자세. 주기 20: 0~9 감음 · 9~10 멈춤 · 10~19 되감음 · 19~20 멈춤 */
export function state383(t: number): State383 {
  const tc = ((t % K383.PERIOD) + K383.PERIOD) % K383.PERIOD;
  let s: number;
  if (tc < 9) s = K383.LS * g383(tc / 9);
  else if (tc < 10) s = K383.LS;
  else if (tc < 19) s = K383.LS * (1 - g383((tc - 10) / 9));
  else s = 0;
  const Rt = Math.sqrt(K383.RT0 * K383.RT0 - (K383.TAU * s) / Math.PI);
  const Rb = Math.sqrt(K383.RB0 * K383.RB0 + (K383.TAU * s) / Math.PI);
  return {
    tc,
    s,
    Rt,
    Rb,
    thT: (-2 * Math.PI * (K383.RT0 - Rt)) / K383.TAU,
    thB: (-2 * Math.PI * (Rb - K383.RB0)) / K383.TAU,
    thC: s / K383.RHO_C,
    back: tc >= 10
  };
}

/** z 축 원기둥/관(rIn~rOut, z0~z1) */
function zTube(rIn: number, rOut: number, z0: number, z1: number, segs = 48): THREE.BufferGeometry {
  const geo = lathe(tubeProfile(rIn, rOut, z0, z1, 0), segs);
  geo.rotateX(Math.PI / 2);
  return geo;
}

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
}

/** 방사 상자: 원점에서 각 ang 방향, 반지름 r0~r1, 폭 w(접선), z0~z1 */
function radialBox(ang: number, r0: number, r1: number, w: number, z0: number, z1: number): THREE.BufferGeometry {
  const geo = box(-w / 2, w / 2, r0, r1, z0, z1);
  geo.rotateZ(ang - Math.PI / 2);
  return geo;
}

/** 가운데 원통: 판자 여덟(slats) + 갈퀴 56줄(teasels) + 안쪽 바퀴 둘(주철). 원점이 축 중심, z 는 세계 그대로 */
export function cylinder383(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'cylinder';
  // 판자 여덟 — 밝은 나무
  const slatGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 8; k++) {
    const geo = extrude(annularSector(0.36, 0.53, (k * 45 + 2.5) * D2R, (k * 45 + 42.5) * D2R), 0.66, 0, 6);
    geo.translate(0, 0, 0.25);
    slatGeos.push(geo);
  }
  const slats = mesh(merge(slatGeos), wood(0xd9b77a));
  slats.name = 'slats';
  // 갈퀴 — 갈색(뿌리는 판자 속에 0.01 묻음)
  const teaGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 8; k++) {
    for (let j = 0; j < 7; j++) {
      teaGeos.push(radialBox((k * 45 + 5 + j * 5.833) * D2R, 0.52, 0.555, 0.006, -0.06, 0.56));
    }
  }
  const teasels = mesh(merge(teaGeos), paint(0x6b5a2e, { roughness: 0.8 }));
  teasels.name = 'teasels';
  g.add(slats, teasels);
  // 안쪽 바퀴 둘 — 뒤(z −0.08 ~ −0.02)·앞(0.52 ~ 0.58). 테 0.30~0.33, 바퀴살·받침 팔은 0.002 안쪽, 허브는 0.002 바깥
  for (const [z0, z1, nm] of [[-0.08, -0.02, 'innerWheelBack'], [0.52, 0.58, 'innerWheelFront']] as const) {
    const parts: THREE.BufferGeometry[] = [zTube(0.3, 0.33, z0, z1, 64)];
    for (let q = 0; q < 4; q++) parts.push(radialBox((q * 90) * D2R, 0.1, 0.31, 0.04, z0 + 0.002, z1 - 0.002));
    for (let k = 0; k < 8; k++) parts.push(radialBox((k * 45 + 22.5) * D2R, 0.32, 0.37, 0.05, z0 + 0.002, z1 - 0.002));
    parts.push(zTube(0.038, 0.11, z0 - 0.002, z1 + 0.002, 40));
    const wheel = mesh(merge(parts), castIron());
    wheel.name = nm;
    g.add(wheel);
  }
  return g;
}

/** 위가 둥근 A 자 틀(x-y 판, z0 ~ z1). 받침 띠·다리 둘·둥근 머리·가로대 셋·보스 셋. 겹치는 조각은 0.002 씩 안쪽으로 들여 면이 겹치지 않게 */
export function frame383(z0: number, z1: number, opacity: number, name: string): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  const dz = (z1 - z0) / 2;
  const zc = (z0 + z1) / 2;
  const zr = (inset: number): [number, number] => [zc - dz + inset, zc + dz - inset];
  const slab = (x0: number, x1: number, y0: number, y1: number, inset: number): THREE.BufferGeometry => {
    const [a, b] = zr(inset);
    return box(x0, x1, y0, y1, a, b);
  };
  // 받침 띠(전체 두께)
  parts.push(slab(-1.25, 1.25, 0.178, 0.28, 0));
  // 다리 둘(0.002 안쪽) — 가운데선 양끝을 0.06 씩 늘림
  for (const sx of [-1, 1]) {
    const ax = sx * 1.05;
    const bx = sx * 0.49;
    const ay = 0.28;
    const by = 2.7;
    const L = Math.hypot(bx - ax, by - ay);
    const [a, b] = zr(0.002);
    const leg = box(-0.06, 0.06, -0.06, L + 0.06, a, b);
    leg.rotateZ(Math.atan2(by - ay, bx - ax) - Math.PI / 2);
    leg.translate(ax, ay, 0);
    parts.push(leg);
  }
  // 둥근 머리(전체 두께)
  const arch = extrude(annularSector(0.43, 0.55, 0, Math.PI), dz * 2, 0, 24);
  arch.translate(0, 2.7, zc);
  parts.push(arch);
  // 가로대 셋(0.004 안쪽)
  parts.push(slab(-0.49, 0.49, 2.66, 2.74, 0.004));
  parts.push(slab(-0.733, 0.733, 1.61, 1.69, 0.004));
  parts.push(slab(-0.976, 0.976, 0.56, 0.64, 0.004));
  // 보스 셋(0.002 바깥, 구멍 0.042)
  for (const cy of [2.7, 1.65, 0.6]) {
    const bo = zTube(0.042, 0.08, z0 - 0.002, z1 + 0.002, 32);
    bo.translate(0, cy, 0);
    parts.push(bo);
  }
  const mat = wood(0x7a5a3a);
  if (opacity < 1) {
    mat.transparent = true;
    mat.opacity = opacity;
    mat.depthWrite = false;
  }
  const m = mesh(merge(parts), mat);
  m.name = name;
  return m;
}

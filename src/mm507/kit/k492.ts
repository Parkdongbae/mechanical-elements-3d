// 492 보트 분리 고리 전용 키트 — 상수·상태식(state492)·줄 길이(ropeLen492)·혀·지렛대·기둥·갈고리·배·도르래
// 설계표 docs/mm507-sheets/492.md 의 치수·식 그대로. 좌표는 "위 핀 P 를 원점으로 하는 보트 로컬"(갈고리 묶음만 세계 기준 높이).
import * as THREE from 'three';
import { brass, darkSteel, paint, steel, wood } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, merge, mesh, roundedRect, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import { setMM } from './mm';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

/** 혀 몸 다각형 26 점(P 원점) — 첫·끝 점은 구멍 왼쪽에서 시작하도록 아래 tongue492 가 바꿔 쓴다 */
const TONGUE_PTS: V2[] = [
  [-0.0093, -0.0327], [-0.0758, -0.0115], [-0.1371, -0.0039], [-0.1779, -0.0166], [-0.2114, -0.0551], [-0.2341, -0.1003],
  [-0.2688, -0.1783], [-0.2913, -0.2044], [-0.3082, -0.2261], [-0.3236, -0.2489], [-0.3392, -0.2718], [-0.3532, -0.2960],
  [-0.3632, -0.3149], [-0.3964, -0.3011], [-0.3896, -0.2794], [-0.3780, -0.2512], [-0.3643, -0.2235], [-0.3471, -0.1978],
  [-0.3281, -0.1735], [-0.3114, -0.1561], [-0.2819, -0.0797], [-0.2586, -0.0249], [-0.2121, 0.0326], [-0.1429, 0.0559],
  [-0.0642, 0.0515], [0.0093, 0.0327]
];

/** 접촉 표 γ(d): d = 0, 0.01, … 0.50 (도, 51 개) */
const GAMMA_TABLE: number[] = [
  0.00, 3.60, 7.31, 11.08, 14.90, 18.72, 22.51, 26.24, 29.88, 33.42, 36.81, 40.06, 44.06, 47.99, 51.77, 55.38, 58.82, 62.07, 65.79,
  69.35, 72.70, 75.84, 78.79, 81.68, 84.40, 86.95, 89.35, 91.61, 93.74, 95.74, 97.63, 99.38, 100.64, 101.74, 102.79, 103.79, 104.79,
  105.77, 106.70, 107.67, 108.61, 109.51, 110.36, 111.17, 111.99, 112.83, 113.64, 114.44, 115.23, 115.92, 116.21
];

export const K492 = {
  P0: [-0.35, 2.30] as V2, // 위 핀 P 의 매달린 세계 자리
  F0: [0.011, -0.458] as V2, // 지렛대 받침점(보트 로컬)
  ARC: 0.4186, // 눈 원호 반지름(F0 중심)
  EYE: [139, 152.5] as V2, // 눈 각 범위(도)
  HOOK0: [-0.15, -0.03724] as V2, // 갈고리 밑 가로대 중심(보트 로컬, d = 0)
  BAR_R: 0.028, // 갈고리 가로대 반지름
  E0: [0.66, -1.496] as V2, // 지렛대 끝 고리 가운데(보트 로컬)
  SHEAVE: [1.62, -0.80, 0.08] as [number, number, number], // 작은 도르래 중심 x, y, 줄 반지름
  HAND_X: 1.70,
  HOOK_Y0: 2.26276, // 갈고리 묶음 세계 높이(K = 0)
  TONGUE: TONGUE_PTS,
  GAMMA: GAMMA_TABLE,
  LINK: 1.2242 // F0 ~ E0 거리
} as const;

const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
/** g(s) = s − sin(2πs)/(2π) */
const ease = (s: number): number => s - Math.sin(TAU * s) / TAU;

/** 접촉 표 보간 — d(갈고리가 기둥에 대해 올라간 높이) → 혀 각(도) */
export function gammaOfD492(d: number): number {
  const x = clamp(d, 0, 0.5) / 0.01;
  const i = Math.min(49, Math.floor(x));
  const f = x - i;
  return GAMMA_TABLE[i]! + (GAMMA_TABLE[i + 1]! - GAMMA_TABLE[i]!) * f;
}

/** 지렛대 끝 고리 E — F0 둘레로 E0 을 λ(라디안, 반시계) 돌린 점 */
export function endPoint492(lam: number): V2 {
  const a = lam - 57.985 * DEG;
  return [K492.F0[0] + K492.LINK * Math.cos(a), K492.F0[1] + K492.LINK * Math.sin(a)];
}

/** 줄 길이(설계표 4항, ropeAround 와 같은 식) */
export function ropeLen492(lam: number): number {
  const E = endPoint492(lam);
  const R = K492.SHEAVE[2];
  const dx = K492.SHEAVE[0] - E[0];
  const dy = K492.SHEAVE[1] - E[1];
  const D = Math.hypot(dx, dy);
  const straight = Math.sqrt(D * D - R * R);
  const wrap = Math.PI / 2 + Math.atan2(dy, dx) + Math.asin(R / D);
  return straight + R * wrap;
}

export interface State492 {
  tc: number;
  lam: number; // 라디안
  lamDeg: number;
  B: number;
  K: number;
  d: number;
  gam: number; // 라디안
  gamDeg: number;
  E: V2;
  yh: number;
  dLen: number; // len(0) − len(λ)
}

/** t → 결정적 상태(주기 14 초) */
export function state492(t: number): State492 {
  const tc = ((t % 14) + 14) % 14;
  const r = (a: number, b: number): number => ease(clamp((tc - a) / (b - a), 0, 1));
  const lamDeg = 25 * (r(1, 3) - r(5.9, 6.9) + r(7.6, 8.6) - r(11.5, 12.3));
  const q = clamp((tc - 2.4) / 0.5, 0, 1);
  const B = -0.3 * (q * q - r(12.3, 13.6));
  const K = 0.27 * r(3.9, 5) - 0.57 * r(9.2, 10.8) + 0.3 * r(12.3, 13.6);
  const d = K - B;
  let gamDeg = 0;
  if (tc >= 2.4 && tc < 5.2) gamDeg = gammaOfD492(d);
  else if (tc >= 5.2 && tc < 5.7) gamDeg = 116.21 * (1 - ((tc - 5.2) / 0.5) ** 2);
  else if (tc >= 8.6 && tc < 11.5) gamDeg = 120 * (r(8.6, 9.2) - r(10.8, 11.5));
  const lam = lamDeg * DEG;
  const dLen = ropeLen492(0) - ropeLen492(lam);
  return { tc, lam, lamDeg, B, K, d, gam: gamDeg * DEG, gamDeg, E: endPoint492(lam), yh: -0.9 - dLen, dLen };
}

// ───────────────────────── 모양 보조 ─────────────────────────

/** Shape 를 z0~z1 로 압출(extrude 는 가운데 정렬이라 범위 가운데로 옮김) */
function zPlate(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 모서리 상자 */
function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** z 축 원기둥(중심 x, y, 반지름 r, z0~z1) */
function cylZ(x: number, y: number, r: number, z0: number, z1: number, seg = 32): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, (z0 + z1) / 2);
  return g;
}

function discShape(r: number, cx = 0, cy = 0, hole = 0): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(cx, cy, r, 0, TAU, false);
  if (hole > 0) s.holes.push(circlePath(cx, cy, hole));
  return s;
}

// ───────────────────────── 혀 ─────────────────────────

/** 혀 그룹(원점 P). 한 메시 name 'tongue'. rotation.z = −γ 는 모델이 건다 */
export function tongue492(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'tongueGroup';
  const pts = TONGUE_PTS.map((p) => [p[0], p[1]] as V2);
  pts[0] = [-0.0453, -0.0217];
  pts[pts.length - 1] = [-0.0307, 0.0424];
  // 같은 자리 면이 겹쳐 지글거리지 않게 겹치는 모양끼리 두께를 0.002 씩 달리한다
  const body = zPlate(shapeFrom(pts), -0.04, 0.04);
  const eyeDisc = zPlate(discShape(0.05, 0, 0, 0.023), -0.038, 0.038);
  const heel = zPlate(stadiumShape(0.04532, -0.02113, 0.09063, -0.04226, 0.02), -0.036, 0.036);
  const m = mesh(merge([body, eyeDisc, heel]), paint(0xd8261c));
  m.name = 'tongue';
  g.add(m);
  return g;
}

// ───────────────────────── 지렛대 ─────────────────────────

/** 지렛대 그룹 — 원점 = 받침점 F0, 그룹 안은 P 좌표에서 F0 를 뺀 좌표. rotation.z = λ 는 모델이 건다 */
export function lever492(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'leverGroup';
  const [F0x, F0y] = K492.F0;
  const a0 = K492.EYE[0] * DEG;
  const a1 = K492.EYE[1] * DEG;
  const parts: THREE.BufferGeometry[] = [];
  // 눈 안쪽·바깥 벽(고리 조각) — 앞뒤 판과 이어지게 z ±0.044
  parts.push(zPlate(annularSector(0.3666, 0.3906, a0, a1), -0.044, 0.044));
  parts.push(zPlate(annularSector(0.4466, 0.4706, a0, a1), -0.044, 0.044));
  // 눈 뒤판(같은 파랑)
  parts.push(zPlate(annularSector(0.3666, 0.4706, a0, a1), -0.058, -0.043));
  // 윗팔: F0 에서 각 147° 방향 거리 0.060 → 0.3466
  const ua = 147 * DEG;
  parts.push(zPlate(stadiumShape(0.06 * Math.cos(ua), 0.06 * Math.sin(ua), 0.3466 * Math.cos(ua), 0.3466 * Math.sin(ua), 0.03), -0.033, 0.033));
  // 받침 눈 원판 r 0.078 + 구멍 r 0.025
  parts.push(zPlate(discShape(0.078, 0, 0, 0.025), -0.035, 0.035));
  // 아래 팔 꺾은선(P 좌표에서 F0 를 뺀다)
  const arm: V2[] = [[0.066, -0.496], [0.16, -0.56], [0.275, -0.704], [0.385, -0.968], [0.451, -1.276], [0.632, -1.455]];
  for (let i = 0; i + 1 < arm.length; i++) {
    const p = arm[i]!;
    const q = arm[i + 1]!;
    const hz = i % 2 === 0 ? 0.033 : 0.035;
    parts.push(zPlate(stadiumShape(p[0] - F0x, p[1] - F0y, q[0] - F0x, q[1] - F0y, 0.032), -hz, hz));
  }
  // 끝 고리
  const ring = new THREE.TorusGeometry(0.038, 0.013, 12, 32);
  ring.translate(K492.E0[0] - F0x, K492.E0[1] - F0y, 0);
  parts.push(ring);
  const body = mesh(merge(parts), paint(0x2453a6));
  body.name = 'leverBody';
  g.add(body);
  // 눈 앞판(반투명 0.6 — 속의 빨간 혀가 비침)
  const em = paint(0x2453a6);
  em.transparent = true;
  em.opacity = 0.6;
  em.depthWrite = false;
  const eye = mesh(zPlate(annularSector(0.3666, 0.4706, a0, a1), 0.043, 0.058), em);
  eye.name = 'eye';
  eye.castShadow = false;
  g.add(eye);
  return g;
}

// ───────────────────────── 기둥 ─────────────────────────

const STD_W: [number, number][] = [
  [-0.03, 0.088], [-0.10, 0.060], [-0.20, 0.038], [-0.32, 0.055], [-0.40, 0.080], [-0.458, 0.088], [-0.52, 0.080],
  [-0.62, 0.052], [-0.76, 0.040], [-0.88, 0.060], [-0.95, 0.085]
];

/** 기둥 한 메시 name 'standard' — 옆판 둘(원판·멈춤 핀 귀·다각형) + 아래 이음 덩이·원뿔대·테 */
export function standard492(): THREE.Mesh {
  const outline: V2[] = [];
  for (const [y, w] of STD_W) outline.push([w, y]); // 오른쪽(위 → 아래)
  for (let i = STD_W.length - 1; i >= 0; i--) outline.push([-STD_W[i]![1], STD_W[i]![0]]); // 왼쪽(아래 → 위)
  const poly = shapeFrom(outline);
  poly.holes.push(circlePath(K492.F0[0], K492.F0[1], 0.025)); // 받침점 구멍
  const disc = discShape(0.095, 0, 0, 0.023); // 위 핀 구멍
  const ear = stadiumShape(0.06, -0.004, 0.0908, -0.0065, 0.03);
  const parts: THREE.BufferGeometry[] = [];
  // 다각형이 가장 바깥 면, 원판·귀는 0.002 안쪽(같은 자리 면 겹침 방지)
  for (const s of [1, -1]) {
    const zr = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
    parts.push(zPlate(poly, ...zr(0.045, 0.085)));
    parts.push(zPlate(disc, ...zr(0.047, 0.083)));
    parts.push(zPlate(ear, ...zr(0.049, 0.081)));
  }
  parts.push(boxGeo(-0.085, 0.085, -1.02, -0.93, -0.083, 0.083));
  const cone = new THREE.CylinderGeometry(0.075, 0.105, 0.05, 40);
  cone.translate(0, -1.035, 0);
  parts.push(cone);
  const rim = new THREE.CylinderGeometry(0.115, 0.115, 0.089, 48);
  rim.translate(0, -1.0995, 0);
  parts.push(rim);
  const m = mesh(merge(parts), paint(0xb9c0c8));
  m.name = 'standard';
  return m;
}

// ───────────────────────── 갈고리 묶음 ─────────────────────────

/** 갈고리 묶음(원점 = 밑 가로대 가운데) — 갈고리·나무통·쇠 띠·앞면 핀 머리. 위치는 모델이 건다 */
export function hook492(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'hookGroup';
  const yz: V2[] = [
    [0.31, 0], [0.25, 0], [0.19, 0.05], [0.13, 0.1], [0.08, 0.1], [0.04, 0.1], [0.02, 0.0946], [0.0054, 0.08], [0, 0.06], [0, 0.03],
    [0, 0], [0, -0.03], [0, -0.06], [0.0054, -0.08], [0.02, -0.0946], [0.04, -0.1], [0.08, -0.1], [0.13, -0.1], [0.17, -0.115]
  ];
  const curve = new THREE.CatmullRomCurve3(yz.map(([y, z]) => new THREE.Vector3(0, y, z)), false, 'centripetal');
  const tube = new THREE.TubeGeometry(curve, 64, 0.028, 12, false);
  const endBall = new THREE.SphereGeometry(0.028, 16, 12);
  endBall.translate(0, 0.17, -0.115);
  const hook = mesh(merge([tube, endBall]), paint(0x262b33));
  hook.name = 'hook';
  g.add(hook);
  const block = mesh(zPlate(roundedRect(-0.14, 0.28, 0.14, 0.52, 0.09), -0.1, 0.1), wood(0xd9a760));
  block.name = 'block';
  g.add(block);
  const straps = mesh(boxGeo(-0.02, 0.02, 0.275, 0.525, -0.106, 0.106), darkSteel());
  straps.name = 'blockStraps';
  g.add(straps);
  const pin = mesh(cylZ(0, 0.4, 0.03, 0.1, 0.115), brass());
  pin.name = 'blockPin';
  g.add(pin);
  return g;
}

// ───────────────────────── 배 ─────────────────────────

/** 배 묶음 부품: 배 밑판 'boatKeel' · 옆판 'boat' · 널 줄 'boatLines' · 기둥 받침 'seat' 과 나사 막대·너트 */
export function boat492(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'boatParts';
  const keel = mesh(merge([boxGeo(-0.8, 1.85, -1.76, -1.68, -0.06, 0.14), boxGeo(-0.95, 2.0, -1.68, -1.62, -0.22, 0.3)]), wood(0x8a5a2e));
  keel.name = 'boatKeel';
  g.add(keel);
  const back = zPlate(shapeFrom([[-1.05, -1.1], [2.0, -1.18], [2.0, -1.63], [-0.95, -1.63]]), -0.225, -0.185);
  const endPlate = zPlate(shapeFrom([[-1.05, -1.1], [-0.99, -1.1], [-0.89, -1.62], [-0.95, -1.62]]), -0.185, 0.3);
  const sides = mesh(merge([back, endPlate]), wood(0xc08a4e));
  sides.name = 'boat';
  g.add(sides);
  const lines = mesh(merge([boxGeo(-0.94, 1.98, -1.324, -1.316, -0.186, -0.182), boxGeo(-0.94, 1.98, -1.484, -1.476, -0.186, -0.182)]), paint(0x6e4522));
  lines.name = 'boatLines';
  g.add(lines);
  const seat = mesh(merge([boxGeo(-0.14, 0.14, -1.625, -1.144, -0.18, -0.11), boxGeo(-0.14, 0.14, -1.21, -1.144, -0.11, 0.12)]), wood(0x6e4a2a));
  seat.name = 'seat';
  g.add(seat);
  // 나사 막대 + 나사산 고리 여덟
  const rod = new THREE.CylinderGeometry(0.033, 0.033, 0.46, 24);
  rod.translate(0, -1.35, 0);
  const rodParts: THREE.BufferGeometry[] = [rod];
  for (let k = 0; k < 8; k++) {
    const tr = new THREE.TorusGeometry(0.033, 0.007, 8, 28);
    tr.rotateX(Math.PI / 2);
    tr.translate(0, -1.56 + 0.022 * k, 0);
    rodParts.push(tr);
  }
  const threadRod = mesh(merge(rodParts), darkSteel());
  threadRod.name = 'threadRod';
  g.add(threadRod);
  const nutGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.054, 6);
  nutGeo.translate(0, -1.235, 0);
  const nut = mesh(nutGeo, brass());
  nut.name = 'rodNut';
  g.add(nut);
  return g;
}

// ───────────────────────── 작은 도르래 ─────────────────────────

/** 작은 도르래 그룹 name 'sheave'(위치는 모델이 건다) — 홈 도르래 + 앞면 빨강 표시 */
export function sheave492(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'sheave';
  const prof: V2[] = [
    [0.016, -0.026], [0.096, -0.026], [0.096, -0.02], [0.068, -0.013], [0.068, 0.013], [0.096, 0.02], [0.096, 0.026], [0.016, 0.026], [0.016, -0.026]
  ];
  const lg = lathe(prof, 48);
  lg.rotateX(Math.PI / 2);
  g.add(mesh(lg, brass()));
  const mark = mesh(new THREE.BoxGeometry(0.035, 0.012, 0.005), paint(0xd8261c));
  mark.position.set(0.05, 0, 0.0275);
  mark.name = 'sheaveMark';
  g.add(mark);
  setMM(g, { kind: 'wheel', axis: 'z', r: 0.096, width: 0.052, span: [-0.026, 0.026], rim: 'groove', bottom: 0.068, outer: 0.096 });
  return g;
}

/** 도르래 받침대와 핀(보트 로컬) */
export function sheavePost492(): THREE.Group {
  const g = new THREE.Group();
  const post = mesh(boxGeo(1.57, 1.67, -1.625, -0.74, -0.16, -0.06), wood(0x6e4a2a));
  post.name = 'pulleyPost';
  const pin = mesh(cylZ(1.62, -0.8, 0.016, -0.1, 0.05, 20), steel());
  pin.name = 'sheavePin';
  g.add(post, pin);
  return g;
}

/** 위 핀·받침점 핀·멈춤 핀(보트 로컬) — 머리는 옆판 앞면에 0.005 묻힘 */
export function pins492(): THREE.Group {
  const g = new THREE.Group();
  const topPin = mesh(merge([cylZ(0, 0, 0.022, -0.1, 0.1, 24), cylZ(0, 0, 0.036, 0.08, 0.104, 28)]), brass());
  topPin.name = 'topPin';
  const fp = mesh(merge([cylZ(K492.F0[0], K492.F0[1], 0.024, -0.1, 0.1, 24), cylZ(K492.F0[0], K492.F0[1], 0.04, 0.08, 0.106, 28)]), brass());
  fp.name = 'fulcrumPin';
  const sp = mesh(cylZ(0.0908, -0.0065, 0.012, -0.088, 0.09, 16), brass());
  sp.name = 'stopPin';
  g.add(topPin, fp, sp);
  return g;
}

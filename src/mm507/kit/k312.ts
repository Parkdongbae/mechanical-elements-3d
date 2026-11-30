// 312번 블록섬 중력 탈진기 — 큰 바퀴(이 12)·작은 바퀴(이 12)가 한 축, 매달린 두 팔레트(멈치 A·B, 포크 핀 E·F), 진자.
// 진자 각만 시간표, 팔레트·바퀴 각은 접촉(포크 핀–막대, 멈치 면, 바퀴 풀림 툭). 설계표 docs/mm507-sheets/312.md
import * as THREE from 'three';
import { brass, bronze, castIron, darkSteel, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, mesh, rodProfile, shapeFrom, tubeProfile } from '../../models/parts/geom';
import type { V2 } from './belt';

export const D2R = Math.PI / 180;

export const K312 = {
  W: [0, 0.95] as V2,
  PL: [-0.05, 3.05] as V2,
  PR: [0.05, 3.05] as V2,
  S: [0, 3.1] as V2,
  Z: 12,
  RT: 0.75,
  RR: 0.62,
  RS: 0.208,
  RTIP: 0.012,
  SIG0: 5,
  RHO_A: 1.826211,
  RHO_B: 2.021701,
  AMP: 2.5,
  U_LIFT: 0.5,
  U_REL_R: 1.068381,
  U_REL_L: 1.13991,
  TR_R: 0.179757,
  TR_L: 0.191785,
  PIN_F: [0.04932, 1.32] as V2,
  PIN_E: [-0.05309, 0.6] as V2,
  /** 표 기대값 [t, θ, u_R, u_L, φ, 막는 곳] */
  EXPECT: [
    [0, 0, 0.5, 0, -15, 'B'],
    [0.1, 0.7725, 0.5, 0, -15, 'B'],
    [0.2, 1.4695, 1.2038, 0.5, -30, 'A'],
    [0.3, 2.0225, 1.7733, 0.5, -30, 'A'],
    [0.5, 2.5, 2.2651, 0.5, -30, 'A'],
    [0.9, 0.7725, 0.4863, 0.5, -30, 'A'],
    [1.0, 0, 0, 0.5, -30, 'A'],
    [1.2, -1.4695, 0.5, 1.1937, -45, 'B'],
    [1.5, -2.5, 0.5, 2.246, -45, 'B'],
    [2.0, 0, 0.5, 0, -45, 'B'],
    [30, 0, 0.5, 0, -465, 'B']
  ] as [number, number, number, number, number, string][]
} as const;
const K = K312;

// ───────────────────────── 도우미 ─────────────────────────

const rotPt = (p: V2, deg: number, c: V2): V2 => {
  const t = deg * D2R;
  const x = p[0] - c[0];
  const y = p[1] - c[1];
  return [c[0] + x * Math.cos(t) - y * Math.sin(t), c[1] + x * Math.sin(t) + y * Math.cos(t)];
};
const pol = (r: number, deg: number): V2 => [r * Math.cos(deg * D2R), r * Math.sin(deg * D2R)];

/** 모양 shape 를 z0~z1 로 압출 */
function slab(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const geo = extrude(shape, z1 - z0, 0, 8);
  geo.translate(0, 0, (z0 + z1) / 2);
  return geo;
}

/** 상자 x0~x1, y0~y1, z0~z1 */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const geo = extrude(shapeFrom([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), z1 - z0, 0.004, 4);
  geo.translate(0, 0, (z0 + z1) / 2);
  return geo;
}

/** 축이 z 인 원기둥(중심 x,y, z0~z1) */
function cylZ(x: number, y: number, r: number, z0: number, z1: number, c = 0.002): THREE.BufferGeometry {
  const geo = lathe(rodProfile(r, z0, z1, c, c), 32);
  geo.rotateX(Math.PI / 2);
  geo.translate(x, y, 0);
  return geo;
}

/** 축이 z 인 관 */
function tubeZ(rIn: number, rOut: number, z0: number, z1: number, c = 0.002): THREE.BufferGeometry {
  const geo = lathe(tubeProfile(rIn, rOut, z0, z1, c), 48);
  geo.rotateX(Math.PI / 2);
  return geo;
}

// ───────────────────────── 큰 바퀴 ─────────────────────────

/** 큰 바퀴 윤곽(W 기준, φ = 0) — 이 12, 앞면(시계 쪽)이 끝에서 3° 물러난 갈고리 */
export function bigOutline312(): V2[] {
  const pts: V2[] = [];
  for (let k = 0; k < K.Z; k++) {
    const a = 30 * k;
    pts.push(pol(K.RT, a), pol(K.RR, a + 22), pol(K.RR, a + 24.75), pol(K.RR, a + 27.5), pol(K.RR, a + 30.25), pol(K.RR, a + 33));
  }
  return pts;
}

/** 큰 바퀴 안쪽 창 6 — 살 폭 0.05(0°·60°…), 허브 원판 0.10, 고리 안 0.54 */
function windows312(): V2[][] {
  const h = 0.025;
  const rIn = 0.1;
  const rOut = 0.54;
  const out: V2[][] = [];
  for (let i = 0; i < 6; i++) {
    const a0 = 60 * i;
    const a1 = a0 + 60;
    const bi = Math.asin(h / rIn) / D2R;
    const bo = Math.asin(h / rOut) / D2R;
    const pts: V2[] = [];
    const n = 16;
    for (let s = 0; s <= n; s++) pts.push(pol(rOut, a0 + bo + ((a1 - bo) - (a0 + bo)) * (s / n)));
    for (let s = 0; s <= n; s++) pts.push(pol(rIn, a1 - bi + ((a0 + bi) - (a1 - bi)) * (s / n)));
    out.push(pts);
  }
  return out;
}

// ───────────────────────── 작은 바퀴 ─────────────────────────

/** 이 하나(축 방향 0°) — 두 원(중심 0.13 반지름 0.035, 중심 RS 반지름 RTIP)의 볼록 껍질 */
function toothHull(): V2[] {
  const pts: V2[] = [];
  for (let i = 0; i < 64; i++) {
    const t = (i / 64) * Math.PI * 2;
    pts.push([0.13 + 0.035 * Math.cos(t), 0.035 * Math.sin(t)]);
    pts.push([K.RS + K.RTIP * Math.cos(t), K.RTIP * Math.sin(t)]);
  }
  // 볼록 껍질(단조 사슬)
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o: V2, a: V2, b: V2): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: V2[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cr(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: V2[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i]!;
    while (upper.length >= 2 && cr(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

/** 원점에서 각 ψ(도) 방향 반직선이 볼록 다각형을 벗어나는 거리(없으면 0) */
function rayExit(poly: V2[], psi: number): number {
  const dx = Math.cos(psi * D2R);
  const dy = Math.sin(psi * D2R);
  let best = 0;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i]!;
    const [bx, by] = poly[(i + 1) % poly.length]!;
    const ex = bx - ax;
    const ey = by - ay;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-14) continue;
    const t = (ax * ey - ay * ex) / den;
    const s = (ax * dy - ay * dx) / den;
    if (t > 0 && s >= -1e-12 && s <= 1 + 1e-12 && t > best) best = t;
  }
  return best;
}

/** 작은 바퀴 윤곽(W 기준, φ = 0) — 원판 0.15 + 이 12(이 j 의 방향 a_j = 5° + 30°·j) */
export function smallOutline312(): V2[] {
  const hull = toothHull();
  const pts: V2[] = [];
  const step = 0.2;
  const N = Math.round(360 / step);
  for (let i = 0; i < N; i++) {
    const psi = i * step;
    let r = 0.15;
    for (let j = 0; j < K.Z; j++) {
      let d = psi - (K.SIG0 + 30 * j);
      d = ((((d + 180) % 360) + 360) % 360) - 180;
      if (Math.abs(d) > 40) continue;
      r = Math.max(r, rayExit(hull, d));
    }
    pts.push(pol(r, psi));
  }
  return pts;
}

/** 바퀴 묶음. 원점 = W, 회전축 = 로컬 Z. 몸통 name `bigWheel`·`smallWheel`·`barrel`. userData.matSmall */
export function wheels312(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'wheelGroup';

  // 큰 바퀴(z −0.10~−0.06)
  const bigOut = bigOutline312();
  const bigShape = shapeFrom(bigOut);
  for (const w of windows312()) bigShape.holes.push(new THREE.Path(w.map(([x, y]) => new THREE.Vector2(x, y))));
  bigShape.holes.push(circlePath(0, 0, 0.042));
  const big = mesh(slab(bigShape, -0.1, -0.06), brass());
  big.name = 'bigWheel';
  big.userData.outline = bigOut;
  g.add(big);

  // 작은 바퀴(z −0.04~0.00)
  const smOut = smallOutline312();
  const smShape = shapeFrom(smOut);
  smShape.holes.push(circlePath(0, 0, 0.042));
  const matSmall = bronze();
  const small = mesh(slab(smShape, -0.04, 0), matSmall);
  small.name = 'smallWheel';
  small.userData.outline = smOut;
  g.add(small);

  // 빨간 표시(큰 바퀴 앞면 z −0.06 위, 반지름 0.58 · 90°)
  const red = mesh(new THREE.BoxGeometry(0.08, 0.025, 0.004), paint(0xd03020));
  red.position.set(0, 0.58, -0.058);
  g.add(red);

  // 구동 통(z −0.16~−0.12) + 노란 막대(창 안 30° 방향)
  const barrel = mesh(tubeZ(0.042, 0.3, -0.16, -0.12), steel());
  barrel.name = 'barrel';
  g.add(barrel);
  const yel = mesh(new THREE.BoxGeometry(0.17, 0.03, 0.004), paint(0xf2b619));
  const ca = pol(0.205, 30);
  yel.position.set(ca[0], ca[1], -0.118);
  yel.rotation.z = 30 * D2R;
  g.add(yel);

  g.userData.matSmall = matSmall;
  return g;
}

// ───────────────────────── 팔레트 ─────────────────────────

const PLATE_R: V2[] = [
  [0.1158, 1.167], [0.1385, 1.3], [0.0493, 1.3], [0.0493, 1.34], [0.1596, 1.34], [0.1596, 1.32], [0.1622, 1.3398],
  [0.8901, 1.2454], [0.0275, 3.0392], [0.0725, 3.0608], [0.9525, 1.2308], [0.93, 1.22], [0.9417, 1.1979], [0.7437, 1.093],
  [0.7202, 1.1372], [0.8565, 1.2094], [0.1736, 1.298], [0.148, 1.1474], [0.1588, 1.1302], [0.1291, 1.1116], [0.1005, 1.1575]
];

const STOP_B: V2[] = [
  [0.6888, 1.1319], [0.6999, 1.1356], [0.7109, 1.1394], [0.722, 1.1433], [0.733, 1.1472], [0.744, 1.1512], [0.755, 1.1552],
  [0.775, 1.0986], [0.764, 1.0946], [0.753, 1.0906], [0.7419, 1.0867], [0.7309, 1.0828], [0.7198, 1.079], [0.7087, 1.0753]
];

const PLATE_L: V2[] = [
  [-0.4178, 0.5401], [-0.42, 0.56], [-0.4373, 0.5499], [-0.9373, 1.4099], [-0.92, 1.42], [-0.9421, 1.4318], [-0.0721, 3.0618],
  [-0.0279, 3.0382], [-0.8827, 1.4368], [-0.6331, 1.3775], [-0.6447, 1.3289], [-0.8758, 1.3838], [-0.4092, 0.5813],
  [-0.2376, 0.6], [-0.259, 0.6], [-0.259, 0.6881], [-0.2415, 0.6881], [-0.2572, 0.6959], [-0.1988, 0.8126], [-0.1978, 0.8359],
  [-0.1628, 0.8343], [-0.1653, 0.7803], [-0.1756, 0.7808], [-0.224, 0.684], [-0.224, 0.6015], [-0.0553, 0.6199], [-0.0509, 0.5801]
];

const STOP_A: V2[] = [
  [-0.6151, 1.3134], [-0.6264, 1.3171], [-0.6377, 1.3209], [-0.6489, 1.3248], [-0.6601, 1.3287], [-0.6712, 1.3327],
  [-0.6823, 1.3367], [-0.6626, 1.3934], [-0.6515, 1.3894], [-0.6404, 1.3854], [-0.6292, 1.3815], [-0.618, 1.3776],
  [-0.6067, 1.3738], [-0.5954, 1.3701]
];

/** 멈춤 핀 둘 중심(u = 0 에서 바깥 띠 안쪽 변에 닿음) */
export const BANK_PINS: V2[] = [[-0.464, 2.1788], [0.4182, 2.1805]];

/** 팔레트 한 쪽. 그룹 원점 = 팔레트 축, u = 0 자세. userData.matStop·matPin */
function palletGroup(side: 'R' | 'L'): THREE.Group {
  const C = side === 'R' ? K.PR : K.PL;
  const plate = side === 'R' ? PLATE_R : PLATE_L;
  const stopPts = side === 'R' ? STOP_B : STOP_A;
  const pinW = side === 'R' ? K.PIN_F : K.PIN_E;
  const loc = (p: V2): V2 => [p[0] - C[0], p[1] - C[1]];
  const g = new THREE.Group();
  g.name = side === 'R' ? 'palletGroupR' : 'palletGroupL';

  // 판(z −0.04~0.00)
  const outline = plate.map(loc);
  const pallet = mesh(slab(shapeFrom(outline), -0.04, 0), steel());
  pallet.name = side === 'R' ? 'palletRight' : 'palletLeft';
  pallet.userData.outline = outline;
  g.add(pallet);

  // 허브(구멍 0.022 ↔ 축 0.02), 앞면은 판보다 0.004 앞
  const hub = mesh(tubeZ(0.022, 0.045, -0.04, 0.004), steel());
  hub.name = side === 'R' ? 'hubRight' : 'hubLeft';
  g.add(hub);

  // 멈치(z −0.10~−0.002)
  const stopOut = stopPts.map(loc);
  const matStop = steel();
  const stop = mesh(slab(shapeFrom(stopOut), -0.1, -0.002), matStop);
  stop.name = side === 'R' ? 'stopB' : 'stopA';
  g.add(stop);

  // 포크 핀(z −0.002~0.098)
  const pl = loc(pinW);
  const matPin = steel();
  const pin = mesh(cylZ(pl[0], pl[1], 0.02, -0.002, 0.098), matPin);
  pin.name = side === 'R' ? 'forkPinF' : 'forkPinE';
  g.add(pin);

  g.userData.matStop = matStop;
  g.userData.matPin = matPin;
  return g;
}

export function palletR312(): THREE.Group {
  return palletGroup('R');
}
export function palletL312(): THREE.Group {
  return palletGroup('L');
}

// ───────────────────────── 진자 ─────────────────────────

/** 진자 묶음. 원점 = S, 회전축 = 로컬 Z. 몸통 name `pendulumRod`·`pendulumBob` */
export function pendulum312(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pendulumGroup';
  const spring = mesh(box(-0.02, 0.02, -0.05, 0, 0.07, 0.09), steel());
  spring.name = 'pendulumSpring';
  g.add(spring);
  const rodGeo = lathe(rodProfile(0.02, 0, 2.67, 0, 0), 24);
  rodGeo.rotateX(Math.PI); // y 0~2.75 → 0~−2.75
  rodGeo.translate(0, -0.05, 0.08);
  const rod = mesh(rodGeo, steel());
  rod.name = 'pendulumRod';
  g.add(rod);
  const bob = mesh(cylZ(0, -2.78, 0.1, 0.05, 0.11, 0.004), brass());
  bob.name = 'pendulumBob';
  g.add(bob);
  return g;
}

// ───────────────────────── 받침(세계 좌표) ─────────────────────────

/** 위 받침 블록 + 멈춤 핀 둘 */
export function fixed312(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'fixedGroup';
  const blk = mesh(box(-0.35, 0.35, 3.1, 3.25, -0.3, 0.12), castIron());
  blk.name = 'topBlock';
  g.add(blk);
  const pins = new THREE.Group();
  pins.name = 'bankPins';
  for (const p of BANK_PINS) pins.add(mesh(cylZ(p[0], p[1], 0.02, -0.3, -0.002), darkSteel()));
  g.add(pins);
  return g;
}

// ───────────────────────── 상태(접촉 계산) ─────────────────────────

/** 진자 각 θ(도)에서 포크 핀이 막대 옆면에 닿게 하려면 팔레트를 들어야 하는 각 u(도). side 'R' 오른쪽(반시계), 'L' 왼쪽(시계) */
export function upend312(side: 'R' | 'L', theta: number): number {
  const C = side === 'R' ? K.PR : K.PL;
  const P0 = side === 'R' ? K.PIN_F : K.PIN_E;
  const s = side === 'R' ? 1 : -1;
  const c = Math.cos(theta * D2R);
  const sn = Math.sin(theta * D2R);
  const ok = (u: number): boolean => {
    const q = rotPt(P0, side === 'R' ? u : -u, C);
    const d = (q[0] - K.S[0]) * c + (q[1] - K.S[1]) * sn;
    return s * d - 0.04 >= -1e-15;
  };
  if (ok(0)) return 0;
  let lo = 0;
  let hi = 15;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (ok(m)) hi = m;
    else lo = m;
  }
  return hi;
}

export interface State312 {
  theta: number;
  uR: number;
  uL: number;
  phi: number;
  hold: 'A' | 'B';
  pushR: boolean;
  pushL: boolean;
  justDropped: boolean;
}

export function state312(t: number): State312 {
  const n = Math.floor(t / 2 + 1e-12);
  const tau = t - 2 * n;
  const theta = K.AMP * Math.sin(Math.PI * tau);
  const r0 = upend312('R', theta);
  const l0 = upend312('L', theta);
  let uR: number;
  let uL: number;
  let phi: number;
  let hold: 'A' | 'B';
  if (tau < 1) {
    if (tau < K.TR_R) {
      uR = Math.max(K.U_LIFT, r0);
      uL = l0;
      phi = -15;
      hold = 'B';
    } else {
      uR = r0;
      uL = Math.max(K.U_LIFT, l0);
      phi = -30;
      hold = 'A';
    }
  } else if (tau - 1 < K.TR_L) {
    uL = Math.max(K.U_LIFT, l0);
    uR = r0;
    phi = -30;
    hold = 'A';
  } else {
    uL = l0;
    uR = Math.max(K.U_LIFT, r0);
    phi = -45;
    hold = 'B';
  }
  const dropA = tau >= K.TR_R && tau < K.TR_R + 0.1;
  const dropB = tau >= 1 + K.TR_L && tau < 1 + K.TR_L + 0.1;
  return {
    theta,
    uR,
    uL,
    phi: phi - 30 * n,
    hold,
    pushR: r0 > 1e-6 && uR >= r0 - 1e-9,
    pushL: l0 > 1e-6 && uL >= l0 - 1e-9,
    justDropped: dropA || dropB
  };
}

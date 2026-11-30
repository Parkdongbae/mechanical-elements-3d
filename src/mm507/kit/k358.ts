// 358번 원뿔(퓨지) 풀리로 수레 이송 속도 바꾸기 전용 키트 — 시간표·띠 길이 보존 풀이·원뿔 부품
// 설계표 docs/mm507-sheets/358.md 의 수치·식 그대로(원뿔 둑은 원뿔 끝 z 0.50 에서 끊음).
import * as THREE from 'three';
import { brass, paint, steel } from '../../models/materials';
import { lathe, merge, mesh, type V2 } from '../../models/parts/geom';

export const K358 = {
  C: [-1.45, 2.4] as V2,
  YH: 2.58,
  ZH: 0.275,
  R0: 0.27,
  R1: 0.035,
  Z0: 0.05,
  PITCH: 0.28125,
  PHI_G: 10.053096,
  GAMMA_A: 1.840538,
  XH0: 1.35,
  YW0: 0.5,
  PULLEY: [1.9, 2.5] as V2,
  PULLEY_R: 0.08,
  PERIOD: 12
} as const;
const K = K358;
const TAU = Math.PI * 2;
const A_RAMP = 0.1;
const TH_MAX = 3 * Math.PI;

/** 띠 중심 반지름·깊이(원뿔 좌표 φ) */
export const r358 = (ph: number): number => K.R0 - ((K.R0 - K.R1) * ph) / K.PHI_G;
export const z358 = (ph: number): number => K.Z0 + (K.PITCH * ph) / TAU;
/** 원뿔 비탈 기울기(반지름이 깊이 1 에 줄어드는 양) */
const SLOPE = (K.R0 - K.R1) / ((K.PITCH * K.PHI_G) / TAU);
/** 몸 반지름이 바닥(0.037)에 닿는 깊이 — 그 뒤는 같은 굵기 */
const zFloor = K.Z0 + (K.R0 - 0.0155 - 0.037) / SLOPE;
/** 원뿔 몸 반지름(깊이 z) — 띠 중심선보다 0.0155 안쪽(색 띠 겉 +0.002 에 띠가 닿음). 작은 끝은 축(0.035)보다 가늘어지지 않게 0.04 아래로 안 내림 */
const bodyR = (z: number): number => Math.max(K.R0 - SLOPE * (z - K.Z0) - 0.0155, 0.037);

// ── 감긴 길이 W(φ): 나선 호장 표(0.005 간격, 사다리꼴 누적) ──
const DZ = K.PITCH / TAU;
const DR = (K.R0 - K.R1) / K.PHI_G;
const STEP = 0.005;
const NTAB = Math.ceil(10.4 / STEP);
const WTAB: number[] = (() => {
  const f = (p: number): number => Math.sqrt(r358(p) ** 2 + DZ * DZ + DR * DR);
  const t = [0];
  for (let i = 1; i <= NTAB; i++) t.push(t[i - 1]! + ((f((i - 1) * STEP) + f(i * STEP)) / 2) * STEP);
  return t;
})();
function wLen(ph: number): number {
  const x = Math.min(Math.max(ph, 0) / STEP, NTAB - 1e-9);
  const i = Math.floor(x);
  return WTAB[i]! + (WTAB[i + 1]! - WTAB[i]!) * (x - i);
}

/** 수레 고리 x_H, 띠 반지름 rl, 나선 φ → 접점 각·띠가 떠난 길이 */
function geom(xH: number, ph: number): { at: number; F: number } {
  const rl = r358(ph);
  const dx = xH - K.C[0];
  const dy = K.YH - K.C[1];
  const d = Math.hypot(dx, dy);
  const at = Math.atan2(dy, dx) + Math.acos(rl / d);
  const T2 = d * d - rl * rl;
  const dz = z358(ph) - K.ZH;
  return { at, F: Math.sqrt(T2 + dz * dz) };
}

function phiOf(xH: number, th: number): number {
  let ph = th + K.GAMMA_A - Math.PI / 2;
  for (let i = 0; i < 50; i++) ph = th + K.GAMMA_A - geom(xH, ph).at;
  return ph;
}

/** 띠 전체 길이 — 처음 자세(θ 0, 수레 x_H 1.35)에서 감긴 길이 + 떠난 길이(늘 같음) */
export const L_BAND358 = ((): number => {
  const ph = phiOf(K.XH0, 0);
  return wLen(ph) + geom(K.XH0, ph).F;
})();

/** 길이 보존 풀이 — 크랭크 각 θ 에서 수레 x_H, 띠가 원뿔을 떠나는 φ_L */
export function solveCarriage358(theta: number): { xH: number; phiL: number; alphaT: number; F: number } {
  let lo = -1.0;
  let hi = 1.6;
  for (let i = 0; i < 70; i++) {
    const m = (lo + hi) / 2;
    const ph = phiOf(m, theta);
    if (wLen(ph) + geom(m, ph).F - L_BAND358 > 0) hi = m;
    else lo = m;
  }
  const xH = (lo + hi) / 2;
  const phiL = phiOf(xH, theta);
  const g = geom(xH, phiL);
  return { xH, phiL, alphaT: g.at, F: g.F };
}

// ── 구동 시간표 ──
function ramp(u: number): number {
  if (u < A_RAMP) return (u - (A_RAMP / Math.PI) * Math.sin((Math.PI * u) / A_RAMP)) / 2;
  if (u <= 1 - A_RAMP) return A_RAMP / 2 + (u - A_RAMP);
  return 1 - A_RAMP - ramp(1 - u);
}
export function theta358(t: number): number {
  const tc = ((t % K.PERIOD) + K.PERIOD) % K.PERIOD;
  if (tc <= 6) return (TH_MAX * ramp(tc / 6)) / (1 - A_RAMP);
  return TH_MAX * (1 - ramp((tc - 6) / 6) / (1 - A_RAMP));
}

export interface State358 {
  theta: number;
  omega: number;
  xH: number;
  phiL: number;
  r: number;
  yW: number;
  v: number;
  winding: boolean;
}

export function state358(t: number): State358 {
  const th = theta358(t);
  const s = solveCarriage358(th);
  const e = 0.01;
  const omega = (theta358(t + e / 2) - theta358(t - e / 2)) / e;
  const v = Math.abs(solveCarriage358(theta358(t + e)).xH - solveCarriage358(theta358(t - e)).xH) / (2 * e);
  const tc = ((t % K.PERIOD) + K.PERIOD) % K.PERIOD;
  return {
    theta: th,
    omega,
    xH: s.xH,
    phiL: s.phiL,
    r: r358(s.phiL),
    yW: K.YW0 + (K.XH0 - s.xH),
    v,
    winding: tc < 6
  };
}

/** 띠 점(월드): 고정 핀 → 나선 φ 0~φ_L(72 칸) → 수레 고리 H */
export function bandPoints358(theta: number, phiL: number, xH: number): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const n = 72;
  for (let i = 0; i <= n; i++) {
    const ph = (phiL * i) / n;
    const a = theta + K.GAMMA_A - ph;
    const r = r358(ph);
    pts.push(new THREE.Vector3(K.C[0] + r * Math.cos(a), K.C[1] + r * Math.sin(a), z358(ph)));
  }
  pts.push(new THREE.Vector3(xH, K.YH, K.ZH));
  return pts;
}

/** 원뿔(퓨지) — 몸·나선 둑·끝 테를 한 메시(brass)로, 띠 고정 핀(steel)은 자식. 원점 = 원뿔 축, θ=0 자세 */
export function fuseeCone358(): THREE.Mesh {
  const geos: THREE.BufferGeometry[] = [];
  // 몸: 큰 끝 테 안(0.032)에서 작은 끝 테 안(0.520)까지, 비탈은 R_b(z) 그대로
  const bodyGeo = lathe(
    [
      [0, 0.032],
      [bodyR(0.032), 0.032],
      [bodyR(zFloor), zFloor],
      [bodyR(0.52), 0.52],
      [0, 0.52]
    ],
    64
  );
  bodyGeo.rotateX(Math.PI / 2);
  geos.push(bodyGeo);
  // 끝 테 둘
  const big = lathe(
    [
      [0, 0.01],
      [0.3, 0.01],
      [0.3, 0.036],
      [0, 0.036]
    ],
    64
  );
  big.rotateX(Math.PI / 2);
  geos.push(big);
  const small = lathe(
    [
      [0, 0.514],
      [0.107, 0.514],
      [0.107, 0.53],
      [0, 0.53]
    ],
    48
  );
  small.rotateX(Math.PI / 2);
  geos.push(small);
  // 나선 둑 — 띠 사이 가운데(깊이 +0.140625), 몸 각 γ_a − φ, 작은 끝 테 앞(z ≤ 0.50)에서 끊음
  const half = K.PITCH / 2;
  const pts: THREE.Vector3[] = [];
  const NR = 420;
  let phEnd = K.PHI_G;
  while (z358(phEnd) + half > 0.5) phEnd -= 0.01;
  for (let i = 0; i <= NR; i++) {
    const ph = (phEnd * i) / NR;
    const zr = z358(ph) + half;
    const a = K.GAMMA_A - ph;
    const rc = bodyR(zr) + 0.004;
    pts.push(new THREE.Vector3(rc * Math.cos(a), rc * Math.sin(a), zr));
  }
  geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), NR, 0.008, 8, false));
  const cone = mesh(merge(geos), brass());
  cone.name = 'fuseeCone';
  // 띠 고정 핀: 몸 각 γ_a, 반지름 r(0), 깊이 0.036 ~ 0.05(몸 속 0.002 박음)
  const pinGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.016, 20);
  pinGeo.rotateX(Math.PI / 2);
  const pin = mesh(pinGeo, steel());
  pin.position.set(K.R0 * Math.cos(K.GAMMA_A), K.R0 * Math.sin(K.GAMMA_A), 0.043);
  pin.name = 'bandPin';
  cone.add(pin);
  cone.userData.outline = { r: 'R0 - (R0-R1)*phi/PHI_G', z: 'Z0 + PITCH*phi/2pi' };
  return cone;
}

// ── 원뿔 세 구역(큰 지름 빠름 · 중간 · 작은 지름 느림) ──
export const ZONES358 = [
  { name: 'zoneFast', color: 0xd8322a, z0: 0.04, z1: 0.186 },
  { name: 'zoneMid', color: 0xf2c230, z0: 0.194, z1: 0.346 },
  { name: 'zoneSlow', color: 0x2f6fd6, z0: 0.354, z1: 0.46 }
] as const;
/** 구역 경계 깊이(색 띠 사이 틈 가운데) */
const ZBOUND = [0.19, 0.35];
/** 띠가 원뿔을 떠나는 자리 φ_L → 구역 번호(0 큰 지름, 1 중간, 2 작은 지름) */
export function zone358(phiL: number): 0 | 1 | 2 {
  const z = z358(phiL);
  return z < ZBOUND[0]! ? 0 : z < ZBOUND[1]! ? 1 : 2;
}
export const ZONE_LABEL358 = ['큰 지름 — 빠름', '중간 지름', '작은 지름 — 느림'] as const;

/** 원뿔 겉에 얹는 얇은 색 띠 셋(몸 겉 +0.002, 안쪽은 몸 속 0.002 에 묻음). 원뿔 메시의 자식 — 같이 돈다 */
export function zoneShells358(): THREE.Mesh[] {
  return ZONES358.map((zn) => {
    const g = lathe(
      [
        [bodyR(zn.z0) - 0.002, zn.z0],
        [bodyR(zn.z0) + 0.002, zn.z0],
        [bodyR(zn.z1) + 0.002, zn.z1],
        [bodyR(zn.z1) - 0.002, zn.z1]
      ],
      64
    );
    g.rotateX(Math.PI / 2);
    const m = mesh(g, paint(zn.color, { roughness: 0.5 }));
    m.name = zn.name;
    return m;
  });
}

/** 레일 눈금 표 — 감는 동안(0~6 초) 수레 고리 x_H: 구역 경계 x 넷(시작·두 경계·끝)과 0.5 간격 자리(미리 계산) */
export function railMarks358(): { edges: number[]; ticks: { x: number; major: boolean }[] } {
  const edges: number[] = [K.XH0, 0, 0, 0];
  let prevZ = z358(solveCarriage358(theta358(0)).phiL);
  let prevX: number = K.XH0;
  let k = 0;
  for (let i = 1; i <= 1200; i++) {
    const t = i * 0.005;
    const s = solveCarriage358(theta358(t));
    const z = z358(s.phiL);
    while (k < 2 && z >= ZBOUND[k]!) {
      const f = (ZBOUND[k]! - prevZ) / (z - prevZ);
      edges[k + 1] = prevX + (s.xH - prevX) * f;
      k++;
    }
    prevZ = z;
    prevX = s.xH;
  }
  edges[3] = prevX;
  const ticks: { x: number; major: boolean }[] = [];
  for (let j = 0; j <= 12; j++) ticks.push({ x: solveCarriage358(theta358(j * 0.5)).xH, major: j % 2 === 0 });
  return { edges, ticks };
}

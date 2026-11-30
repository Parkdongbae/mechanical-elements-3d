// 358번 원뿔(퓨지) 풀리로 수레 이송 속도 바꾸기 전용 키트 — 시간표·띠 길이 보존 풀이·원뿔 부품
// 설계표 docs/mm507-sheets/358.md 의 수치·식 그대로(원뿔 둑은 원뿔 끝 z 0.50 에서 끊음).
import * as THREE from 'three';
import { brass, steel } from '../../models/materials';
import { lathe, merge, mesh, type V2 } from '../../models/parts/geom';

export const K358 = {
  C: [-1.45, 2.4] as V2,
  YH: 2.58,
  ZH: 0.275,
  R0: 0.27,
  R1: 0.09,
  Z0: 0.05,
  PITCH: 0.28125,
  PHI_G: 10.053096,
  GAMMA_A: 1.840538,
  L_BAND: 2.882762,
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
/** 원뿔 몸 반지름(깊이 z) — 띠 중심선보다 0.013 안쪽 */
const bodyR = (z: number): number => K.R0 - 0.4 * (z - K.Z0) - 0.013;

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

/** 길이 보존 풀이 — 크랭크 각 θ 에서 수레 x_H, 띠가 원뿔을 떠나는 φ_L */
export function solveCarriage358(theta: number): { xH: number; phiL: number; alphaT: number; F: number } {
  let lo = -1.0;
  let hi = 1.6;
  for (let i = 0; i < 70; i++) {
    const m = (lo + hi) / 2;
    const ph = phiOf(m, theta);
    if (wLen(ph) + geom(m, ph).F - K.L_BAND > 0) hi = m;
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
  cone.userData.outline = { r: 'R0 - 0.18*phi/PHI_G', z: 'Z0 + PITCH*phi/2pi' };
  return cone;
}

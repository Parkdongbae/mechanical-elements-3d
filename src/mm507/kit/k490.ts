// 490 배의 조타 장치(평면) 전용 키트 — 상수 · 줄 가닥 길이(접선 + 감긴 호) · 키 각 이분법 · 밧줄 경로 · 시간 t 만의 상태
// 설계표 docs/mm507-sheets/490.md 의 식 그대로.
// 좌표는 '평면 묶음' 로컬: (x, 판화의 위쪽 y − 드럼 축 높이, 갑판 위 높이 z). 모델이 이 묶음을 x 축으로 −90° 돌려 갑판 위에 눕힌다.
import * as THREE from 'three';
import { ropeAround } from './rope';

export const K490 = {
  YC: 0, // 드럼 축의 평면 y (판화 y 기준점)
  AX_Z: 0.92, // 드럼 축의 갑판 위 높이
  RB: 0.175, // 감긴 밧줄 중심 반지름
  ROPE: 0.025, // 밧줄 반지름
  PLANE_Z: 1.095, // 밧줄 평면 높이 (= AX_Z + RB)
  TURNS: 4, // 감긴 바퀴 수
  PITCH: 0.08, // 한 바퀴에 옆으로 가는 간격
  XU0: -0.715, // ψ 0 에서 위 가닥이 드럼을 떠나는 x
  A: [-0.35, 1.1] as [number, number], // 위 도르래 중심
  B: [-0.35, -1.1] as [number, number], // 아래 도르래 중심
  RS: 0.1947, // 홈에 앉은 밧줄 중심 반지름
  H: [1.44, 0] as [number, number], // 키 축 자리
  KNOT: [-1.29, 0.08] as [number, number], // 매듭(키 묶음 좌표, 위쪽)
  PSI_MAX: (100 * Math.PI) / 180
} as const;

type P2 = [number, number];
const TAU = Math.PI * 2;

export interface Strand490 {
  len: number;
  inPt: P2;
  outPt: P2;
  deg: number;
}

function tang(a: P2, ra: number, b: P2, rb: number): P2 {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const D = Math.hypot(dx, dy);
  const tau = Math.atan2(dy, dx) - Math.asin((rb - ra) / D);
  return [Math.cos(tau), Math.sin(tau)];
}

/** 점 start → 원(center, r, 부호 s: 반시계 +1·시계 −1) → 점 end 의 길이·접점·감긴 각(도) */
export function strand490(start: P2, center: P2, r: number, s: number, end: P2): Strand490 {
  const t1 = tang(start, 0, center, s * r);
  const p1: P2 = [center[0] + r * s * t1[1], center[1] - r * s * t1[0]];
  const t2 = tang(center, s * r, end, 0);
  const p2: P2 = [center[0] + r * s * t2[1], center[1] - r * s * t2[0]];
  const a0 = Math.atan2(p1[1] - center[1], p1[0] - center[0]);
  const a1 = Math.atan2(p2[1] - center[1], p2[0] - center[0]);
  const d = ((((a1 - a0) * s) % TAU) + TAU) % TAU;
  const len = Math.hypot(p1[0] - start[0], p1[1] - start[1]) + r * d + Math.hypot(end[0] - p2[0], end[1] - p2[1]);
  return { len, inPt: p1, outPt: p2, deg: (d * 180) / Math.PI };
}

/** 키 각 φ(키 묶음 rotation.z) 일 때 매듭 위치. s = +1 위 매듭, −1 아래 매듭 */
export function knot490(phi: number, s: 1 | -1): P2 {
  const c = Math.cos(phi);
  const sn = Math.sin(phi);
  const kx = K490.KNOT[0];
  const ky = s * K490.KNOT[1];
  return [K490.H[0] + kx * c - ky * sn, K490.H[1] + kx * sn + ky * c];
}

/** 드럼에서 떠나는 자리 x (위, 아래) */
export function leave490(psi: number): { xu: number; xd: number } {
  const xu = K490.XU0 - (K490.PITCH * psi) / TAU;
  return { xu, xd: xu + K490.TURNS * K490.PITCH };
}

function strands(phi: number, psi: number): { u: Strand490; d: Strand490; xu: number; xd: number } {
  const { xu, xd } = leave490(psi);
  const u = strand490([xu, K490.YC], K490.A, K490.RS, -1, knot490(phi, 1));
  const d = strand490([xd, K490.YC], K490.B, K490.RS, 1, knot490(phi, -1));
  return { u, d, xu, xd };
}

let k0cache: number | null = null;
function k0(): number {
  if (k0cache === null) {
    const s = strands(0, 0);
    k0cache = (s.d.len - s.u.len) / 2;
  }
  return k0cache;
}

/** ψ 에서 키 손잡이 각 φ — 이분법 60 번(위가 감긴 만큼 = 아래가 풀린 만큼 RB·ψ) */
export function solvePhi490(psi: number): number {
  const base = k0();
  const g = (ph: number): number => {
    const s = strands(ph, psi);
    return (s.d.len - s.u.len) / 2 - base - K490.RB * psi;
  };
  let lo = -0.6;
  let hi = 0.6;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (g(m) > 0) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 밧줄 경로(세계 좌표): 위 매듭 → 위 도르래 → 드럼 앞 → 네 바퀴 나선 → 앞 → 아래 도르래 → 아래 매듭 */
export function ropePath490(psi: number, phi: number): THREE.Vector3[] {
  const { xu, xd } = leave490(psi);
  const { YC, RB, PITCH, AX_Z, PLANE_Z, RS, A, B, TURNS } = K490;
  const w = PLANE_Z;
  const ku = knot490(phi, 1);
  const kd = knot490(phi, -1);
  const up = ropeAround({ p: ku, w }, [{ c: A, r: RS, ccw: true, w }], { p: [xu, YC], w });
  const nq = TURNS * 36;
  const helix: THREE.Vector3[] = [];
  for (let i = 1; i <= nq; i++) {
    const q = (i * 10 * Math.PI) / 180;
    helix.push(v3(xu + (PITCH * q) / TAU, YC - RB * Math.sin(q), AX_Z + RB * Math.cos(q)));
  }
  const lo = ropeAround({ p: [xd, YC], w }, [{ c: B, r: RS, ccw: true, w }], { p: kd, w });
  return [...up, ...helix, ...lo.slice(1)];
}

export interface State490 {
  psi: number;
  psiDot: number;
  phi: number;
  xu: number;
  xd: number;
  marks: { u: P2; d: P2 };
}

/** 시간 t 만의 상태 — ψ = 100°·sin(2πt/10) */
export function state490(t: number): State490 {
  const w = TAU / 10;
  const psi = K490.PSI_MAX * Math.sin(w * t);
  const psiDot = K490.PSI_MAX * w * Math.cos(w * t);
  const phi = solvePhi490(psi);
  const s = strands(phi, psi);
  const place = (st: Strand490, x: number, l: number): P2 => {
    const dx = st.inPt[0] - x;
    const dy = st.inPt[1] - K490.YC;
    const L = Math.hypot(dx, dy);
    return [x + (dx / L) * l, K490.YC + (dy / L) * l];
  };
  const lu = 0.65 - K490.RB * psi;
  const ld = 0.65 + K490.RB * psi;
  return { psi, psiDot, phi, xu: s.xu, xd: s.xd, marks: { u: place(s.u, s.xu, lu), d: place(s.d, s.xd, ld) } };
}

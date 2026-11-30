// 412 캡스턴 밑의 유성 기어 전용 키트 — 상수 K412, 래칫 테(ratchetRing412), 멈춤쇠(pawl412), 세 잎 받침판 윤곽(carrierOutline412),
// 멈춤쇠 접촉 각(pawlAngle412, 이분법), 닫힌 식 자세(state412). 설계표 docs/mm507-sheets/412.md 의 치수·식 그대로.
import * as THREE from 'three';
import { paint } from '../../models/materials';
import { circlePath, extrude, mesh, shapeFrom, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

export const K412 = {
  C: [0, 1.7] as V2,
  M: 0.04,
  Z_SUN: 18,
  Z_PLANET: 18,
  Z_RING: 54,
  PLANET_R: 0.72,
  PLANET_A: [30 * DEG, 150 * DEG, 270 * DEG] as [number, number, number],
  PHASE_P: 10 * DEG,
  OMEGA: -60 * DEG,
  RATCHET: { n: 12, rTip: 1.31, rRoot: 1.25, rIn: 1.19, psi0: -14 * DEG },
  P1: [1.15, 3.1] as V2,
  NL1: [-1.15, -0.08] as V2,
  P2: [1.3, 0.28] as V2,
  NL2: [-1.15, 0.1] as V2,
  R_NOSE: 0.025
};

// ───────────── 래칫 테 ─────────────

/** 래칫 테 윤곽(로컬, 24 꼭짓점): 톱니 k 는 각 psi0 + k·(2π/n) 에서 곧은 면(rRoot → rTip), 거기서 반시계로 한 이 동안 rTip → rRoot 로 내려가는 비탈 */
export function ratchetOutline412(n: number, rTip: number, rRoot: number, psi0: number): V2[] {
  const out: V2[] = [];
  for (let k = 0; k < n; k++) {
    const a = psi0 + (k * TAU) / n;
    out.push([rRoot * Math.cos(a), rRoot * Math.sin(a)], [rTip * Math.cos(a), rTip * Math.sin(a)]);
  }
  return out;
}

/** 바깥 톱니 고리(z 가운데 ±width/2). userData.outline = 로컬 윤곽 */
export function ratchetRing412(n: number, rTip: number, rRoot: number, rIn: number, width: number): THREE.Mesh {
  const outline = ratchetOutline412(n, rTip, rRoot, K412.RATCHET.psi0);
  const shape = shapeFrom(outline);
  shape.holes.push(circlePath(0, 0, rIn));
  const m = mesh(extrude(shape, width, 0.002, 24), paint(0x3d4248, { roughness: 0.5, metalness: 0.7 }));
  m.userData.outline = outline;
  return m;
}

/** 링이 θr 만큼 돌았을 때 세계 윤곽(중심 C) */
function outlineWorld(thetaR: number): V2[] {
  const { n, rTip, rRoot, psi0 } = K412.RATCHET;
  return ratchetOutline412(n, rTip, rRoot, psi0 + thetaR).map(([x, y]) => [x + K412.C[0], y + K412.C[1]] as V2);
}

// ───────────── 멈춤쇠 ─────────────

/** 멈춤쇠 판(빨강). 돌쩌귀 원점, 막대는 로컬 −x 쪽, 코 원 중심 = nose. z 가운데 ±0.05. userData.nose = nose */
export function pawl412(nose: V2): THREE.Mesh {
  const s = nose[1] < 0 ? -1 : 1; // 코가 향하는 쪽(위 멈춤쇠 −1, 아래 +1)
  const R = K412.R_NOSE;
  const hw = 0.04;
  const [nx, ny] = nose;
  const shape = new THREE.Shape();
  shape.moveTo(0, -s * hw);
  shape.lineTo(-1.1, -s * hw);
  shape.lineTo(nx - R, ny);
  // 코 끝 둥근 반원(코 쪽으로 볼록)
  const N = 12;
  for (let i = 1; i < N; i++) {
    const a = Math.PI + (i / N) * Math.PI;
    shape.lineTo(nx + R * Math.cos(a), ny + s * R * Math.abs(Math.sin(a)));
  }
  shape.lineTo(nx + R, ny);
  shape.lineTo(-1.06, s * hw);
  shape.lineTo(0, s * hw);
  shape.absarc(0, 0, hw, s * (Math.PI / 2), s * (-Math.PI / 2), s > 0);
  shape.holes.push(circlePath(0, 0, 0.026));
  const m = mesh(extrude(shape, 0.1, 0.002, 24), paint(0xc8553d, { roughness: 0.4 }));
  m.userData.nose = nose;
  return m;
}

// ───────────── 받침판 ─────────────

/** 세 잎 받침판 점 목록(로컬, C 기준): φ 0° … 359° 에서 r(φ) = max(0.46, max_j[0.72 cos δ + √(0.16 − 0.5184 sin²δ)]) */
export function carrierOutline412(): V2[] {
  const out: V2[] = [];
  for (let d = 0; d < 360; d++) {
    const phi = d * DEG;
    let r = 0.46;
    for (const a of K412.PLANET_A) {
      const dl = phi - a;
      const q = 0.16 - 0.5184 * Math.sin(dl) ** 2;
      if (q >= 0) r = Math.max(r, 0.72 * Math.cos(dl) + Math.sqrt(q));
    }
    out.push([r * Math.cos(phi), r * Math.sin(phi)]);
  }
  return out;
}

// ───────────── 멈춤쇠 접촉 ─────────────

function sdist(p: V2, P: V2[]): number {
  let best = Infinity;
  let inside = false;
  const n = P.length;
  for (let i = 0; i < n; i++) {
    const a = P[i]!;
    const b = P[(i + 1) % n]!;
    const abx = b[0] - a[0];
    const aby = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / (abx * abx + aby * aby)));
    const dx = p[0] - (a[0] + t * abx);
    const dy = p[1] - (a[1] + t * aby);
    best = Math.min(best, Math.hypot(dx, dy));
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < a[0] + ((p[1] - a[1]) * abx) / aby) inside = !inside;
  }
  return inside ? -best : best;
}

/** 멈춤쇠 접촉 각: 스프링 쪽(sign +1 은 β 증가 쪽이 래칫 방향)에서 β 를 돌려 가며 코 원이 윤곽과 겹치기 시작하는 칸을 찾고 이분법 40 번 */
export function pawlAngle412(P: V2, NL: V2, thetaR: number, sign: 1 | -1): number {
  const poly = outlineWorld(thetaR);
  const f = (b: number): number => {
    const c = Math.cos(b);
    const s = Math.sin(b);
    const nose: V2 = [P[0] + c * NL[0] - s * NL[1], P[1] + s * NL[0] + c * NL[1]];
    return sdist(nose, poly) - K412.R_NOSE;
  };
  let b = -0.12 * sign;
  const step = 0.002 * sign;
  for (let i = 0; i < 200 && f(b + step) >= 0; i++) b += step;
  let lo = b;
  let hi = b + step;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (f(m) >= 0) lo = m;
    else hi = m;
  }
  return lo;
}

// ───────────── 닫힌 식 자세 ─────────────

export interface State412 {
  theta: number;
  phi: number;
  thetaR: number;
  beta1: number;
  beta2: number;
}

export function state412(t: number): State412 {
  const theta = K412.OMEGA * t;
  const phi = -theta + K412.PHASE_P;
  const thetaR = -theta / 3;
  return {
    theta,
    phi,
    thetaR,
    beta1: pawlAngle412(K412.P1, K412.NL1, thetaR, 1),
    beta2: pawlAngle412(K412.P2, K412.NL2, thetaR, -1)
  };
}

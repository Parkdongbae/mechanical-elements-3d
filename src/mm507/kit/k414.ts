// 414 소용돌이 기어와 미끄럼 피니언 전용 키트 — 상수 K414 · 나선 띠 바탕 · 지름 방향 랙 이 80 개 · 축 각 β(t) · 닫힌 식 state414
// 설계표 docs/mm507-sheets/414.md 의 치수·식 그대로. 입력은 축 각 β 하나, 판 각 Ψ·피니언 자리 y_B 는 구름 조건(r_B·β = K(α_c) − K(0.30))의 닫힌 식.
import * as THREE from 'three';
import type { V2 } from '../../models/parts/geom';

export const K414 = {
  C: [0, 1.75] as V2,
  A: 0.46,
  B: 0.30 / (2 * Math.PI), // 0.0477465 (한 바퀴에 0.30 씩 넓어짐)
  ALPHA_END: 2.5 * Math.PI,
  ALPHA_MIN: 0.3,
  ALPHA_MAX: 7.554,
  HALF_BAND: 0.12,
  HALF_TOOTH: 0.11,
  M: 0.02,
  RB: 0.12,
  Z_PITCH: -0.06,
  PIN_Z: 0.06,
  K0: 0.140149,
  BETA_MAX: 39.14128,
  OMEGA0: 4.349031,
  PERIOD: 20,
  // 층(z)
  BAND_Z: [-0.122, -0.085] as V2,
  TOOTH_Z: [-0.085, -0.04] as V2
};

const { A, B } = K414;

/** 나선 둘레 길이 K(α) = a·α + b·α²/2 */
export const K414fn = (alpha: number): number => A * alpha + (B * alpha * alpha) / 2;
/** K 에서 α 로(닫힌 식) */
export const alphaOfK414 = (k: number): number => (-A + Math.sqrt(A * A + 2 * B * k)) / B;
/** 나선 가운데 선 반지름 */
export const rOf414 = (alpha: number): number => A + B * alpha;

// ───────────────────────── 지오메트리 도구 ─────────────────────────

interface Buf {
  pos: number[];
  nor: number[];
  uv: number[];
}
const newBuf = (): Buf => ({ pos: [], nor: [], uv: [] });

function tri(b: Buf, p: THREE.Vector3[], n: THREE.Vector3[]): void {
  for (let i = 0; i < 3; i++) {
    b.pos.push(p[i]!.x, p[i]!.y, p[i]!.z);
    b.nor.push(n[i]!.x, n[i]!.y, n[i]!.z);
    b.uv.push(p[i]!.x * 2, p[i]!.y * 2);
  }
}

/** 네 점(순서 a b c d)과 점마다의 바깥 법선. 감는 방향은 법선 평균과 맞게 자동으로 고른다 */
function quad(b: Buf, p: THREE.Vector3[], n: THREE.Vector3[]): void {
  const g = new THREE.Vector3().subVectors(p[1]!, p[0]!).cross(new THREE.Vector3().subVectors(p[2]!, p[0]!));
  const avg = new THREE.Vector3().add(n[0]!).add(n[1]!).add(n[2]!).add(n[3]!);
  if (g.dot(avg) >= 0) {
    tri(b, [p[0]!, p[1]!, p[2]!], [n[0]!, n[1]!, n[2]!]);
    tri(b, [p[0]!, p[2]!, p[3]!], [n[0]!, n[2]!, n[3]!]);
  } else {
    tri(b, [p[0]!, p[3]!, p[2]!], [n[0]!, n[3]!, n[2]!]);
    tri(b, [p[0]!, p[2]!, p[1]!], [n[0]!, n[2]!, n[1]!]);
  }
}

function toGeo(b: Buf): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
  return g;
}

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────────────────────── 나선 띠 바탕 ─────────────────────────

/**
 * 나선 띠 바탕(판 로컬, 회전축 z). 가운데 선 r(α) = a + b·α, 로컬 각 φ = −90° + α, 띠 폭은 지름 방향으로 r ± half.
 * 양 끝은 지름 방향으로 곧게 자른다(판화의 계단 끝). z = BAND_Z(뒤 → 앞).
 */
export function scrollBand414(a: number, b: number, alphaEnd: number, half: number): THREE.BufferGeometry {
  const [z0, z1] = K414.BAND_Z;
  const N = 240;
  const buf = newBuf();
  const pt = (i: number, side: -1 | 1, z: number): THREE.Vector3 => {
    const al = (alphaEnd * i) / N;
    const phi = -Math.PI / 2 + al;
    const r = a + b * al + side * half;
    return V(r * Math.cos(phi), r * Math.sin(phi), z);
  };
  const radial = (i: number): THREE.Vector3 => {
    const phi = -Math.PI / 2 + (alphaEnd * i) / N;
    return V(Math.cos(phi), Math.sin(phi), 0);
  };
  const up = V(0, 0, 1);
  const dn = V(0, 0, -1);
  for (let i = 0; i < N; i++) {
    const j = i + 1;
    quad(buf, [pt(i, -1, z1), pt(i, 1, z1), pt(j, 1, z1), pt(j, -1, z1)], [up, up, up, up]);
    quad(buf, [pt(i, -1, z0), pt(i, 1, z0), pt(j, 1, z0), pt(j, -1, z0)], [dn, dn, dn, dn]);
    const ri = radial(i);
    const rj = radial(j);
    quad(buf, [pt(i, 1, z0), pt(i, 1, z1), pt(j, 1, z1), pt(j, 1, z0)], [ri, ri, rj, rj]);
    const ni = ri.clone().negate();
    const nj = rj.clone().negate();
    quad(buf, [pt(i, -1, z0), pt(i, -1, z1), pt(j, -1, z1), pt(j, -1, z0)], [ni, ni, nj, nj]);
  }
  // 양 끝 단면(지름 방향 곧은 자름)
  for (const [i, sgn] of [
    [0, -1],
    [N, 1]
  ] as const) {
    const phi = -Math.PI / 2 + (alphaEnd * i) / N;
    const t = V(-Math.sin(phi), Math.cos(phi), 0).multiplyScalar(sgn);
    quad(buf, [pt(i, -1, z0), pt(i, 1, z0), pt(i, 1, z1), pt(i, -1, z1)], [t, t, t, t]);
  }
  return toGeo(buf);
}

// ───────────────────────── 지름 방향 랙 이 80 개 ─────────────────────────

export const TEETH414 = { K_FIRST: -1, K_LAST: 78 };

/** 이 k 의 자리: K_k = K0 + k·π·m → α_k, r_k */
export function toothSpot414(k: number): { alpha: number; r: number; phi: number } {
  const kk = K414.K0 + k * Math.PI * K414.M;
  const alpha = alphaOfK414(kk);
  return { alpha, r: rOf414(alpha), phi: -Math.PI / 2 + alpha };
}

/**
 * 소용돌이 이(판 로컬): 지름 방향 선을 따라 r_k ± 0.11 로 뻗은 곧은 등성이(랙 이), 단면 뿌리 0.028 → 끝 0.012 사다리꼴.
 * 뿌리는 띠 바탕에 0.003 묻는다(같은 자리 면 겹침 방지). 한 메시로 합침.
 */
export function scrollTeeth414(): THREE.BufferGeometry {
  const buf = newBuf();
  const zTop = K414.TOOTH_Z[1];
  const zRoot = K414.TOOTH_Z[0];
  const zBot = zRoot - 0.003;
  const hTop = 0.006;
  const hRoot = 0.014;
  const slope = (hRoot - hTop) / (zTop - zRoot);
  const hBot = hRoot + slope * (zRoot - zBot);
  const L = K414.HALF_TOOTH;
  for (let k = TEETH414.K_FIRST; k <= TEETH414.K_LAST; k++) {
    const { r, phi } = toothSpot414(k);
    const u = V(Math.cos(phi), Math.sin(phi), 0);
    const t = V(-Math.sin(phi), Math.cos(phi), 0);
    const P = (s: number, w: number, z: number): THREE.Vector3 =>
      V(u.x * (r + s) + t.x * w, u.y * (r + s) + t.y * w, z);
    // 모서리: [s][w 부호][아래/위]
    const c = (s: number, sw: number, top: boolean): THREE.Vector3 => P(s * L, sw * (top ? hTop : hBot), top ? zTop : zBot);
    const nT = V(0, 0, 1);
    // 위
    quad(buf, [c(-1, -1, true), c(1, -1, true), c(1, 1, true), c(-1, 1, true)], [nT, nT, nT, nT]);
    // 옆(± 접선)
    for (const sw of [-1, 1] as const) {
      const nS = t.clone().multiplyScalar(sw).add(V(0, 0, slope)).normalize();
      quad(buf, [c(-1, sw, false), c(1, sw, false), c(1, sw, true), c(-1, sw, true)], [nS, nS, nS, nS]);
    }
    // 양 끝(± 지름)
    for (const s of [-1, 1] as const) {
      const nE = u.clone().multiplyScalar(s);
      quad(buf, [c(s, -1, false), c(s, 1, false), c(s, 1, true), c(s, -1, true)], [nE, nE, nE, nE]);
    }
  }
  return toGeo(buf);
}

// ───────────────────────── 구동과 닫힌 식 ─────────────────────────

/** 축 각 β(t) (rad). 반주기 10 초 — 가속 1, 등속 8, 감속 1. 10 < u ≤ 20 이면 거꾸로 */
export function beta414(t: number): number {
  const { OMEGA0: w0, BETA_MAX: bm, PERIOD } = K414;
  const T = PERIOD / 2;
  const half = (u: number): number => {
    if (u <= 1) return (w0 * u * u) / 2;
    if (u <= T - 1) return w0 * (0.5 + (u - 1));
    const v = T - u;
    return bm - (w0 * v * v) / 2;
  };
  const u = ((t % PERIOD) + PERIOD) % PERIOD;
  return u <= T ? half(u) : half(PERIOD - u);
}

/** β̇(t) (rad/s) */
export function betaDot414(t: number): number {
  const { OMEGA0: w0, PERIOD } = K414;
  const T = PERIOD / 2;
  const sp = (u: number): number => (u <= 1 ? w0 * u : u <= T - 1 ? w0 : w0 * (T - u));
  const u = ((t % PERIOD) + PERIOD) % PERIOD;
  return u <= T ? sp(u) : -sp(PERIOD - u);
}

export interface State414 {
  beta: number;
  betaDot: number;
  alpha: number;
  psi: number;
  r: number;
  yB: number;
  plateSpeed: number;
  ratio: number;
}

export function state414(t: number): State414 {
  const beta = beta414(t);
  const betaDot = betaDot414(t);
  const alpha = alphaOfK414(K414.K0 + K414.RB * beta);
  const r = rOf414(alpha);
  return {
    beta,
    betaDot,
    alpha,
    psi: -alpha,
    r,
    yB: K414.C[1] - r,
    plateSpeed: (-K414.RB * betaDot) / r,
    ratio: K414.RB / r
  };
}

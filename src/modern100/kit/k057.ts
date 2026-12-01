// 057 사이클로이드 감속기 — 물결 원판의 윤곽·운동·핀 고리의 홈·힘의 식(three 를 쓰지 않는다. 검산 스크립트가 그대로 불러 쓴다).
// 설계표 docs/modern100-sheets/057.md. 앞(입력 쪽)에서 보아 오른쪽 0°, 시계 반대 방향이 +. T = 12 초, α = πt/2, β = −α/9.
// 고정 핀 10개(중심 반지름 RP, 반지름 RPIN), 물결 9개, 편심량 E. 원판의 중심 = E(cos α, sin α), 원판의 회전 = β.

export const DEG = Math.PI / 180;
export const PERIOD = 12;
export const NP = 10; // 고정 핀 수
export const NW = 9; // 물결 수
export const RP = 1.12;
export const RPIN = 0.12;
export const E = 0.09;
export const GAPW = 0.0006;
/** 윤곽을 핀 중심의 길에서 안쪽으로 옮기는 거리 */
export const OFFSET = RPIN + GAPW;
/** 출력 핀 */
export const RO = 0.6;
export const R_OUT_PIN = 0.08;
export const R_OUT_HOLE = R_OUT_PIN + E;
export const R_HUB = 0.3;
export const RING_IN = 1.2;
export const RING_OUT = 1.4;
/** 핀 모양의 칸 수(모델의 핀 원기둥과 고리 홈이 같은 꼭짓점을 쓴다) */
export const PIN_SEG = 48;

export const mod = (x: number, m: number): number => ((x % m) + m) % m;
/** 각(도)의 차를 −180~180 으로 접는다 */
export const fold180 = (d: number): number => mod(d + 180, 360) - 180;

/** 입력축이 돈 각 α(라디안): 12 초에 세 바퀴 */
export const alphaOf = (t: number): number => (Math.PI / 2) * mod(t, PERIOD);
/** 원판과 출력의 회전 β = −α/9 */
export const betaOf = (t: number): number => -alphaOf(t) / NW;

// ───────────── 윤곽 ─────────────
/** 핀 중심이 원판에서 지나가는 짧아진 에피트로코이드 */
export function cPoint(u: number): [number, number] {
  return [RP * Math.cos(u) - E * Math.cos(NP * u), RP * Math.sin(u) - E * Math.sin(NP * u)];
}
/** 안쪽 방향(단위가 아닌 값) d(u) = 10e(cos10u, sin10u) − Rp(cos u, sin u) */
export function dVec(u: number): [number, number] {
  return [NP * E * Math.cos(NP * u) - RP * Math.cos(u), NP * E * Math.sin(NP * u) - RP * Math.sin(u)];
}
/** 원판의 바깥 윤곽의 점: C(u) 에서 d 방향으로 OFFSET 만큼 안쪽 */
export function qPoint(u: number): [number, number] {
  const c = cPoint(u);
  const d = dVec(u);
  const l = Math.hypot(d[0], d[1]);
  return [c[0] + (OFFSET * d[0]) / l, c[1] + (OFFSET * d[1]) / l];
}
/** i 번째 점의 u: 골(u = 40°k) 쪽에 점을 더 촘촘히 둔다 */
export function uAt(i: number, M = 1080): number {
  const x = (NW * i) / M;
  const k = Math.floor(x);
  const s = x - k;
  return ((2 * Math.PI) / NW) * (k + s - (0.85 * Math.sin(2 * Math.PI * s)) / (2 * Math.PI));
}
/** 물결 원판의 바깥 윤곽(반시계, M 점) */
export function discOutline(M = 1080): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < M; i++) out.push(qPoint(uAt(i, M)));
  return out;
}

// ───────────── 핀 고리의 홈 ─────────────
/** 핀 겉면의 호가 안쪽 원 RING_IN 과 만나는 각(핀 중심 기준 ψ0) */
export const PSI0 = Math.acos((RING_IN * RING_IN - RP * RP - RPIN * RPIN) / (2 * RP * RPIN));
/** 같은 만나는 점의 극각 δ0(고리 중심 기준) */
export const DELTA0 = Math.atan2(RPIN * Math.sin(PSI0), RP + RPIN * Math.cos(PSI0));
/** 극각 δ 에서 핀 겉면까지의 반지름 Rp cos δ + √(rp² − (Rp sin δ)²) */
export const socketRadius = (d: number): number => RP * Math.cos(d) + Math.sqrt(RPIN * RPIN - (RP * Math.sin(d)) ** 2);

/**
 * 핀 고리의 안쪽 둘레(반시계). 핀 j(각 36°·j) 마다 핀 겉면에 맞춘 홈(핀 원기둥의 꼭짓점과 같은 점 + 양 끝),
 * 홈 사이는 안쪽 반지름 RING_IN 의 호(8칸).
 */
export function ringInnerOutline(): [number, number][] {
  const pts: [number, number][] = [];
  const step = 360 / PIN_SEG;
  for (let j = 0; j < NP; j++) {
    const phi = (360 / NP) * j;
    const cx = RP * Math.cos(phi * DEG);
    const cy = RP * Math.sin(phi * DEG);
    const psis: number[] = [-PSI0 / DEG];
    for (let m = -Math.floor(PSI0 / DEG / step); m <= Math.floor(PSI0 / DEG / step); m++) psis.push(m * step);
    psis.push(PSI0 / DEG);
    for (const p of psis) {
      const a = (phi + p) * DEG;
      pts.push([cx + RPIN * Math.cos(a), cy + RPIN * Math.sin(a)]);
    }
    // 다음 핀의 홈 앞까지 안쪽 원의 호
    const a0 = phi + DELTA0 / DEG;
    const a1 = phi + 360 / NP - DELTA0 / DEG;
    for (let s = 1; s < 8; s++) {
      const a = (a0 + ((a1 - a0) * s) / 8) * DEG;
      pts.push([RING_IN * Math.cos(a), RING_IN * Math.sin(a)]);
    }
  }
  return pts;
}

// ───────────── 출력 쪽 ─────────────
/** 구멍 k 의 로컬 각·출력 핀의 로컬 각(도) */
export const outAngle = (k: number): number => 60 * k;
/** 힘의 세기 s = sin(γ_k − α) (γ_k = β + 60°k) */
export const forceS = (t: number, k: number): number => Math.sin(betaOf(t) + outAngle(k) * DEG - alphaOf(t));
/** 출력 팔의 세 갈래 윤곽(반시계): 팔 길이 L, 반폭 w, 세 갈래가 가운데에서 만난다 */
export function starOutline(L: number, w: number): [number, number][] {
  const out: [number, number][] = [];
  const inner: [number, number] = [w / Math.tan(Math.PI / 3), w];
  for (let k = 0; k < 3; k++) {
    const a = (2 * Math.PI * k) / 3;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const rot = (x: number, y: number): [number, number] => [x * c - y * s, x * s + y * c];
    out.push(rot(L, -w), rot(L, w), rot(inner[0], inner[1]));
  }
  return out;
}

/** 원하는 방향 want(도)에 가장 가까운 물결의 꼭대기(ψ = β + 20° + 40°k)의 각(도) */
export function nearestPeakDeg(beta: number, wantDeg: number): number {
  let best = 0;
  let bd = 1e9;
  for (let k = 0; k < NW; k++) {
    const psi = beta / DEG + 20 + 40 * k;
    const d = Math.abs(fold180(psi - wantDeg));
    if (d < bd) {
      bd = d;
      best = psi;
    }
  }
  return best;
}
/** 원하는 방향 want(도)에 가장 가까운 출력 핀·구멍의 γ(도). k 도 돌려준다 */
export function nearestOut(beta: number, wantDeg: number): { k: number; deg: number } {
  let best = { k: 0, deg: 0 };
  let bd = 1e9;
  for (let k = 0; k < 6; k++) {
    const g = beta / DEG + 60 * k;
    const d = Math.abs(fold180(g - wantDeg));
    if (d < bd) {
      bd = d;
      best = { k, deg: g };
    }
  }
  return best;
}

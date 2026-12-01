// 025 카메라 조리개 — 식(three 를 쓰지 않는다). 설계표 docs/modern100-sheets/025.md
// 좌표(core 로컬): 광축이 z, +z 가 찍는 쪽. 각은 +z 에서 보아 반시계가 +. 날개 번호 i = 0~5, 간격 60°.
// 고리를 θ(닫는 쪽 +)만큼 돌리면 홈의 벽이 움직이는 핀을 밀어 날개가 고정 핀 P 둘레로 ψ 만큼 돈다.
export const DEG = Math.PI / 180;
export type V2 = [number, number];

export const NB = 6; // 날개 수
export const PX = 1.16; // 고정 핀 P = (1.16, 0)
export const R_ARC = 0.605; // 날개 안쪽 호의 반지름
export const R_HOLE = 0.585; // 받침 판의 빛 구멍
export const TH_MAX = 28.6; // 고리를 돌리는 쪽의 끝(°)
export const TILT = -0.08; // 날개가 놓인 경사면: z = TILT·x (그 날개의 60°·i 좌표)
export const NRAY = 72; // 구멍 둘레를 나눈 방향 수(칸 가운데 (k + 0.5)·5°)

// 움직이는 핀의 열린 자리 M0(반지름 1.02, 각 36°) = 홈의 한쪽 끝 Q0, 홈의 다른 끝 Q1(고리와 함께 도는 좌표)
export const M0: V2 = [0.8251973, 0.599541];
export const Q0: V2 = M0;
export const Q1: V2 = [0.7398089, 0.0535878];
/** 두 핀 사이 거리(0.6866893) */
export const D = Math.hypot(M0[0] - PX, M0[1]);
/** 열린 자세에서 P → M0 의 방향(2.0800899 rad) */
export const A0 = Math.atan2(M0[1], M0[0] - PX);
/** 홈의 가운데선: 길이 0.5525903, 방향 u */
export const SLOT_LEN = Math.hypot(Q1[0] - Q0[0], Q1[1] - Q0[1]);
export const U: V2 = [(Q1[0] - Q0[0]) / SLOT_LEN, (Q1[1] - Q0[1]) / SLOT_LEN];

const rot = (x: number, y: number, a: number): V2 => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

/** 고리 각 θ(rad) → 움직이는 핀 자리 M(core 좌표)와 홈을 따라간 거리 s. 직선과 원의 만남에서 짧은 쪽 근(−√) */
export function movePin(th: number, out: { x: number; y: number; s: number }): void {
  const p = rot(PX, 0, -th); // 고리에서 본 고정 핀
  const wx = Q0[0] - p[0];
  const wy = Q0[1] - p[1];
  const b = wx * U[0] + wy * U[1];
  const c = wx * wx + wy * wy - D * D;
  const s = -b - Math.sqrt(Math.max(0, b * b - c));
  const m = rot(Q0[0] + s * U[0], Q0[1] + s * U[1], th);
  out.x = m[0];
  out.y = m[1];
  out.s = s;
}

const _mp = { x: 0, y: 0, s: 0 };
/** 날개 각 ψ(rad). 고정 핀 둘레로 돌며 반시계가 닫는 쪽 */
export function psiOf(th: number): number {
  movePin(th, _mp);
  return Math.atan2(_mp.y, _mp.x - PX) - A0;
}

/** 날개 i 의 안쪽 호 중심 C_i(core 좌표) */
export function arcCenter(i: number, psi: number, out: V2): void {
  const q = rot(-PX, 0, psi);
  const c = rot(PX + q[0], q[1], i * 60 * DEG);
  out[0] = c[0];
  out[1] = c[1];
}

/** 구멍의 테두리 ρ(ω)(72 방향). 날개 안쪽 호가 만드는 구멍을 빛 구멍 0.585 로 자른 것 */
export function rhoRing(psi: number, out: Float64Array): void {
  const cs: V2[] = [];
  for (let i = 0; i < NB; i++) {
    const c: V2 = [0, 0];
    arcCenter(i, psi, c);
    cs.push(c);
  }
  for (let k = 0; k < NRAY; k++) {
    const w = (k + 0.5) * (360 / NRAY) * DEG;
    const ex = Math.cos(w);
    const ey = Math.sin(w);
    let r = R_HOLE;
    for (let i = 0; i < NB; i++) {
      const ce = cs[i]![0] * ex + cs[i]![1] * ey;
      const c2 = cs[i]![0] * cs[i]![0] + cs[i]![1] * cs[i]![1];
      const v = ce + Math.sqrt(Math.max(0, R_ARC * R_ARC - c2 + ce * ce));
      if (v < r) r = v;
    }
    out[k] = r;
  }
}

/** Σρ² (θ = 0 일 때와 견주는 값) */
export function sumRho2(rho: Float64Array): number {
  let s = 0;
  for (let k = 0; k < NRAY; k++) s += rho[k]! * rho[k]!;
  return s;
}
const _r0 = new Float64Array(NRAY);
rhoRing(psiOf(0), _r0);
export const SUM0 = sumRho2(_r0);

/** 빛의 비율 L = Σρ²/Σρ²(θ = 0), f 값 = 2/√L(활짝 열었을 때를 f 2 로 정했다) */
export const lightOf = (rho: Float64Array): number => sumRho2(rho) / SUM0;
export const fOf = (L: number): number => 2 / Math.sqrt(Math.max(L, 1e-9));

/** 센서의 상의 밝기 B = 0.10 + 0.90·√L */
export const brightOf = (L: number): number => 0.1 + 0.9 * Math.sqrt(Math.max(0, L));

// ───────────── 자동 구동(주기 10 초, 시각만의 식) ─────────────
export const PERIOD = 10;
const S = (x: number): number => x - Math.sin(2 * Math.PI * x) / (2 * Math.PI);
const C = (x: number): number => Math.min(1, Math.max(0, x));
/** 시각 t → 고리 각(°). t 0 → 0°, 2.5 → 14.3°, 4~6 → 28.6°, 7.5 → 14.3°, 9~10 → 0° */
export function autoTheta(t: number): number {
  const c = ((t % PERIOD) + PERIOD) % PERIOD;
  return TH_MAX * (S(C((c - 1) / 3)) - S(C((c - 6) / 3)));
}
/** 고리 각의 변화 속도(°/초) — 화살표용(중심 차분) */
export function autoRate(t: number): number {
  const h = 0.01;
  return (autoTheta(t + h) - autoTheta(t - h)) / (2 * h);
}

// ───────────── 모양 ─────────────
/**
 * 안쪽 호의 끝 각. 설계표는 112° 였으나, 고리를 1° 안팎만 돌렸을 때 구멍의 모서리가 호의 112°~118.3° 에서 만들어져
 * 호가 모서리까지 닿지 못해 모서리 둘레에 3 mm 안팎의 틈이 생겼다. 구멍 테두리를 만드는 호의 범위(60.6°~118.3°)를 덮도록 늘렸다.
 */
export const ARC_END = 124;
/** 날개 0 의 윤곽(열린 자세, 고리 좌표). 안쪽 호 → 바깥쪽 → P 둘레의 뿌리 */
export function bladeOutline(arcEnd = ARC_END): V2[] {
  const pts: V2[] = [];
  for (let a = -3; a <= arcEnd; a++) pts.push([R_ARC * Math.cos(a * DEG), R_ARC * Math.sin(a * DEG)]);
  for (let w = 112; w >= 5; w--) {
    const r = w <= 42 ? 1.1 : 1.1 + (0.725 - 1.1) * Math.pow((w - 42) / 70, 0.8);
    pts.push([r * Math.cos(w * DEG), r * Math.sin(w * DEG)]);
  }
  for (let a = 60; a >= -120; a -= 10) pts.push([PX + 0.1 * Math.cos(a * DEG), 0.1 * Math.sin(a * DEG)]);
  return pts;
}

/** 곧은 홈(양끝 둥근 막대)의 윤곽: 가운데선 Q0 → Q1, 반폭 w, 원호는 n 칸. 60°·i 만큼 돌린다 */
export function slotOutline(w: number, i: number, n = 24): V2[] {
  const ang = Math.atan2(Q1[1] - Q0[1], Q1[0] - Q0[0]);
  const pts: V2[] = [];
  for (let k = 0; k <= n; k++) {
    const a = ang - Math.PI / 2 + (Math.PI * k) / n;
    pts.push([Q1[0] + w * Math.cos(a), Q1[1] + w * Math.sin(a)]);
  }
  for (let k = 0; k <= n; k++) {
    const a = ang + Math.PI / 2 + (Math.PI * k) / n;
    pts.push([Q0[0] + w * Math.cos(a), Q0[1] + w * Math.sin(a)]);
  }
  return pts.map(([x, y]) => rot(x, y, i * 60 * DEG));
}

/** 점이 다각형 안에 있는가(짝홀 규칙) */
export function inPoly(x: number, y: number, poly: readonly V2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** 단위 원 둘레의 칸 가운데 방향(72 개)의 cos·sin */
export const RAY_COS = new Float64Array(NRAY);
export const RAY_SIN = new Float64Array(NRAY);
for (let k = 0; k < NRAY; k++) {
  const w = (k + 0.5) * (360 / NRAY) * DEG;
  RAY_COS[k] = Math.cos(w);
  RAY_SIN[k] = Math.sin(w);
}

// 182 부풀면 당기는 공기 근육 — 식(three 없음). 설계표 docs/modern100-sheets/182.md
// 맥키벤 근육: 그물 가닥의 길이와 감긴 바퀴 수는 그대로이고, 감긴 각 θ(축에서 잰 각)만 바뀐다.
//   길이 L = L0·cosθ / cosθ0,  반지름 R = R0·sinθ / sinθ0 → 굵어지면(θ 커짐) 짧아진다.
// 근육은 어깨 핀에서 아래로 매달려 케이블로 아래팔을 당기고, 아래팔 끝의 무게추를 들어 올린다. 내려올 때는 무게추 무게가 당긴다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
const smooth = (x: number): number => {
  const c = clamp(x, 0, 1);
  return c * c * (3 - 2 * c);
};

export const T = 10; // 자동 주기(초)

// ── 근육 ──
export const L0 = 1.0; // 그물 부분 쉼 길이(1칸 ≈ 20 cm)
export const LFULL = 0.74; // 가득 찬 길이(26% 줄어듦)
export const R0 = 0.065; // 쉼 반지름
export const TH0 = (25 * Math.PI) / 180; // 쉼 감긴 각
export const TURNS = (L0 * Math.tan(TH0)) / (2 * Math.PI * R0); // 가닥이 감긴 바퀴 수(일정)
export const FIT = 0.1; // 핀 중심 ~ 그물 시작

// ── 팔(x 는 기둥 축 기준) ──
export const EY = 1.0; // 팔꿈치 높이
export const SX = 0.26; // 어깨 핀 x
export const SY = 2.3; // 어깨 핀 y
export const AP = 0.32; // 팔꿈치 ~ 당기는 핀
export const ALEN = 1.45; // 팔꿈치 ~ 무게추 핀
export const TH_REST = (-20 * Math.PI) / 180; // 쉼(공기 없음) 팔 각

const dist = (th: number): number => Math.hypot(AP * Math.cos(th) - SX, EY + AP * Math.sin(th) - SY);
export const D_REST = dist(TH_REST);
/** 케이블 길이(근육 아래 고리 핀 ~ 팔 핀) — 일정 */
export const CABLE = D_REST - 2 * FIT - L0;

export interface Pose182 {
  u: number;
  braid: number; // 감긴 각(rad)
  L: number; // 그물 부분 길이
  R: number; // 가운데 반지름
  theta: number; // 아래팔 각(rad, 위가 +)
  px: number; // 당기는 핀
  py: number;
  tx: number; // 무게추 핀
  ty: number;
  dx: number; // 어깨 핀 → 당기는 핀 단위 벡터
  dy: number;
}

/** 공기 양 u(0~1) → 자세 */
export function state182(uIn: number): Pose182 {
  const u = clamp(uIn, 0, 1);
  const L = L0 - (L0 - LFULL) * u;
  const braid = Math.acos((L / L0) * Math.cos(TH0));
  const R = (R0 * Math.sin(braid)) / Math.sin(TH0);
  // 어깨 핀 ~ 팔 핀 거리 d 가 줄어든 만큼 팔이 올라간다
  const d = D_REST - (L0 - L);
  const h = SY - EY;
  // d² = AP² + SX² + h² − 2·AP·(SX·cosθ + h·sinθ)
  const k = (AP * AP + SX * SX + h * h - d * d) / (2 * AP);
  const rr = Math.hypot(SX, h);
  const theta = Math.atan2(h, SX) - Math.acos(clamp(k / rr, -1, 1));
  const px = AP * Math.cos(theta);
  const py = EY + AP * Math.sin(theta);
  const len = Math.hypot(px - SX, py - SY);
  return {
    u,
    braid,
    L,
    R,
    theta,
    px,
    py,
    tx: ALEN * Math.cos(theta),
    ty: EY + ALEN * Math.sin(theta),
    dx: (px - SX) / len,
    dy: (py - SY) / len
  };
}

// ── 자동 이야기: 쉼 → 밸브 「넣기」 → 부풂·들어올림 → 잠깐 멈춤 → 밸브 「빼기」 → 내려옴 → 쉼 ──
export const FILL0 = 1.3;
export const FILL1 = 4.6;
export const VENT0 = 6.2;
export const VENT1 = 9.3;

export function uOf(t: number): number {
  const s = mod(t, T);
  if (s < FILL0) return 0;
  if (s < FILL1) return smooth((s - FILL0) / (FILL1 - FILL0));
  if (s < VENT0) return 1;
  if (s < VENT1) return 1 - smooth((s - VENT0) / (VENT1 - VENT0));
  return 0;
}

/** 밸브 손잡이: +1 넣기, 0 잠금, −1 빼기 */
export function leverOf(t: number): number {
  const s = mod(t, T);
  const ramp = (a: number, b: number): number => smooth((s - a) / (b - a));
  return ramp(FILL0 - 0.4, FILL0) - ramp(FILL1, FILL1 + 0.4) - ramp(VENT0 - 0.4, VENT0) + ramp(VENT1, VENT1 + 0.4);
}

/** 자동으로 돌아갈 때: 지금 공기 양 u 와 같은 부풂 구간의 시각 */
export function timeForU(u: number): number {
  if (u <= 0.001) return 0;
  if (u >= 0.999) return FILL1;
  let lo = FILL0;
  let hi = FILL1;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (uOf(m) < u) lo = m;
    else hi = m;
  }
  return lo;
}

// 152 창문의 초승달 잠금 — 식(three 없음). 설계표 docs/modern100-sheets/152.md 「업그레이드 결과」
// 좌표: 정면 x(오른쪽 +x)·y(위), z 는 실내 쪽이 +z.
// 손잡이 각 θ 는 30°(열림) → 190°(잠김). 판은 +z 축 둘레로 시계 방향(rotation.z = −θ)으로 돈다.
// 판 로컬 각 β 의 자리가 세계 각 β − θ 에 오므로, 걸쇠(세계 각 0°) 밑에 온 판 자리는 β = θ 이다.
// 판 앞면의 비스듬한 면(나선면) 높이 h(β) 가 걸쇠 끝(높이 고정) 밑을 지나며 판(=안쪽 창틀)을 바깥(−z)으로 당긴다.
export const DEG = Math.PI / 180;

export const T = 8;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

export const TH_OPEN = 30; // 도
export const TH_CLOSED = 190;
export const TH_TOUCH = 57.5; // 나선면 앞 끝이 걸쇠 밑에 들어오는 각
export const BETA_END = 210; // 판 뒤 끝 로컬 각

/** 잠금 장치의 배율: 아래 Z_BACK·H0·PULL·RIDGE 와 판 치수는 잠금 장치 로컬 값이고, 세계에서는 S 를 곱한다(창틀 기둥 0.36 ≈ 6cm 에 견주어 받침판 약 10cm, 손잡이 약 6cm) */
export const S = 0.55;

export const PX = -0.03; // 잠금 축 x(닫힌 창)
export const CY = 1.6;
export const SLIDE = 0.475; // 열 때 안쪽 창틀이 왼쪽으로 가는 거리
export const SASH_T = 0.16; // 안쪽 창틀 두께

export const Z_BACK = 0.07; // 판 뒷면(안쪽 창틀 앞면 기준)
export const H0 = 0.1; // 나선면 앞 끝 높이(안쪽 창틀 앞면 기준)
export const PULL = 0.088; // 당기는 거리(로컬 — 세계에서는 S 배 0.048)
export const RIDGE = 0.035; // 나선면 바깥 테두리 턱 높이
export const FACE0 = SASH_T + 0.01 + PULL * S; // 닿기 전 안쪽 창틀 앞면 z(다 잠기면 두 창틀 사이 0.01)
export const NIB_Z = FACE0 + H0 * S; // 걸쇠 끝이 닿는 높이(고정, 세계 z)

/** 나선면 높이(안쪽 창틀 앞면 기준, 잠금 장치 로컬 값) — 로컬 각 β(도) */
export function hOf(betaDeg: number): number {
  return H0 + PULL * clamp((betaDeg - TH_TOUCH) / (TH_CLOSED - TH_TOUCH), 0, 1);
}

export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

/** 자동 시간표(T = 8 초): 3초 잠금 · 1.5초 유지 · 2.5초 열기 · 1초 쉼 */
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < 3) return smooth(c / 3);
  if (c < 4.5) return 1;
  if (c < 7) return 1 - smooth((c - 4.5) / 2.5);
  return 0;
}

export interface Pose {
  u: number;
  xoff: number; // 안쪽 창틀 x(닫힘 = 0)
  th: number; // 손잡이 각(도)
  face: number; // 안쪽 창틀 앞면 z
  gap: number; // 두 창틀 중간 기둥 사이(앞뒤)
  inContact: boolean;
  press: number; // 당긴 거리(모형)
}

/** 잠금 정도 u(0 열림 ~ 1 잠김)에서의 모든 자세 */
export function poseOf(u: number): Pose {
  const x = clamp(u, 0, 1);
  const slideK = clamp(x / 0.5, 0, 1);
  const rotK = clamp((x - 0.5) / 0.5, 0, 1);
  const xoff = -SLIDE * (1 - smooth(slideK));
  const th = TH_OPEN + (TH_CLOSED - TH_OPEN) * smooth(rotK);
  const inContact = x > 0.5 && th >= TH_TOUCH;
  const face = inContact ? NIB_Z - hOf(th) * S : FACE0;
  const press = FACE0 - face;
  return { u: x, xoff, th, face, gap: face - SASH_T, inContact, press };
}

export const poseAt = (t: number): Pose => poseOf(uAt(t));

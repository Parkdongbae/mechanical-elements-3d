// 151 발판 쓰레기통 — 식(three 없음). 설계표 docs/modern100-sheets/151.md
// 좌표: 옆모습 x(앞쪽 +x)·y(위), z 는 앞뒤(앞 +z). 각은 +x 에서 +y 쪽으로 잰다. 1칸 ≈ 23cm(통 높이 약 40cm).
export const DEG = Math.PI / 180;
export type V2 = [number, number];

export const T = 7;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

/** 발판 받침점 · 발끝·꼬리 팔 길이 · 최대 기울임(13°). 지레는 발끝에서 통 뒤쪽 밀대 밑까지 이어진 한 몸이다. */
export const P: V2 = [0.271, 0.31];
export const TOE = 0.305;
export const TAIL = 1.1; // TAIL / TOE = 3.6
export const PAD_END = 0.33; // 받침점에서 발판 앞 끝까지(통 앞으로 약 7cm)
export const ALPHA = 13 * DEG;
export const PLATE_HALF = 0.016; // 발판 판 반두께
export const RIB_TOP = PLATE_HALF + 0.008; // 미끄럼 막이 윗면(신발 밑창이 닿는 높이)
export const LINK_L = 0.09; // 연결대 핀 사이 길이
export const ROD_X = P[0] - (TAIL * (1 + Math.cos(ALPHA))) / 2; // 꼬리 끝이 그리는 호의 가운데(연결대 기울기가 앞뒤 같게)
export const ROD_R = 0.02;
export const HINGE: V2 = [ROD_X - 0.1979, 1.775]; // 뚜껑 경첩 핀(0.1979 = 끝까지 밟을 때 55.7°)
export const UNDER = 0.025; // 뚜껑 속판 아랫면이 경첩 중심보다 낮은 거리
export const ROLLER_R = 0.03; // 가로 롤러 바깥 반지름
export const ROLLER_Y0 = HINGE[1] - UNDER - ROLLER_R; // 닫힘 때 롤러 중심
export const RISE_MAX = TAIL * Math.sin(ALPHA);
const linkH = (tailX: number): number => Math.sqrt(LINK_L * LINK_L - (tailX - ROD_X) ** 2);
/** 밀대 길이(아래 핀 → 롤러 중심) */
export const ROD_LEN = ROLLER_Y0 - (P[1] + linkH(P[0] - TAIL));

export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * 자동 시간표(T = 7 초): 0~1.0 발이 내려와 닿음 · 1.0~2.2 밟음 · 2.2~3.8 밟은 채(뚜껑 열림)
 * · 3.8~4.4 발을 뗌 · 3.9~5.1 뚜껑 무게로 닫힘 · 나머지 쉼
 */
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < 1) return 0;
  if (c < 2.2) return smooth((c - 1) / 1.2);
  if (c < 3.9) return 1;
  if (c < 5.1) return 1 - smooth((c - 3.9) / 1.2);
  return 0;
}

/** 발(신발)이 가장 높이 떠 있을 때 발판에서 떨어진 높이 */
export const FOOT_UP = 0.28;

export interface Foot {
  gap: number; // 밑창과 발판 사이(0 = 닿음)
  angle: number; // 밑창 기울기(rad)
}

/** 자동 재생의 발: 닿아 있을 때는 발판을 따라가고, 뗀 뒤에는 천천히 처음 자세로 */
export function footAt(t: number): Foot {
  const c = mod(t, T);
  if (c < 1) return { gap: FOOT_UP * (1 - smooth(c)), angle: 0 };
  if (c < 3.8) return { gap: 0, angle: -ALPHA * uAt(t) };
  return { gap: FOOT_UP * smooth((c - 3.8) / 0.6), angle: -ALPHA * (1 - smooth((c - 4.4) / 2)) };
}

export interface Pose {
  u: number;
  alpha: number; // 발판 각(− = 발끝이 내려감)
  toe: V2;
  tail: V2; // 꼬리 끝 핀(연결대 아래 핀)
  linkAngle: number; // 연결대의 rotation.z (세운 상태에서)
  pinY: number; // 밀대 아래 핀(연결대 위 핀) y
  rollerY: number; // 롤러 중심
  rise: number; // 밀대가 오른 높이
  phi: number; // 뚜껑 각(라디안, 0 = 닫힘)
}

/** 누름 정도 u(0~1)에서의 모든 자세 */
export function poseOf(u: number): Pose {
  const x = clamp(u, 0, 1);
  const alpha = -ALPHA * x;
  const toe: V2 = [P[0] + TOE * Math.cos(alpha), P[1] + TOE * Math.sin(alpha)];
  const tail: V2 = [P[0] - TAIL * Math.cos(alpha), P[1] - TAIL * Math.sin(alpha)];
  const linkAngle = Math.asin((tail[0] - ROD_X) / LINK_L);
  const pinY = tail[1] + linkH(tail[0]);
  const rollerY = pinY + ROD_LEN;
  // 롤러(원)가 뚜껑 속판 아랫면(직선)에 닿는 각: dx·sin φ − dy·cos φ = UNDER + ROLLER_R
  const dx = ROD_X - HINGE[0];
  const dy = rollerY - HINGE[1];
  const phi = Math.atan2(dy, dx) + Math.asin(clamp((UNDER + ROLLER_R) / Math.hypot(dx, dy), -1, 1));
  return { u: x, alpha, toe, tail, linkAngle, pinY, rollerY, rise: rollerY - ROLLER_Y0, phi };
}

export const poseAt = (t: number): Pose => poseOf(uAt(t));

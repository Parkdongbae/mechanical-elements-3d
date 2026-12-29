// 176 닻 감는 장치 — 식(three 없음). 설계표 docs/modern100-sheets/176.md
// 크랭크가 홈 바퀴를 돌리면 이가 사슬을 물어 감아 올리고, 멈춤쇠가 뒤돌림을 막는다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 6;            // 자동 주기(초)
export const THETA_MAX = 1.333; // 바퀴 각 최대(라디안, 약 76°)
export const JIG = 0.04;       // 뒤돌림 떨림 최대(라디안)
export const RR = 0.30;        // 닻 상승 속도(칸/라디안)
export const ANCHOR0 = 0.30;   // 닻 몸통 아래 y 시작
export const C = { x: 0.05, y: 0.78 }; // 바퀴 중심
export const RC = 0.343;  // 사슬이 타는 반지름 — 모서리 최저 0.316, 이끝 원 0.315 밖(꺾인 지점에서도)
export const A0 = 180;         // 감김 시작 각(도, 바퀴 왼쪽 끝)
export const A1 = 35;          // 감김 끝 각(도) — 사슬이 도립관 몸체 위 높이에서 나온다
export const PILE = { x: -0.33, y: 0.36 }; // 사슬 뭉치 꼭대기
export const TUBE = { x: 0.42, yTop: 0.9, yBot: 0.85, rIn: 0.018, rOut: 0.04 }; // 도립관 관 몸체(d176 이 그림)
export const MOUTH = { x: 0.42, y: 1.005 }; // 관 입구 바로 위 — 여기서 수직으로 내려온다
export const HOLE = { x: 0.42, y: 0.88 };   // 경로 끝 — 관 구멍 안(수직 링크 모서리 0.0148 < rIn 0.018)
export const TEETH = 12;
export const TOOTH = (2 * Math.PI) / TEETH;
export const REST_A = (41.6 * Math.PI) / 180;  // 멈춤쇠 팔 회전각 — 팔이 −x로 뻗어 팁은 피벗에서 −138.4°(바퀴 쪽)를 가리킨다
export const ROCK = (6 * Math.PI) / 180;

const D2R = Math.PI / 180;
const arcStart = { x: C.x + RC * Math.cos(A0 * D2R), y: C.y + RC * Math.sin(A0 * D2R) };
const arcEnd = { x: C.x + RC * Math.cos(A1 * D2R), y: C.y + RC * Math.sin(A1 * D2R) };
export const LEG_L = Math.hypot(arcStart.x - PILE.x, arcStart.y - PILE.y);
export const ARC_LEN = RC * ((A0 - A1) * D2R);
export const LEG_R = Math.hypot(MOUTH.x - arcEnd.x, MOUTH.y - arcEnd.y);
export const DROP = MOUTH.y - HOLE.y; // 관 입구에서 구멍 안까지 수직 내려감
export const LB = LEG_L + ARC_LEN + LEG_R + DROP; // 구경 전체 길이
export const PITCH = LB / 25; // 사슬 링크 간격(구경을 25등분 — 이음새 빈칸이 생기지 않게)

/** 바퀴 각(라디안) — c 0~3 감음(S) · 3~4.5 멈춤 · 4.5~6 뒤돌림 떨림(멈춤쇠가 다시 물림) */
export function wheelTheta(t: number): number {
  const c = mod(t, T);
  if (c < 3) return smooth(c / 3) * THETA_MAX;
  if (c < 4.5) return THETA_MAX;
  const u = (c - 4.5) / 1.5;
  return THETA_MAX - JIG * 4 * smooth(u) * (1 - smooth(u));
}
/** 감는 중인지(멈춤쇠 흔들림 여부) */
export const isWinding = (t: number): boolean => mod(t, T) < 3;
/** 멈춤쇠 팔 각(라디안) — 감는 동안 이 하나 지날 때 흔들리고, 멈춤 때 물림 */
export function pawlAngle(t: number, theta: number): number {
  const rock = isWinding(t) ? Math.sin((Math.PI * mod(theta, TOOTH)) / TOOTH) * ROCK : 0;
  return REST_A + rock;
}
/** 닻 몸통 아래 y */
export const anchorH = (theta: number): number => ANCHOR0 + theta * RR;
/** 감은 양 0~1 */
export const windU = (theta: number): number => clamp(theta / THETA_MAX, 0, 1);

/** 구경 위 s(0~LB) 의 자리와 접선 각(라디안) — s 0 이 뭉치, LB 가 도립관 입구 */
export function pathPoint(s: number): { x: number; y: number; a: number } {
  const ss = mod(s, LB);
  if (ss < LEG_L) {
    const t = ss / LEG_L;
    return {
      x: PILE.x + (arcStart.x - PILE.x) * t,
      y: PILE.y + (arcStart.y - PILE.y) * t,
      a: Math.atan2(arcStart.y - PILE.y, arcStart.x - PILE.x)
    };
  }
  if (ss < LEG_L + ARC_LEN) {
    const phi = A0 * D2R - (ss - LEG_L) / RC;
    return { x: C.x + RC * Math.cos(phi), y: C.y + RC * Math.sin(phi), a: Math.atan2(-Math.cos(phi), Math.sin(phi)) };
  }
  if (ss < LEG_L + ARC_LEN + LEG_R) {
    const t = (ss - LEG_L - ARC_LEN) / LEG_R;
    return {
      x: arcEnd.x + (MOUTH.x - arcEnd.x) * t,
      y: arcEnd.y + (MOUTH.y - arcEnd.y) * t,
      a: Math.atan2(MOUTH.y - arcEnd.y, MOUTH.x - arcEnd.x)
    };
  }
  const t = (ss - LEG_L - ARC_LEN - LEG_R) / DROP;
  return { x: MOUTH.x + (HOLE.x - MOUTH.x) * t, y: MOUTH.y + (HOLE.y - MOUTH.y) * t, a: -Math.PI / 2 };
}

/** 자동 주기 상태 */
export function state176(t: number): { theta: number; h: number; pawl: number; winding: boolean } {
  const theta = wheelTheta(t);
  return { theta, h: anchorH(theta), pawl: pawlAngle(t, theta), winding: isWinding(t) };
}

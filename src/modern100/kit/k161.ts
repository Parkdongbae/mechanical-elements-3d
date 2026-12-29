// 161 방아쇠 분무기 — 식(three 없음). 설계표 docs/modern100-sheets/161.md
// 옆모습. 방아쇠(지레)를 쥐면 윗팔이 피스톤 로드의 앞판 귀를 내려누르고, 떼면 복귀 용수철이 되돌린다.
// du 부호로 두 구슬 밸브가 갈린다: 누르면 나가는 구슬, 되돌리면 들어가는 구슬이 열린다. 소리 없음.
export const T = 3;
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

/** 방아쇠 지레 걸치축 (세계 x, y) — 머리 앞 아래 */
export const C: [number, number] = [0.26, 0.84];
/** 피스톤 로드 끝(지레 접점) — 쉼 자리(세계) */
export const L0: [number, number] = [0.08, 0.97];
/** 방아쇠 손가락 걸이 끝(세계) */
export const G0: [number, number] = [0.14, 0.6];
export const PSI_MAX = 14;          // 누름 각(도, 반시계 +) — 걸이 끝이 머리 쪽으로 오른다
export const VALVE_LIFT = 0.012;    // 구슬이 시트에서 뜨는 거리(칸)
export const SPRING_LEN = 0.085;    // 복귀 용수철 쉼 길이(칸)
export const CYL_R = 0.04;          // 실린더 반지름(칸)
export const NOZZLE_R = 0.008;      // 노즐 구멍 반지름(칸)

/** 자동 시간표: c 0~1 누름(S) · 1~1.6 유지 · 1.6~2.6 복귀(S) · 2.6~3 쉼 */
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < 1) return smooth(c / 1);
  if (c < 1.6) return 1;
  if (c < 2.6) return 1 - smooth((c - 1.6) / 1);
  return 0;
}

/** 방아쇠 각(도) — 0 → +14 직선 보관(반시계 + 가 누름) */
export const leverAngle = (u: number): number => PSI_MAX * clamp(u, 0, 1);

/** 점 p를 걸치축 C 둘레로 deg(도)만큼 돌린 자리 */
export function aboutC(p: [number, number], deg: number): [number, number] {
  const a = deg * DEG;
  const dx = p[0] - C[0];
  const dy = p[1] - C[1];
  return [C[0] + dx * Math.cos(a) - dy * Math.sin(a), C[1] + dx * Math.sin(a) + dy * Math.cos(a)];
}

/** 피스톤 로드 끝의 y(누름 간 만큼 내려간 자리) */
export const rodY = (u: number): number => aboutC(L0, leverAngle(u))[1];

/** 피스톤 행정 = 쉼 자리 y − 누름 자리 y (계산값 0 ~ 0.0474) */
export const stroke = (u: number): number => L0[1] - rodY(u);

/** 복귀 용수철 길이(칸) — 쉼 0.085 → 누름 0.0376 */
export const springLen = (u: number): number => SPRING_LEN - stroke(u);

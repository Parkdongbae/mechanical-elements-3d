// 165 전자석 스위치(릴레이) — 식(three 없음). 설계표 docs/modern100-sheets/165.md
// 나이프 스위치를 닫으면(작은 회로) 코일이 쇠심을 자석으로 만들어 쇠판을 끌어내리고, 쇠판 끝의 구리 다리가
// 두 고정 접점을 이어(큰 회로) 전구가 켜진다. 스위치를 열면 자석 힘이 사라지고 꼬리의 당김 용수철이 쇠판을 든다.
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 6; // 자동 주기(초)
/** 나이프 스위치 날이 물림쇠에 들어가 회로가 닫히는 문턱 */
export const P_SW = 0.8;

/** 자동: 날의 닫힘 정도 p(0 = 열림 40°, 1 = 끝까지) — 0~0.8 쉼 · 0.8~1.6 닫기 · ~3.8 닫힌 채 · ~4.6 열기 · ~6 쉼 */
export const T_CLOSE0 = 0.8;
export const T_CLOSE1 = 1.6;
export const T_OPEN0 = 3.8;
export const T_OPEN1 = 4.6;
export function press(t: number): number {
  const c = mod(t, T);
  if (c < T_CLOSE0) return 0;
  if (c < T_CLOSE1) return smooth((c - T_CLOSE0) / (T_CLOSE1 - T_CLOSE0));
  if (c < T_OPEN0) return 1;
  if (c < T_OPEN1) return 1 - smooth((c - T_OPEN0) / (T_OPEN1 - T_OPEN0));
  return 0;
}
export const coilOn = (p: number): boolean => clamp(p, 0, 1) >= P_SW - 1e-9;
/** smooth(u) = v 인 u */
const invSmooth = (v: number): number => 0.5 - Math.sin(Math.asin(1 - 2 * v) / 3);
/** 날이 물리는 시각 · 빠지는 시각 */
export const T_ON = T_CLOSE0 + (T_CLOSE1 - T_CLOSE0) * invSmooth(P_SW);
export const T_OFF = T_OPEN0 + (T_OPEN1 - T_OPEN0) * invSmooth(1 - P_SW);
/** 쇠판이 끌려 내려온 비율 m(0 = 들림, 1 = 쇠심에 붙음) — 닫힌 조금 뒤 빨라지며 붙고, 끊긴 조금 뒤 용수철이 든다 */
export const PULL_DELAY = 0.15;
export const PULL_TIME = 0.35;
export const BACK_DELAY = 0.12;
export const BACK_TIME = 0.4;
export function magAuto(t: number): number {
  const c = mod(t, T);
  const a = T_ON + PULL_DELAY;
  if (c < a) return 0;
  if (c < a + PULL_TIME) return ((c - a) / PULL_TIME) ** 2; // 가까울수록 자석 힘이 커져 빨라진다
  const b = T_OFF + BACK_DELAY;
  if (c < b) return 1;
  if (c < b + BACK_TIME) return 1 - smooth((c - b) / BACK_TIME);
  return 0;
}

// ───────────── 치수(모델 단위) ─────────────
export const PIVX = -0.46; // 쇠판이 도는 곳(ㄴ자 쇠틀 기둥의 바깥 위 모서리)
export const PIVY = 0.86;
export const GAM0 = 9; // 쉴 때 쇠판이 들린 각(도) — 붙으면 0(수평)
export const gamma = (m: number): number => GAM0 * (1 - clamp(m, 0, 1));
/** 접점이 붙는 문턱 — 쇠판이 수평(쇠심에 붙음)일 때만 */
export const lampOn = (m: number): boolean => m >= 0.995;

/** 쇠판 로컬 (x, y)의 세계 (x, y) */
export function armPoint(m: number, x: number, y: number): [number, number] {
  const a = gamma(m) * DEG;
  return [PIVX + x * Math.cos(a) - y * Math.sin(a), PIVY + x * Math.sin(a) + y * Math.cos(a)];
}

export const CORE_X = -0.08; // 쇠심·코일 축
export const CORE_TOP = 0.858;
export const CONTACT_X: [number, number] = [0.8, 0.94]; // 접점 단추의 쇠판 로컬 x
export const CONTACT_Y = -0.095; // 접점 단추 아래 끝(로컬 y)
export const POST_TOP = PIVY + CONTACT_Y; // 고정 접점 윗면

export const SPRING_PIN: [number, number] = [-0.17, -0.012]; // 쇠판 꼬리 밑 걸이 핀(로컬)
export const SPRING_FOOT: [number, number] = [-0.63, 0.3]; // 바닥판 걸이 핀(세계)
export function springLen(m: number): number {
  const [x, y] = armPoint(m, SPRING_PIN[0], SPRING_PIN[1]);
  return Math.hypot(x - SPRING_FOOT[0], y - SPRING_FOOT[1]);
}

// 나이프 스위치
export const KNIFE_HX = -1.19;
export const KNIFE_Y = 0.29;
export const KNIFE_Z = 0.5;
export const KNIFE_JAW = 0.33; // 경첩에서 물림쇠까지
export const leverDeg = (p: number): number => 40 * (1 - Math.min(clamp(p, 0, 1) / P_SW, 1));

// 147 기타 줄감개 — 식(three 없음). 설계표 docs/modern100-sheets/147.md
// n = 돌림 단추를 돌린 바퀴 수. 단추·벌레 나사 rotation.x = +2πn, 바퀴·기둥 rotation.z = −2πn/15.
export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;

/** 자동 되풀이 주기(초) */
export const PERIOD = 12;
/** 조작 범위(단추 바퀴 수) */
export const N_MAX = 4;
/** 벌레 바퀴의 이 수 = 단추 15바퀴에 기둥 1바퀴 */
export const TEETH = 15;
/** 나사산 가운데선: x = C_LEAD · φ(φ 는 +y 에서 +z 쪽으로 잰 각). 리드 = 2π·C_LEAD = .1257 */
export const C_LEAD = 0.02;
export const LEAD = TAU * C_LEAD;
/** 줄감개 기둥 반지름·감긴 줄 고리 반지름 */
export const POST_R = 0.12;
export const WRAP_R = 0.132;
/** 줄이 기둥에서 내려오는 점(위)과 너트(아래)의 y */
export const STR_TOP = 1.7;
export const STR_NUT = 0.6;
export const STR_X = -0.132;
export const STR_Z = 0.384;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** 부드러운 0→1 */
export function S(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}
/** S 의 도함수 */
export function dS(u: number): number {
  const x = clamp(u, 0, 1);
  return 6 * x * (1 - x);
}

export const wrapc = (t: number): number => ((t % PERIOD) + PERIOD) % PERIOD;

/** 자동: 단추를 돌린 바퀴 n(c). 이음매 n(0) = n(12) = 0 */
export function nAuto(t: number): number {
  const c = wrapc(t);
  if (c < 1) return 0;
  if (c < 4) return N_MAX * S((c - 1) / 3);
  if (c < 8) return N_MAX;
  if (c < 11) return N_MAX * (1 - S((c - 8) / 3));
  return 0;
}

/** 자동으로 줄을 튕기는 때(주기 안의 초) */
export const PLUCKS = [0.5, 4.5, 9.5] as const;

/** 자동: 가장 최근에 튕긴 뒤 경과 τ(없으면 아주 큼) 와 튕김 번호(되풀이를 가로질러 늘어남) */
export function autoPluck(t: number): { tau: number; k: number } {
  const cyc = Math.floor(t / PERIOD);
  const c = wrapc(t);
  let last = PLUCKS[PLUCKS.length - 1]! - PERIOD;
  let cnt = 0;
  for (const p of PLUCKS) {
    if (c >= p) {
      last = p;
      cnt++;
    }
  }
  return { tau: c - last, k: cyc * PLUCKS.length + cnt };
}

/** 기둥 각(도) — 앞에서 보아 시계(−)로 감는다 */
export const postDeg = (n: number): number => (-360 * n) / TEETH;
/** 줄의 당김(처음의 배) */
export const tension = (n: number): number => 1 + 0.0636 * n;
/** 소리 높이(Hz) */
export const pitch = (n: number): number => 175 * Math.sqrt(tension(n));
/** 기둥에 감긴 줄 길이 */
export const wound = (n: number): number => (WRAP_R * TAU * n) / TEETH;
/** 쉬는 자리 y0 에 있던 줄 표시가 기둥 쪽(위)으로 옮겨 간 양 */
export const markShift = (y0: number, n: number): number => (wound(n) * (y0 - STR_NUT)) / (STR_TOP - STR_NUT);

/** 줄 떨림이 사라지는 시간 */
export const VIB_END = 1.2;
/** 튕긴 뒤 τ 초, 높이 y 에서 줄의 x 어긋남(진폭 1 기준). τ < 0 또는 ≥ VIB_END 이면 0 */
export function vib(y: number, tau: number): number {
  if (tau < 0 || tau >= VIB_END) return 0;
  return 0.05 * Math.sin((Math.PI * (y - STR_NUT)) / (STR_TOP - STR_NUT)) * Math.exp(-3 * tau) * Math.sin(TAU * 6 * tau);
}

/** 조작: 단추를 돌리는 시간 */
export const turnTime = (dn: number): number => 0.3 + Math.abs(dn) / 1.5;
/** 자동으로 돌아갈 때 걸리는 가장 짧은 시간(실제는 max(이 값, turnTime(돌릴 양))) */
export const RETURN_T = 0.6;

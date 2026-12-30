// 193 땅 흔들림을 끊는 받침 — 식·치수(three 없음). 설계표 docs/modern100-sheets/193.md
// 자동 움직임 한 바퀴(12초): 조용 → 지진이 커짐 → 세게 흔듦 → 잦아듦 → 제자리.
// 받침 아래 철판은 땅을, 위 철판은 건물을 따라가고, 그 차이를 고무 층 6장이 똑같이 나눠 비틀린다(전단).
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const T_CYCLE = 12; // 자동 한 바퀴(초)
export const T_WAVE = 2; // 땅이 한 번 왔다 가는 시간(초)
export const A_STD = 0.1; // 표준 진폭(quake 50)
export const CUT = 0.25; // 받침 위 건물에 전해지는 비율(모형 값)
export const LEAN = 1.2; // 받침 없는 건물의 지붕이 땅보다 더 휘는 비율(과장)

// ── 받침 치수 ──
export const R_RUB = 0.13; // 고무 바깥 반지름
export const R_SHIM = 0.116; // 속 철판 반지름
export const N_RUB = 6; // 고무 층 수
export const H_RUB = 0.019; // 고무 한 장
export const H_SHIM = 0.008; // 속 철판 한 장
export const Y_PED = 0.36; // 받침 기둥 윗면 = 아래 덮개판 바닥
export const H_FL = 0.03; // 덮개판 두께
export const Y_RUB = Y_PED + H_FL; // 고무 쌓기 바닥
export const H_STACK = N_RUB * H_RUB + (N_RUB - 1) * H_SHIM;
export const Y_TOPFL = Y_RUB + H_STACK; // 위 덮개판 바닥
export const Y_SLAB = Y_TOPFL + H_FL; // 건물 밑판 바닥
export const Y_FLOOR = Y_SLAB + 0.066; // 1층 바닥(= 바깥 땅 높이)
export const Y_ROOF = Y_FLOOR + 0.94; // 지붕 윗면

const smooth = (x: number): number => {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
};

/** 자동 시연의 지진 세기(0~1) */
export function envelope(t: number): number {
  const u = ((t % T_CYCLE) + T_CYCLE) % T_CYCLE;
  return smooth((u - 1) / 2) * (1 - smooth((u - 8.5) / 2.5));
}

/** 땅의 옆 움직임 모양(−1~1) */
export const wave = (t: number): number => Math.sin((2 * Math.PI * (t - 1)) / T_WAVE);

/** 진폭 — quake 50 이 표준 */
export const ampOf = (quake: number): number => A_STD * (quake / 50);

export const buildOf = (ground: number): number => ground * CUT;

/** 고무 i 번 장의 아래 높이 */
export const rubberY = (i: number): number => Y_RUB + i * (H_RUB + H_SHIM);

/** 고무 i 번 장의 아랫면이 밀려난 양(0 = 땅 철판). i = N_RUB 이면 맨 윗면 */
export const shiftAt = (i: number, ground: number, build: number): number => ground + ((build - ground) * i) / N_RUB;

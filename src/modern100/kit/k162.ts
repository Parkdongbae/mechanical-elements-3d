// 162 케이블 타이 — 식(three 없음). 설계표 docs/modern100-sheets/162.md
// 옆모습. 꼬리를 당기면 띠가 머리 슬롯을 지나 루프가 줄어들고, 이가 혀에 걸려 한쪽으로만 지나간다.
// 풀림은 해제 레버가 열릴 때만(재사용형). 묶음 3가닥은 띠 안면에 내접한 삼각형. 소리 없음.
export const T = 4;
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const LC: [number, number] = [-0.05, 0.313]; // 루프 중심
export const LOOP_R0 = 0.133;    // 루프 바깥 반지름(느슨, 칸)
export const LOOP_R1 = 0.12;     // 루프 바깥 반지름(조임, 칸)
export const BAND_T = 0.012;     // 띠 두께(칸)
export const CABLE_R = 0.05;     // 케이블 가닥 반지름(칸)
export const FREE0 = 0.02;       // 머리 위 빠진 끝(느슨, 칸)
export const PITCH = 0.018;      // 이 피치(칸)
export const PAWL_MAX = 8;       // 혀 쓸림 각(도)
export const PAWL_BACK = 14;     // 레버 열렸을 때 혀가 비켜드는 각(도)
export const LEV_MAX = 26;       // 해제 레버 최대 각(도)
export const TAIL_LEN = 0.26;    // 꼬리 길이(칸) — 고정, 위치가 오르내린다

/** 자동 시간표: u(조임) — c 0~1.5 조임(S) · 1.5~2.5 잡힘 · 2.5~3.6 풀림(S) · 3.6~4 쉼 */
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < 1.5) return smooth(c / 1.5);
  if (c < 2.5) return 1;
  if (c < 3.6) return 1 - smooth((c - 2.5) / 1.1);
  return 0;
}
/** 자동 시간표: v(해제 레버) — c 2.5~2.9 열림(S) · 2.9~3.3 열린 채 · 3.3~3.7 닫힘(S) · 그 외 0 */
export function vAt(t: number): number {
  const c = mod(t, T);
  if (c < 2.5) return 0;
  if (c < 2.9) return smooth((c - 2.5) / 0.4);
  if (c < 3.3) return 1;
  if (c < 3.7) return 1 - smooth((c - 3.3) / 0.4);
  return 0;
}

/** 루프 바깥 반지름 — u 0(느슨) → 1(조임) */
export const loopR = (u: number): number => LOOP_R0 + (LOOP_R1 - LOOP_R0) * clamp(u, 0, 1);
/** 조임 진행 = 반지름 줄음 × π (꼬리가 머리를 더 지나간 길이, 칸) */
export const travel = (u: number): number => (LOOP_R0 - loopR(u)) * Math.PI;
/** 머리 위 빠진 끝 길이 — 조일수록 길어진다 */
export const freeLen = (u: number): number => FREE0 + travel(u);
/** 혀 쓸림 각 — 진행을 피치로 나눈 자리걸이(톱니마다 0 → PAWL_MAX) */
export const pawlSaw = (u: number): number => PAWL_MAX * (mod(travel(u), PITCH) / PITCH);
/** 해제 레버 각(도) */
export const leverAngle = (v: number): number => LEV_MAX * clamp(v, 0, 1);
/** 묶음 3가닥 중심 — 루프 중심 두레 삼각형, 반지름 ρ = 안지름 − 0.05 (늘 띠 안면에 닿는다) */
export function cableCenters(u: number): [number, number][] {
  const rho = loopR(u) - BAND_T - CABLE_R;
  return [90, 210, 330].map((d) => d * DEG).map((ang) => [LC[0] + rho * Math.cos(ang), LC[1] + rho * Math.sin(ang)] as [number, number]);
}

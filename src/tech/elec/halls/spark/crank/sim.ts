// ★ 손으로 돌려 불 켜기의 셈 — docs/tech-values-elec-2.md R-01 의 꼴 그대로(체험용 숫자).
//   만든 전압 = 1.2 V × 1초 바퀴 수(0 ~ 2.5)
//   빨간 발광 다이오드: 맞는 방향이고 전압이 2.0 V 를 넘으면 켜짐. 전류 = (전압 − 2.0) ÷ 100 Ω, 밝기 = 전류 ÷ 20 mA
//   작은 전구: 10 Ω, 밝기 = 전압² ÷ 10 ÷ 0.9(방향 무관)
//   전지를 이으면 같은 관계를 거꾸로: 바퀴 수 = 전지 전압 ÷ 1.2(3 V → 2.5, 1.5 V → 1.25), 전지 방향을 바꾸면 반대로 돎

export const K = 1.2;
export const MAX_RPS = 2.5;
export const V_LED = 2.0;

export const volts = (rps: number): number => K * Math.abs(rps);
/** 발광 다이오드 전류(A). dir 1 = 맞는 방향 */
export const ledAmps = (v: number, dir: number): number => (dir > 0 && v > V_LED ? (v - V_LED) / 100 : 0);
/** 밝기 0 ~ 1 */
export const ledGlow = (v: number, dir: number): number => Math.min(1, ledAmps(v, dir) / 0.02);
export const bulbGlow = (v: number): number => Math.min(1, (v * v) / 10 / 0.9);
export const motorRps = (v: number, dir: number): number => (v / K) * dir;
/** 전구가 켜졌다고 보는 밝기(이보다 어두우면 「아주 어두워요」) */
export const BULB_SEEN = 0.15;

// 166 마이크 — 식(three 없음). 설계표 docs/modern100-sheets/166.md
// 다이나믹 마이크: 소리(공기 압력)의 마루가 진동판에 닿을 때 진동판이 가장 깊이 밀리고(x+), 붙은 코일이
// 자석 틈에서 같이 움직인다. 전기 신호는 코일이 움직이는 빠르기에 비례한다(전자유도) → −sin.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 4;        // 소리 크기의 주기(초) — FREQ × T 가 정수라 매끈하게 되풀이된다
export const AMP = 0.025;  // 진동판 떨림 진폭(칸) — 실물보다 훨씬 크게
export const FREQ = 1.5;   // 떨림 빠르기(회/초) — 실물보다 훨씬 느리게
export const LAMBDA = 0.2; // 소리 마루 사이 간격(칸)
export const X_HIT = -1.215;   // 소리 마루가 진동판 앞에 닿는 x
export const X_START = -1.95;  // 소리 마루가 나타나는 x
export const WAVES = 4;        // 동시에 보이는 마루 수(최대)
export const SIG_V = 2.4;      // 전선 위 신호 그림이 나아가는 빠르기(칸/초) — 실제 전기 신호는 거의 순식간
export const SPK_DELAY = 1.3;  // 증폭기 스피커가 따라 떠는 늦음(초) = 전선 길이 ÷ SIG_V

/** 소리 크기 e — c 0~1.2 커짐 · 1.2~2 큰 소리 · 2~3.2 작아짐 · 3.2~4 쉼 */
export function env(t: number): number {
  const c = mod(t, T);
  if (c < 1.2) return smooth(c / 1.2);
  if (c < 2) return 1;
  if (c < 3.2) return 1 - smooth((c - 2) / 1.2);
  return 0;
}

/** 진동판·코일의 x 변위(+ = 안쪽으로 밀림) */
export const vibX = (e: number, t: number): number => AMP * clamp(e, 0, 1) * Math.cos(2 * Math.PI * FREQ * t);
/** 코일에 생기는 전기 신호(−1~1) — 코일 빠르기에 비례 */
export const signalV = (e: number, t: number): number => -clamp(e, 0, 1) * Math.sin(2 * Math.PI * FREQ * t);
export const signalOn = (e: number): boolean => e > 0.05;

export interface Wave {
  x: number;    // 마루의 x
  amp: number;  // 그 마루의 세기(닿는 순간의 소리 크기)
  on: boolean;
}

/** t 초에 날아오고 있는 소리 마루들. manual 이 null 이 아니면 모든 마루의 세기가 그 값 */
export function waves(t: number, manual: number | null): Wave[] {
  const out: Wave[] = [];
  const n0 = Math.ceil(t * FREQ);
  for (let i = 0; i < WAVES; i++) {
    const n = n0 + i;
    const x = X_HIT - LAMBDA * (n - t * FREQ);
    const amp = manual ?? env(n / FREQ);
    out.push({ x, amp, on: x >= X_START && signalOn(amp) });
  }
  return out;
}

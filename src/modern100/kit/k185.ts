// 185 돌 깨는 턱 분쇄기 — 식(three 없음). 설계표 docs/modern100-sheets/185.md
// 편심 축이 돌면(φ) 연결봉이 움직이는 턱의 아래끝을 밀어 턱이 흔들리고(θ), 돌이 깨진다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

export const T = 4;            // 편심 축 주기(초)
export const JAW_MAX = 6;      // 턱 흔들림 각(도, 100%)
export const PIVOT: [number, number] = [-0.18, 0.64]; // 움직이는 턱 피벗
export const ARM = 0.40;       // 움직이는 턱 길이
export const REST = 15;        // 쉼 방향(수직에서 기움, 도)
export const ECC: [number, number] = [-0.26, 0.31]; // 편심 디스크 중심(앞쪽 z 0.07)
export const E = 0.03;         // 편심(구멍 어긋남)

/** 편심 축 각의 진행 변수 u(0~1) — 시간 또는 조작 */
export function uOf(t: number): number {
  return mod(t, T) / T;
}

export interface Pose185 {
  phi: number;          // 편심 축 각(라디안)
  th: number;           // 턱 흔들림 각(라디안)
  jawEnd: [number, number]; // 턱 아래끝 (x, y)
  pin: [number, number];    // 편심 핀 (x, y)
  rodLen: number;       // 연결봉 길이
  stones: { travel: number; x: number; y: number; big: boolean }[]; // 돌 세 개
}

/** 편심 핀 + 턱 각 → 자세(로컬 좌표) */
export function state185(u: number, jaw: number): Pose185 {
  const phi = 2 * Math.PI * u;
  const th = ((JAW_MAX * jaw) / 100) * (0.5 + 0.5 * Math.sin(phi));
  const a = (REST + th) * (Math.PI / 180);
  const jawEnd: [number, number] = [PIVOT[0] + ARM * Math.sin(a), PIVOT[1] - ARM * Math.cos(a)];
  const pin: [number, number] = [ECC[0] + E * Math.cos(phi), ECC[1] + E * Math.sin(phi)];
  const rodLen = Math.hypot(jawEnd[0] - pin[0], jawEnd[1] - pin[1]);
  // 돌 세 개: travel 0~3 큰 돌 하강(0.58→0.32), 3~4 조각 낙하(0.32→0.305), 주기마다 입구 복귀
  const stones = [0, 1, 2].map((k) => {
    const travel = mod(u * 3 + k, 4);
    if (travel < 3) return { travel, x: 0.02, y: 0.58 - 0.0867 * travel, big: true };
    return { travel, x: 0.02, y: 0.32 - 0.015 * (travel - 3), big: false };
  });
  return { phi, th, jawEnd, pin, rodLen, stones };
}

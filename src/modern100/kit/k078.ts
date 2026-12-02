// 078 컨테이너 잠금쇠 — 공용 식. 설계표 docs/modern100-sheets/078.md 의 「움직임」 절.
// 시각만의 닫힌 식(T=15초). c = mod(t,15), Q = 5차 매끄러운 스텝.
export const U12 = 0.9; // 1·2단계: 빈 틀이 올라간 높이
export const H12 = 0.3; // 1·2단계: 컨테이너를 든 높이
export const G12 = 0.06; // 1·2단계: 어깨의 처음 틈
export const U0 = 0.55; // 0단계 값들(작은 부품 0.11배에 맞춤)
export const H0 = 0.75;
export const G0 = 0.0066; // 0.06 × 0.11

/** 5차 스텝 u³(10−15u+6u²), u는 0~1로 자름 */
export function Q(u: number): number {
  const x = Math.max(0, Math.min(1, u));
  return x * x * x * (10 - 15 * x + 6 * x * x);
}

export const mod15 = (t: number): number => t - Math.floor(t / 15) * 15;

/** 틀의 높이 F */
export function frameY(c: number, U: number, H: number, g: number): number {
  return (
    U * (1 - Q((c - 0.8) / 2.0)) +
    g * (Q((c - 5.2) / 0.4) - Q((c - 10.0) / 0.4)) +
    H * (Q((c - 5.6) / 1.8) - Q((c - 8.2) / 1.8)) +
    U * Q((c - 12.3) / 2.0)
  );
}

/** 컨테이너의 높이 C */
export function contY(c: number, H: number): number {
  return H * (Q((c - 5.6) / 1.8) - Q((c - 8.2) / 1.8));
}

/** 머리의 각 A(도) */
export function headDeg(c: number): number {
  return 90 * (Q((c - 3.2) / 1.2) - Q((c - 10.8) / 1.2));
}

export const DEG = Math.PI / 180;

// ───────── 조작(2026-12-02): 학생이 머리를 돌리고 틀을 올리고 내린다 ─────────
// 자동 움직임과 같은 부품·같은 g(어깨의 처음 틈). 규칙은 모두 높이만의 식이다.
//  rel = F − C (틀이 컨테이너보다 높은 정도). rel < g: 머리가 모서리 쇠 속에서 틈을 두고 쉼. rel = g: 어깨가 윗판 안쪽 면에 닿음.
//  g < rel < Rf: 머리가 윗판의 두께(구멍) 속을 지나는 중. rel ≥ Rf: 머리 끝이 윗판 위로 완전히 나옴.
//  Rf = 0.80(1·2단계) — 머리 끝 y 0.83 + F 가 윗판 윗면 1.63 에 닿는 높이(0단계는 0.11배).
export const ALIGN = 9; // 도. 구멍에 부딪히는 각은 9.2° 부터(설계표 검산 1)라 이보다 조금 작게 잡음(조작 막대는 1° 간격)
const MEPS = 1e-7;
export interface Man {
  F: number;
  C: number;
  A: number;
}
export interface ManCfg {
  g: number;
  Rf: number;
  Fmax: number;
  U: number;
}
export const manCfg = (stage: number): ManCfg =>
  stage === 0 ? { g: G0, Rf: 0.8 * (G0 / G12), Fmax: 1.3, U: U0 } : { g: G12, Rf: 0.8, Fmax: 0.9, U: U12 };

const clampTo = (v: number, d: number): number => Math.max(-d, Math.min(d, v));

/** 머리를 돌릴 수 있는가: 컨테이너에 무게가 걸리지 않고(C = 0), 머리가 구멍 속이 아닐 때(틈이 있거나 구멍 위) */
export function manCanTurn(s: Man, p: ManCfg): boolean {
  return s.C <= MEPS && (s.F < p.g - MEPS || s.F >= p.Rf - MEPS);
}

/** 한 걸음. tF·tA 는 가려는 틀 높이와 머리 각, dF·dA 는 이번에 움직일 수 있는 최대 거리 */
function manSub(s: Man, p: ManCfg, tF: number, tA: number, dF: number, dA: number): void {
  const f = Math.max(0, Math.min(p.Fmax, s.F + clampTo(tF - s.F, dF)));
  if (s.A <= ALIGN) {
    s.F = f;
    s.C = 0; // 나란한 머리는 구멍을 지나 빠져나온다
  } else if (s.C <= MEPS && s.F >= p.Rf - MEPS) {
    s.F = Math.max(f, p.Rf); // 엇갈린 머리는 구멍 위에서 멈춘다
    s.C = 0;
  } else {
    s.F = f; // 엇갈린 머리가 속에 있다: 어깨가 닿으면(rel = g) 컨테이너가 따라 올라온다
    s.C = Math.max(0, f - p.g);
  }
  if (manCanTurn(s, p)) s.A += clampTo(tA - s.A, dA);
}

/** 움직일 수 있는 양이 커도 규칙을 건너뛰지 않게 잘게 나눠 걷는다 */
export function manMove(s: Man, p: ManCfg, tF: number, tA: number, dF: number, dA: number): void {
  const n = Math.max(1, Math.min(800, Math.ceil(Math.max(dF / (p.g / 3), dA / 0.5))));
  for (let i = 0; i < n; i++) manSub(s, p, tF, tA, dF / n, dA / n);
}

export interface ManBlock {
  /** 0 없음, 1 무게가 걸려 막힘, 2 머리가 구멍 속이거나 어깨가 윗판에 닿아 막힘 */
  turn: 0 | 1 | 2;
  /** 엇갈린 머리가 구멍 위에서 틀이 더 내려가지 못함 */
  frame: boolean;
}
export function manBlocks(s: Man, p: ManCfg, tF: number, tA: number): ManBlock {
  let turn: 0 | 1 | 2 = 0;
  if (Math.abs(tA - s.A) > 1e-6) turn = s.C > MEPS ? 1 : manCanTurn(s, p) ? 0 : 2;
  const frame = s.A > ALIGN && s.C <= MEPS && s.F >= p.Rf - MEPS && tF < p.Rf - MEPS;
  return { turn, frame };
}

/** 단계를 바꿀 때 틀 높이를 (0, g, Rf, Fmax) 기준점을 따라 옮긴다: 틈·구멍 속·구멍 위가 그대로 유지된다 */
export function manRescale(s: Man, from: ManCfg, to: ManCfg): void {
  const carrying = s.C > MEPS;
  const f = s.F;
  const mapped =
    f <= from.g
      ? (f / from.g) * to.g
      : f <= from.Rf
        ? to.g + ((f - from.g) / (from.Rf - from.g)) * (to.Rf - to.g)
        : to.Rf + ((f - from.Rf) / (from.Fmax - from.Rf)) * (to.Fmax - to.Rf);
  s.F = mapped;
  s.C = carrying ? Math.max(0, mapped - to.g) : 0;
}

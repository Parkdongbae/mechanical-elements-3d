// 169 자동차 문 걸쇠 — 식(three 없음). 설계표 docs/modern100-sheets/169.md
// 고리는 문틀에 고정, 걸쇠 본체는 문짝 위. 문이 닫히면 고리가 갈퀴 입으로 들어와 갈퀴(반달판)를
// 시계 방향으로 돌려 삼키고, 멈춤쇠(갈퀴 띠 위 호 조각)가 되돌림을 막는다.
// 해제 레버가 열리면 멈춤쇠가 들려 갈퀴가 되돌아간다. 소리 없음.
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 4;                            // 자동 주기(초)
export const DOOR_OPEN = 32;                   // 문 열림 각(도)
export const HINGE: [number, number] = [0.52, 0.37];     // 경첩(평면 x·z)
export const STRIKER: [number, number] = [-0.165, 0.42]; // 고리 끝
export const MOUTH: [number, number] = [-0.02, 0.42];    // 걸쇠 입 중심(닫힌 자리)
export const CLAW_C: [number, number] = [0.12, 0.42];    // 갈퀴 걸치축
export const STEP1 = -13;                      // 예비잠금 갈퀴 각(도)
export const STEP2 = -35;                      // 완전잠금 갈퀴 각(도)
export const DET_LIFT = 0.035;                 // 멈춤쇠 들림(칸)
export const LEV_MAX = 26;                     // 해제 레버 최대 각(도)

/** 문 각(도) — u 0(열림) → 1(닫힘) */
export const doorAngle = (u: number): number => DOOR_OPEN * (1 - clamp(u, 0, 1));
/** 자동 시간표: u(문 닫힘) — c 0~1.5 닫힘(S) · 1.5~2.5 잠김 · 2.5~3.6 풀림(S) · 3.6~4 쉼 */
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < 1.5) return smooth(c / 1.5);
  if (c < 2.5) return 1;
  if (c < 3.6) return 1 - smooth((c - 2.5) / 1.1);
  return 0;
}
/** 자동 시간표: v(해제 레버) — c 2.5~2.9 들림(S) · 2.9~3.3 든 채 · 3.3~3.7 닫힘(S) · 그 외 0 */
export function vAt(t: number): number {
  const c = mod(t, T);
  if (c < 2.5) return 0;
  if (c < 2.9) return smooth((c - 2.5) / 0.4);
  if (c < 3.3) return 1;
  if (c < 3.7) return 1 - smooth((c - 3.3) / 0.4);
  return 0;
}
/** 갈퀴 각(도, 음 = 고리를 삼키는 방향) — 두 단계: u 0.35~0.65 예비잠금 · 0.8~1 완전잠금 */
export const clawAngle = (u: number): number => {
  const x = clamp(u, 0, 1);
  return STEP1 * smooth((x - 0.35) / 0.3) + (STEP2 - STEP1) * smooth((x - 0.8) / 0.2);
};
/** 멈춤쇠 들림(칸) — 레버가 열리면 갈퀴 띠 위에서 0.035 들린다 */
export const detentLift = (v: number): number => DET_LIFT * clamp(v, 0, 1);
/** 해제 레버 각(도) */
export const leverAngle = (v: number): number => LEV_MAX * clamp(v, 0, 1);
/** 점 p 를 경첩 주레 a(도) 돌린 자리(문이 열리면 문 끝이 +z 로 벌어짐) */
export function doorPos(p: [number, number], a: number): [number, number] {
  const r = a * DEG;
  const dx = p[0] - HINGE[0];
  const dz = p[1] - HINGE[1];
  return [HINGE[0] + dx * Math.cos(r) + dz * Math.sin(r), HINGE[1] - dx * Math.sin(r) + dz * Math.cos(r)];
}

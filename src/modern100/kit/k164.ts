// 164 노트북 자판의 가위 받침 — 식(three 없음). 설계표 docs/modern100-sheets/164.md
// 글쇠를 누르면 X 모양 두 팔이 눕혀지며 글쇠가 수평으로 내려오고, 팔 끝 돌기가 글쇠 아래 홈을
// 바깥으로 미끄러진다. 손을 떼면 고무 돌기가 글쇠를 밀어 올린다. 소리 없음.
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 4;          // 자동 주기(초)
export const STROKE = 0.12;  // 글쇠 스트로크(칸)
export const LA = 0.34;      // 한 팔 길이(칸)
export const A = 0.16;       // 아래 고정 핀 x(±)
export const PIV = 0.296;    // 팔 도는 축 높이
export const CAP0 = 0.5;     // 쉼 때 글쇠 바닥 높이

/** 누름 p — c 0~1.2 누름(S) · 1.2~2 누른 채 · 2~3.2 올라옴(S) · 3.2~4 쉼 */
export function press(t: number): number {
  const c = mod(t, T);
  if (c < 1.2) return smooth(c / 1.2);
  if (c < 2) return 1;
  if (c < 3.2) return 1 - smooth((c - 2) / 1.2);
  return 0;
}
/** 글쇠 바닥 높이 */
export const capBottom = (p: number): number => CAP0 - STROKE * clamp(p, 0, 1);
/** 팔의 높이(고정 핀 두레에서 글쇠 바닥까지) */
export const armH = (p: number): number => capBottom(p) - PIV;
/** 팔의 밀림(고정 핀에서 팔 끝까지 수평 거리) — 누르면 커진다(팔이 눕혀진다) */
export const armS = (p: number): number => Math.sqrt(LA * LA - armH(p) * armH(p));
/** 팔이 눕는 각(수평에서, 도) */
export const tiltDeg = (p: number): number => (Math.asin(armH(p) / LA) * 180) / Math.PI;
/** 왼팔 끝 돌기 x(오른쪽 홈) — 오른팔은 대칭 −pinX */
export const pinX = (p: number): number => -A + armS(p);
/** 도는 핀의 armB 로컬 x — 세계 x 0(두 팔의 교차점)에 오도록 */
export const pivotPinX = (p: number): number => A / Math.cos(tiltDeg(p) * DEG);
/** 도는 핀의 세계 높이 */
export const pivotY = (p: number): number => PIV + (A * armH(p)) / armS(p);
/** 고무 돌기 높이 — 윗면은 글쇠 바닥에 0.002 파고들고 바닥은 0.277에 고정 */
export const domeH = (p: number): number => capBottom(p) + 0.002 - 0.277;

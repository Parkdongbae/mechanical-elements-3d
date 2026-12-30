// 164 노트북 자판의 가위 받침 — 식(three 없음). 설계표 docs/modern100-sheets/164.md
// 두 팔(바깥 틀·안쪽 틀)은 길이가 같고 한가운데를 핀 하나로 이었다. 왼쪽 끝은 하나는 노트판, 하나는 글쇠에
// 걸려 제자리에서 돌고, 오른쪽 끝은 홈을 미끄러진다. 그래서 글쇠는 기울지 않고 곧게만 오르내린다.
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 4; // 자동 주기(초)

// 길이 단위: 1 = 약 16mm(글쇠 한 칸의 폭)
export const L = 0.7; // 팔의 두 끝 핀 사이
export const XL = -0.33; // 제자리에서 도는 끝(노트판·글쇠)의 x
export const YB = 0.33; // 아래 핀 축 높이
export const TH0 = 28; // 눌리지 않았을 때 팔 각(도) — 실물보다 크게
export const TH1 = 10; // 다 눌렀을 때 팔 각(도)
export const CLIP = 0.035; // 위 핀 축에서 글쇠 밑면까지
export const MEM_TOP = 0.289; // 접점 막 윗면
export const PLUNGER = 0.094; // 글쇠 밑 누름 기둥 길이
export const CONTACT_GAP = 0.02; // 두 접점 사이

/** 누름 p — c 0~1.2 누름(S) · 1.2~2 누른 채 · 2~3.2 올라옴(S) · 3.2~4 쉼 */
export function press(t: number): number {
  const c = mod(t, T);
  if (c < 1.2) return smooth(c / 1.2);
  if (c < 2) return 1;
  if (c < 3.2) return 1 - smooth((c - 2) / 1.2);
  return 0;
}

/** 팔이 눕는 각(수평에서, 도) */
export const tiltDeg = (p: number): number => TH0 + (TH1 - TH0) * clamp(p, 0, 1);
/** 위 핀 축 높이 */
export const pinTop = (p: number): number => YB + L * Math.sin(tiltDeg(p) * DEG);
/** 글쇠 밑면 높이 */
export const capUnder = (p: number): number => pinTop(p) + CLIP;
/** 미끄러지는 끝의 x */
export const slideX = (p: number): number => XL + L * Math.cos(tiltDeg(p) * DEG);
/** 두 팔을 잇는 가운데 핀 */
export const midX = (p: number): number => (XL + slideX(p)) / 2;
export const midY = (p: number): number => (YB + pinTop(p)) / 2;
/** 고무 돌기 꼭대기(누름 기둥 밑) */
export const domeTop = (p: number): number => capUnder(p) - PLUNGER;
/** 고무 돌기 속 꼭지의 길이 — 다 눌렀을 때 접점이 닿는 길이 */
export const NUB = domeTop(1) - (MEM_TOP - CONTACT_GAP);
/** 접점 막 윗장이 눌려 들어간 깊이 */
export const dimple = (p: number): number => clamp(MEM_TOP - (domeTop(p) - NUB), 0, CONTACT_GAP);
export const touching = (p: number): boolean => dimple(p) >= CONTACT_GAP - 0.0006;

// 화면에 적는 수치는 실물 크기(팔 11mm, 눕는 각 16° → 8°, 눌리는 깊이 약 1.5mm)
const RL = 11;
const realTh = (p: number): number => (16 - 8 * clamp(p, 0, 1)) * DEG;
export const depthMm = (p: number): number => RL * (Math.sin(realTh(0)) - Math.sin(realTh(p)));
export const slideMm = (p: number): number => RL * (Math.cos(realTh(p)) - Math.cos(realTh(0)));

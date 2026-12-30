// 153 딩동 초인종 — 식(three 없음). 설계표 docs/modern100-sheets/153.md 「업그레이드 결과」
// 좌표: 정면 x(오른쪽 +x)·y(위), 실내 쪽이 +z. 쇠막대는 x 로 미끄러진다. 두 쇠판은 막대 양옆에 세로로 서 있고 넓은 면 가운데를 맞는다.
// 실제 챠임처럼 쇠막대는 판을 친 다음 살짝 물러나(틈 GAP) 판이 울리게 둔다. 닿은 채 머물면 진동이 죽는다.
export const T = 6;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

export const CY = 1.6; // 쇠막대 축 높이(쇠판 가운데)
export const BAR_T = 0.035; // 쇠판 두께(x)
export const BAR_W = 0.15; // 쇠판 너비(z)
export const XL = -0.52; // 긴 쇠판(낮은 음) 치는 면
export const XR = 0.52; // 짧은 쇠판(높은 음) 치는 면
export const LBAR_H = 1.3; // 긴 쇠판 길이
export const SBAR_H = 0.96; // 짧은 쇠판 길이
export const NODE = 0.224; // 진동 마디: 양 끝에서 길이의 22.4% — 여기를 받친다
export const STROKE = 0.15; // 긴 판에 닿는 자리(0)에서 짧은 판에 닿는 자리까지
export const GAP = 0.015; // 친 뒤 물러나는 틈
export const DX_REST = GAP; // 뗀 채 쉬는 자리
export const DX_HELD = STROKE - GAP; // 누른 채 머무는 자리(당김 0.12)
export const ROD_LEN = XR - XL - STROKE; // 쇠막대 길이(양 끝 치는 촉 포함)
export const COIL_L = -0.08; // 전자석 감개틀 왼쪽 바깥면(용수철 받침)
export const COIL_R = 0.32; // 전자석 감개틀 오른쪽 바깥면
export const SPRING_L0 = 0.28; // 막대가 0 자리일 때 용수철 길이
export const DING_AT = 0.4; // 한 바퀴 안에서 짧은 판을 치는 시각
export const DONG_AT = 3.2; // 긴 판을 치는 시각
export const DING_F = 1310; // 짧은 판 음(높음)
export const DONG_F = 870; // 긴 판 음(낮음)

export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

/** 단추 누름 정도(= 전류) — 0~0.15초 누름, 2.8~2.95초 뗌 */
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < 0.15) return smooth(c / 0.15);
  if (c < 2.8) return 1;
  if (c < 2.95) return 1 - smooth((c - 2.8) / 0.15);
  return 0;
}

/** 자동 재생의 쇠막대 위치: 빨라지며 가서 치고, 살짝 튕겨 물러난다 */
export function dxAt(t: number): number {
  const c = mod(t, T);
  const sq = (v: number): number => clamp(v, 0, 1) ** 2;
  if (c < 0.1) return DX_REST;
  if (c < DING_AT) return DX_REST + (STROKE - DX_REST) * sq((c - 0.1) / (DING_AT - 0.1));
  if (c < 0.7) return STROKE - (STROKE - DX_HELD) * smooth((c - DING_AT) / 0.3);
  if (c < 2.85) return DX_HELD;
  if (c < DONG_AT) return DX_HELD * (1 - sq((c - 2.85) / (DONG_AT - 2.85)));
  if (c < 3.5) return DX_REST * smooth((c - DONG_AT) / 0.3);
  return DX_REST;
}

/** 단추는 스위치다: 절반 넘게 눌리면 접점이 닿아 전류가 흐른다(반쯤 흐르는 상태는 없다) */
export const onAt = (u: number): boolean => u >= 0.5;

/** 조작(단추)으로 정한 누름 정도에서 가라앉은 막대 자리 */
export const dxStill = (u: number): number => (onAt(u) ? DX_HELD : DX_REST);

export const springLen = (dx: number): number => SPRING_L0 - dx;

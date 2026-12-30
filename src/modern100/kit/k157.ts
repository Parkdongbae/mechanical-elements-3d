// 157 종이 구멍 뚫개(2공 펀치) — 식(three 없음). 설계표 docs/modern100-sheets/157.md
// x = 앞뒤(+x 가 손잡이 쪽), y = 높이, z = 좌우. 받침점 축은 z 방향, 뒤쪽 두 기둥이 받친다.
// 지레 아랫면이 두 칼의 둥근 머리를 누르고, 칼마다 감은 용수철이 칼과 지레를 밀어 올린다.
// 크기: 1 = 약 7.3cm (두 구멍 사이 80mm = 1.1). 종이는 A6(105 × 148mm).
export const T = 9;
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const P: [number, number] = [-0.55, 0.98]; // 받침점(세계 x, y)
export const A_REST = 10;                         // 쉼 때 지레 각(도, CCW +)
export const A_PRESS = -1;                        // 끝까지 눌렀을 때 각(도)
export const PIN_X = 0.25;                        // 칼 중심 x(받침점에서 0.80)
export const PIN_Z = 0.55;                        // 두 칼의 z = ±PIN_Z (사이 80mm)
export const PIN_R = 0.045;                       // 칼 반지름(머리의 둥근 꼭대기도 같다, 지름 6.5mm)
export const HOLE_R = 0.048;                      // 안내 구멍·받침 판 구멍·종이 구멍
export const UNDER = 0.05;                        // 지레 아랫면은 받침점보다 이만큼 아래(지레 로컬)
export const GRIP: [number, number] = [1.208, 0.07]; // 손잡이 윗면(지레 로컬) — 1.208 / 0.80 = 1.51
export const PIN_LEN = 0.489;                    // 칼 끝(날)에서 머리 목 윗면까지
export const COLLAR_H = 0.045;                    // 머리 목 두께
export const BOSS_TOP = 0.74;                     // 칼집(안내 토막) 윗면 = 용수철 아랫끝
export const DIE_TOP = 0.44;                      // 받침 판 윗면
export const PAPER_TOP = 0.456;                   // 종이 두 장 윗면
export const FLOOR = 0.21;                        // 바닥 통 안바닥
export const CHIP_H = 0.012;
export const STOP_X = 0.085;                      // 종이 끝이 닿는 뒷벽(구멍 가운데에서 12mm)
export const PAPER_W = 1.39;                      // 종이 깊이(약 101mm, A6 105mm)
export const PAPER_HZ = 1.02;                     // 종이 반너비(148mm / 2)
export const PULL = 0.62;                         // 뚫은 종이를 앞으로 빼는 거리(뒤 끝이 받침 판에 걸친다)
export const LIFT_DX = 0.1;                       // 들 때 손잡이 앞 끝을 비켜 더 앞으로
export const LIFT_DY = 4.4;                       // 화면 밖까지 드는 높이(세로로 긴 휴대전화에서도 위 창 뒤로 나간다)
export const HIDE_DY = 4.0;                       // 이보다 높으면 종이를 감춘다 — 새 종이로 바뀌는 순간이 보이지 않게

/** 자동 시간표: 0~1.2 종이 끼움 · 1.5~2.7 누름 · 2.7~3.5 누른 상태 · 3.5~4.5 용수철로 복귀 ·
 *  4.7~5.7 종이 빼기 · 5.7~6.8 뚫린 구멍 보기 · 6.8~7.8 가져감 · 7.8~9 새 종이 */
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < 1.5) return 0;
  if (c < 2.7) return smooth((c - 1.5) / 1.2);
  if (c < 3.5) return 1;
  if (c < 4.5) return 1 - smooth(c - 3.5);
  return 0;
}

/** smooth 의 거꾸로 — 조작을 끝내고 자동으로 이어 갈 때 같은 눌림의 시각을 찾는다 */
export function unsmooth(y: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (smooth(m) < y) lo = m;
    else hi = m;
  }
  return hi;
}

/** 조작 상태(눌림 u, 뚫었는가)와 이어지는 자동 시각 */
export function resumeAt(u: number, punched: boolean): number {
  if (!punched) return 1.5 + 1.2 * unsmooth(clamp(u, 0, 1));
  return 3.5 + unsmooth(1 - clamp(u, 0, 1));
}

/** 지레 각(도) — 눌림 정도 u 에 따라 */
export const leverAngle = (u: number): number => A_REST + (A_PRESS - A_REST) * clamp(u, 0, 1);

/** 지레 로컬 점 (lx, ly) 의 세계 좌표 */
export function world(lx: number, ly: number, aDeg: number): [number, number] {
  const a = aDeg * DEG;
  return [P[0] + lx * Math.cos(a) - ly * Math.sin(a), P[1] + lx * Math.sin(a) + ly * Math.cos(a)];
}

/** 칼 머리의 둥근 꼭대기 중심 높이 — 지레 아랫면 직선에 구가 꼭 닿는 자리 */
export function headY(u: number): number {
  const a = leverAngle(u) * DEG;
  return P[1] + ((PIN_X - P[0]) * Math.sin(a) - UNDER - PIN_R) / Math.cos(a);
}

/** 칼 끝(날) 높이 */
export const tipY = (u: number): number => headY(u) - PIN_LEN;

/** 손잡이 윗면(세계) */
export const gripTop = (u: number): [number, number] => world(GRIP[0], GRIP[1], leverAngle(u));

/** 용수철 길이 — 안내 통 윗면에서 칼 머리 목 아랫면까지 */
export const springLen = (u: number): number => headY(u) - COLLAR_H - BOSS_TOP;

/** 칼 끝이 종이 아랫면(받침 판 윗면)을 지나는 눌림 정도 — 이때 조각이 떨어져 나온다 */
export const U_CUT = ((): number => {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (tipY(m) > DIE_TOP) lo = m;
    else hi = m;
  }
  return hi;
})();

/** 자동에서 조각이 떨어져 나오는 때(초) */
export const C_CUT = ((): number => {
  let c = 1.5;
  while (uAt(c) < U_CUT) c += 0.001;
  return c;
})();

/** 종이의 자리: 앞으로 뺀 거리 dx, 들어 올린 높이 dy (끼운 자리가 0, 0) */
export function paperPose(c: number): [number, number] {
  if (c < 1.2) return [PULL * (1 - smooth(c / 1.2)), 0];
  if (c < 4.7) return [0, 0];
  if (c < 5.7) return [PULL * smooth(c - 4.7), 0];
  if (c < 6.8) return [PULL, 0];
  // 뚫은 종이를 위로 가져가고(화면 밖), 새 종이가 같은 길로 내려온다
  const k = c < 7.8 ? smooth(c - 6.8) : 1 - smooth((c - 7.8) / 1.2);
  return [PULL + LIFT_DX * Math.min(1, 6 * k), LIFT_DY * k];
}

/** 자동에서 종이에 구멍이 나 있는가(7.8 에 화면 밖에서 새 종이로 바뀐다) */
export const punchedAt = (c: number): boolean => c >= C_CUT && c < 7.8;

/** 조각(아랫면) 높이: 칼 끝에 밀려 내려갔다가, 칼이 멈춘 뒤 통 바닥의 조각 더미로 떨어진다 */
export const CHIP_REST = FLOOR + 3 * CHIP_H;
export const C_LAND = 3.0;
export function chipY(c: number): number {
  if (c < 2.7) return tipY(uAt(c)) - CHIP_H;
  const top = tipY(1) - CHIP_H;
  const k = clamp((c - 2.7) / (C_LAND - 2.7), 0, 1);
  return top + (CHIP_REST - top) * k * k;
}

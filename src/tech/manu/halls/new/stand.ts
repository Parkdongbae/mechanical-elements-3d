// 휴대 전화 거치대의 꼴 — new-cad(도면)와 ★ 제품 개발 과정이 함께 쓴다. 옆에서 본 꼴을 볼록한 조각 넷(바닥 판 · 기대는 판 · 턱 · 턱 끝)으로 둔다.
// 단위 mm(체험용 치수). +x = 화면이 향하는 앞, y = 위. 기대는 판은 뒤(−x)로 각도 a 만큼 누워 있고(90도 = 곧게 섬), 턱은 앞으로 튀어나와 바닥에서 떠 있다.

import { type V2, RAD } from './mech';

export const REAR = -60;
export const FRONT = 42;
/** 기대는 판의 길이·두께 */
const LEN = 92;
const T = 6;
/** 턱의 높이(바닥 판 윗면에서)·두께·앞으로 나온 길이 */
export const LEDGE_Y = 20;
const LEDGE_T = 5;
const LEDGE_L = 20;

/** 높이 y 에서 기대는 판 앞면의 x */
export function frontX(a: number, tb: number, y: number): number {
  const s = Math.sin(a * RAD);
  const c = Math.cos(a * RAD);
  return T * s - ((y - tb - T * c) * c) / s;
}

export function standPolys(a: number, tb: number): { base: V2[]; rest: V2[]; ledge: V2[]; lip: V2[] } {
  const s = Math.sin(a * RAD);
  const c = Math.cos(a * RAD);
  const at = (l: number, n: number): V2 => [-c * l + s * n, tb + s * l + c * n];
  const y0 = tb + LEDGE_Y;
  const fx = frontX(a, tb, y0 + LEDGE_T / 2);
  const end = frontX(a, tb, y0) + LEDGE_L;
  return {
    base: [[REAR, 0], [FRONT, 0], [FRONT, tb], [REAR, tb]],
    rest: [at(-Math.min(3, tb * 0.6), 0), at(LEN, 0), at(LEN, T), at(-Math.min(3, tb * 0.6), T)],
    ledge: [[fx - 3, y0], [end, y0], [end, y0 + LEDGE_T], [fx - 3, y0 + LEDGE_T]],
    lip: [[end - 4, y0], [end, y0], [end, y0 + LEDGE_T + 7], [end - 4, y0 + LEDGE_T + 7]]
  };
}
export const polyList = (p: ReturnType<typeof standPolys>): V2[][] => [p.base, p.rest, p.ledge, p.lip];
/** 가장 높은 곳 */
export const topOf = (p: ReturnType<typeof standPolys>): number => Math.max(...p.rest.map((q) => q[1]));
/** 턱 윗면(휴대 전화가 얹히는 높이) */
export const ledgeTop = (tb: number): number => tb + LEDGE_Y + LEDGE_T;

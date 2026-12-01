// 061 로봇의 나란한 집게 — 구동 식(시각만의 닫힌 식, T = 14 초)과 톱니 막대 윤곽.
// 설계표 docs/modern100-sheets/061.md · 좌표는 grip 로컬, 열린 자세(q = 0). 기어 20개·모듈 0.04 → 피치 반지름 0.40.
import { rackEdge113 } from '../../mm507/kit/k113';
import type { V2 } from '../../models/parts/geom';

export const T = 14; // 되풀이 주기(초)
export const Q_MAX = 0.36; // 손가락 하나가 안쪽으로 가는 최대 거리
export const RP = 0.40; // 기어 피치 반지름 = 막대 잇수 반지름. 막대 이동 = RP × |phi|
export const LIFT = 0.40; // 집게가 오르내리는 높이

/** 매끈한 단계 함수 S(x) = x²(3 − 2x), x 를 0~1 로 자른다 */
export const sm = (x: number): number => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

export interface State {
  c: number; // 주기 안의 시각(0~14)
  q: number; // 손가락 하나가 안쪽으로 간 거리. 위 막대 +q, 아래 막대 −q
  phi: number; // 기어의 각 = −q/RP (모일 때 시계 방향)
  h: number; // 집게가 올라간 거리(grip 의 세계 y = 1.88 + h)
  g: number; // 누르는 세기(그림용)
  bx: number; // 상자 가운데의 x(세계). 오른쪽 손가락이 닿은 다음에만 움직인다
  by: number; // 상자가 올라간 거리(세계). 4.6 ≤ c ≤ 9.0 에만 h
}

/** 시각 t(초)의 모든 값을 out 에 채운다(매 프레임 새 객체를 만들지 않는다) */
export function stateAt(t: number, out: State): State {
  const c = ((t % T) + T) % T;
  out.c = c;
  out.q = Q_MAX * (sm((c - 1.8) / 2.2) - sm((c - 9.8) / 1.6));
  out.phi = -out.q / RP;
  out.h = LIFT * (1 - sm((c - 0.2) / 1.4) + sm((c - 4.6) / 1.4) - sm((c - 7.4) / 1.6) + sm((c - 11.4) / 1.2));
  out.g = sm((c - 4.0) / 0.4) - sm((c - 9.2) / 0.4);
  out.bx = c < 4 ? Math.min(0.14, Q_MAX - out.q) : c < 12.8 ? 0 : 0.14 * sm((c - 12.8) / 0.9);
  out.by = c >= 4.6 && c <= 9.0 ? out.h : 0;
  return out;
}

/** 톱니 막대 윤곽(반시계). 507의 rackEdge113(7, 0.04, −5피치): 피치선 y 0, 이는 −y, 등은 y 0.05~0.17.
 *  위 막대는 이 모양을 y +0.40 에 두고, 아래 막대는 y +0.40 으로 옮긴 뒤 원점 둘레로 z축 180° 돌린다
 *  (좌우·위아래가 함께 뒤집힌다 — 음수 scale 은 쓰지 않는다). */
export function rackOutline(): V2[] {
  const edge = rackEdge113(7, 0.04, -5 * Math.PI * 0.04);
  return [[-1.26, 0.05], ...edge, [0.25, 0.05], [0.25, 0.17], [-1.26, 0.17]];
}

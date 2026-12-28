// 궤도 셈 — 둥근 지구의 중력만 넣은 두 물체 문제를 실제 상수로 푼다(공기·지구 자전·달은 뺌).
// 평면 좌표(km, 지구 가운데가 원점): 북극 위에서 내려다본 그림이다. 던지는 자리는 맨 위 [0, r0], 옆으로 던지는 쪽은 왼쪽(−x)
// = 시계 반대 방향 = 지구가 자전하는 쪽(동쪽).

import type { V2 } from './mech';

/** 만유인력 상수 × 지구 질량(km³/s²) */
export const GM = 398600.4;
/** 지구 평균 반지름(km) */
export const RE = 6371;
/** 체험에서 던지는 높이(km) — 이 높이에서 둥근 길의 빠르기가 초속 약 7.8 km 다 */
export const H0 = 200;

/** 높이 h(km)에서 둥근 길로 도는 빠르기(km/s) */
export const circular = (h: number): number => Math.sqrt(GM / (RE + h));
/** 높이 h(km)의 둥근 길을 한 바퀴 도는 시간(초) */
export const period = (h: number): number => 2 * Math.PI * Math.sqrt((RE + h) ** 3 / GM);
/** 높이 h 에서 옆으로 v 로 나아갈 때, 길 위에서 가장 낮은 곳의 높이(km). v 가 둥근 길보다 빠르면 h 그대로 */
export function lowest(h: number, v: number): number {
  const r = RE + h;
  const a = 1 / (2 / r - (v * v) / GM);
  return Math.min(h, 2 * a - r - RE);
}

export interface Flight {
  /** 같은 시간 간격(step 초)의 자리(km) */
  pts: V2[];
  step: number;
  /** 날아간 시간(초) */
  time: number;
  /** ground 땅에 닿음 · orbit 한 바퀴를 돎 · back 위로 갔다가 던진 자리로 돌아옴 */
  end: 'ground' | 'orbit' | 'back';
  /** 가장 멀리(높이) 올라간 높이 km */
  top: number;
}

/** 높이 h 에서 v(km/s)로 던진 길. up = 위로(지구 반대쪽으로) */
export function fly(v: number, up = false, h = H0, dt = 2): Flight {
  const r0 = RE + h;
  let x = 0;
  let y = r0;
  let vx = up ? 0 : -v;
  let vy = up ? v : 0;
  const pts: V2[] = [[x, y]];
  let t = 0;
  let turn = 0;
  let top = h;
  let end: Flight['end'] = 'orbit';
  const acc = (px: number, py: number): V2 => {
    const k = -GM / Math.hypot(px, py) ** 3;
    return [px * k, py * k];
  };
  while (t < 40000) {
    const px = x;
    const py = y;
    // 4차 룽게–쿠타
    const [a1x, a1y] = acc(x, y);
    const [a2x, a2y] = acc(x + (vx * dt) / 2, y + (vy * dt) / 2);
    const [a3x, a3y] = acc(x + (vx * dt) / 2 + (a1x * dt * dt) / 4, y + (vy * dt) / 2 + (a1y * dt * dt) / 4);
    const [a4x, a4y] = acc(x + vx * dt + (a2x * dt * dt) / 2, y + vy * dt + (a2y * dt * dt) / 2);
    x += vx * dt + ((a1x + a2x + a3x) * dt * dt) / 6;
    y += vy * dt + ((a1y + a2y + a3y) * dt * dt) / 6;
    vx += ((a1x + 2 * a2x + 2 * a3x + a4x) * dt) / 6;
    vy += ((a1y + 2 * a2y + 2 * a3y + a4y) * dt) / 6;
    t += dt;
    const r = Math.hypot(x, y);
    top = Math.max(top, r - RE);
    turn += Math.atan2(px * y - py * x, px * x + py * y);
    pts.push([x, y]);
    if (up && vy < 0 && r <= r0) {
      end = 'back';
      break;
    }
    if (r <= RE) {
      end = 'ground';
      break;
    }
    if (turn >= Math.PI * 2) break;
  }
  return { pts, step: dt, time: t, end, top };
}

/** 길 위의 자리(날기 시작한 지 t 초) */
export function placeAt(f: Flight, t: number): V2 {
  const q = Math.max(0, Math.min(f.pts.length - 1, t / f.step));
  const i = Math.min(f.pts.length - 2, Math.floor(q));
  const a = f.pts[i]!;
  const b = f.pts[i + 1]!;
  const k = q - i;
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}

/** 땅에 닿은 자리까지 땅을 따라 잰 거리(km) */
export function groundRange(f: Flight): number {
  const [x, y] = f.pts[f.pts.length - 1]!;
  const a = Math.atan2(-x, y);
  return (a < 0 ? a + Math.PI * 2 : a) * RE;
}

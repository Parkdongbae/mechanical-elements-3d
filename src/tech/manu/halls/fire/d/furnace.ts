// 쇠 부리는 노의 단면(앞쪽 반을 잘라 안을 보인다) — fire-bellows, 마당의 큰 단면 모형, ★ 쇠 부리기 장면이 크기만 달리해 함께 쓴다.
// 비율은 되살린 노(아래쪽 안지름 120 cm, 높이 240 cm)를 따라 안 반지름 = 높이 × 0.25. 위로 갈수록 조금 좁아진다.
// 원점 = 바닥 가운데. 송풍관은 왼쪽(−x) 아래로 들어오고, 쇠찌꺼기 구멍은 오른쪽(+x) 바닥 높이에 있다.

import * as THREE from 'three';
import { lerp, rng } from '../common';
import { COL, box, cylX, join, paint, rock, rodG, shaft, type V2 } from '../shape';

/** 높이 h 에 대한 비율 */
export const FURN = { rIn: 0.25, rTop: 0.17, rOut: 0.35, rOutTop: 0.25, floor: 0.05, blow: 0.2, bedTop: 0.88 };

/** 안쪽 반지름(높이 비율 y 에서) */
export const innerAt = (y: number): number => lerp(FURN.rIn, FURN.rTop, Math.max(0, Math.min(1, (y - FURN.floor) / (1 - FURN.floor))));

export function furnaceGeo(h: number): THREE.BufferGeometry {
  const F = FURN;
  const o: V2[] = [[F.rOut * 1.08, 0], [F.rOut, 0.03], [lerp(F.rOut, F.rOutTop, 0.5) + 0.008, 0.5], [F.rOutTop, 1]];
  const i: V2[] = [[0.001, F.floor], [F.rIn, F.floor], [innerAt(0.5), 0.5], [F.rTop, 1]];
  const s = (p: V2[]): V2[] => p.map(([r, y]) => [r * h, y * h]);
  // 바닥까지 이어진 자른 면: 바깥 옆선 앞에 바닥 가운데를 더한다
  const list = [shaft([[0.001, 0], ...s(o)], s(i), COL.clay, 0x6a4630, 0xd0a074, 40)];
  // 벽돌을 쌓은 띠 자국(바깥)
  for (const y of [0.2, 0.4, 0.6, 0.8]) {
    const r = (lerp(F.rOut, F.rOutTop, y) + 0.01) * h;
    list.push(paint(new THREE.TorusGeometry(r, 0.004 * h, 6, 30, Math.PI).rotateX(-Math.PI / 2).translate(0, y * h, -0.002), 0x8e6242));
  }
  // 송풍관(흙 관)
  list.push(paint(tube(0.032 * h, 0.02 * h, 0.22 * h).translate(-(F.rIn + 0.055) * h, F.blow * h, -0.035 * h), 0xa8582f));
  return join(list);
}

/** 속이 빈 관(축 = x) */
export function tube(r: number, hole: number, len: number): THREE.BufferGeometry {
  const s = new THREE.Shape().absarc(0, 0, r, 0, Math.PI * 2);
  s.holes.push(new THREE.Path().absarc(0, 0, hole, 0, Math.PI * 2));
  return new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -len / 2).rotateY(Math.PI / 2);
}

/** 쌓인 덩이 자리: 높이 비율 y0~y1 의 반원 층 안에 n 개. front = 자른 면 쪽에 더 많이 */
export function bedSpots(h: number, y0: number, y1: number, n: number, seed: number): [number, number, number][] {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) => {
    const y = lerp(y0, y1, (i + r() * 0.8) / n);
    const R = innerAt(y) * h * 0.9;
    const x = (r() * 2 - 1) * R;
    const deep = Math.sqrt(Math.max(0, R * R - x * x));
    return [x, y * h, -deep * r() * r()];
  });
}

export function bed(h: number, y0: number, y1: number, n: number, size: number, color: number, seed: number): THREE.BufferGeometry[] {
  const r = rng(seed + 5);
  return bedSpots(h, y0, y1, n, seed).map(([x, y, z], i) => paint(rock(size * h * (0.8 + r() * 0.5), size * h * (0.7 + r() * 0.4), size * h * (0.8 + r() * 0.4), seed + i, 0.2, 0).rotateY(r() * 6).translate(x, y, z), color));
}

/** 풀무 통: 앞을 튼 나무 통. 안쪽 x0~x1, 높이 hb, 깊이 d. 흡입구는 오른쪽 위, 바람길은 오른쪽 아래. 원점 바닥 */
export function bellowsGeo(x0: number, x1: number, hb: number, d: number, ductTo: number, ductY: number): THREE.BufferGeometry {
  const t = 0.022;
  const L = x1 - x0;
  const m = (x0 + x1) / 2;
  const y = 0.05;
  const inlet = 0.09;
  const ix = x1 - 0.12;
  const topL = ix - inlet / 2 - (x0 - t);
  const topR = x1 + t - (ix + inlet / 2);
  return join([
    paint(box(L + 2 * t, t, d, m, y + t / 2, 0), COL.wood),
    paint(box(topL, t, d, x0 - t + topL / 2, y + hb - t / 2, 0), COL.wood),
    paint(box(topR, t, d, x1 + t - topR / 2, y + hb - t / 2, 0), COL.wood),
    paint(box(t, hb, d, x0 - t / 2, y + hb / 2, 0), COL.wood),
    // 오른쪽 벽: 바람길 구멍(ductY ± 0.036)을 비워 두 토막
    paint(box(t, y + hb - ductY - 0.036, d, x1 + t / 2, (y + hb + ductY + 0.036) / 2, 0), COL.wood),
    paint(box(t, ductY - 0.036 - y, d, x1 + t / 2, (ductY - 0.036 + y) / 2, 0), COL.wood),
    paint(box(L, hb - 2 * t, 0.012, m, y + hb / 2, -d / 2 + 0.006), COL.woodDark),
    // 다리
    paint(box(0.05, 0.05, d, x0 + 0.06, 0.025, 0), COL.woodDark),
    paint(box(0.05, 0.05, d, x1 - 0.06, 0.025, 0), COL.woodDark),
    // 바람길(앞을 튼 홈): 바닥·지붕·뒤
    paint(box(ductTo - x1, 0.016, 0.1, (ductTo + x1) / 2, ductY - 0.042, -0.02), COL.clay),
    paint(box(ductTo - x1, 0.016, 0.1, (ductTo + x1) / 2, ductY + 0.042, -0.02), COL.clay),
    paint(box(ductTo - x1, 0.084, 0.014, (ductTo + x1) / 2, ductY, -0.07), 0x8a5a3c),
    paint(box(0.03, ductY - 0.05, 0.08, (ductTo + x1) / 2, (ductY - 0.05) / 2, -0.02), COL.clay)
  ]);
}

/** 가죽 막이 + 막대 + 손잡이(원점 = 막이 가운데, 막대는 −x 로 len) */
export function pistonGeo(hb: number, d: number, len: number): THREE.BufferGeometry {
  return join([
    paint(box(0.018, hb - 0.054, d - 0.03, 0, 0, 0.004), COL.woodDark),
    paint(box(0.034, hb - 0.046, d - 0.022, 0, 0, 0.004).scale(0.5, 1, 1).translate(0.012, 0, 0), COL.leather),
    paint(cylX(0.014, len, -len / 2, 0, 0, 14), COL.wood),
    paint(rodG([-len, 0, -0.085], [-len, 0, 0.085], 0.016, 12), COL.woodDark)
  ]);
}

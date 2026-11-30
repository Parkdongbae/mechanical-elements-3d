// 323 바퀴 달린 평행자 전용 키트 — 상수·닫힌 식 운동(state323)·잔 홈 바퀴·축받이·창 둘 뚫린 자.
// 설계표 docs/mm507-sheets/323.md 의 치수 그대로. 눕힌 제도판·종이·선은 k322 것을 쓴다.
import * as THREE from 'three';
import { brass, paint } from '../../models/materials';
import { circlePath, extrude, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { flatShape322, ss } from './k322';

export const K323 = {
  L: 2.2,
  W: 0.5,
  Z0: 0.015,
  STEP: 0.11,
  R_WHEEL: 0.07,
  R_NICK: 0.067,
  WHEEL_X: 0.82,
  AXLE_Y: 0.293,
  PERIOD: 12,
  LINE_Z: [-0.241, -0.131, -0.021, 0.089, 0.199] as number[]
} as const;

export interface State323 {
  d: number;
  phi: number;
  g: [number, number, number, number];
  opacity: number;
  rolling: boolean;
  back: boolean;
}

/** t 에서의 자세 — 닫힌 식(구동 표). d = 자가 민 거리, phi = 바퀴·축 각(rad) */
export function state323(t: number): State323 {
  const P = K323.PERIOD;
  const u = ((t % P) + P) % P;
  const S = K323.STEP;
  let d = 0;
  let rolling = false;
  let back = false;
  let opacity = 1;
  if (u < 0.8) d = 0;
  else if (u < 7.8) {
    // 굴림 k 는 0.8 + 2(k−1) ~ 1.8 + 2(k−1), 사이는 멈춰 선 긋기
    const k = Math.min(3, Math.floor((u - 0.8) / 2));
    const s0 = 0.8 + 2 * k;
    const w = u - s0;
    if (w < 1) {
      d = S * k + S * ss(w);
      rolling = true;
    } else d = S * (k + 1);
  } else if (u < 9.6) {
    d = 4 * S;
    if (u >= 8.8) opacity = 1 - ss((u - 8.8) / 0.8);
  } else if (u < 11.4) {
    d = 4 * S * (1 - ss((u - 9.6) / 1.8));
    back = true;
    opacity = 0;
  } else opacity = 0;
  const g = [0, 1, 2, 3].map((k) => Math.min(1, Math.max(0, u - (1.8 + 2 * k)))) as [number, number, number, number];
  return { d, phi: d / K323.R_WHEEL, g, opacity, rolling, back };
}

const rectPath = (x0: number, z0: number, x1: number, z1: number): THREE.Path => {
  const p = new THREE.Path();
  // 모양 좌표는 (x, −z)
  p.moveTo(x0, -z0);
  p.lineTo(x0, -z1);
  p.lineTo(x1, -z1);
  p.lineTo(x1, -z0);
  p.closePath();
  return p;
};

/** 창 둘 뚫린 자(d = 0 일 때의 세계 좌표, y 0.235~0.265) */
export function rulerWithSlots323(): THREE.Mesh {
  const s = shapeFrom([[-1.1, 0.235], [-1.1, -0.265], [1.1, -0.265], [1.1, 0.235]]);
  s.holes.push(rectPath(-0.88, -0.07, -0.76, 0.1), rectPath(0.76, -0.07, 0.88, 0.1));
  return flatShape322(s, 0.03, 0.235, paint(0xe2b85c));
}

/** 구멍 뚫린 축받이 덩이(두께가 x, 폭 z 0.07, y 0.265~0.33, 구멍 반지름 0.016 높이 0.293) — 로컬 x·z 가운데 0 */
export function bearing323(): THREE.Mesh {
  const s = shapeFrom([[-0.035, 0.265], [0.035, 0.265], [0.035, 0.33], [-0.035, 0.33]]);
  s.holes.push(circlePath(0, 0.293, 0.016));
  const geo = extrude(s, 0.05, 0.003);
  geo.rotateY(Math.PI / 2);
  return mesh(geo, brass());
}

/** 잔 홈 64 테 바퀴(축 x, 두께 0.07, 구멍 = 축) + 바깥 옆면 노란 표시. outward = 표시를 붙일 x 방향 */
export function nickedWheel323(name: string, outward: 1 | -1): THREE.Group {
  const g = new THREE.Group();
  const pts: V2[] = [];
  for (let k = 0; k < 64; k++) {
    const a = (k * 2 * Math.PI) / 64;
    const r = k % 2 === 0 ? K323.R_WHEEL : K323.R_NICK;
    pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  const s = shapeFrom(pts);
  s.holes.push(circlePath(0, 0, 0.0148));
  const geo = extrude(s, 0.07, 0);
  geo.rotateY(Math.PI / 2);
  const body = mesh(geo, brass());
  body.name = name;
  g.add(body);
  const mark = mesh(new THREE.BoxGeometry(0.003, 0.03, 0.01), paint(0xf2b619));
  mark.position.set(outward * 0.0365, 0.045, 0);
  g.add(mark);
  return g;
}


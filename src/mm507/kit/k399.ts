// 399번 조임 고리(턴버클) 전용 키트 — 반쪽 고리·회전 너트 틀·스타디움 쇠사슬 고리·운동식
// 설계표 docs/mm507-sheets/399.md 의 수치 그대로. m399 만 쓴다.
import * as THREE from 'three';
import { brass, darkSteel, paint, steel } from '../../models/materials';
import {
  circlePath,
  circlePts,
  extrude,
  lathe,
  mesh,
  rodProfile,
  shapeFrom,
  sweepPlanar,
  threadedRod,
  TAU,
  type V2
} from '../../models/parts/geom';

const D2R = Math.PI / 180;

/** 399 배치 상수(세계 좌표, 오른쪽 쪽은 Δ 0 기준) — 설계표 「부품과 치수」 */
export const K399 = {
  YC: 1.75, // 고리 가운데 높이
  RL: 0.28, // 원호 가운데선 반지름
  ROD: 0.05, // 고리 막대 반지름
  YU: 2.03, // 위 다리 y
  YD: 1.47, // 아래 다리 y
  XL: -0.53, // 왼쪽 원호 중심 x(고정)
  XR0: 0.53, // 오른쪽 원호 중심 x(Δ 0)
  PITCH: 0.05, // 나사 피치
  NU_MAX: 864, // 최대 너트 돌림 각(도)
  PERIOD: 8, // 주기(초)
  SPRING_X: 1.42, // 용수철 왼 끝(Δ 0) = 미끄럼 토막 오른면
  END_X: 1.8, // 끝판 왼면
  // 위·아래 너트 틀 x 범위(Δ 0)
  nutU: { swivel: [-0.11, -0.05], screw: [0.25, 0.31], bars: [-0.05, 0.25] },
  nutD: { swivel: [0.05, 0.11], screw: [-0.31, -0.25], bars: [-0.25, 0.05] },
  /** 기대값 표(설계표 「구동」) — 검산용. tipX = 위 나사 끝 x */
  expect: [
    { t: 0, nu: 0, delta: 0, xR: 0.53, tipX: 0.19, springLen: 0.38 },
    { t: 1, nu: 126.5, delta: 0.0176, xR: 0.5124, tipX: 0.1724, springLen: 0.3976 },
    { t: 2, nu: 432, delta: 0.06, xR: 0.47, tipX: 0.13, springLen: 0.44 },
    { t: 3, nu: 737.5, delta: 0.1024, xR: 0.4276, tipX: 0.0876, springLen: 0.4824 },
    { t: 4, nu: 864, delta: 0.12, xR: 0.41, tipX: 0.07, springLen: 0.5 },
    { t: 5, nu: 737.5, delta: 0.1024, xR: 0.4276, tipX: 0.0876, springLen: 0.4824 },
    { t: 6, nu: 432, delta: 0.06, xR: 0.47, tipX: 0.13, springLen: 0.44 },
    { t: 8, nu: 0, delta: 0, xR: 0.53, tipX: 0.19, springLen: 0.38 }
  ]
} as const;

export interface State399 {
  nu: number; // 너트 돌림 각(도)
  delta: number; // 고리 줄어든 양
  turns: number; // 바퀴 수
  springLen: number; // 용수철 길이
  tightening: boolean; // 조이는 중(ν 늘어나는 중)
}

/** 399 운동식 — ν = 432·(1−cos 2πt/8), Δ = p·ν/360. 절대 자세(임의 t 에 결정적) */
export function state399(t: number): State399 {
  const nu = (K399.NU_MAX / 2) * (1 - Math.cos((TAU * t) / K399.PERIOD));
  const delta = (K399.PITCH * nu) / 360;
  return {
    nu,
    delta,
    turns: nu / 360,
    springLen: 0.38 + delta,
    tightening: Math.sin((TAU * t) / K399.PERIOD) > 0
  };
}

/** 반쪽 고리: 스윕 몸통 + 나사 + 어깨 둘. 좌표는 Δ0 세계값(왼쪽은 고정, 오른쪽은 묶음 안에서 −Δ) */
export function halfLink399(side: 'left' | 'right'): THREE.Group {
  const g = new THREE.Group();
  const left = side === 'left';
  const prof = circlePts(K399.ROD, 24);
  const path: V2[] = [];
  if (left) {
    path.push([-0.045, K399.YU], [K399.XL, K399.YU]);
    for (let k = 1; k <= 24; k++) {
      const a = (90 + (180 * k) / 24) * D2R;
      path.push([K399.XL + Math.cos(a) * K399.RL, K399.YC + Math.sin(a) * K399.RL]);
    }
    path.push([-0.51, K399.YD]);
  } else {
    path.push([0.045, K399.YD], [K399.XR0, K399.YD]);
    for (let k = 1; k <= 24; k++) {
      const a = (-90 + (180 * k) / 24) * D2R;
      path.push([K399.XR0 + Math.cos(a) * K399.RL, K399.YC + Math.sin(a) * K399.RL]);
    }
    path.push([0.51, K399.YU]);
  }
  const body = mesh(sweepPlanar(path, prof, false), steel());
  body.name = left ? 'halfLeft' : 'halfRight';
  g.add(body);
  // 나사: threadedRod(로컬 +Y 축, 오른나사)를 눕혀 +x(왼쪽 아래 다리) / −x(오른쪽 위 다리)
  const rod = threadedRod({ rMajor: K399.ROD, depth: 0.008, pitch: K399.PITCH, y0: 0, y1: 0.32, chamfer1: true });
  const screw = mesh(left ? rod.rotateZ(-Math.PI / 2) : rod.rotateZ(Math.PI / 2), steel());
  screw.name = left ? 'screwLower' : 'screwUpper';
  screw.position.set(left ? -0.51 : 0.51, left ? K399.YD : K399.YU, 0);
  g.add(screw);
  // 어깨(칼라) 둘 — 회전 너트가 다리에서 빠지지 않게
  const collar = (x0: number, x1: number, y: number): void => {
    const c = mesh(lathe(rodProfile(0.075, 0, x1 - x0, 0.004, 0.004), 28).rotateZ(-Math.PI / 2), steel());
    c.position.set(x0, y, 0);
    g.add(c);
  };
  if (left) {
    collar(-0.165, -0.115, K399.YU);
    collar(-0.045, 0, K399.YU);
  } else {
    collar(0, 0.045, K399.YD);
    collar(0.115, 0.165, K399.YD);
  }
  return g;
}

/** 회전 너트 틀 — 회전 이음 토막·나사 토막(단면 0.26×0.14, 구멍 0.052)·옆 막대 둘·노란 표시.
 *  원점은 회전 축 위(y 0·z 0). flip=true 면 원점 둘레 180° 돌린 아래 너트 모양 */
export function swivelNut399(flip = false): THREE.Group {
  const g = new THREE.Group();
  const frame = brass();
  const stub = (cx: number): THREE.Mesh => {
    const s = shapeFrom([
      [-0.07, -0.13],
      [0.07, -0.13],
      [0.07, 0.13],
      [-0.07, 0.13]
    ]);
    s.holes.push(circlePath(0, 0, 0.052));
    const m = mesh(extrude(s, 0.06, 0.003, 8).rotateY(Math.PI / 2), frame);
    m.position.x = cx; // x −0.11~−0.05 · 0.25~0.31
    return m;
  };
  g.add(stub(-0.08), stub(0.28));
  for (const sy of [-1, 1]) {
    const bar = mesh(new THREE.BoxGeometry(0.3, 0.05, 0.14), frame);
    bar.position.set(0.1, sy * 0.105, 0); // 옆 막대 x −0.05~0.25, y ±(0.08~0.13), z −0.07~0.07
    g.add(bar);
  }
  const mark = mesh(new THREE.BoxGeometry(0.04, 0.01, 0.006), paint(0xf2b619));
  mark.position.set(0.1, 0.105, 0.073); // 위 옆 막대 앞면 가운데 — 회전이 보이게
  g.add(mark);
  if (flip) {
    // 점(원점) 대칭: x·y 뒤집기 — 회전 이음 토막이 +x 쪽으로 온다
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry = m.geometry.clone().rotateZ(Math.PI);
        m.position.set(-m.position.x, -m.position.y, m.position.z);
      }
    });
  }
  return g;
}

/** 스타디움 쇠사슬 고리 — x-z 평면(y 0), 끝 반원 중심 ±0.12(곧은 길이 0.24), 막대 반지름 0.04.
 *  원점 = 가운데. caller 가 position 으로 자리 정함 */
export function chainLink399(): THREE.Group {
  const g = new THREE.Group();
  const path: V2[] = [];
  for (let k = 0; k <= 12; k++) {
    const a = (90 + (180 * k) / 12) * D2R;
    path.push([-0.12 + Math.cos(a) * 0.1, Math.sin(a) * 0.1]);
  }
  for (let k = 0; k <= 12; k++) {
    const a = (-90 + (180 * k) / 12) * D2R;
    path.push([0.12 + Math.cos(a) * 0.1, Math.sin(a) * 0.1]);
  }
  // x-y 평면 스윕 뒤 눕혀 x-z 평면으로(스타디움은 y 대칭이라 뒤집힘 무해)
  const link = mesh(sweepPlanar(path, circlePts(0.04, 24), true).rotateX(-Math.PI / 2), darkSteel());
  g.add(link);
  return g;
}

// 361 핀 클러치 풀리 전용 키트 — 상수·밀림 시간표(slide361)·자세(state361)·아래 풀리 단면·레버 윤곽
// 설계표 docs/mm507-sheets/361.md 의 치수·식 그대로. 아래 축 각은 시간표가 아니라 핀 접촉식(Δ_req)으로만 정한다.
import * as THREE from 'three';
import { brass, paint, steel, wood } from '../../models/materials';
import { circlePath, lathe, merge, mesh, rodProfile, tubeProfile, type V2 } from '../../models/parts/geom';
import { zExt } from './k336';

const DEG = Math.PI / 180;

export const K361 = {
  ZC: 0.28,
  YU: 2.55,
  YL: 0.95,
  T: 8,
  OMEGA: 90 * DEG,
  PHI0: -137.3417 * DEG,
  S: 0.18,
  RP: 0.31,
  CTOUCH: 0.072,
  DELTA_C: 13.43 * DEG,
  T_STAR: 1.4394,
  T_C: 5.3768,
  PIVOT: [0.87, 1.55] as V2,
  LEV_A: 0.67082,
  LEV_F0: 26.5651 * DEG,
  PIN_X: -0.605,
  XE0: -0.435
} as const;

const g = (s: number): number => {
  const x = Math.min(1, Math.max(0, s));
  return x - Math.sin(2 * Math.PI * x) / (2 * Math.PI);
};

/** 풀리 밀림량 u(tc) — 레버를 손으로 움직이는 시간표(0 = 오른쪽으로 뺀 끊김 자리, −0.18 = 왼쪽으로 민 연결 자리) */
export function slide361(tc: number): number {
  const S = K361.S;
  if (tc < 1) return -S;
  if (tc < 2) return -S + S * g(tc - 1);
  if (tc < 4) return 0;
  if (tc < 5) return -S * g(tc - 4);
  return -S;
}

export interface State361 {
  tc: number;
  u: number;
  alpha: number;
  phiP: number;
  phiS: number;
  dReq: number;
  engaged: boolean;
}

/** 두 핀 축선이 닿는 거리(0.072)에서 필요한 상대각 Δ_req(rad) — 길이 방향으로 비켜났으면 0 */
export function dReq361(u: number): number {
  const xe = K361.XE0 + u;
  const dx = Math.max(0, xe - K361.PIN_X);
  if (dx >= K361.CTOUCH) return 0;
  return Math.asin(Math.sqrt(K361.CTOUCH * K361.CTOUCH - dx * dx) / K361.RP);
}

export function state361(t: number): State361 {
  const tc = ((t % K361.T) + K361.T) % K361.T;
  const u = slide361(tc);
  const alpha = K361.LEV_F0 + Math.asin((u - 0.23) / K361.LEV_A);
  const phiP = K361.OMEGA * tc + K361.PHI0;
  const dReq = dReq361(u);
  let phiS = 0;
  let engaged = false;
  if (tc <= K361.T_STAR) {
    phiS = phiP + dReq;
    engaged = true;
  } else if (tc >= K361.T_C) {
    phiS = phiP + K361.DELTA_C - 2 * Math.PI;
    engaged = true;
  }
  return { tc, u, alpha, phiP, phiS, dReq, engaged };
}

/** x 축 둘레 회전체 — 단면은 (반지름, x) 점열, 안쪽 구멍부터 바깥쪽 위로 */
export function xLathe361(profile: V2[], segs = 64): THREE.BufferGeometry {
  const geo = lathe(profile, segs);
  geo.rotateZ(-Math.PI / 2); // +y → +x
  return geo;
}

/** 아래 풀리 단면(그룹 좌표 x, 구멍 0.052) — 플랜지·면·통·고리 둘·그 사이 홈(0.59 ~ 0.69) */
export function lowerPulleyProfile361(): V2[] {
  const b = 0.052;
  return [
    [b, -0.31],
    [0.465, -0.31],
    [0.465, -0.25],
    [0.4, -0.25],
    [0.4, -0.07],
    [0.465, -0.07],
    [0.465, -0.01],
    [0.1, -0.01],
    [0.1, 0.49],
    [0.24, 0.49],
    [0.24, 0.59],
    [0.1, 0.59],
    [0.1, 0.69],
    [0.24, 0.69],
    [0.24, 0.77],
    [b, 0.77],
    [b, -0.31]
  ];
}

/** 위 풀리 단면(축에 고정, 구멍 0.045) — 면이 넓다 */
export function upperPulleyProfile361(): V2[] {
  const b = 0.045;
  return [
    [b, -0.51],
    [0.09, -0.51],
    [0.09, -0.45],
    [0.465, -0.45],
    [0.465, -0.41],
    [0.4, -0.41],
    [0.4, -0.09],
    [0.465, -0.09],
    [0.465, -0.05],
    [0.09, -0.05],
    [0.09, 0.01],
    [b, 0.01],
    [b, -0.51]
  ];
}

/** 축 좌표(y, z)에 그린 모양을 x 방향으로 압출 — 압출 깊이 x0 ~ x1 */
export function xExt361(shape: THREE.Shape, x0: number, x1: number): THREE.BufferGeometry {
  const geo = zExt(shape, x0, x1);
  // (X, Y, Z) → (x = Z, y = X, z = Y): 순환 치환(회전)
  geo.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  return geo;
}

/** 레버 윤곽(레버 좌표, 피벗 원점): 4분 원환 + 곧은 팔 + 보스(구멍 0.022)를 한 덩이로 */
function leverShape361(): THREE.Shape {
  const C: V2 = [0, -0.3];
  const R1 = 0.33;
  const R0 = 0.27;
  const RB = 0.06;
  const hit = (R: number): number => {
    // 원환 둘레 위에서 보스 원(반지름 RB)과 만나는 각 — 90°(보스 안)에서 180° 쪽으로 이분법
    let lo = Math.PI / 2;
    let hi = Math.PI;
    for (let i = 0; i < 60; i++) {
      const m = (lo + hi) / 2;
      const d = Math.hypot(R * Math.cos(m), C[1] + R * Math.sin(m));
      if (d < RB) lo = m;
      else hi = m;
    }
    return (lo + hi) / 2;
  };
  const aO = hit(R1);
  const aI = hit(R0);
  const pts: V2[] = [];
  const N = 24;
  for (let i = 0; i <= N; i++) {
    const a = aO + ((Math.PI - aO) * i) / N;
    pts.push([R1 * Math.cos(a), C[1] + R1 * Math.sin(a)]);
  }
  pts.push([-0.33, -1.15], [-0.27, -1.15]);
  for (let i = 0; i <= N; i++) {
    const a = Math.PI - ((Math.PI - aI) * i) / N;
    pts.push([R0 * Math.cos(a), C[1] + R0 * Math.sin(a)]);
  }
  // 보스 원을 P_i 에서 P_o 까지 반시계로 한 바퀴 돌아 닫는다
  const bi = Math.atan2(pts[pts.length - 1]![1], pts[pts.length - 1]![0]);
  let bo = Math.atan2(pts[0]![1], pts[0]![0]);
  while (bo <= bi) bo += 2 * Math.PI;
  const M = 40;
  for (let i = 1; i < M; i++) {
    const a = bi + ((bo - bi) * i) / M;
    pts.push([RB * Math.cos(a), RB * Math.sin(a)]);
  }
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  s.holes.push(circlePath(0, 0, 0.022));
  return s;
}

/** 레버 묶음(레버 좌표): lever(초록 판) + leverKnob(손잡이 공) + shoePin(포크 핀, 레버 뒷면에서 홈 속으로) */
export function lever361(): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'leverGroup';
  const plate = mesh(zExt(leverShape361(), 0.54, 0.58), paint(0x2f9e5b));
  plate.name = 'lever';
  const ballGeo = new THREE.SphereGeometry(0.05, 32, 24);
  ballGeo.translate(-0.3, -1.19, 0.56);
  const knob = mesh(ballGeo, wood(0xb08850));
  knob.name = 'leverKnob';
  // 포크 핀: 축 z, 반지름 0.047, z 0.41 ~ 0.545(뒷면에 박힘)
  const pinGeo = new THREE.CylinderGeometry(0.047, 0.047, 0.135, 32);
  pinGeo.rotateX(Math.PI / 2);
  pinGeo.translate(-0.3, -0.6, (0.41 + 0.545) / 2);
  const shoe = mesh(pinGeo, steel());
  shoe.name = 'shoePin';
  grp.add(plate, knob, shoe);
  return grp;
}

/** 축받이 부시(x 축 관) — 안 반지름 rIn, 바깥 0.09 / 0.10, 길이 0.03 */
export function bush361(rIn: number, rOut: number, x0: number): THREE.Mesh {
  const geo = xLathe361(tubeProfile(rIn, rOut, x0, x0 + 0.03, 0.003), 48);
  return mesh(geo, brass());
}

/** 풀리 핀(풀리 좌표): 축 방향(x) 원기둥 + 끝 반구 */
export function pulleyPinGeo361(): THREE.BufferGeometry {
  const cyl = new THREE.CylinderGeometry(0.035, 0.035, 0.155, 24);
  cyl.rotateZ(-Math.PI / 2);
  cyl.translate(-0.3575, 0, 0);
  const cap = new THREE.SphereGeometry(0.035, 24, 16);
  cap.translate(-0.435, 0, 0);
  const geo = merge([cyl, cap]);
  geo.translate(0, K361.RP, 0);
  return geo;
}

/** 축 핀(축 좌표): +y 방향, 축 중심에서 반지름 0.36 까지 */
export function shaftPinGeo361(): THREE.BufferGeometry {
  const geo = lathe(rodProfile(0.035, 0, 0.36, 0, 0.005), 24);
  geo.translate(K361.PIN_X, 0, 0);
  return geo;
}

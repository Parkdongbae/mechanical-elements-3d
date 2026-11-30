// 303번 데드비트 추 탈진기 — 289 의 그레이엄 배치를 좌우 거울로 뒤집고, 진자는 따로 매달아 목발 포크가 핀을 끼게 한다.
// 윤곽·접촉 계산은 kit/k289 를 가져다 쓴다(고치지 않음). 설계표 docs/mm507-sheets/303.md
import * as THREE from 'three';
import { brass, darkSteel, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, mesh, rodProfile, shapeFrom, tubeProfile } from '../../models/parts/geom';
import type { V2 } from './belt';
import { D2R, anchorFrameOutline, contact289, justDropped, palletOutlines, wheelOutline } from './k289';

export const K303 = {
  W: [0, 1.72] as V2,
  A_AXIS: [0, 2.922082] as V2,
  P: [0, 3.082082] as V2,
  H: 0.16,
  LPIN: 2.132082,
  LBOB: 2.462,
  THA: 3.700066,
  PERIOD: 2,
  DROP_A: 0.11736,
  DROP_B: 1.11778,
  LOCK_A_END: 0.95542,
  LOCK_B_END: 1.95582,
  /** 표 기대값 [t, θ, ψ, φ] */
  EXPECT: [
    [0, 0, 0, 10.1421],
    [0.1, -1.1434, -1.2361, 7.0006],
    [0.2, -2.1748, -2.3512, 5.5287],
    [0.5, -3.7001, -4.0, 5.5286],
    [0.9, -1.1434, -1.2361, 5.5287],
    [1.0, 0, 0, 4.3149],
    [1.1, 1.1434, 1.2361, 1.1144],
    [1.2, 2.1748, 2.3512, -0.4715],
    [1.5, 3.7001, 4.0, -0.4715],
    [2.0, 0, 0, -1.8579],
    [30, 0, 0, -169.8579]
  ] as [number, number, number, number][]
} as const;
const K = K303;

/** 점 목록 (x, y) → (−x, y), 차례 거꾸로(단순 다각형 유지) */
export function mirrorX(pts: V2[]): V2[] {
  return pts.map(([x, y]): V2 => [-x, y]).reverse();
}

/** 목발(= 닻) 각 ψ(도) — 닻 축에서 포크 핀 중심으로 그은 선의 각 */
export function crutchAngle303(theta: number): number {
  const s = Math.sin(theta * D2R);
  const c = Math.cos(theta * D2R);
  return Math.atan2(K.LPIN * s, K.LPIN * c - K.H) / D2R;
}

export interface State303 {
  theta: number;
  psi: number;
  phi: number;
  holder: 'D' | 'E';
  face: 'lock' | 'impulse';
  justDropped: boolean;
}

/** 289 접촉 계산을 ψ289 = −ψ 로 부르고 φ = −φ289. 289 의 K ↔ 303 의 D, H ↔ E */
export function state303(t: number): State303 {
  const n = Math.floor(t / K.PERIOD + 1e-12);
  const tau = t - n * K.PERIOD;
  const theta = -K.THA * Math.sin(Math.PI * tau);
  const psi = crutchAngle303(theta);
  const p289 = -psi;
  const get = (pal: 'K' | 'H', k: number): number | null => contact289(pal, k, p289);
  let r: number | null;
  let holder: 'D' | 'E';
  if (tau < 0.5) {
    r = get('K', -3);
    holder = 'D';
    if (r === null) {
      r = get('H', 4);
      holder = 'E';
    }
  } else if (tau < 1.5) {
    r = get('H', 4);
    holder = 'E';
    if (r === null) {
      r = get('K', -4);
      holder = 'D';
    }
  } else {
    r = get('K', -4);
    holder = 'D';
  }
  if (r === null) {
    // 드롭 순간의 수치 경계만 — 반대쪽으로 한 번 더 시도
    const alt = holder === 'D' ? get('H', 4) : get('K', -4);
    r = alt ?? 0;
  }
  const lock = (tau >= K.DROP_A && tau < K.LOCK_A_END) || (tau >= K.DROP_B && tau < K.LOCK_B_END);
  return { theta, psi, phi: -(r + 12 * n), holder, face: lock ? 'lock' : 'impulse', justDropped: justDropped(t) };
}

// ───────────────────────── 바퀴 ─────────────────────────

/** 탈진 바퀴(거울) + 창 + 허브 칼라 + 빨간 표시 + 태엽통. 원점 = W 축, 회전축 = 로컬 Z. 몸통 name `escapeWheel`·`barrel` */
export function escWheel303(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'wheelGroup';
  const outline = mirrorX(wheelOutline());
  const shape = shapeFrom(outline);
  for (let j = 0; j < 4; j++) shape.holes.push(annularSector(0.18, 0.6, (90 * j + 12) * D2R, (90 * j + 78) * D2R));
  shape.holes.push(circlePath(0, 0, 0.042));
  const geo = extrude(shape, 0.06, 0, 8);
  geo.translate(0, 0, 0.03);
  const wmat = brass();
  const wheel = mesh(geo, wmat);
  wheel.name = 'escapeWheel';
  wheel.userData.outline = outline;
  g.add(wheel);
  const colGeo = lathe(tubeProfile(0.042, 0.08, 0.058, 0.09, 0.002), 40);
  colGeo.rotateX(Math.PI / 2);
  g.add(mesh(colGeo, darkSteel()));
  const markMat = paint(0xd03020);
  const red = mesh(new THREE.BoxGeometry(0.12, 0.03, 0.004), markMat);
  red.position.set(0, 0.66, 0.061);
  g.add(red);
  const barGeo = lathe(tubeProfile(0.042, 0.45, -0.19, -0.08, 0.004), 64);
  barGeo.rotateX(Math.PI / 2);
  const barrel = mesh(barGeo, steel());
  barrel.name = 'barrel';
  g.add(barrel);
  const yel = mesh(new THREE.BoxGeometry(0.3, 0.03, 0.004), paint(0xf2b619));
  yel.position.set(0.25, 0, -0.079);
  g.add(yel);
  g.userData.wheelMat = wmat;
  g.userData.markMat = markMat;
  return g;
}

// ───────────────────────── 닻 ─────────────────────────

function slab(outline: V2[], z0: number, z1: number, mat: THREE.Material, holeR = 0): THREE.Mesh {
  const shape = shapeFrom(outline);
  if (holeR > 0) shape.holes.push(circlePath(0, 0, holeR));
  const geo = extrude(shape, z1 - z0, 0, 6);
  geo.translate(0, 0, (z0 + z1) / 2);
  return mesh(geo, mat);
}

/** 닻(틀·앞 보스·팔레트 D·E·목발·포크). 원점 = 닻 축 a, 회전축 = 로컬 Z. 몸통 name `anchorFrame`·`palletD`·`palletE`·`crutch`·`fork` */
export function anchor303(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'anchorGroup';
  const frame = slab(anchorFrameOutline(), -0.01, 0.07, darkSteel(), 0.042);
  frame.name = 'anchorFrame';
  g.add(frame);
  const bossGeo = lathe(tubeProfile(0.042, 0.065, 0.068, 0.17, 0.002), 40);
  bossGeo.rotateX(Math.PI / 2);
  g.add(mesh(bossGeo, darkSteel()));
  const po = palletOutlines(false);
  const mD = steel();
  const mE = steel();
  const pD = slab(mirrorX(po.K), -0.02, 0.08, mD);
  pD.name = 'palletD';
  pD.userData.outline = mirrorX(po.K);
  const pE = slab(mirrorX(po.H), -0.02, 0.08, mE);
  pE.name = 'palletE';
  pE.userData.outline = mirrorX(po.H);
  g.add(pD, pE);
  // 목발: 폭 0.03, y +0.03 → −1.91(포크 요크 속), z 0.14~0.168(보스 앞면 0.17 과 같은 높이 면을 피함)
  const crutch = mesh(new THREE.BoxGeometry(0.03, 1.94, 0.028), steel());
  crutch.position.set(0, (0.03 - 1.91) / 2, 0.154);
  crutch.name = 'crutch';
  g.add(crutch);
  // 포크: 요크(y′ −1.90~−1.93)가 목발 끝을 물고 두 갈래(안쪽 면 ±0.022)가 아래로 열림(끝 −2.01). z 0.138~0.17
  const yk = 0.042;
  const gi = 0.022;
  const forkPts: V2[] = [
    [-yk, -1.9],
    [yk, -1.9],
    [yk, -2.01],
    [gi, -2.01],
    [gi, -1.93],
    [-gi, -1.93],
    [-gi, -2.01],
    [-yk, -2.01]
  ];
  const fork = slab(forkPts, 0.138, 0.17, steel());
  fork.name = 'fork';
  g.add(fork);
  g.userData.matD = mD;
  g.userData.matE = mE;
  return g;
}

// ───────────────────────── 진자 ─────────────────────────

/** 진자(고리·막대·포크 핀·추). 원점 = 매단 축 P, 회전축 = 로컬 Z. 몸통 name `pendulumRod`·`forkPin`·`pendulumBob` */
export function pendulum303(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pendulumGroup';
  const ringGeo = lathe(tubeProfile(0.032, 0.06, 0.205, 0.255, 0.002), 40);
  ringGeo.rotateX(Math.PI / 2);
  g.add(mesh(ringGeo, darkSteel()));
  const rod = mesh(new THREE.BoxGeometry(0.03, 2.492, 0.03), steel());
  rod.position.set(0, (0.03 - K.LBOB) / 2, 0.23);
  rod.name = 'pendulumRod';
  g.add(rod);
  // 포크 핀: z 0.135~0.217(앞 끝이 막대 뒷면 0.215 속으로 0.002)
  const pinGeo = lathe(rodProfile(0.02, 0, 0.082, 0.003, 0), 24);
  pinGeo.rotateX(Math.PI / 2);
  pinGeo.translate(0, 0, 0.135);
  const pin = mesh(pinGeo, steel());
  pin.position.set(0, -K.LPIN, 0);
  pin.name = 'forkPin';
  g.add(pin);
  const bobGeo = lathe(rodProfile(0.15, 0.2, 0.26, 0.004, 0.004), 48);
  bobGeo.rotateX(Math.PI / 2);
  const bob = mesh(bobGeo, brass());
  bob.position.set(0, -K.LBOB, 0);
  bob.name = 'pendulumBob';
  g.add(bob);
  return g;
}

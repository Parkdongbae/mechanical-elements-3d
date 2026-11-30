// 352 중국식 윈들러스(다른 배열) 전용 키트 — 상수·닫힌 식 운동(state352)·줄 경로(평면 Π)·통 묶음·A 자 틀·도르래·추.
// 설계표 docs/mm507-sheets/352.md 의 치수 그대로. 줄은 비스듬한 세로 평면 Π(위에서 23.96° 돌아감) 위에 놓인다.
import * as THREE from 'three';
import { castIron, darkSteel, paint, steel, wood } from '../../models/materials';
import { extrude, hexPrism, lathe, merge, mesh, rodProfile, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { rod } from './shaft';
import { pulley } from './pulley';
import { ropeAround } from './rope';

export const K352 = {
  AXIS_Y: 0.8,
  AXIS_Z: 0.3,
  R_BIG: 0.22,
  R_SMALL: 0.1,
  X_T1: -0.36,
  X_T2: 0.36,
  D: 0.787909,
  UX: 0.913812,
  UZ: -0.406138,
  PSI: 0.418225,
  R_PULLEY: 0.1,
  R_SHEAVE: 0.06,
  Y_PULLEY: 2.45,
  H0: 0.83,
  V0: 2.498081,
  PERIOD: 16,
  /** 줄 평면 Π 의 접점 z */
  Z_T1: 0.52,
  /** 고정 도르래 중심(세계) */
  PL: [-0.268619, 2.45, 0.479386] as [number, number, number],
  PR: [0.268619, 2.45, 0.240614] as [number, number, number],
  /** 움직도르래 z */
  Z_SHEAVE: 0.36
} as const;

const ROPE_COL = 0x8a6a3a;

/** 평면 Π 의 닫힌 V 길이: 고정 도르래 중심 (0.10, 2.45)·(0.687909, 2.45), 움직도르래 중심 (0.393954, 2.45 − h) */
export function vLength352(h: number): { V: number; tau: number; lt: number } {
  const d = K352.D / 2 - K352.R_PULLEY;
  const rr = K352.R_PULLEY + K352.R_SHEAVE;
  const c = Math.hypot(d, h);
  const tau = Math.atan2(-h, d) - Math.asin(rr / c);
  const lt = Math.sqrt(c * c - rr * rr);
  const V = 2 * lt + 2 * K352.R_PULLEY * (Math.PI / 2 - tau) + K352.R_SHEAVE * (-2 * tau);
  return { V, tau, lt };
}

export interface State352 {
  beta: number;
  yb: number;
  h: number;
  tau: number;
  wrapPulley: number;
  wrapSheave: number;
}

/** t 에서의 자세 — β 만 시간표, 움직도르래 높이는 V 길이 보존(이분법) */
export function state352(t: number): State352 {
  const beta = Math.PI * (1 - Math.cos((Math.PI * t) / 8));
  const target = K352.V0 - (K352.R_BIG - K352.R_SMALL) * beta;
  let lo = 0.05;
  let hi = 1.5;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (vLength352(m).V > target) hi = m;
    else lo = m;
  }
  const h = (lo + hi) / 2;
  const tau = vLength352(h).tau;
  return { beta, yb: K352.Y_PULLEY - h, h, tau, wrapPulley: Math.PI / 2 - tau, wrapSheave: -2 * tau };
}

/** 줄 평면 Π 의 (s, y) → 세계 점 */
const planePoint = (s: number, y: number): THREE.Vector3 =>
  new THREE.Vector3(K352.X_T1 + K352.UX * s, y, K352.Z_T1 + K352.UZ * s);

/** 줄 경로: 굵은 통 앞 접점 → 왼 고정(시계) → 움직도르래 밑(반시계) → 오른 고정(시계) → 가는 통 뒤 접점 */
export function ropePath352(yb: number): THREE.Vector3[] {
  const D = K352.D;
  return ropeAround(
    { p: [0, K352.AXIS_Y] },
    [
      { c: [0.1, K352.Y_PULLEY], r: K352.R_PULLEY, ccw: false },
      { c: [D / 2, yb], r: K352.R_SHEAVE, ccw: true },
      { c: [D - 0.1, K352.Y_PULLEY], r: K352.R_PULLEY, ccw: false }
    ],
    { p: [D, K352.AXIS_Y] },
    { map: (s, y) => planePoint(s, y) }
  );
}

/** Y축 회전체를 x 축 회전체로 눕힌다 */
function xLathe(profile: V2[], segs = 48): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateZ(-Math.PI / 2);
  return g;
}

function ropeMat(): THREE.MeshStandardMaterial {
  const m = wood(ROPE_COL);
  m.roughness = 0.95;
  m.metalness = 0;
  return m;
}

/** 통 묶음 — 원점 = 축선 위 가운데, 회전축 = 로컬 x. 모두 통과 한 몸으로 돈다 */
export function barrel352(): THREE.Group {
  const g = new THREE.Group();
  // 축 + 너트(끝 면을 너트 속으로 0.005 묻는다)
  const axle = mesh(xLathe(rodProfile(0.04, -1.195, 1.195, 0, 0)), steel());
  axle.name = 'axle';
  const nutGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const n = hexPrism(0.1, 0.03, true, true);
    n.rotateZ(-Math.PI / 2);
    n.translate(sx * 1.185, 0, 0);
    nutGeos.push(n);
  }
  const nuts = mesh(merge(nutGeos), steel());
  nuts.name = 'axleNuts';
  // 굵은 통(플랜지 속으로 0.015 묻는다) + 플랜지 둘
  const drumBig = mesh(xLathe(rodProfile(0.195, -0.715, -0.085)), wood());
  drumBig.name = 'drumBig';
  const flangeBig = mesh(
    merge([xLathe(rodProfile(0.25, -0.73, -0.7, 0.004, 0.004)), xLathe(rodProfile(0.25, -0.1, -0.07, 0.004, 0.004))]),
    wood(0x8a5a33)
  );
  flangeBig.name = 'flangeBig';
  // 가는 통 + 플랜지 둘
  const drumSmall = mesh(xLathe(rodProfile(0.075, 0.085, 0.465)), wood());
  drumSmall.name = 'drumSmall';
  const flangeSmall = mesh(
    merge([xLathe(rodProfile(0.13, 0.07, 0.1, 0.004, 0.004)), xLathe(rodProfile(0.13, 0.45, 0.48, 0.004, 0.004))]),
    wood(0x8a5a33)
  );
  flangeSmall.name = 'flangeSmall';
  // 감긴 줄(겉모양) — 고리 면은 x 에 수직
  const ringGeos = (r: number, xs: number[]): THREE.BufferGeometry => {
    const gs = xs.map((x) => {
      const t = new THREE.TorusGeometry(r, 0.025, 12, 48);
      t.rotateY(Math.PI / 2);
      t.translate(x, 0, 0);
      return t;
    });
    return merge(gs);
  };
  const coilBig = mesh(ringGeos(K352.R_BIG, [-0.46, -0.41, -0.36, -0.31, -0.26]), ropeMat());
  coilBig.name = 'coilBig';
  const coilSmall = mesh(ringGeos(K352.R_SMALL, [0.21, 0.26, 0.31, 0.36, 0.41]), ropeMat());
  coilSmall.name = 'coilSmall';
  // 손잡이 막대 둘(십자) — x −0.60
  const spikeY = lathe(rodProfile(0.022, -0.4, 0.4, 0.005, 0.005), 20);
  spikeY.translate(-0.6, 0, 0);
  const spikeZ = lathe(rodProfile(0.022, -0.4, 0.4, 0.005, 0.005), 20);
  spikeZ.rotateX(Math.PI / 2);
  spikeZ.translate(-0.6, 0, 0);
  const handspikes = mesh(merge([spikeY, spikeZ]), wood(0x6b4a2b));
  handspikes.name = 'handspikes';
  // 노란 표시 — 굵은 통 겉 위쪽
  const mark = mesh(new THREE.BoxGeometry(0.03, 0.02, 0.1), paint(0xf2b619));
  mark.name = 'mark';
  mark.position.set(-0.66, 0.197, 0);
  g.add(axle, nuts, drumBig, flangeBig, drumSmall, flangeSmall, coilBig, coilSmall, handspikes, mark);
  return g;
}

/** 다리 윤곽(왼쪽, 세계 xy): 중심선 (−1.25, 0.18) → (−0.3169, 2.95), 폭 0.10, 밑은 y 0.18 에서 수평으로 자른다. sx = −1 왼, +1 오른 */
function legShape(sx: number): THREE.Shape {
  const a: V2 = [-1.25, 0.18];
  const dir: V2 = [0.95, 2.82];
  const len = Math.hypot(dir[0], dir[1]);
  const ux = dir[0] / len;
  const uy = dir[1] / len;
  const nx = uy;
  const ny = -ux;
  const w = 0.05;
  const yTop = 2.95;
  const sTop = (yTop - a[1]) / uy;
  const pts: V2[] = [];
  const edge = (side: number): [V2, V2] => {
    const ex = a[0] + side * nx * w;
    const ey = a[1] + side * ny * w;
    const sb = (0.18 - ey) / uy;
    return [
      [ex + ux * sb, 0.18],
      [a[0] + ux * sTop + side * nx * w, a[1] + uy * sTop + side * ny * w]
    ];
  };
  const [b1, t1] = edge(1);
  const [b2, t2] = edge(-1);
  pts.push(b2, b1, t1, t2);
  const mapped = pts.map(([x, y]) => [sx < 0 ? x : -x, y] as V2);
  if (sx > 0) mapped.reverse();
  return shapeFrom(mapped);
}

/** A 자 틀(고정): 다리 둘·머리·볼트·축 칼라·고리 받침 */
export function aFrame352(): THREE.Group {
  const g = new THREE.Group();
  const frameWood = (): THREE.MeshStandardMaterial => wood(0x7a5230);
  for (const sx of [-1, 1]) {
    const geo = extrude(legShape(sx), 0.1, 0);
    geo.translate(0, 0, 0.3);
    const leg = mesh(geo, frameWood());
    leg.name = sx < 0 ? 'legL' : 'legR';
    g.add(leg);
  }
  // 머리 — 위 반원 + 아래가 오목한 호
  const pts: V2[] = [];
  for (let a = 0; a <= 180; a += 5) pts.push([0.42 * Math.cos((a * Math.PI) / 180), 2.78 + 0.42 * Math.sin((a * Math.PI) / 180)]);
  pts.push([-0.3, 2.62]);
  const angs = [137, 127, 117, 107, 97, 87, 77, 67, 57, 47, 43];
  for (const a of angs) pts.push([0.3 * Math.cos((a * Math.PI) / 180), 2.4 + 0.3 * Math.sin((a * Math.PI) / 180)]);
  pts.push([0.3, 2.62]);
  // 다리와 끝면이 겹치지 않게 머리만 앞뒤로 0.002 두껍게
  const capGeo = extrude(shapeFrom(pts), 0.104, 0);
  capGeo.translate(0, 0, 0.3);
  const cap = mesh(capGeo, frameWood());
  cap.name = 'capPiece';
  g.add(cap);
  // 볼트 머리 둘
  const bolts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const b = lathe(rodProfile(0.03, 0, 0.01, 0.002, 0.002), 20);
    b.rotateX(Math.PI / 2);
    b.translate(sx * 0.27, 2.86, 0.352);
    bolts.push(b);
  }
  const boltMesh = mesh(merge(bolts), darkSteel());
  boltMesh.name = 'bolts';
  g.add(boltMesh);
  // 축 칼라 — 다리 속에 0.05 묻고 바깥으로 0.03
  const collarGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const c = xLathe(tubeProfile(0.041, 0.07, sx < 0 ? -1.13 : 1.05, sx < 0 ? -1.05 : 1.13, 0.004), 40);
    collarGeos.push(c);
  }
  const collars = mesh(merge(collarGeos), steel());
  collars.position.set(0, K352.AXIS_Y, K352.AXIS_Z);
  collars.name = 'collars';
  g.position.set(0, 0, 0);
  g.add(collars);
  g.name = 'aFrame';
  // 고리 받침 + 갈고리 막대(눈고리에 건다)
  const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  const [plx, , plz] = K352.PL;
  const [prx, , prz] = K352.PR;
  const armL = rod(v(-0.394, 2.72, 0.3), v(plx, 2.72, plz), 0.018);
  armL.name = 'hangArmL';
  const armR = rod(v(0.394, 2.72, 0.3), v(prx, 2.72, prz), 0.018);
  armR.name = 'hangArmR';
  const hookL = rod(v(plx, 2.72, plz), v(plx, 2.655, plz), 0.008);
  hookL.name = 'hookL';
  const hookR = rod(v(prx, 2.72, prz), v(prx, 2.655, prz), 0.008);
  hookR.name = 'hookR';
  g.add(armL, armR, hookL, hookR);
  return g;
}

/** 고정 도르래 — 원점 = 바퀴 중심, 회전축 = 로컬 z. 갈래 띠쇠·핀·눈고리 포함. userData.wheel = 도는 바퀴 */
export function hangPulley352(): THREE.Group {
  const g = new THREE.Group();
  const wheel = pulley(0.09, { width: 0.06, spokes: 0, hub: 0.02 });
  g.add(wheel);
  g.userData.wheel = wheel;
  const strapGeos: THREE.BufferGeometry[] = [];
  for (const sz of [-1, 1]) {
    const b = new THREE.BoxGeometry(0.01, 0.2, 0.012);
    b.translate(0, 0.08, sz * 0.04);
    strapGeos.push(b);
  }
  const bar = new THREE.BoxGeometry(0.08, 0.012, 0.092);
  bar.translate(0, 0.182, 0);
  strapGeos.push(bar);
  const eye = new THREE.TorusGeometry(0.02, 0.006, 12, 28);
  eye.translate(0, 0.2, 0);
  strapGeos.push(eye);
  const straps = mesh(merge(strapGeos), steel());
  straps.name = 'strap';
  g.add(straps);
  // 핀: 허브 구멍(0.026)에 0.001 틈
  const pin = lathe(rodProfile(0.025, -0.049, 0.049, 0.003, 0.003), 24);
  pin.rotateX(Math.PI / 2);
  const pinMesh = mesh(pin, steel());
  pinMesh.name = 'pin';
  g.add(pinMesh);
  return g;
}

/** 움직도르래 + 띠쇠 + 추 — 원점 = 바퀴 중심. userData.wheel = 도는 바퀴 */
export function sheave352(): THREE.Group {
  const g = new THREE.Group();
  const wheel = pulley(0.05, { width: 0.06, spokes: 0, hub: 0.015 });
  wheel.name = 'sheaveB';
  wheel.children[0]!.name = 'sheaveBRim';
  g.add(wheel);
  g.userData.wheel = wheel;
  const geos: THREE.BufferGeometry[] = [];
  for (const sz of [-1, 1]) {
    const b = new THREE.BoxGeometry(0.01, 0.15, 0.012);
    b.translate(0, -0.055, sz * 0.04);
    geos.push(b);
  }
  const bar = new THREE.BoxGeometry(0.02, 0.01, 0.092);
  bar.translate(0, -0.13, 0);
  geos.push(bar);
  const straps = mesh(merge(geos), steel());
  straps.name = 'sheaveStrap';
  g.add(straps);
  const pin = lathe(rodProfile(0.025, -0.049, 0.049, 0.003, 0.003), 24);
  pin.rotateX(Math.PI / 2);
  const pinMesh = mesh(pin, steel());
  pinMesh.name = 'sheavePin';
  g.add(pinMesh);
  const hook = rod(new THREE.Vector3(0, -0.13, 0), new THREE.Vector3(0, -0.205, 0), 0.008);
  hook.name = 'sheaveHook';
  g.add(hook);
  // 종 모양 추
  const w = mesh(
    lathe(
      [
        [0, -0.45],
        [0.11, -0.45],
        [0.11, -0.42],
        [0.085, -0.3],
        [0.05, -0.22],
        [0.012, -0.2],
        [0, -0.2]
      ],
      48
    ),
    castIron()
  );
  w.name = 'weight';
  g.add(w);
  return g;
}

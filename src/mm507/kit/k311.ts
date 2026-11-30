// 311번 겹 세 다리 중력 탈진기 — 잠금 바퀴 둘(앞 A·B·C, 뒤 a·b·c) 사이에 들기 핀 셋, 팔레트 둘(멈치 D·E), 진자.
// 진자 각만 시간표, 팔레트 각(u_R·u_L)과 바퀴 각(φ)은 접촉에서 구한다. 설계표 docs/mm507-sheets/311.md
import * as THREE from 'three';
import { brass, bronze, castIron, darkSteel, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, rodProfile, shapeFrom, tubeProfile } from '../../models/parts/geom';
import type { V2 } from './belt';

export const D2R = Math.PI / 180;

const rot = (p: V2, deg: number, c: V2 = [0, 0]): V2 => {
  const t = deg * D2R;
  const x = p[0] - c[0];
  const y = p[1] - c[1];
  return [c[0] + x * Math.cos(t) - y * Math.sin(t), c[1] + x * Math.sin(t) + y * Math.cos(t)];
};
const pol = (r: number, deg: number, c: V2 = [0, 0]): V2 => [c[0] + r * Math.cos(deg * D2R), c[1] + r * Math.sin(deg * D2R)];
const angOf = (p: V2, c: V2): number => Math.atan2(p[1] - c[1], p[0] - c[0]) / D2R;
const sub = (pts: V2[], c: V2): V2[] => pts.map((p): V2 => [p[0] - c[0], p[1] - c[1]]);

const W: V2 = [0, 1.6];
const PL: V2 = [-0.07, 3.05];
const PR: V2 = [0.07, 3.05];
const S: V2 = [0, 3.1];
const BP_R: V2 = [0.0585, 0.45];
const BP_L: V2 = [-0.0585, 0.45];
const RPIN_BEAT = 0.02;
const RROD = 0.02;

// 오른쪽 팔레트 판(u = 0 세계 좌표) 18점
const PLATE_R: V2[] = [
  [0.4366, 1.246], [0.1235, 1.4543], [0.0801, 1.4555], [0.0819, 1.5195], [0.1418, 1.5178], [0.1411, 1.4907],
  [0.4549, 1.2819], [0.8343, 2.0254], [0.6662, 1.9921], [0.6565, 2.0411], [0.8343, 2.0764], [0.0507, 3.0342],
  [0.0893, 3.0658], [0.8993, 2.0758], [0.88, 2.06], [0.9023, 2.0486], [0.0808, 0.4386], [0.0362, 0.4614]
];
const STOP_D: V2[] = [
  [0.6457, 1.9734], [0.656, 1.979], [0.6662, 1.9846], [0.6763, 1.9904], [0.6864, 1.9962], [0.6965, 2.0022], [0.7065, 2.0082],
  [0.6767, 2.0603], [0.6667, 2.0543], [0.6566, 2.0483], [0.6465, 2.0425], [0.6364, 2.0367], [0.6262, 2.0311], [0.6159, 2.0255]
];
const PLATE_L: V2[] = [
  [-0.9023, 2.0486], [-0.88, 2.06], [-0.8993, 2.0758], [-0.0893, 3.0658], [-0.0507, 3.0342], [-0.6534, 2.2974],
  [-0.1201, 1.7417], [-0.0881, 1.7425], [-0.0863, 1.6786], [-0.1463, 1.6769], [-0.1473, 1.7122], [-0.679, 2.2662],
  [-0.8409, 2.0683], [-0.6799, 1.9868], [-0.7024, 1.9422], [-0.8229, 2.0031], [-0.0362, 0.4614], [-0.0808, 0.4386]
];
const STOP_E: V2[] = [
  [-0.6457, 1.9734], [-0.656, 1.979], [-0.6662, 1.9846], [-0.6763, 1.9904], [-0.6864, 1.9962], [-0.6965, 2.0022], [-0.7065, 2.0082],
  [-0.7363, 1.9561], [-0.7263, 1.9501], [-0.7162, 1.9442], [-0.7061, 1.9383], [-0.696, 1.9326], [-0.6858, 1.9269], [-0.6755, 1.9214]
];

export const K311 = {
  W,
  PL,
  PR,
  S,
  RL: 0.8,
  RHO: 1.220822,
  RP: 0.13,
  RPIN: 0.025,
  PINS: [-40, 80, 200],
  FRONT: [30, 270, 150],
  BACK: [90, 330, 210],
  AMP: 3.5,
  U_LIFT: 1.6,
  U_REL: 2.53866,
  TC: 0.190184,
  TR: 0.309049,
  BP_R,
  BP_L,
  BANK: [
    [-0.197, 0.8205],
    [0.197, 0.8205]
  ] as V2[],
  /** 표 기대값 [t, θ, u_R, u_L, φ, 막는 곳] */
  EXPECT: [
    [0, 0, 1.6, 0, 0, 'D'],
    [0.2, 2.0572, 1.6901, 0, 0, 'D'],
    [0.25, 2.4749, 2.1162, 0, 0, 'D'],
    [0.3, 2.8316, 2.4801, 0, 0, 'D'],
    [0.31, 2.8948, 2.5447, 1.6, 60, 'E'],
    [0.5, 3.5, 3.1624, 1.6, 60, 'E'],
    [0.9, 1.0816, 0.6949, 1.6, 60, 'E'],
    [1.0, 0, 0, 1.6, 60, 'E'],
    [1.2, -2.0572, 0, 1.6901, 60, 'E'],
    [1.31, -2.8948, 1.6, 2.5447, 120, 'D'],
    [1.5, -3.5, 1.6, 3.1624, 120, 'D'],
    [2.0, 0, 1.6, 0, 120, 'D'],
    [30, 0, 1.6, 0, 1800, 'D']
  ] as [number, number, number, number, number, 'D' | 'E'][]
} as const;
const K = K311;

// ───────────────────────── 상태(접촉 계산) ─────────────────────────

/** 진자가 아래 핀을 밀어 정해지는 팔레트 각 u(도). side 'R' 오른쪽, 'L' 왼쪽. theta = 진자 각(도) */
export function upend311(side: 'R' | 'L', theta: number): number {
  const nx = Math.cos(theta * D2R);
  const ny = Math.sin(theta * D2R);
  const sg = side === 'R' ? 1 : -1;
  const g = (u: number): number => {
    const b = side === 'R' ? rot(BP_R, u, PR) : rot(BP_L, -u, PL);
    return sg * ((b[0] - S[0]) * nx + (b[1] - S[1]) * ny) - (RPIN_BEAT + RROD);
  };
  if (g(0) >= 0) return 0;
  let lo = 0;
  let hi = 15;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (g(m) >= 0) hi = m;
    else lo = m;
  }
  return hi;
}

export interface State311 {
  theta: number;
  uR: number;
  uL: number;
  phi: number;
  hold: 'D' | 'E';
  pushR: boolean;
  pushL: boolean;
  justDropped: boolean;
}

export function state311(t: number): State311 {
  const n = Math.floor(t / 2 + 1e-12);
  const tau = t - 2 * n;
  const theta = K.AMP * Math.sin(Math.PI * tau);
  const eR = upend311('R', theta);
  const eL = upend311('L', theta);
  const first = tau < 1;
  const h = first ? tau : tau - 1;
  const early = h < K.TR;
  let uR: number;
  let uL: number;
  let phi: number;
  let hold: 'D' | 'E';
  if (first && early) {
    uR = Math.max(K.U_LIFT, eR);
    uL = eL;
    phi = 0;
    hold = 'D';
  } else if (first) {
    uR = eR;
    uL = Math.max(K.U_LIFT, eL);
    phi = 60;
    hold = 'E';
  } else if (early) {
    uL = Math.max(K.U_LIFT, eL);
    uR = eR;
    phi = 60;
    hold = 'E';
  } else {
    uL = eL;
    uR = Math.max(K.U_LIFT, eR);
    phi = 120;
    hold = 'D';
  }
  const justDropped = !early && h < K.TR + 0.1;
  return { theta, uR, uL, phi: phi + 120 * n, hold, pushR: eR > 0, pushL: eL > 0, justDropped };
}

// ───────────────────────── 보조 ─────────────────────────

function slab(outline: V2[], z0: number, z1: number, mat: THREE.Material, holeR = 0): THREE.Mesh {
  const shape = shapeFrom(outline);
  if (holeR > 0) shape.holes.push(circlePath(0, 0, holeR));
  const geo = extrude(shape, z1 - z0, 0, 6);
  geo.translate(0, 0, (z0 + z1) / 2);
  return mesh(geo, mat);
}

/** 원기둥(축 = z, z0 → z1, 중심 x·y) */
function cyl(r: number, z0: number, z1: number, x: number, y: number, c0 = 0, c1 = 0): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, 0, z1 - z0, c0, c1), 32);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z0);
  return g;
}

/** 관(축 = z) */
function tubeZ(rIn: number, rOut: number, z0: number, z1: number, x = 0, y = 0): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, 0, z1 - z0, 0.002), 48);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z0);
  return g;
}

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return m;
}

// ───────────────────────── 고정 부품 ─────────────────────────

/** 위 받침 블록 · 팔레트 축 받침 · 축 둘 · 바퀴 축 받침 · 멈춤 핀 둘 */
export function frame311(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'frame311';
  const top = box(-0.4, 0.4, 3.1, 3.25, -0.3, 0.06, castIron());
  top.name = 'topBlock';
  const br = box(-0.14, 0.14, 3.0, 3.1, -0.1, -0.06, castIron());
  br.name = 'pivotBracket';
  g.add(top, br);
  for (const p of [PL, PR]) {
    const ax = mesh(cyl(0.02, -0.1, 0.0675, p[0], p[1]), steel());
    ax.name = 'pivotShaft';
    const nut = mesh(cyl(0.035, 0.05, 0.07, p[0], p[1], 0.003, 0.003), darkSteel());
    nut.name = 'pivotNut';
    g.add(ax, nut);
  }
  // 바퀴 축 받침: 가는 상자 + 아래 끝 원판(앞뒤 0.0025 더 두껍게 — 상자 면과 같은 높이 방지)
  const cock = box(-0.05, 0.05, 1.6, 3.1, -0.2, -0.14, castIron());
  cock.name = 'cock';
  const disc = mesh(tubeZ(0.042, 0.07, -0.2025, -0.1375, W[0], W[1]), castIron());
  disc.name = 'cockDisc';
  g.add(cock, disc);
  const bank = mesh(merge(K.BANK.map((p) => cyl(0.02, -0.3, -0.12, p[0], p[1], 0, 0.003))), darkSteel());
  bank.name = 'bankPins';
  g.add(bank);
  return g;
}

// ───────────────────────── 바퀴 묶음 ─────────────────────────

/** 다리 하나의 윤곽 점(다리 각 α, 바퀴 좌표) */
function legPts(a: number): V2[] {
  return [pol(0.8, a), pol(0.6, a - 3), pol(0.15, a - 12), pol(0.09, a - 12), pol(0.09, a - 48), pol(0.15, a - 48), pol(0.6, a - 10)];
}

/** 선분 a→b 와 반지름 r 원의 교점(a 가 원 밖, b 가 원 안) */
function crossCircle(a: V2, b: V2, r: number): V2 {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    const p: V2 = [a[0] + m * (b[0] - a[0]), a[1] + m * (b[1] - a[1])];
    if (Math.hypot(p[0], p[1]) >= r) lo = m;
    else hi = m;
  }
  const m = (lo + hi) / 2;
  return [a[0] + m * (b[0] - a[0]), a[1] + m * (b[1] - a[1])];
}

/** 허브 원판 + 다리 셋을 합친 한 윤곽(바퀴 좌표, 반시계) */
export function wheelOutline311(alphas: readonly number[], hubR: number): V2[] {
  const legs = [...alphas]
    .sort((p, q) => p - q)
    .map((a) => {
      const p = legPts(a);
      const fwd = [p[0]!, p[1]!, p[2]!, p[3]!]; // 끝 → 높은 각 쪽(안으로)
      const bwd = [p[0]!, p[6]!, p[5]!, p[4]!]; // 끝 → 낮은 각 쪽(안으로)
      const walk = (ch: V2[]): V2[] => {
        const out: V2[] = [];
        for (let i = 0; i < ch.length - 1; i++) {
          out.push(ch[i]!);
          if (Math.hypot(ch[i + 1]![0], ch[i + 1]![1]) < hubR) {
            out.push(crossCircle(ch[i]!, ch[i + 1]!, hubR));
            break;
          }
        }
        return out;
      };
      const hi = walk(fwd); // T, ..., 교점
      const lo = walk(bwd);
      const poly: V2[] = [...lo.slice(1).reverse(), ...hi]; // 낮은 교점 … 끝 … 높은 교점
      return poly;
    });
  const out: V2[] = [];
  legs.forEach((poly, i) => {
    out.push(...poly);
    const a0 = angOf(poly[poly.length - 1]!, [0, 0]);
    let a1 = angOf(legs[(i + 1) % legs.length]![0]!, [0, 0]);
    while (a1 <= a0) a1 += 360;
    const n = 24;
    for (let j = 1; j < n; j++) out.push(pol(hubR, a0 + ((a1 - a0) * j) / n));
  });
  return out;
}

/** 바퀴 묶음(원점 = W): 앞 바퀴 · 뒤 바퀴 · 들기 핀 셋 · 축 · 플라이 · 구동 통. 몸통 name `frontWheel`·`backWheel`·`liftPins`·`fly`·`barrel` */
export function wheels311(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'wheelGroup311';
  // 축
  const axle = mesh(cyl(0.04, -0.2, 0.22, 0, 0, 0, 0.003), steel());
  axle.name = 'wheelAxle';
  g.add(axle);
  // 앞 바퀴
  const fo = wheelOutline311(K.FRONT, 0.1);
  const fs = shapeFrom(fo);
  fs.holes.push(circlePath(0, 0, 0.042));
  const fg = extrude(fs, 0.04, 0, 8);
  fg.translate(0, 0, 0.08);
  const fw = mesh(fg, brass());
  fw.name = 'frontWheel';
  fw.userData.outline = fo;
  g.add(fw);
  // 뒤 바퀴
  const bo = wheelOutline311(K.BACK, 0.2);
  const bs = shapeFrom(bo);
  bs.holes.push(circlePath(0, 0, 0.042));
  const bg = extrude(bs, 0.04, 0, 8);
  bg.translate(0, 0, -0.08);
  const bw = mesh(bg, bronze());
  bw.name = 'backWheel';
  bw.userData.outline = bo;
  g.add(bw);
  // 들기 핀 셋(뒤 허브 앞면에 0.002 박음)
  const liftMat = steel();
  const lp = mesh(merge(K.PINS.map((a) => cyl(K.RPIN, -0.062, 0.055, ...pol(K.RP, a), 0, 0.003))), liftMat);
  lp.name = 'liftPins';
  g.add(lp);
  // 앞 허브 앞면 빨간 표시
  const red = mesh(new THREE.BoxGeometry(0.08, 0.025, 0.004), paint(0xd03020));
  red.rotation.z = 90 * D2R;
  red.position.set(...pol(0.05, 90), 0.102);
  g.add(red);
  // 플라이(축에 고정) + 허브 고리
  const fly = mesh(new THREE.BoxGeometry(1.9, 0.02, 0.08), steel());
  fly.rotation.z = 72 * D2R;
  fly.position.set(0, 0, 0.17);
  fly.name = 'fly';
  g.add(fly);
  const ring = mesh(tubeZ(0.04, 0.07, 0.1, 0.22), steel());
  ring.name = 'flyHub';
  g.add(ring);
  // 구동 통 + 앞면 노란 막대
  const barrel = mesh(tubeZ(0.04, 0.3, -0.135, -0.105), steel());
  barrel.name = 'barrel';
  g.add(barrel);
  const yel = mesh(new THREE.BoxGeometry(0.2, 0.03, 0.004), paint(0xf2b619));
  yel.position.set(0.2, 0, -0.1035);
  g.add(yel);
  g.userData.liftMat = liftMat;
  return g;
}

// ───────────────────────── 팔레트 ─────────────────────────

/** 팔레트 아래 띠 위에 얹는 뒷 돌기: 멈춤 핀이 뒤 바퀴 층(−0.10~−0.06)을 피해 뒤쪽에서 이 돌기를 받친다 */
function tabPts(side: 1 | -1): V2[] {
  const xin = (y: number): number => side * (0.0362 + (y - 0.4614) * 0.5103);
  const xout = (y: number): number => side * (0.0808 + (y - 0.4386) * 0.5102);
  return [
    [xin(0.6), 0.6],
    [xin(0.82), 0.82],
    [xout(0.82), 0.82],
    [xout(0.6), 0.6]
  ];
}

function buildPallet(side: 1 | -1): THREE.Group {
  const R = side === 1;
  const piv = R ? PR : PL;
  const g = new THREE.Group();
  g.name = R ? 'palletGroupR311' : 'palletGroupL311';
  g.position.set(piv[0], piv[1], 0);
  const plate = slab(sub(R ? PLATE_R : PLATE_L, piv), -0.04, 0.04, steel());
  plate.name = R ? 'palletRight' : 'palletLeft';
  // 판은 멈치와 한 덩어리(짧은 띠가 멈치 안으로 들어감)라 userData.outline 은 멈치에만 둔다(둘 다 두면 자기 겹침으로 잡힘)
  const hub = mesh(tubeZ(0.022, 0.045, -0.0425, 0.0425), steel());
  hub.name = 'palletHub';
  const stopMat = steel();
  const stopPts = sub(R ? STOP_D : STOP_E, piv);
  const stop = R ? slab(stopPts, -0.0375, 0.1, stopMat) : slab(stopPts, -0.1, 0.0375, stopMat);
  stop.name = R ? 'stopD' : 'stopE';
  stop.userData.outline = stopPts;
  const pinMat = steel();
  const bp = R ? BP_R : BP_L;
  const pin = mesh(cyl(RPIN_BEAT, -0.25, -0.038, bp[0] - piv[0], bp[1] - piv[1], 0, 0), pinMat);
  pin.name = R ? 'beatPinR' : 'beatPinL';
  const tab = slab(sub(tabPts(side), piv), -0.18, -0.0375, steel());
  tab.name = R ? 'palletTabR' : 'palletTabL';
  g.add(plate, hub, stop, pin, tab);
  g.userData.stopMat = stopMat;
  g.userData.pinMat = pinMat;
  return g;
}

export function palletR311(): THREE.Group {
  return buildPallet(1);
}
export function palletL311(): THREE.Group {
  return buildPallet(-1);
}

// ───────────────────────── 진자 ─────────────────────────

/** 진자 묶음(원점 = S): 매단 띠 스프링 · 막대 · 추. 몸통 name `pendulumRod`·`pendulumBob` */
export function pendulum311(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pendulumGroup311';
  const spring = box(-0.02, 0.02, -0.06, 0, -0.24, -0.22, steel());
  spring.name = 'pendulumSpring';
  g.add(spring);
  const rodGeo = lathe(rodProfile(RROD, -2.75, -0.06), 24);
  rodGeo.translate(0, 0, -0.23);
  const rod = mesh(rodGeo, steel());
  rod.name = 'pendulumRod';
  g.add(rod);
  const bobGeo = lathe(rodProfile(0.08, 0, 0.06, 0.004, 0.004), 48);
  bobGeo.rotateX(Math.PI / 2);
  // 전시대 받침 윗면이 y 0.18 이라 추 밑이 0.22(틈 0.04) — 사용자 지적으로 설계표(0.21·반지름 0.10)보다 올리고 줄임
  bobGeo.translate(0, -2.8, -0.25);
  const bob = mesh(bobGeo, brass());
  bob.name = 'pendulumBob';
  g.add(bob);
  return g;
}

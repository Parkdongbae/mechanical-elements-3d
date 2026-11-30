// 308번 분리형 추 탈진기 전용 키트 — 탈진 바퀴(굽은 이 5), 레버 Q(머리 팔레트·꼬리 핀), 진자 P(틀·팔레트 I·걸쇠 C), 접촉 계산(상태식).
// 진자 각만 시간표, 레버 λ·걸쇠 κ·바퀴 φ 는 접촉에서 구한다. 설계표 docs/mm507-sheets/308.md
import * as THREE from 'three';
import { bronze, brass, darkSteel, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, mesh, pathFrom, rodProfile, shapeFrom, tubeProfile } from '../../models/parts/geom';
import type { V2 } from './belt';

export const D2R = Math.PI / 180;

export const K308 = {
  S: [0, 3.15] as V2,
  W: [0, 1.55] as V2,
  R: 0.42,
  Z: 5,
  QL: [0.7, 2.02] as V2,
  RL: 0.70178,
  DAL: 2.0,
  ITOP: 1.1506,
  IBOT: 1.0,
  IX: 0.145,
  PQ0: [-0.12, 1.02] as V2,
  RQ: 0.03,
  CP: [0.1, 0.9] as V2,
  CANG: 135,
  CLEN: 0.22,
  CW: 0.022,
  AMP: 11,
  PERIOD: 2,
  TU: 1.0376857,
  TE: 1.2485506,
  /** 표 기대값 [t, ψ, λ, κ, φ] */
  EXPECT: [
    [0.5, 11.0, 0, 0, 0],
    [1.03, -1.035, 1.273, 0, 0],
    [1.04, -1.379, 2.193, 0, -22.689],
    [1.06, -2.061, 3.581, 0, -26.043],
    [1.1, -3.399, 5.5, 0, -32.544],
    [1.14, -4.684, 6.489, 0, -38.725],
    [1.15, -4.994, 0, 0, -40.214],
    [1.2, -6.466, 0, 0, -47.269],
    [1.24, -7.53, 0, 0, -52.388],
    [1.25, -7.778, 0, 0, -72],
    [1.9, -3.399, 0, 14.074, -72],
    [1.95, -1.721, 0, 23.493, -72],
    [2.0, 0, 0, 0, -72],
    [30, 0, 0, 0, -1080]
  ] as [number, number, number, number, number][]
} as const;
const K = K308;

// ───────────────────────── 접촉 계산 ─────────────────────────

function rotAbout(p: V2, deg: number, c: V2): V2 {
  const t = deg * D2R;
  const x = p[0] - c[0];
  const y = p[1] - c[1];
  return [c[0] + x * Math.cos(t) - y * Math.sin(t), c[1] + x * Math.sin(t) + y * Math.cos(t)];
}

function segDist(p: V2, a: V2, b: V2): number {
  const ax = b[0] - a[0];
  const ay = b[1] - a[1];
  const l2 = ax * ax + ay * ay;
  const s = Math.max(0, Math.min(1, ((p[0] - a[0]) * ax + (p[1] - a[1]) * ay) / l2));
  return Math.hypot(p[0] - a[0] - s * ax, p[1] - a[1] - s * ay);
}

/** 원(c, R) 과 선분 pq 의 교점(선분 안) */
function circSeg(c: V2, rr: number, p: V2, q: V2): V2[] {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const fx = p[0] - c[0];
  const fy = p[1] - c[1];
  const a = dx * dx + dy * dy;
  const b = 2 * (fx * dx + fy * dy);
  const cc = fx * fx + fy * fy - rr * rr;
  const disc = b * b - 4 * a * cc;
  const out: V2[] = [];
  if (disc < 0 || a === 0) return out;
  const sq = Math.sqrt(disc);
  for (const s of [(-b - sq) / (2 * a), (-b + sq) / (2 * a)]) {
    if (s >= -1e-12 && s <= 1 + 1e-12) out.push([p[0] + s * dx, p[1] + s * dy]);
  }
  return out;
}

/** a 를 ref 기준 [ref−180, ref+180) 로 */
function wrapDeg(a: number, ref: number): number {
  const m = (((a - ref + 180) % 360) + 360) % 360;
  return m - 180 + ref;
}

/** 걸쇠 손가락 선분(세계) — 걸쇠 젖힘 κ(도), 진자 각 ψ(도) */
function fingerSeg(psi: number, kap: number): [V2, V2] {
  const t = (K.CANG + kap) * D2R;
  const b: V2 = [K.CP[0] + K.CLEN * Math.cos(t), K.CP[1] + K.CLEN * Math.sin(t)];
  return [rotAbout(K.CP, psi, K.S), rotAbout(b, psi, K.S)];
}

function pinAt(lam: number): V2 {
  return rotAbout(K.PQ0, -lam, K.QL);
}

function touch(psi: number, kap: number, lam: number): boolean {
  const [a, b] = fingerSeg(psi, kap);
  return segDist(pinAt(lam), a, b) < K.CW + K.RQ - 1e-12;
}

/** 레버 들림 λ(도) — 손가락과 핀 Q 가 겹치지 않는 가장 작은 λ ≥ 0(κ = 0) */
export function lam308(psi: number): number {
  if (!touch(psi, 0, 0)) return 0;
  let lo = 0;
  let hi = 25;
  if (touch(psi, 0, hi)) return hi;
  for (let i = 0; i < 70; i++) {
    const m = (lo + hi) / 2;
    if (touch(psi, 0, m)) lo = m;
    else hi = m;
  }
  return hi;
}

/** 걸쇠 젖힘 κ(도) — 레버는 받침 핀에 막혀 못 돌 때, 손가락이 핀 Q 와 겹치지 않는 가장 작은 κ ≥ 0 */
export function kap308(psi: number): number {
  if (!touch(psi, 0, 0)) return 0;
  let lo = 0;
  let hi = 80;
  for (let i = 0; i < 70; i++) {
    const m = (lo + hi) / 2;
    if (touch(psi, m, 0)) lo = m;
    else hi = m;
  }
  return hi;
}

/** 바퀴 아래 이(k = 2)가 I 오른면에 닿는 바퀴 각 φ(도) — 면 선분을 ψ 만큼 돌려 원(W, R) 과의 교점 중 가장 큰 각 */
function contactI(psi: number): number | null {
  const pts: V2[] = [rotAbout([K.IX, K.ITOP], psi, K.S), rotAbout([K.IX, K.IBOT], psi, K.S)];
  let best: number | null = null;
  for (const q of circSeg(K.W, K.R, pts[0]!, pts[1]!)) {
    const a = wrapDeg((Math.atan2(q[1] - K.W[1], q[0] - K.W[0])) / D2R, -90);
    if (best === null || a > best) best = a;
  }
  return best === null ? null : best - (90 - 72 * 2);
}

export interface State308 {
  psi: number;
  lam: number;
  kap: number;
  phi: number;
  holder: 'Q' | 'I';
  justDropped: boolean;
}

/** t(초) → 진자 ψ, 레버 λ, 걸쇠 κ, 바퀴 φ(도). 결정적(절대 시각 → 자세) */
export function state308(t: number): State308 {
  const n = Math.floor(t / K.PERIOD + 1e-12);
  const tau = t - n * K.PERIOD;
  const psi = K.AMP * Math.sin(Math.PI * tau);
  let lam = 0;
  let kap = 0;
  if (tau >= 0.5 && tau < 1.5) lam = lam308(psi);
  else kap = kap308(psi);
  let phi: number;
  let holder: 'Q' | 'I';
  if (tau < K.TU) {
    phi = 0;
    holder = 'Q';
  } else if (tau < K.TE) {
    const c = contactI(psi);
    phi = c === null ? -72 : c;
    holder = 'I';
  } else {
    phi = -72;
    holder = 'Q';
  }
  const justDropped = (tau >= K.TU && tau < K.TU + 0.03) || (tau >= K.TE && tau < K.TE + 0.03);
  return { psi, lam, kap, phi: phi - 72 * n, holder, justDropped };
}

// ───────────────────────── 바퀴 ─────────────────────────

const HUB = 0.09;
/** 이 점 목록(이 좌표, 끝 +x, 앞쪽 = −y) */
const HOOK: V2[] = [
  [0.07, -0.03],
  [0.22, 0.06],
  [K.R, 0],
  [0.24, 0.11],
  [0.07, 0.045]
];

function hubCross(p: V2, q: V2, outward: boolean): V2 {
  // 선분 pq 와 허브 원(0.09)의 교점 — p 가 안(outward) 또는 밖(!outward)
  let lo = 0;
  let hi = 1;
  const f = (s: number): number => Math.hypot(p[0] + s * (q[0] - p[0]), p[1] + s * (q[1] - p[1])) - HUB;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (f(m) < 0 === outward) lo = m;
    else hi = m;
  }
  const s = (lo + hi) / 2;
  return [p[0] + s * (q[0] - p[0]), p[1] + s * (q[1] - p[1])];
}

/** 바퀴 윤곽(허브 원 + 굽은 이 다섯의 합집합, 반시계). φ = 0 에서 이 0 의 끝이 90° */
export function wheelOutline308(): V2[] {
  const x1 = hubCross(HOOK[0]!, HOOK[1]!, true);
  const x2 = hubCross(HOOK[3]!, HOOK[4]!, false);
  const out: V2[] = [];
  const order = [0, 4, 3, 2, 1];
  const base = (k: number): number => 90 - 72 * k;
  const rotO = (p: V2, deg: number): V2 => rotAbout(p, deg, [0, 0]);
  order.forEach((k, i) => {
    const b = base(k);
    for (const p of [x1, HOOK[1]!, HOOK[2]!, HOOK[3]!, x2]) out.push(rotO(p, b));
    const kn = order[(i + 1) % order.length]!;
    const a0 = Math.atan2(rotO(x2, b)[1], rotO(x2, b)[0]);
    const nx = rotO(x1, base(kn));
    let a1 = Math.atan2(nx[1], nx[0]);
    while (a1 <= a0) a1 += Math.PI * 2;
    const steps = 8;
    for (let j = 1; j < steps; j++) {
      const a = a0 + ((a1 - a0) * j) / steps;
      out.push([Math.cos(a) * HUB, Math.sin(a) * HUB]);
    }
  });
  return out;
}

/** 탈진 바퀴 + 허브 칼라 + 빨간 표시 + 태엽통. 원점 = 바퀴 축 W, 회전축 = 로컬 Z. 몸통 name `escapeWheel`·`barrel` */
export function escWheel308(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'wheelGroup';
  const outline = wheelOutline308();
  const shape = shapeFrom(outline);
  shape.holes.push(circlePath(0, 0, 0.042));
  const geo = extrude(shape, 0.06, 0, 8);
  geo.translate(0, 0, 0.03);
  const wmat = brass();
  const wheel = mesh(geo, wmat);
  wheel.name = 'escapeWheel';
  wheel.userData.outline = outline;
  g.add(wheel);
  // 허브 칼라: 바퀴 앞면(0.06) 속으로 0.002 박아 면이 겹치지 않게
  const colGeo = lathe(tubeProfile(0.042, 0.07, 0.058, 0.095, 0.002), 40);
  colGeo.rotateX(Math.PI / 2);
  g.add(mesh(colGeo, darkSteel()));
  // 빨간 표시: 이 0 의 몸 안(이 좌표 (0.14, 0.045)), 길이 방향이 이 쪽으로. 90° 자리
  const red = mesh(new THREE.BoxGeometry(0.06, 0.025, 0.004), paint(0xd03020));
  const rp = rotAbout([0.14, 0.045], 90, [0, 0]);
  red.position.set(rp[0], rp[1], 0.061);
  red.rotation.z = Math.PI / 2;
  g.add(red);
  // 태엽통 z −0.19~−0.08
  const barGeo = lathe(tubeProfile(0.042, 0.3, -0.19, -0.08, 0.004), 64);
  barGeo.rotateX(Math.PI / 2);
  const barrel = mesh(barGeo, steel());
  barrel.name = 'barrel';
  g.add(barrel);
  const yel = mesh(new THREE.BoxGeometry(0.2, 0.025, 0.004), paint(0xf2b619));
  yel.position.set(0.17, 0, -0.079);
  g.add(yel);
  g.userData.wheelMat = wmat;
  return g;
}

// ───────────────────────── 레버 ─────────────────────────

/** 레버 몸통 윤곽(QL 원점): 허브 원 0.06 + 머리 팔(QL 에서 왼쪽 0.67) + 꼬리 막대(폭 0.05, 핀 Q 쪽 끝 둥글게). 반시계 */
function leverOutline(): V2[] {
  const hr = 0.06;
  const hw = 0.035;
  const armL = -0.67;
  const tw = 0.025;
  const p1: V2 = [K.PQ0[0] - K.QL[0], K.PQ0[1] - K.QL[1]];
  const len = Math.hypot(p1[0], p1[1]);
  const d: V2 = [p1[0] / len, p1[1] / len];
  const ul: V2 = [d[1] * tw, -d[0] * tw]; // 꼬리 위왼쪽 변의 어긋남(진행 방향의 오른쪽)
  const hx = -Math.sqrt(hr * hr - hw * hw);
  const sj = (-hw - ul[1]) / d[1];
  const J: V2 = [sj * d[0] + ul[0], -hw];
  const sk = Math.sqrt(hr * hr - tw * tw);
  const Kp: V2 = [sk * d[0] - ul[0], sk * d[1] - ul[1]];
  const out: V2[] = [[hx, hw], [armL, hw], [armL, -hw], J, [p1[0] + ul[0], p1[1] + ul[1]]];
  const a0 = Math.atan2(ul[1], ul[0]);
  for (let j = 1; j < 12; j++) {
    const a = a0 + (Math.PI * j) / 12;
    out.push([p1[0] + Math.cos(a) * tw, p1[1] + Math.sin(a) * tw]);
  }
  out.push([p1[0] - ul[0], p1[1] - ul[1]], Kp);
  const b0 = Math.atan2(Kp[1], Kp[0]);
  let b1 = Math.atan2(hw, hx);
  while (b1 <= b0) b1 += Math.PI * 2;
  for (let j = 1; j < 24; j++) {
    const a = b0 + ((b1 - b0) * j) / 24;
    out.push([Math.cos(a) * hr, Math.sin(a) * hr]);
  }
  return out;
}

/** 레버(몸통·머리 팔레트·꼬리 핀 Q). 원점 = 레버 축 QL, 회전축 = 로컬 Z. 몸통 name `leverQ`·`leverPallet`·`pinQ` */
export function lever308(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'leverGroup';
  const mat = steel();
  const outline = leverOutline();
  const shape = shapeFrom(outline);
  shape.holes.push(circlePath(0, 0, 0.042));
  const geo = extrude(shape, 0.04, 0.002, 12);
  geo.translate(0, 0, 0.14);
  const body = mesh(geo, mat);
  body.name = 'leverQ';
  g.add(body);
  // 머리 팔레트: QL 중심 고리 조각 0.64178~0.70178, −181.914° ~ −173.914°, z 0~0.122(위 끝이 머리 팔 속으로 0.002)
  const a0 = -181.914 * D2R;
  const a1 = -173.914 * D2R;
  const pg = extrude(
    (() => {
      const s = new THREE.Shape();
      s.absarc(0, 0, K.RL, a0, a1, false);
      s.absarc(0, 0, K.RL - 0.06, a1, a0, true);
      s.closePath();
      return s;
    })(),
    0.122,
    0,
    16
  );
  pg.translate(0, 0, 0.061);
  const pallet = mesh(pg, mat);
  pallet.name = 'leverPallet';
  const po: V2[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = a0 + ((a1 - a0) * i) / 16;
    po.push([Math.cos(a) * K.RL, Math.sin(a) * K.RL]);
  }
  for (let i = 16; i >= 0; i--) {
    const a = a0 + ((a1 - a0) * i) / 16;
    po.push([Math.cos(a) * (K.RL - 0.06), Math.sin(a) * (K.RL - 0.06)]);
  }
  pallet.userData.outline = po;
  g.add(pallet);
  // 꼬리 핀 Q: 반지름 0.03, z 0.065~0.122(위 끝이 꼬리 속으로 0.002)
  const pinGeo = lathe(rodProfile(0.03, 0, 0.057, 0.003, 0), 28);
  pinGeo.rotateX(Math.PI / 2);
  const pin = mesh(pinGeo, mat);
  pin.name = 'pinQ';
  pin.position.set(K.PQ0[0] - K.QL[0], K.PQ0[1] - K.QL[1], 0.065);
  g.add(pin);
  g.userData.mat = mat;
  return g;
}

// ───────────────────────── 진자 ─────────────────────────

/** 진자(틀·팔레트 I·걸쇠·핀). 원점 = 매단 곳 S(로컬 좌표 = 세계 − S), 회전축 = 로컬 Z.
 *  몸통 name `pendulumFrame`·`palletI`·`clickC` (걸쇠 그룹 `clickGroup` = userData.click) */
export function pendulum308(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pendulumGroup';
  const sy = K.S[1];
  // 틀: 바깥 x ±1.27, y 0.70~3.05 + 매단 막대(x ±0.03) + 허브 원판 0.07, 창 x ±1.15 y 1.05~2.95, 허브 구멍 0.032
  const hy = -Math.sqrt(0.07 * 0.07 - 0.03 * 0.03);
  const fs = new THREE.Shape();
  fs.moveTo(-1.27, 0.7 - sy);
  fs.lineTo(1.27, 0.7 - sy);
  fs.lineTo(1.27, 3.05 - sy);
  fs.lineTo(0.03, 3.05 - sy);
  fs.lineTo(0.03, hy);
  const aa = Math.atan2(hy, 0.03);
  fs.absarc(0, 0, 0.07, aa, Math.PI - aa, false);
  fs.lineTo(-0.03, 3.05 - sy);
  fs.lineTo(-1.27, 3.05 - sy);
  fs.closePath();
  fs.holes.push(pathFrom([[-1.15, 1.05 - sy], [-1.15, 2.95 - sy], [1.15, 2.95 - sy], [1.15, 1.05 - sy]]));
  fs.holes.push(circlePath(0, 0, 0.032));
  const fgeo = extrude(fs, 0.08, 0.003, 12);
  const frame = mesh(fgeo, bronze());
  frame.name = 'pendulumFrame';
  g.add(frame);

  // 팔레트 I: x 0.045~0.145, y 1.00~ITOP, z −0.038~0.06(뒤 면이 틀 뒷면과 같은 자리가 되지 않게 0.002 속으로)
  const iOut: V2[] = [
    [0.045, K.IBOT - sy],
    [K.IX, K.IBOT - sy],
    [K.IX, K.ITOP - sy],
    [0.045, K.ITOP - sy]
  ];
  const igeo = extrude(shapeFrom(iOut), 0.098, 0.002, 4);
  igeo.translate(0, 0, 0.011);
  const imat = steel();
  const pI = mesh(igeo, imat);
  pI.name = 'palletI';
  pI.userData.outline = iOut;
  g.add(pI);

  // 걸쇠 C: 손가락(135°, 0.22)과 꼬리(−45°, 0.12)가 한 직선 — 폭 0.044 의 막대, CP 에 축 구멍. z 0.065~0.105
  const click = new THREE.Group();
  click.name = 'clickGroup';
  click.position.set(K.CP[0] - K.S[0], K.CP[1] - sy, 0);
  const ft: V2 = [K.CLEN * Math.cos(K.CANG * D2R), K.CLEN * Math.sin(K.CANG * D2R)];
  const tt: V2 = [0.12 * Math.cos((K.CANG - 180) * D2R), 0.12 * Math.sin((K.CANG - 180) * D2R)];
  const ang = Math.atan2(ft[1] - tt[1], ft[0] - tt[0]);
  const cs = new THREE.Shape();
  cs.absarc(ft[0], ft[1], K.CW, ang - Math.PI / 2, ang + Math.PI / 2, false);
  cs.absarc(tt[0], tt[1], K.CW, ang + Math.PI / 2, ang + Math.PI * 1.5, false);
  cs.closePath();
  cs.holes.push(circlePath(0, 0, 0.016));
  const cgeo = extrude(cs, 0.04, 0, 20);
  cgeo.translate(0, 0, 0.085);
  const cmat = steel();
  const cm = mesh(cgeo, cmat);
  cm.name = 'clickC';
  const co: V2[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = ang - Math.PI / 2 + (Math.PI * i) / 12;
    co.push([ft[0] + Math.cos(a) * K.CW, ft[1] + Math.sin(a) * K.CW]);
  }
  for (let i = 0; i <= 12; i++) {
    const a = ang + Math.PI / 2 + (Math.PI * i) / 12;
    co.push([tt[0] + Math.cos(a) * K.CW, tt[1] + Math.sin(a) * K.CW]);
  }
  cm.userData.outline = co;
  click.add(cm);
  g.add(click);

  // 걸쇠 축 핀(진자에 고정): 반지름 0.015 가 가로대(z 0.03 부터 박힘)에서 걸쇠 구멍(0.016)을 지나 머리(반지름 0.03, z 0.107~0.121)까지, 걸쇠 뒤 받침 고리(반지름 0.026, z 0.038~0.063)
  const axG = lathe(
    [
      [0, 0],
      [0.015, 0],
      [0.015, 0.107],
      [0.03, 0.107],
      [0.03, 0.121],
      [0, 0.121]
    ],
    28
  );
  axG.rotateX(Math.PI / 2);
  const axPin = mesh(axG, steel());
  axPin.position.set(click.position.x, click.position.y, 0.03);
  g.add(axPin);
  const spG = lathe(tubeProfile(0.0155, 0.026, 0.038, 0.063, 0.002), 28);
  spG.rotateX(Math.PI / 2);
  const spacer = mesh(spG, steel());
  spacer.position.set(click.position.x, click.position.y, 0);
  g.add(spacer);

  // 걸쇠 받침 핀(진자에 고정): 반지름 0.02, (0.1339, 0.8067), z 0.03~0.105 — 꼬리 아래에 맞닿음
  const bG = lathe(rodProfile(0.02, 0, 0.075, 0, 0.002), 24);
  bG.rotateX(Math.PI / 2);
  const stopPin = mesh(bG, steel());
  stopPin.position.set(0.1339, 0.8067 - sy, 0.03);
  g.add(stopPin);

  g.userData.click = click;
  g.userData.matI = imat;
  g.userData.matClick = cmat;
  return g;
}

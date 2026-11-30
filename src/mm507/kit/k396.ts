// 396번 리드의 앵커·레버 탈진기 전용 키트 — 탈진 바퀴(이 12)·밸런스(충격 롤러·충격 팔레트 C·핀 원판·롤러 핀)·레버(팔·포크·앵커 팔·팔레트 A·B)와 접촉 계산.
// 설계표 docs/mm507-sheets/396.md. 밸런스 각 ψ 만 시간표, 레버 각 λ 는 롤러 핀–포크 기하, 바퀴 각 φ 는 이끝–팔레트(원호 잠금)·C·아래 팔레트 충격 면 접촉에서 구한다. 314 의 방식을 이 값으로 다시 썼다.
import * as THREE from 'three';
import { brass, darkSteel, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, mesh, shapeFrom, tubeProfile } from '../../models/parts/geom';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { V2 } from './belt';

export const D2R = Math.PI / 180;

export const K396 = {
  W: [0.445, 1.75] as V2,
  O: [-0.655, 1.75] as V2,
  L: [1.257172, 1.75] as V2,
  D_WL: 0.812172,
  RHO: 0.500023,
  Z: 12,
  PITCH: 30,
  RT: 0.64,
  RR: 0.512,
  TH0: 38,
  HF: 8,
  HB: 16,
  GA: 128,
  GB: 232,
  A_ANG: [119, 129] as [number, number],
  B_ANG: [231, 243] as [number, number],
  B_H: 0.1,
  B_GAM: 2.5,
  C0: -16.5,
  CW: 2.2,
  RC: [0.32, 0.47] as [number, number],
  PIN_R: 0.2,
  LAMB: 5,
  LM: 1,
  PSIE: 51.43755,
  PSI_R: 8.605302,
  TRA: 0.512454,
  TE: 0.536963,
  TRB: 1.512454,
  TL: 1.535602,
  PSI_AMP: 220,
  /** 표 기대값 [t, ψ, λ, φ] */
  EXPECT: [
    [0, -220, 5, 0],
    [0.3, -129.313, 5, 0],
    [0.5, 0, 0, 0],
    [0.512, 8.292, -0.9639, 0],
    [0.515, 10.363, -1.2015, -3.5493],
    [0.52, 13.814, -1.5922, -6.0661],
    [0.525, 17.261, -1.9747, -8.547],
    [0.53, 20.704, -2.3471, -11.0343],
    [0.54, 27.573, -3.0545, -16],
    [1.0, 220, -5, -16],
    [1.5, 0, 0, -16],
    [1.515, -10.363, 1.2015, -16.6194],
    [1.52, -13.814, 1.5922, -17.9664],
    [1.525, -17.261, 1.9747, -19.5514],
    [1.53, -20.704, 2.3471, -21.5348],
    [1.54, -27.573, 3.0545, -30],
    [2.0, -220, 5, -30],
    [30, -220, 5, -450]
  ] as [number, number, number, number][]
} as const;
const K = K396;

const polar = (r: number, deg: number, c: V2 = [0, 0]): V2 => [c[0] + r * Math.cos(deg * D2R), c[1] + r * Math.sin(deg * D2R)];
const psiOf = (tau: number): number => -K.PSI_AMP * Math.cos(Math.PI * tau);

// ───────────────────────── 접촉 계산 ─────────────────────────

/** 레버 각 λ(도) — 핀이 포크 홈에 드는 동안 핀–홈 기하, 그 밖은 멈춤 핀에 기댐 */
export function lam396(psi: number): number {
  if (Math.abs(psi) <= K.PSIE) {
    const s = Math.sin(psi * D2R);
    const c = Math.cos(psi * D2R);
    const dOL = K.L[0] - K.O[0];
    return -Math.atan2(K.PIN_R * s, dOL - K.PIN_R * c) / D2R;
  }
  return -Math.sign(psi) * K.LAMB;
}

/** 선분 p→q 와 이끝 원(W, RT)의 교점마다 W-각(도) — 범위는 lo 부터 lo+360 */
function segHits(p: V2, q: V2, lo: number): number[] {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const fx = p[0] - K.W[0];
  const fy = p[1] - K.W[1];
  const a = dx * dx + dy * dy;
  const b = 2 * (fx * dx + fy * dy);
  const cc = fx * fx + fy * fy - K.RT * K.RT;
  const disc = b * b - 4 * a * cc;
  if (disc < 0) return [];
  const sq = Math.sqrt(disc);
  const out: number[] = [];
  for (const s of [(-b - sq) / (2 * a), (-b + sq) / (2 * a)]) {
    if (s < 0 || s > 1) continue;
    let th = Math.atan2(p[1] + s * dy - K.W[1], p[0] + s * dx - K.W[0]) / D2R;
    th = ((((th - lo) % 360) + 360) % 360) + lo;
    out.push(th);
  }
  return out;
}

/** C 충격 면(O 둘레 ψ)과 이끝 원의 접촉 → 이 5 의 φ. 없으면 null */
export function phiC396(psi: number): number | null {
  const p = polar(K.RC[0], K.C0 + psi, K.O);
  const q = polar(K.RC[1], K.C0 + psi, K.O);
  let best: number | null = null;
  for (const th of segHits(p, q, 0)) {
    const f = th - 188;
    if (f > -30 && f <= 0.5 && (best === null || f > best)) best = f;
  }
  return best;
}

/** 아래 팔레트 충격 면(L 둘레 λ)과 이끝 원의 접촉 → 이 −2 의 φ. 없으면 null */
export function phiL396(lam: number): number | null {
  const p = polar(K.RHO, 231 + lam, K.L);
  const q = polar(K.RHO + K.B_H, 228.5 + lam, K.L);
  let best: number | null = null;
  for (const th of segHits(p, q, -180)) {
    const f = th + 22;
    if (f > -30 && f <= -15.9 && (best === null || f > best)) best = f;
  }
  return best;
}

export interface State396 {
  psi: number;
  lam: number;
  phi: number;
  holder: 'A' | 'B' | 'C' | 'L';
  engaged: boolean;
  justDropped: boolean;
}

export function state396(t: number): State396 {
  const n = Math.floor(t / 2 + 1e-12);
  const tau = t - 2 * n;
  const psi = psiOf(tau);
  const lam = lam396(psi);
  let phi: number;
  let holder: 'A' | 'B' | 'C' | 'L';
  if (tau < K.TRA) {
    phi = 0;
    holder = 'A';
  } else if (tau < 1) {
    const pc = phiC396(psi);
    if (pc !== null && pc > -16) {
      phi = pc;
      holder = 'C';
    } else {
      phi = -16;
      holder = 'B';
    }
  } else if (tau < K.TRB) {
    phi = -16;
    holder = 'B';
  } else {
    const pl = phiL396(lam);
    if (pl !== null) {
      phi = pl;
      holder = 'L';
    } else {
      phi = -30;
      holder = 'A';
    }
  }
  const within = (a: number): boolean => tau >= a && tau < a + 0.1;
  const justDropped = within(K.TRA) || within(K.TE) || within(K.TL);
  return { psi, lam, phi: phi - K.PITCH * n, holder, engaged: Math.abs(psi) <= K.PSIE, justDropped };
}

// ───────────────────────── 부품 ─────────────────────────

function slab(outline: V2[], z0: number, z1: number, mat: THREE.Material, holeR = 0, holes: THREE.Path[] = []): THREE.Mesh {
  const shape = shapeFrom(outline);
  if (holeR > 0) shape.holes.push(circlePath(0, 0, holeR));
  for (const h of holes) shape.holes.push(h);
  const geo = extrude(shape, z1 - z0, 0, 10);
  geo.translate(0, 0, (z0 + z1) / 2);
  return mesh(geo, mat);
}

function slabGeo(outline: V2[], z0: number, z1: number, holeAt: { c: V2; r: number } | null = null): THREE.BufferGeometry {
  const shape = shapeFrom(outline);
  if (holeAt) shape.holes.push(circlePath(holeAt.c[0], holeAt.c[1], holeAt.r));
  const geo = extrude(shape, z1 - z0, 0, 10);
  geo.translate(0, 0, (z0 + z1) / 2);
  return geo;
}

function circlePts(r: number, c: V2 = [0, 0], n = 48): V2[] {
  return Array.from({ length: n }, (_, i) => polar(r, (i / n) * 360, c));
}

/** 바퀴 윤곽(W 원점, 반시계) — 이 끝 θ_k = 38° + 30°k, 등 뿌리 +16°, 뿌리 원호 +16°→+38°(6 등분), 다음 이 끝 +30° */
export function wheelOutline396(): V2[] {
  const pts: V2[] = [];
  for (let k = 0; k < K.Z; k++) {
    const th = K.TH0 + K.PITCH * k;
    pts.push(polar(K.RT, th));
    const a0 = th + K.HB;
    const a1 = th + K.PITCH + K.HF;
    for (let i = 0; i <= 6; i++) pts.push(polar(K.RR, a0 + ((a1 - a0) * i) / 6));
  }
  return pts;
}

/** 탈진 바퀴 + 통 + 빨간 표시 + 태엽통·노란 막대. 원점 = W. 몸통 메시 name `escapeWheel`·`barrel` */
export function escWheel396(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'wheelGroup';
  const outline = wheelOutline396();
  const wins: THREE.Path[] = [];
  for (let j = 0; j < 3; j++) wins.push(annularSector(0.13, 0.43, (120 * j + 15) * D2R, (120 * j + 105) * D2R));
  const wheelMat = brass();
  const wheel = slab(outline, 0, 0.05, wheelMat, 0.042, wins);
  wheel.name = 'escapeWheel';
  wheel.userData.outline = outline;
  g.add(wheel);
  g.userData.wheelMat = wheelMat;
  // 통 — 바퀴 앞면 0.05 에 0.002 묻음
  const col = lathe(tubeProfile(0.042, 0.08, 0.048, 0.07), 40);
  col.rotateX(Math.PI / 2);
  g.add(mesh(col, darkSteel()));
  const red = mesh(new THREE.BoxGeometry(0.06, 0.03, 0.008), paint(0xd03020));
  red.position.set(0, 0.47, 0.053);
  g.add(red);
  // 태엽통(바퀴 뒤) + 축 통 관(통과 바퀴를 한 몸으로 이음)
  const barGeo = lathe(tubeProfile(0.042, 0.3, -0.24, -0.18), 64);
  barGeo.rotateX(Math.PI / 2);
  const barrel = mesh(barGeo, steel());
  barrel.name = 'barrel';
  g.add(barrel);
  const link = lathe(tubeProfile(0.042, 0.06, -0.182, 0.002), 32);
  link.rotateX(Math.PI / 2);
  g.add(mesh(link, steel()));
  const yel = mesh(new THREE.BoxGeometry(0.2, 0.03, 0.008), paint(0xf2b619));
  yel.position.set(0, 0, -0.178);
  g.add(yel);
  return g;
}

/** 밸런스 묶음 — 원점 = O. 몸통 메시 name `balanceRim`·`impulseRoller`·`palletC`·`pinDisc`·`rollerPin` */
export function balance396(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'balanceGroup';
  // 테 + 살 둘 (살은 앞뒤를 0.002 안쪽으로 해 테·통과 면이 겹치지 않게)
  const rimShape = shapeFrom(circlePts(0.98, [0, 0], 96));
  rimShape.holes.push(circlePath(0, 0, 0.92));
  const rimGeo = extrude(rimShape, 0.06, 0, 12);
  rimGeo.translate(0, 0, -0.12);
  const spokes: THREE.BufferGeometry[] = [];
  for (const a of [0, 180]) {
    const p0 = polar(0.04, a);
    const p1 = polar(0.95, a);
    const nx = -Math.sin(a * D2R) * 0.03;
    const ny = Math.cos(a * D2R) * 0.03;
    const sg = slabGeo(
      [
        [p0[0] + nx, p0[1] + ny],
        [p1[0] + nx, p1[1] + ny],
        [p1[0] - nx, p1[1] - ny],
        [p0[0] - nx, p0[1] - ny]
      ],
      -0.148,
      -0.092
    );
    spokes.push(sg);
  }
  const rimMerged = mergeGeometries([rimGeo, ...spokes]);
  const rim = mesh(rimMerged ?? rimGeo, steel());
  rim.name = 'balanceRim';
  g.add(rim);
  const mark = mesh(new THREE.BoxGeometry(0.08, 0.04, 0.008), paint(0xf2b619));
  mark.position.set(0, 0.95, -0.088);
  g.add(mark);
  // 통 — 테·충격 롤러·핀 원판을 한 몸으로
  const hub = lathe(tubeProfile(0.037, 0.07, -0.15, 0.055), 40);
  hub.rotateX(Math.PI / 2);
  g.add(mesh(hub, darkSteel()));
  // 충격 롤러
  const roller = slab(circlePts(0.32, [0, 0], 72), 0, 0.05, steel(), 0.037);
  roller.name = 'impulseRoller';
  g.add(roller);
  // 충격 팔레트 C — 안쪽을 롤러(반지름 0.32) 속 0.30 까지 묻고, 앞뒤를 0.002 안쪽으로
  const cOut: V2[] = [polar(0.32, K.C0), polar(0.47, K.C0), polar(0.47, K.C0 + K.CW), polar(0.32, K.C0 + K.CW)];
  const cBody: V2[] = [polar(0.3, K.C0), polar(0.47, K.C0), polar(0.47, K.C0 + K.CW), polar(0.3, K.C0 + K.CW)];
  const cMat = paint(0xb3122e);
  const c = slab(cBody, 0.002, 0.048, cMat);
  c.name = 'palletC';
  c.userData.outline = cOut;
  g.add(c);
  g.userData.cMat = cMat;
  // 핀 원판
  const disc = slab(circlePts(0.23, [0, 0], 64), 0.055, 0.075, darkSteel(), 0.037);
  disc.name = 'pinDisc';
  g.add(disc);
  // 롤러 핀 — 핀 원판 속 0.003 박고 포크 층(0.115)까지
  const pinMat = brass();
  const pin = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.057, 24), pinMat);
  pin.rotation.x = Math.PI / 2;
  pin.position.set(K.PIN_R, 0, 0.0865);
  pin.name = 'rollerPin';
  g.add(pin);
  g.userData.pinMat = pinMat;
  return g;
}

/** L 에서 잰 (s = 밸런스 쪽으로 잰 길이, e = 위쪽 옆) → 세계 좌표(λ = 0) */
const ax = (s: number, e: number): V2 => [K.L[0] - s, K.L[1] + e];

/**
 * 레버 묶음 — 원점 = L. 안쪽 틀 `inner` 를 −L 만큼 옮겨 세계 좌표 그대로 적는다.
 * 몸통 메시 name `leverArm`·`leverFork`·`anchorArms`(반투명)·`palletA`·`palletB`
 */
export function lever396(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'leverGroup';
  const inner = new THREE.Group();
  inner.position.set(-K.L[0], -K.L[1], 0);
  g.add(inner);
  const Z0 = 0.085;
  const Z1 = 0.115;
  // 팔 — 몸(허브 바깥 s 0.05~1.64), 꼬리(−0.05~−0.30 + 평형추 원판 반지름 0.05), 허브 원판(구멍 0.037, 앞뒤 0.002 안쪽)
  const arm = slabGeo([ax(0.05, -0.03), ax(1.64, -0.03), ax(1.64, 0.03), ax(0.05, 0.03)], Z0, Z1);
  const tailPts: V2[] = [ax(-0.05, -0.03), ax(-0.05, 0.03), ax(-0.26, 0.03)];
  const a0 = Math.atan2(0.03, 0.04) / D2R;
  const nA = 20;
  for (let i = 0; i <= nA; i++) {
    const a = a0 + ((360 - 2 * a0) * i) / nA;
    tailPts.push(ax(-0.3 + 0.05 * Math.cos(a * D2R), 0.05 * Math.sin(a * D2R)));
  }
  tailPts.push(ax(-0.26, -0.03));
  const tail = slabGeo(tailPts, Z0, Z1);
  const hub = slabGeo(circlePts(0.07, K.L, 40), Z0 + 0.002, Z1 - 0.002, { c: K.L, r: 0.037 });
  const armGeo = mergeGeometries([arm, tail, hub]);
  const armMesh = mesh(armGeo ?? arm, steel());
  armMesh.name = 'leverArm';
  inner.add(armMesh);
  // 포크 — 바닥 띠 s 1.64~1.66, 갈래 둘 s 1.66~1.775, 홈 반폭 0.033
  const forkMat = steel();
  const fork: V2[] = [ax(1.64, -0.073), ax(1.64, 0.073), ax(1.775, 0.073), ax(1.775, 0.033), ax(1.66, 0.033), ax(1.66, -0.033), ax(1.775, -0.033), ax(1.775, -0.073)];
  const forkMesh = slab(fork, Z0, Z1, forkMat);
  forkMesh.name = 'leverFork';
  inner.add(forkMesh);
  g.userData.forkMat = forkMat;
  // 앵커 팔 둘(반투명) — 허브 속에서 시작해 팔레트 돌 가운데에 묻힘
  const amat = steel();
  amat.transparent = true;
  amat.opacity = 0.55;
  amat.depthWrite = false;
  const mkArm = (deg: number, len: number): THREE.BufferGeometry => {
    const u: V2 = [Math.cos(deg * D2R), Math.sin(deg * D2R)];
    const nx = -u[1] * 0.025;
    const ny = u[0] * 0.025;
    const p0: V2 = [K.L[0] + u[0] * 0.04, K.L[1] + u[1] * 0.04];
    const p1: V2 = [K.L[0] + u[0] * len, K.L[1] + u[1] * len];
    return slabGeo(
      [
        [p0[0] + nx, p0[1] + ny],
        [p1[0] + nx, p1[1] + ny],
        [p1[0] - nx, p1[1] - ny],
        [p0[0] - nx, p0[1] - ny]
      ],
      Z0 + 0.0025,
      Z1 - 0.0025
    );
  };
  const aGeo = mergeGeometries([mkArm(124, 0.475), mkArm(237, 0.55)]);
  const arms = mesh(aGeo ?? mkArm(124, 0.475), amat);
  arms.name = 'anchorArms';
  inner.add(arms);
  // 팔레트 A·B — 루비색, 팔레트 돌 z 0~0.115
  const mA = paint(0xb3122e);
  const mB = paint(0xb3122e);
  const rho = K.RHO;
  const aOut: V2[] = [];
  const nArc = 24;
  for (let i = 0; i <= nArc; i++) aOut.push(polar(rho, K.A_ANG[0] + ((K.A_ANG[1] - K.A_ANG[0]) * i) / nArc, K.L));
  for (let i = nArc; i >= 0; i--) aOut.push(polar(rho - 0.05, K.A_ANG[0] + ((K.A_ANG[1] - K.A_ANG[0]) * i) / nArc, K.L));
  const pA = slab(aOut, 0, Z1, mA);
  pA.name = 'palletA';
  pA.userData.outline = aOut;
  inner.add(pA);
  const bOut: V2[] = [];
  for (let i = 0; i <= nArc; i++) bOut.push(polar(rho, K.B_ANG[0] + ((K.B_ANG[1] - K.B_ANG[0]) * i) / nArc, K.L));
  const bEnd = K.B_ANG[0] - K.B_GAM;
  for (let i = 0; i <= nArc; i++) bOut.push(polar(rho + K.B_H, K.B_ANG[1] + ((bEnd - K.B_ANG[1]) * i) / nArc, K.L));
  const pB = slab(bOut, 0, Z1, mB);
  pB.name = 'palletB';
  pB.userData.outline = bOut;
  inner.add(pB);
  g.userData.mA = mA;
  g.userData.mB = mB;
  return g;
}

/** 멈춤 핀 둘(고정, 세계 좌표). 메시 name `bankPins` — 아래 핀을 먼저 둔다(이름표 지시선이 가까운 쪽을 가리키게) */
export function bankPins396(): THREE.Group {
  const g = new THREE.Group();
  const dy = 0.067688;
  for (const y of [K.L[1] - dy, K.L[1] + dy]) {
    const geo = new THREE.CylinderGeometry(0.02, 0.02, 0.42, 20);
    geo.rotateX(Math.PI / 2);
    const m = mesh(geo, darkSteel());
    m.position.set(K.L[0] + 0.2, y, -0.09);
    m.name = 'bankPins';
    g.add(m);
  }
  return g;
}

/** 축 둘 + 앞 마개(밸런스 O·레버 L) 그리고 바퀴 축 W */
export function axles396(): THREE.Group {
  const g = new THREE.Group();
  const add = (x: number, y: number, r: number, z1: number, capR: number, c0: number, c1: number): void => {
    const body = new THREE.CylinderGeometry(r, r, z1 + 0.3, 32);
    body.rotateX(Math.PI / 2);
    const b = mesh(body, steel());
    b.position.set(x, y, (z1 - 0.3) / 2);
    g.add(b);
    const cap = new THREE.CylinderGeometry(capR, capR, c1 - c0, 32);
    cap.rotateX(Math.PI / 2);
    const m = mesh(cap, darkSteel());
    m.position.set(x, y, (c0 + c1) / 2);
    g.add(m);
  };
  add(K.W[0], K.W[1], 0.04, 0.074, 0.05, 0.072, 0.078);
  add(K.O[0], K.O[1], 0.035, 0.125, 0.05, 0.12, 0.13);
  add(K.L[0], K.L[1], 0.035, 0.125, 0.05, 0.12, 0.13);
  return g;
}

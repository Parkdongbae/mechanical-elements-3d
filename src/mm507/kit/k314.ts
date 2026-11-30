// 314번 레버 크로노미터 탈진기 전용 키트 — 탈진 바퀴·롤러(충격 팔레트 C·핀)·레버(팔·포크·초승달 틀·잠금 팔레트 A·B)와 접촉 계산. 설계표 docs/mm507-sheets/314.md
// 밸런스 각 ψ 만 시간표. 레버 각 λ 는 롤러 핀–포크 기하, 바퀴 각 φ 는 이끝–팔레트(원호 잠금)·C(충격 면) 접촉에서 구한다. 296 의 방식을 이 값으로 다시 썼다.
import * as THREE from 'three';
import { brass, darkSteel, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, mesh, shapeFrom, tubeProfile } from '../../models/parts/geom';
import type { V2 } from './belt';

export const D2R = Math.PI / 180;

export const K314 = {
  W: [-0.55, 1.25] as V2,
  L: [0.512, 0.732] as V2,
  O: [0.5121, 2.0076] as V2,
  RHO: 0.820779,
  Z: 15,
  PITCH: 24,
  RT: 0.85,
  RR: 0.68,
  TH0: 17.998,
  PIN_R: 0.12,
  REST: 89.996,
  PSIE: 43.8605,
  LB: 4,
  LA_ON: -0.5,
  LB_ON: 0.5,
  C0: 204.5,
  PHB: -15.996,
  TRA: 0.506978,
  TE: 0.530086,
  TRB: 1.506978,
  AMP: 220,
  /** 표 기대값 [t, ψ, λ, φ] */
  EXPECT: [
    [0, -220, 4, 0],
    [0.5, 0, 0, 0],
    [0.505, 3.456, -0.3586, 0],
    [0.51, 6.91, -0.7153, -4.3035],
    [0.515, 10.363, -1.0684, -6.1576],
    [0.52, 13.814, -1.4161, -8.0053],
    [0.525, 17.261, -1.7567, -9.8728],
    [0.535, 24.142, -2.4101, -15.9961],
    [1.0, 220, -4, -15.9961],
    [1.505, -3.456, 0.3586, -15.9961],
    [1.51, -6.91, 0.7153, -24],
    [2.0, -220, 4, -24],
    [30, -220, 4, -360]
  ] as [number, number, number, number][]
} as const;
const K = K314;

const polar = (r: number, deg: number, c: V2 = [0, 0]): V2 => [c[0] + r * Math.cos(deg * D2R), c[1] + r * Math.sin(deg * D2R)];
const wrapNear = (a: number, ref: number): number => ((((a - ref + 180) % 360) + 360) % 360) - 180 + ref;
const psiOf = (tau: number): number => -K.AMP * Math.cos(Math.PI * tau);

// ───────────────────────── 접촉 계산 ─────────────────────────

/** 레버 각 λ(도) — 핀이 포크 홈에 드는 동안 핀–홈 기하, 그 밖은 멈춤 핀에 기댐 */
export function lam314(psi: number): number {
  if (Math.abs(psi) <= K.PSIE) {
    const q = polar(K.PIN_R, 270 + psi, K.O);
    return Math.atan2(q[1] - K.L[1], q[0] - K.L[0]) / D2R - K.REST;
  }
  return -Math.sign(psi) * K.LB;
}

/** C 충격 면(O 둘레 ψ)과 이끝 원의 접촉 → 이 1 의 φ. 없으면 null */
function phiC(psi: number): number | null {
  const ref = K.TH0 + K.PITCH;
  const p = polar(0.32, K.C0 + psi, K.O);
  const q = polar(0.465, K.C0 + psi, K.O);
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const fx = p[0] - K.W[0];
  const fy = p[1] - K.W[1];
  const a = dx * dx + dy * dy;
  const b = 2 * (fx * dx + fy * dy);
  const cc = fx * fx + fy * fy - K.RT * K.RT;
  const disc = b * b - 4 * a * cc;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  let best: number | null = null;
  for (const s of [(-b - sq) / (2 * a), (-b + sq) / (2 * a)]) {
    if (s < 0 || s > 1) continue;
    const al = wrapNear(Math.atan2(p[1] + s * dy - K.W[1], p[0] + s * dx - K.W[0]) / D2R, ref);
    if (best === null || al > best) best = al;
  }
  return best === null ? null : best - ref;
}

export interface State314 {
  psi: number;
  lam: number;
  phi: number;
  holder: 'A' | 'B' | 'C';
  engaged: boolean;
  justDropped: boolean;
}

export function state314(t: number): State314 {
  const n = Math.floor(t / 2 + 1e-12);
  const tau = t - 2 * n;
  const psi = psiOf(tau);
  let phi: number;
  let holder: 'A' | 'B' | 'C';
  if (tau < K.TRA) {
    phi = 0;
    holder = 'A';
  } else if (tau < K.TE) {
    phi = Math.max(phiC(psi) ?? K.PHB, K.PHB);
    holder = 'C';
  } else if (tau < K.TRB) {
    phi = K.PHB;
    holder = 'B';
  } else {
    phi = -K.PITCH;
    holder = 'A';
  }
  const justDropped = (tau >= K.TRA && tau < K.TRA + 0.1) || (tau >= K.TRB && tau < K.TRB + 0.1);
  return { psi, lam: lam314(psi), phi: phi - K.PITCH * n, holder, engaged: Math.abs(psi) <= K.PSIE, justDropped };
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

/** 바퀴 윤곽(W 원점, 반시계) — 313 과 같은 이 모양, 첫 이 끝 17.998° */
export function wheelOutline314(): V2[] {
  const pts: V2[] = [];
  for (let k = 0; k < K.Z; k++) {
    const th = K.TH0 + K.PITCH * k;
    pts.push(polar(K.RT, th), polar(K.RR, th + 16), polar(K.RR, th + 18.75), polar(K.RR, th + 21.5), polar(K.RR, th + 24.25), polar(K.RR, th + 27));
  }
  return pts;
}

/** 탈진 바퀴 + 허브 칼라 + 빨간 표시 + 태엽통·노란 막대. 원점 = W. 몸통 메시 name `escapeWheel`·`barrel` */
export function escWheel314(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'wheelGroup';
  const outline = wheelOutline314();
  const wins: THREE.Path[] = [];
  for (let j = 0; j < 4; j++) wins.push(annularSector(0.16, 0.56, (90 * j + 12) * D2R, (90 * j + 78) * D2R));
  const wheel = slab(outline, 0, 0.06, brass(), 0.042, wins);
  wheel.name = 'escapeWheel';
  wheel.userData.outline = outline;
  g.add(wheel);
  const col = lathe(tubeProfile(0.042, 0.08, 0.058, 0.09, 0.002), 40);
  col.rotateX(Math.PI / 2);
  g.add(mesh(col, darkSteel()));
  const red = mesh(new THREE.BoxGeometry(0.1, 0.03, 0.004), paint(0xd03020));
  red.position.set(0, 0.62, 0.0615);
  g.add(red);
  const barGeo = lathe(tubeProfile(0.042, 0.45, -0.19, -0.08, 0.004), 64);
  barGeo.rotateX(Math.PI / 2);
  const barrel = mesh(barGeo, steel());
  barrel.name = 'barrel';
  g.add(barrel);
  const yel = mesh(new THREE.BoxGeometry(0.3, 0.03, 0.004), paint(0xf2b619));
  yel.position.set(0.25, 0, -0.079);
  g.add(yel);
  return g;
}

/** 롤러 묶음 — 롤러 + 충격 팔레트 C + 핀 + 허브 고리. 원점 = O. 몸통 메시 name `balanceRoller`·`palletC`·`rollerPin` */
export function roller314(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'rollerGroup';
  const R = 0.34;
  const out: V2[] = [];
  const a0 = 137;
  const a1 = 127 + 360;
  const n = Math.round((a1 - a0) / 3);
  for (let i = 0; i <= n; i++) out.push(polar(R, a0 + ((a1 - a0) * i) / n));
  out.push(polar(R - 0.05, 132));
  const roller = slab(out, 0, 0.06, steel(), 0.042);
  roller.name = 'balanceRoller';
  g.add(roller);
  // 충격 팔레트 C — 테에 0.02 들어감, 같은 높이 면이 겹치지 않게 z 0.002~0.058
  const cOut: V2[] = [polar(0.32, 204.5), polar(0.465, 204.5), polar(0.465, 206.5), polar(0.32, 206.5)];
  const cMat = paint(0xb3122e);
  const c = slab(cOut, 0.002, 0.058, cMat);
  c.name = 'palletC';
  c.userData.outline = cOut;
  g.add(c);
  g.userData.cMat = cMat;
  // 핀 — 반지름 0.03, 롤러 속에 0.002 박고 포크 층(0.11)까지
  const pinMat = brass();
  const pin = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.052, 24), pinMat);
  pin.rotation.x = Math.PI / 2;
  const [px, py] = polar(K.PIN_R, 270);
  pin.position.set(px, py, 0.084);
  pin.name = 'rollerPin';
  g.add(pin);
  g.userData.pinMat = pinMat;
  const ring = lathe(tubeProfile(0.042, 0.07, 0.058, 0.11), 40);
  ring.rotateX(Math.PI / 2);
  g.add(mesh(ring, darkSteel()));
  return g;
}

/** L 에서 잰 (축 방향 s, 옆 d) → 세계 좌표(λ = 0, 축 방향 REST) */
const ax = (s: number, d: number): V2 => {
  const t = K.REST * D2R;
  return [K.L[0] + s * Math.cos(t) - d * Math.sin(t), K.L[1] + s * Math.sin(t) + d * Math.cos(t)];
};

/**
 * 레버 묶음 — 원점 = L. 안쪽 틀 `inner` 를 −L 만큼 옮겨 세계 좌표 그대로 적는다.
 * 몸통 메시 name `leverArm`·`leverFork`·`anchorCrescent`(반투명)·`palletA`·`palletB`
 */
export function lever314(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'leverGroup';
  const inner = new THREE.Group();
  inner.position.set(-K.L[0], -K.L[1], 0);
  g.add(inner);
  const w = (pts: V2[], z0: number, z1: number, mat: THREE.Material, name: string, outline = false): THREE.Mesh => {
    const m = slab(pts, z0, z1, mat);
    m.name = name;
    if (outline) m.userData.outline = pts;
    inner.add(m);
    return m;
  };
  const mat = steel();
  // 팔 — 축 방향 0.05~1.095(포크 바닥 띠 속으로 들어감)
  w([ax(0.05, -0.035), ax(1.095, -0.035), ax(1.095, 0.035), ax(0.05, 0.035)], 0.07, 0.11, mat, 'leverArm');
  // 포크 — U 자(바닥 띠 1.08~1.10 + 두 갈래 ~1.18), 팔보다 안쪽 z 0.072~0.108
  const fork: V2[] = [ax(1.08, -0.075), ax(1.08, 0.075), ax(1.18, 0.075), ax(1.18, 0.033), ax(1.1, 0.033), ax(1.1, -0.033), ax(1.18, -0.033), ax(1.18, -0.075)];
  w(fork, 0.072, 0.108, brass(), 'leverFork'); // 황동 — 회색 밸런스 롤러와 구분(사용자 지적)
  // 초승달 틀(반투명) — L 중심 고리 조각 반지름 0.70~0.92, 각 90° → 213°
  const cres: V2[] = [];
  for (let i = 0; i <= 24; i++) cres.push(polar(0.92, 90 + (123 * i) / 24, K.L));
  for (let i = 24; i >= 0; i--) cres.push(polar(0.7, 90 + (123 * i) / 24, K.L));
  const cmat = steel();
  cmat.transparent = true;
  cmat.opacity = 0.45;
  cmat.depthWrite = false;
  w(cres, 0.072, 0.108, cmat, 'anchorCrescent');
  // 허브 원판 반지름 0.08(구멍 0.037) — 팔 속과 겹침
  const hubShape = shapeFrom(Array.from({ length: 40 }, (_, i) => polar(0.08, (i / 40) * 360, K.L)));
  hubShape.holes.push(circlePath(K.L[0], K.L[1], 0.037));
  const hubGeo = extrude(hubShape, 0.036, 0, 8);
  hubGeo.translate(0, 0, 0.09);
  const hub = mesh(hubGeo, steel());
  hub.name = 'leverHub';
  inner.add(hub);
  // 팔레트 A·B — 루비색, 원호 잠금 면(L 중심 반지름 RHO)
  const arcPts = (r0: number, r1: number, a0: number, a1: number, n = 12): V2[] => {
    const o: V2[] = [];
    for (let i = 0; i <= n; i++) o.push(polar(r1, a0 + ((a1 - a0) * i) / n, K.L));
    for (let i = n; i >= 0; i--) o.push(polar(r0, a0 + ((a1 - a0) * i) / n, K.L));
    return o;
  };
  const mA = paint(0xb3122e);
  const mB = paint(0xb3122e);
  w(arcPts(0.760779, 0.820779, 99.998, 108.498), 0, 0.11, mA, 'palletA', true);
  w(arcPts(0.820779, 0.880779, -160.498, -148.998), 0, 0.11, mB, 'palletB', true);
  g.userData.mA = mA;
  g.userData.mB = mB;
  return g;
}

/** 멈춤 핀 둘(고정, 세계 좌표). 메시 name `bankPins` */
export function bankPins314(): THREE.Group {
  const g = new THREE.Group();
  for (const x of [0.4258, 0.5983]) {
    const geo = new THREE.CylinderGeometry(0.02, 0.02, 0.41, 20);
    geo.rotateX(Math.PI / 2);
    const m = mesh(geo, darkSteel());
    m.position.set(x, 1.1771, -0.095);
    m.name = 'bankPins';
    g.add(m);
  }
  return g;
}

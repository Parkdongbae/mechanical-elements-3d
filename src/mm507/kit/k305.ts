// 305번 외핀 추 탈진기 전용 키트 — 편심 핀 하나 달린 작은 원판, 창이 뚫린 진자 판(팔레트 둘), 핀·팔레트 접촉 계산. 설계표 docs/mm507-sheets/305.md
import * as THREE from 'three';
import { brass, castIron, darkSteel, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, rodProfile, shapeFrom, tubeProfile } from '../../models/parts/geom';
import type { V2 } from './belt';

export const D2R = Math.PI / 180;

/** 한 주기 기대값 (t, ψ, φ) */
export const EXPECT305: [number, number, number][] = [
  [0, 0, -40.0399], [0.05, 0.876, -39.9554], [0.1, 1.7305, -37.6863], [0.15, 2.5423, -33.5775], [0.2, 3.2916, -27.9803],
  [0.25, 3.9598, -18.9158], [0.3, 4.5305, 0.3742], [0.5, 5.6, 134.4533], [1.0, 0, 134.4533], [1.05, -0.876, 134.5535],
  [1.1, -1.7305, 136.3865], [1.25, -3.9598, 153.1646], [1.5, -5.6, 319.9601], [2.0, 0, 319.9601], [30, 0, 5359.9601]
];

export const K305 = {
  S: [0, 2.95] as [number, number],
  O: [0, 1.45] as [number, number],
  LP: 1.5,
  EP: 0.196,
  RPIN: 0.049,
  A: 0.126,
  B: 0.084,
  RU: 1.584,
  RL: 1.416,
  RW: 0.476,
  KU: [0.126, 1.37102] as [number, number],
  KL: [-0.126, 1.53962] as [number, number],
  AMP: 5.6,
  PERIOD: 2,
  DROP: 0.30192
} as const;
const K = K305;
const YU1 = 1.94006; // UR 세운 면 위끝
const YL0 = 0.95994; // LL 세운 면 아래끝

// ───────────────────────── 접촉 계산 ─────────────────────────

function rotAbout(p: V2, deg: number, c: V2): V2 {
  const t = deg * D2R;
  const x = p[0] - c[0];
  const y = p[1] - c[1];
  return [c[0] + x * Math.cos(t) - y * Math.sin(t), c[1] + x * Math.sin(t) + y * Math.cos(t)];
}

/** 두 원의 교점 */
function circCirc(c1: V2, r1: number, c2: V2, r2: number): V2[] {
  const d = Math.hypot(c2[0] - c1[0], c2[1] - c1[1]);
  if (d === 0 || d > r1 + r2 || d < Math.abs(r1 - r2)) return [];
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const ex = (c2[0] - c1[0]) / d;
  const ey = (c2[1] - c1[1]) / d;
  const mx = c1[0] + a * ex;
  const my = c1[1] + a * ey;
  return [[mx - h * ey, my + h * ex], [mx + h * ey, my - h * ex]];
}

/** 세로선 x = x0 과 원 (c, r) 의 교점 */
function vertCirc(x0: number, c: V2, r: number): V2[] {
  const dx = x0 - c[0];
  const q = r * r - dx * dx;
  if (q < 0) return [];
  const s = Math.sqrt(q);
  return [[x0, c[1] - s], [x0, c[1] + s]];
}

const S2 = K.S as V2;
const O2 = K.O as V2;

export type Face305 = 'dead' | 'corner' | 'impulse';

/** 팔레트 'U'(위 오른쪽)·'L'(아래 왼쪽) 에 핀이 처음 닿는 핀 각 φ(도). ref 둘레 ±180° 로 맞춤. 닿지 않으면 null */
export function contact305(pallet: 'U' | 'L', psi: number, ref: number): { phi: number; face: Face305 } | null {
  const op = rotAbout(O2, -psi, S2); // 진자 좌표에서 본 원판 축
  const cand: { c: V2; face: Face305 }[] = [];
  const dist = (c: V2): number => Math.hypot(c[0] - S2[0], c[1] - S2[1]);
  if (pallet === 'U') {
    for (const c of circCirc(S2, K.RU + K.RPIN, op, K.EP)) if (c[0] >= K.A) cand.push({ c, face: 'dead' });
    for (const c of circCirc(K.KU as V2, K.RPIN, op, K.EP)) if (c[0] <= K.A && dist(c) >= K.RU) cand.push({ c, face: 'corner' });
    for (const c of vertCirc(K.A - K.RPIN, op, K.EP)) if (c[1] >= K.KU[1] && c[1] <= YU1) cand.push({ c, face: 'impulse' });
  } else {
    for (const c of circCirc(S2, K.RL - K.RPIN, op, K.EP)) if (c[0] <= -K.A) cand.push({ c, face: 'dead' });
    for (const c of circCirc(K.KL as V2, K.RPIN, op, K.EP)) if (c[0] >= -K.A && dist(c) <= K.RL) cand.push({ c, face: 'corner' });
    for (const c of vertCirc(-K.A + K.RPIN, op, K.EP)) if (c[1] >= YL0 && c[1] <= K.KL[1]) cand.push({ c, face: 'impulse' });
  }
  let best: { phi: number; face: Face305 } | null = null;
  for (const { c, face } of cand) {
    const w = rotAbout(c, psi, S2);
    let a = Math.atan2(w[1] - K.O[1], w[0] - K.O[0]) / D2R;
    a = ((((a - ref + 180) % 360) + 360) % 360) - 180 + ref;
    if (best === null || a < best.phi) best = { phi: a, face };
  }
  return best;
}

export interface State305 {
  psi: number;
  phi: number;
  holder: 'UR' | 'LL';
  face: Face305;
  justDropped: boolean;
}

export function state305(t: number): State305 {
  const n = Math.floor(t / K.PERIOD + 1e-12);
  const tau = t - n * K.PERIOD;
  const psi = K.AMP * Math.sin(Math.PI * tau);
  let holder: 'UR' | 'LL' = 'UR';
  let c: ReturnType<typeof contact305>;
  if (tau < 0.5) {
    c = contact305('U', psi, -40);
    if (c === null) {
      c = contact305('L', psi, 140);
      holder = 'LL';
    }
  } else if (tau < 1.5) {
    c = contact305('L', psi, 140);
    holder = 'LL';
    if (c === null) {
      c = contact305('U', psi, 320);
      holder = 'UR';
    }
  } else {
    c = contact305('U', psi, 320);
  }
  const justDropped = (tau >= K.DROP && tau < K.DROP + 0.1) || (tau >= K.DROP + 1 && tau < K.DROP + 1.1);
  return { psi, phi: (c?.phi ?? 0) + 360 * n, holder, face: c?.face ?? 'dead', justDropped };
}

// ───────────────────────── 원판 묶음 ─────────────────────────

/** 작은 원판 + 편심 핀 + 칼라 + 표시 + 태엽통. 원점 = 원판 축 O, 회전축 = 로컬 Z */
export function pinDisk305(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pinDiskG';
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 0.25, 0, Math.PI * 2, false);
  shape.holes.push(circlePath(0, 0, 0.032));
  const dGeo = extrude(shape, 0.04, 0, 64);
  dGeo.translate(0, 0, -0.04);
  const disk = mesh(dGeo, brass());
  disk.name = 'pinDisk';
  g.add(disk);
  const colGeo = lathe(tubeProfile(0.032, 0.06, -0.022, 0, 0.003), 40);
  colGeo.rotateX(Math.PI / 2);
  g.add(mesh(colGeo, darkSteel()));
  const red = mesh(new THREE.BoxGeometry(0.08, 0.025, 0.004), paint(0xd03020));
  red.position.set(-0.15, 0, -0.019);
  g.add(red);
  // 핀: 원판 앞면(-0.02)에 박혀 z 0.14 까지
  const pGeo = lathe(rodProfile(K.RPIN, -0.022, 0.14, 0, 0.005), 32);
  pGeo.rotateX(Math.PI / 2);
  pGeo.translate(K.EP, 0, 0);
  const pin = mesh(pGeo, steel());
  pin.name = 'escapePin';
  g.add(pin);
  // 태엽통
  const bGeo = lathe(tubeProfile(0.032, 0.3, -0.19, -0.08, 0.004), 64);
  bGeo.rotateX(Math.PI / 2);
  const barrel = mesh(bGeo, steel());
  barrel.name = 'barrel';
  g.add(barrel);
  const yel = mesh(new THREE.BoxGeometry(0.2, 0.03, 0.004), paint(0xf2b619));
  yel.position.set(0.17, 0, -0.078);
  g.add(yel);
  g.userData.pinMat = pin.material;
  return g;
}

// ───────────────────────── 진자 묶음 ─────────────────────────

/** 병 꼴 진자 판 윤곽(S 기준 로컬 좌표) */
export function plateOutline305(): V2[] {
  const R: V2[] = [[0.08, 0], [0.08, -0.55], [0.14, -0.75], [0.30, -1.0], [0.50, -1.25], [0.60, -1.45], [0.62, -1.55], [0.58, -1.80], [0.48, -2.0], [0.40, -2.10], [0.40, -2.15]];
  const pts: V2[] = [];
  for (let i = 0; i <= 24; i++) {
    const a = (Math.PI * i) / 24;
    pts.push([0.08 * Math.cos(a), 0.08 * Math.sin(a)]);
  }
  for (let i = 1; i < R.length; i++) pts.push([-R[i]![0], R[i]![1]]);
  for (let i = R.length - 1; i >= 1; i--) pts.push([R[i]![0], R[i]![1]]);
  return pts;
}

/** 팔레트 윤곽(S 기준 로컬 좌표). 'U' = 오른쪽 위 덩이, 'L' = 왼쪽 아래 덩이 */
export function palletOutline305(which: 'U' | 'L'): V2[] {
  const oy = K.O[1] - K.S[1];
  const arcS = (r: number, x0: number, x1: number, m: number): V2[] => {
    const out: V2[] = [];
    for (let i = 0; i <= m; i++) {
      const x = x0 + ((x1 - x0) * i) / m;
      out.push([x, -Math.sqrt(r * r - x * x)]);
    }
    return out;
  };
  const arcO = (a0: number, a1: number, m: number): V2[] => {
    const out: V2[] = [];
    for (let i = 0; i <= m; i++) {
      const a = (a0 + ((a1 - a0) * i) / m) * D2R;
      out.push([0.506 * Math.cos(a), oy + 0.506 * Math.sin(a)]);
    }
    return out;
  };
  // 모서리 → 가로 면(S 중심 원호) → 창 테 바깥 원 → 세운 면(세로선)을 타고 모서리로
  if (which === 'U') return [...arcS(K.RU, K.A, 0.506, 60), ...arcO(-0.12, 75.58, 40)];
  return [...arcS(K.RL, -K.A, -0.47765, 60), ...arcO(160.73, 255.58, 40)];
}

/** 진자 판 + 팔레트 둘 + 추 무게. 원점 = 매단 축 S, 회전축 = 로컬 Z. 안의 좌표 = 세계 − S */
export function pendulum305(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pendulum';
  const oy = K.O[1] - K.S[1];
  const shape = shapeFrom(plateOutline305());
  shape.holes.push(circlePath(0, 0, 0.037));
  shape.holes.push(circlePath(0, oy, K.RW));
  const plGeo = extrude(shape, 0.06, 0, 48);
  plGeo.translate(0, 0, 0.09);
  const plMat = brass() as THREE.MeshStandardMaterial;
  plMat.transparent = true;
  plMat.opacity = 0.6;
  const plate = mesh(plGeo, plMat);
  plate.name = 'pendulumPlate';
  g.add(plate);
  // 팔레트(판보다 앞뒤로 0.01 씩 두꺼움)
  for (const [name, which, key] of [['palletUR', 'U', 'matUR'], ['palletLL', 'L', 'matLL']] as const) {
    const pts = palletOutline305(which);
    const m = steel() as THREE.MeshStandardMaterial;
    const pg = extrude(shapeFrom(pts), 0.08, 0, 6);
    pg.translate(0, 0, 0.09);
    const pm = mesh(pg, m);
    pm.name = name;
    pm.userData.outline = pts;
    g.add(pm);
    g.userData[key] = m;
  }
  // 추 무게 둘 (판 앞면에 살짝 박음)
  const wg: THREE.BufferGeometry[] = [];
  for (const x of [-0.17, 0.17]) {
    const w = lathe(rodProfile(0.07, 0, 0.042, 0, 0.005), 32);
    w.rotateX(Math.PI / 2);
    w.translate(x, 0.88 - K.S[1], 0.118);
    wg.push(w);
  }
  const bob = mesh(merge(wg), castIron());
  bob.name = 'bobWeights';
  g.add(bob);
  return g;
}

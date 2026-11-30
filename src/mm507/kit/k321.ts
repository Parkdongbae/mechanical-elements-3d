// 321번 해리슨의 가는 통 전용 키트 — 시간표·걸쇠 직선식·래칫 윤곽·걸쇠 다각형·스프링 경로
// 설계표 docs/mm507-sheets/321.md 의 수치·식 그대로.
import * as THREE from 'three';
import { brass, darkSteel, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, mesh, pathFrom, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

export const K321 = {
  O: [0, 1.95] as V2,
  OMEGA_DEG: 4.5,
  PERIOD: 16,
  LR_TIP: 0.845,
  LR_ROOT: 0.765,
  LR_A0: 10,
  SR_TIP: 0.49,
  SR_ROOT: 0.44,
  SR_A0: -50,
  WIN_R: 0.725,
  HUB_R: 0.16,
  SPOKES: [39, 129, 219, 309] as number[],
  P_T: [1.2293, 3.0425] as V2,
  P_R: [0.7062, -0.2294] as V2,
  S_PIN: [-0.3776, 0.4663] as V2,
  SP_R: 0.7,
  SP_A: 175,
  A_L: [-0.4818, -0.3902] as V2,
  E0: [0.5392, -0.3357] as V2,
  N0: [0.3981, -0.9173] as V2,
  ROPE_X: -0.28,
  DRUM_R: 0.28,
  W_TOP0: 0.72,
  T_PTS: [
    [-0.0425, 0.841], [-0.1288, 0.7576], [-0.1288, 0.9076], [-0.0841, 0.9078], [-0.0869, 0.9275], [1.1887, 1.1119],
    [1.1945, 1.121], [1.2025, 1.1286], [1.2121, 1.1341], [1.2227, 1.137], [1.2315, 1.1374], [1.2381, 1.1366],
    [1.2465, 1.1341], [1.2543, 1.1299], [1.2611, 1.1243], [1.2667, 1.1175], [1.2709, 1.1097], [1.2734, 1.1013],
    [1.2743, 1.0925], [1.2734, 1.0837], [1.2709, 1.0753], [1.2667, 1.0675], [1.2611, 1.0607], [1.2543, 1.0551],
    [1.2465, 1.0509], [1.2381, 1.0484], [1.2249, 1.0477], [1.2141, 1.0501], [1.2043, 1.0551], [1.1958, 1.0624],
    [-0.0495, 0.8824], [-0.0425, 0.841]
  ] as V2[],
  R_PTS: [
    [0.3869, -0.331], [0.3905, -0.3425], [0.6724, -0.2201], [0.6761, -0.2115], [0.6814, -0.2047], [0.6882, -0.1994],
    [0.696, -0.196], [0.7027, -0.1946], [0.7096, -0.1946], [0.7163, -0.196], [0.7227, -0.1986], [0.7284, -0.2024],
    [0.7332, -0.2072], [0.737, -0.2129], [0.7397, -0.2193], [0.7408, -0.2243], [0.7411, -0.2312], [0.7401, -0.2379],
    [0.7385, -0.2428], [0.7362, -0.2474], [0.7321, -0.2529], [0.727, -0.2576], [0.7227, -0.2603], [0.7147, -0.2634],
    [0.7062, -0.2644], [0.6977, -0.2634], [0.69, -0.2605], [0.3888, -0.3911], [0.3845, -0.3811], [0.3714, -0.4087],
    [0.2871, -0.338], [0.3869, -0.331]
  ] as V2[]
} as const;
const K = K321;
const DEG = Math.PI / 180;
const ss = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
const pol = (r: number, aDeg: number): V2 => [r * Math.cos(aDeg * DEG), r * Math.sin(aDeg * DEG)];

// ── 구동 ──
export interface State321 {
  phiG: number;
  e: number;
  phiLR: number;
  psi: number;
  phiB: number;
  sigmaT: number;
  sigmaR: number;
  yW: number;
  chord: number;
  winding: boolean;
}
export function state321(t: number): State321 {
  const n = Math.floor(t / K.PERIOD);
  const u = t - K.PERIOD * n;
  const phiG = K.OMEGA_DEG * t;
  let e: number;
  if (u < 8) e = 0;
  else if (u < 12) e = 36 - 4.5 * u;
  else if (u < 13) e = -18 * (1 - ss(u - 12));
  else e = 0;
  const phiLR = phiG + e;
  let psi: number;
  if (u < 8) psi = 0;
  else if (u < 11.8) psi = -74.5 * ss((u - 8) / 3.8);
  else if (u < 12) psi = -74.5 + 2.5 * ss((u - 11.8) / 0.2);
  else psi = -72;
  const phiB = 4.5 * u + e + psi;
  // 걸쇠 T
  const m = (((phiLR + 0.125) % 18) + 18) % 18;
  const x = m - 0.125;
  const sigmaT = 0.0793 - 0.17945 * x;
  // 걸쇠 R
  const thR = -psi;
  const k = u >= 11.8 ? 4 : Math.max(0, Math.floor((thR - 1.91) / 18));
  const sigmaR = -0.3194 + 0.34845 * (thR - 18 * k);
  const yW = K.W_TOP0 - 0.28 * phiB * DEG;
  const chord = Math.sqrt(0.85 - 0.84 * Math.cos((46 - e) * DEG));
  return { phiG, e, phiLR, psi, phiB, sigmaT, sigmaR, yW, chord, winding: u >= 8 && u < 12 };
}

// ── 윤곽 ──
export function largeRatchetOutline321(): [number, number][] {
  const pts: [number, number][] = [];
  for (let k = 0; k < 20; k++) {
    for (let i = 0; i <= 18; i++) {
      const a = K.LR_A0 + 18 * k + i;
      const r = K.LR_TIP - ((K.LR_TIP - K.LR_ROOT) * i) / 18;
      pts.push(pol(r, a));
    }
  }
  return pts;
}
export function largeRatchetWindows321(): [number, number][][] {
  const out: [number, number][][] = [];
  for (let j = 0; j < 4; j++) {
    const cj = K.SPOKES[j]!;
    const cn = K.SPOKES[(j + 1) % 4]! + (j === 3 ? 360 : 0);
    const poly: [number, number][] = [];
    const a0 = cj + 3.95;
    const a1 = cn - 3.95;
    for (let a = a0; a < a1 - 1e-9; a += 1) poly.push(pol(K.WIN_R, a));
    poly.push(pol(K.WIN_R, a1));
    const b0 = cn - 18.21;
    const b1 = cj + 18.21;
    for (let a = b0; a > b1 + 1e-9; a -= 2) poly.push(pol(K.HUB_R, a));
    poly.push(pol(K.HUB_R, b1));
    out.push(poly);
  }
  return out;
}
export function smallRatchetOutline321(): [number, number][] {
  const pts: [number, number][] = [];
  for (let k = 0; k < 20; k++) {
    for (let i = 0; i <= 18; i++) {
      const a = K.SR_A0 + 18 * k + i;
      const r = K.SR_ROOT + (0.05 * i) / 18;
      pts.push(pol(r, a));
    }
  }
  return pts;
}

// ── 부품 ──
function lathed(profile: V2[], mat: THREE.Material): THREE.Mesh {
  const geo = lathe(profile, 40);
  geo.rotateX(Math.PI / 2);
  return mesh(geo, mat);
}
function ring(rIn: number, rOut: number, z0: number, z1: number, mat: THREE.Material): THREE.Mesh {
  return lathed(tubeProfile(rIn, rOut, z0, z1, 0), mat);
}
/** 머리 달린 핀(로컬 원점 둘레, z0~z1 몸, z1~z2 머리) */
export function pin321(r: number, z0: number, z1: number, rh: number, z2: number, mat: THREE.Material): THREE.Mesh {
  return lathed([[0, z0], [r, z0], [r, z1], [rh, z1], [rh, z2], [0, z2]], mat);
}

/** 큰 래칫(창 뚫린 판). 원점 = 축 중심, 세계 z −0.05~−0.01 */
export function largeRatchet321(): THREE.Mesh {
  const outline = largeRatchetOutline321();
  const shape = shapeFrom(outline);
  shape.holes.push(circlePath(0, 0, 0.041));
  for (const w of largeRatchetWindows321()) shape.holes.push(pathFrom(w));
  const m = mesh(extrude(shape, 0.04, 0, 4), steel());
  m.name = 'ratchetLarge';
  m.position.z = -0.03;
  m.userData.outline = outline;
  return m;
}

/** 큰 래칫에 고정된 핀 셋: S 핀, R 핀, 판스프링 밑동 리벳 */
export function ratchetPins321(): THREE.Group {
  const g = new THREE.Group();
  const st = steel();
  const s = pin321(0.014, -0.02, 0.03, 0.022, 0.036, st);
  s.name = 'pinS';
  s.position.set(K.S_PIN[0], K.S_PIN[1], 0);
  const r = pin321(0.016, -0.04, 0.031, 0.03, 0.039, st);
  r.name = 'pinR';
  r.position.set(K.P_R[0], K.P_R[1], 0);
  const rv = pin321(0.016, -0.02, 0.03, 0.022, 0.036, st);
  rv.position.set(K.A_L[0], K.A_L[1], 0);
  g.add(s, r, rv);
  return g;
}

/** 걸쇠 R 그룹. 원점 = 피벗 P_R(큰 래칫 로컬), 걸쇠 메시는 userData.mesh */
export function clickR321(): THREE.Group {
  const g = new THREE.Group();
  g.position.set(K.P_R[0], K.P_R[1], 0);
  const shape = shapeFrom(K.R_PTS.map(([x, y]) => [x - K.P_R[0], y - K.P_R[1]] as V2));
  shape.holes.push(circlePath(0, 0, 0.017));
  const m = mesh(extrude(shape, 0.035, 0, 8), darkSteel());
  m.name = 'clickR';
  m.position.z = 0.0125;
  m.userData.outline = K.R_PTS;
  g.add(m);
  g.userData.mesh = m;
  return g;
}

/** 걸쇠 T 그룹. 원점 = 피벗 P_T(세계), 걸쇠 메시는 userData.mesh */
export function clickT321(): THREE.Group {
  const g = new THREE.Group();
  g.position.set(K.P_T[0], K.P_T[1], 0);
  const dx = K.P_T[0] - K.O[0];
  const dy = K.P_T[1] - K.O[1];
  const shape = shapeFrom(K.T_PTS.map(([x, y]) => [x - dx, y - dy] as V2));
  shape.holes.push(circlePath(0, 0, 0.022));
  const m = mesh(extrude(shape, 0.04, 0, 8), darkSteel());
  m.name = 'clickT';
  m.position.z = -0.03;
  m.userData.outline = K.T_PTS;
  g.add(m);
  g.userData.mesh = m;
  return g;
}

/** 걸쇠 T 의 고정 기둥(뒤판 보스 + 기둥 + 앞 머리). 원점 = P_T */
export function postT321(): THREE.Group {
  const g = new THREE.Group();
  g.position.set(K.P_T[0], K.P_T[1], 0);
  const boss = ring(0, 0.05, -0.3, -0.24, darkSteel());
  const post = lathed([[0, -0.28], [0.021, -0.28], [0.021, -0.008], [0.035, -0.008], [0.035, 0.004], [0, 0.004]], steel());
  post.name = 'postT';
  g.add(boss, post);
  return g;
}

/** 통 그룹: 와셔·작은 래칫·허브관·테·몸통·감긴 줄·네모 굴대·표시. 원점 = 축 중심 */
export function smallRatchetBarrel321(): THREE.Group {
  const g = new THREE.Group();
  const ds = darkSteel();
  g.add(ring(0.041, 0.07, -0.01, -0.005, ds));
  const outline = smallRatchetOutline321();
  const shape = shapeFrom(outline);
  shape.holes.push(circlePath(0, 0, 0.041));
  const sr = mesh(extrude(shape, 0.035, 0, 4), brass());
  sr.name = 'ratchetSmall';
  sr.position.z = 0.0125;
  sr.userData.outline = outline;
  g.add(sr);
  g.add(ring(0.041, 0.1, 0.03, 0.04, brass()));
  g.add(ring(0.041, 0.34, 0.04, 0.055, brass()));
  const drum = ring(0.041, 0.26, 0.055, 0.185, brass());
  drum.name = 'barrelDrum';
  g.add(drum);
  for (const z of [0.08, 0.12, 0.16]) {
    const t = mesh(new THREE.TorusGeometry(K.DRUM_R, 0.02, 10, 48), paint(0x8a6a3a));
    t.position.z = z;
    g.add(t);
  }
  g.add(ring(0.041, 0.34, 0.185, 0.2, brass()));
  const sq = new THREE.Shape();
  sq.moveTo(-0.055, -0.055);
  sq.lineTo(0.055, -0.055);
  sq.lineTo(0.055, 0.055);
  sq.lineTo(-0.055, 0.055);
  sq.closePath();
  sq.holes.push(circlePath(0, 0, 0.041));
  const sqm = mesh(extrude(sq, 0.05, 0, 4), ds);
  sqm.position.z = 0.225;
  g.add(sqm);
  const mk = mesh(new THREE.BoxGeometry(0.06, 0.02, 0.004), paint(0xf2b619));
  mk.position.set(0.3, 0, 0.202);
  g.add(mk);
  return g;
}

// ── 스프링 경로(큰 래칫 로컬, 61 점, z 0.012) ──
function bezier(p0: V2, p1: V2, p2: V2, p3: V2): THREE.Vector3[] {
  const c = new THREE.CubicBezierCurve3(
    new THREE.Vector3(p0[0], p0[1], 0.012),
    new THREE.Vector3(p1[0], p1[1], 0.012),
    new THREE.Vector3(p2[0], p2[1], 0.012),
    new THREE.Vector3(p3[0], p3[1], 0.012)
  );
  return c.getPoints(60);
}
export function springSSPath321(e: number): THREE.Vector3[] {
  return bezier(K.S_PIN, pol(0.71, 147), pol(0.565, 163 - e), pol(K.SP_R, K.SP_A - e));
}
export function leafSpringPath321(sigmaR: number): THREE.Vector3[] {
  const s = sigmaR * DEG;
  const c = Math.cos(s);
  const sn = Math.sin(s);
  const rot = (x: number, y: number): V2 => [c * x - sn * y, sn * x + c * y];
  const [vx, vy] = rot(K.E0[0] - K.P_R[0], K.E0[1] - K.P_R[1]);
  const E: V2 = [K.P_R[0] + vx, K.P_R[1] + vy];
  const n = rot(K.N0[0], K.N0[1]);
  const p1: V2 = [K.A_L[0] + 0.3 * 0.6293, K.A_L[1] + 0.3 * -0.7771];
  const p2: V2 = [E[0] + 0.22 * n[0], E[1] + 0.22 * n[1]];
  return bezier(K.A_L, p1, p2, E);
}

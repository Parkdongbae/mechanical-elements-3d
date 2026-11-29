// 227번 체인과 체인 풀리 전용 키트 — 별 모양 바퀴(윤곽 extrude), 판 고리, 직각 평면의 철사 고리, 굳은 사슬 마디 식.
// 설계표 docs/mm507-sheets/227.md
import * as THREE from 'three';
import { brass, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

/** 별 바퀴 한 칸(60°)의 점 17개: 골 가운데 = 로컬 +y, 오른쪽 이끝 → 왼쪽 이끝(반시계) */
const STAR_SECTOR: V2[] = [
  [0.31, 0.5369], [0.2968, 0.5209], [0.2831, 0.5055], [0.2689, 0.4905], [0.2541, 0.4762], [0.2389, 0.4623],
  [0.2231, 0.449], [0.2068, 0.4363], [0.19, 0.4241], [-0.19, 0.4241], [-0.2068, 0.4363], [-0.2231, 0.449],
  [-0.2389, 0.4623], [-0.2541, 0.4762], [-0.2689, 0.4905], [-0.2831, 0.5055], [-0.2968, 0.5209]
];

export const K227 = {
  C: [0, 2.45] as V2,
  Z0: 0.15,
  RJ: 0.48,
  ALPHA: 0.46426,
  BETA: 0.58294,
  A_PLATE: 0.2208,
  B_LOOP: 0.2759,
  I_MIN: -8,
  I_MAX: 9,
  AMP: Math.PI / 3,
  OMEGA: 0.5,
  STAR_SECTOR
} as const;
const K = K227;

/** 별 윤곽 102점(로컬 xy, 반시계) */
export function starOutline227(): V2[] {
  const out: V2[] = [];
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (const [x, y] of STAR_SECTOR) out.push([x * c - y * s, x * s + y * c]);
  }
  return out;
}

/** 별 모양 바퀴: 윤곽 판(축 구멍 0.06) + 허브 보스 + 노란 점. 회전축 = 로컬 z, 두께 가운데 z = 0. userData.outline 남김 */
export function starWheel227(): THREE.Group {
  const g = new THREE.Group();
  const outline = starOutline227();
  const shape = shapeFrom(outline);
  shape.holes.push(circlePath(0, 0, 0.06));
  g.add(mesh(extrude(shape, 0.07, 0.004), brass()));
  const hubGeo = lathe(tubeProfile(0.06, 0.14, -0.05, 0.05, 0.005), 32);
  hubGeo.rotateX(Math.PI / 2);
  g.add(mesh(hubGeo, brass()));
  const dotGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.006, 20);
  dotGeo.rotateX(Math.PI / 2);
  const dot = mesh(dotGeo, paint(0xf2b619));
  dot.position.set(0, 0.3, 0.038); // 세계 z 0.188 = 바퀴 앞면(0.035) 위
  g.add(dot);
  g.userData.outline = outline;
  return g;
}

/** 요즘 체인 고리 철사 반지름(둥근 강철 타원 고리, 체인 블록 체인처럼 고리가 90°씩 번갈아 끼워진다) */
export const LINK_R = 0.011;

/** 둥근 강철 타원 고리. 중심선 = 경기장 모양(끝 반원 반지름 halfW), 로컬 x = 마디1 → 마디2.
 *  끝 반원 중심선이 마디에서 철사 반지름만큼 바깥까지 나가, 이웃 고리 철사가 마디 자리에서 안쪽 끝에 걸린다.
 *  upright = false: (x, y) 평면(바퀴와 같은 평면에 눕는 고리) · true: (x, z) 평면(선 고리) */
function ovalLink227(pitch: number, halfW: number, upright: boolean): THREE.Mesh {
  const ex = pitch / 2 + LINK_R; // 끝 반원 꼭짓점(중심선)
  const sx = ex - halfW; // 곧은 변 끝
  const P = (x: number, w: number): THREE.Vector3 => (upright ? new THREE.Vector3(x, 0, w) : new THREE.Vector3(x, w, 0));
  // 중심선 점(곧은 변은 양 끝만, 반원은 잘게) → 꺾임 없는 닫힌 곡선
  const pts: THREE.Vector3[] = [];
  const nArc = 16;
  pts.push(P(-sx, halfW), P(sx, halfW));
  for (let i = 1; i < nArc; i++) {
    const a = Math.PI / 2 - (i * Math.PI) / nArc;
    pts.push(P(sx + halfW * Math.cos(a), halfW * Math.sin(a)));
  }
  pts.push(P(sx, -halfW), P(-sx, -halfW));
  for (let i = 1; i < nArc; i++) {
    const a = -Math.PI / 2 - (i * Math.PI) / nArc;
    pts.push(P(-sx + halfW * Math.cos(a), halfW * Math.sin(a)));
  }
  const path = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  const geo = new THREE.TubeGeometry(path, 120, LINK_R, 12, true);
  return mesh(geo, steel({ roughness: 0.38 }));
}

/** 누운 고리(판 고리 자리): 바퀴와 같은 평면, 마디 사이 A_PLATE. 바깥 반폭 0.039 — 골 바닥(0.4241)에 닿지 않는다 */
export function chainPlate227(): THREE.Mesh {
  return ovalLink227(K.A_PLATE, 0.028, false);
}

/** 선 고리(철사 고리 자리): (x, z) 평면, 마디 사이 B_LOOP. 안쪽 열린 폭 z ±0.044 안으로 별의 이(z ±0.035)가 들어간다 */
export function chainLoop227(): THREE.Mesh {
  return ovalLink227(K.B_LOOP, 0.055, true);
}

/** 굳은 사슬 마디(C 기준). 배열 첨자 = i − I_MIN, i = −8 … 9 */
export function chainJoints227(theta: number): [number, number][] {
  const { RJ, ALPHA, BETA, A_PLATE, B_LOOP, I_MIN, I_MAX } = K;
  const n = I_MAX - I_MIN + 1;
  const step = (i: number): number => (((i % 2) + 2) % 2 === 0 ? ALPHA : BETA);
  const chord = (i: number): number => (((i % 2) + 2) % 2 === 0 ? A_PLATE : B_LOOP);
  const cum = new Map<number, number>();
  cum.set(0, 0);
  for (let i = 0; i < I_MAX; i++) cum.set(i + 1, cum.get(i)! + step(i));
  for (let i = 0; i > I_MIN; i--) cum.set(i - 1, cum.get(i)! - step(i - 1));
  const J: [number, number][] = new Array(n);
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = I_MIN; i <= I_MAX; i++) {
    const ang = Math.PI / 2 + ALPHA / 2 + theta - cum.get(i)!;
    if (ang >= 0 && ang <= Math.PI) {
      J[i - I_MIN] = [RJ * Math.cos(ang), RJ * Math.sin(ang)];
      lo = Math.min(lo, i);
      hi = Math.max(hi, i);
    }
  }
  for (let i = lo - 1; i >= I_MIN; i--) {
    const p = J[i + 1 - I_MIN]!;
    const dx = p[0] + RJ;
    J[i - I_MIN] = [-RJ, p[1] - Math.sqrt(Math.max(0, chord(i) * chord(i) - dx * dx))];
  }
  for (let i = hi + 1; i <= I_MAX; i++) {
    const p = J[i - 1 - I_MIN]!;
    const dx = RJ - p[0];
    J[i - I_MIN] = [RJ, p[1] - Math.sqrt(Math.max(0, chord(i - 1) * chord(i - 1) - dx * dx))];
  }
  return J;
}

/** 상태: 바퀴 각 θ(t) = −AMP·sin(OMEGA·t) */
export function state227(t: number): { theta: number; J: [number, number][] } {
  const theta = -K.AMP * Math.sin(K.OMEGA * t);
  return { theta, J: chainJoints227(theta) };
}

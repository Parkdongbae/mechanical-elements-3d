// 394 파슨스의 끝없는 랙 전용 키트 — 상수 K394, 고리 구멍 점열(ringCavity394)·이 구멍 윤곽(rackCavity394), 랙 틀(rackFrame394), 중심 길(centerPath394), 닫힌 식 자세(state394).
// 설계표 docs/mm507-sheets/394.md 의 치수·식 그대로. 피니언 각 θ 하나만 시간표, 틀 자리·기울기·피스톤 자리는 모두 θ 에서 반복 풀이로 나온다.
import * as THREE from 'three';
import { castIron, glass, paint, steel } from '../../models/materials';
import { lathe, merge, mesh, pathFrom, rodProfile, type V2 } from '../../models/parts/geom';
import { zExt } from './k336';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const M = 0.03;
const ZP = 12;
const RP = (ZP * M) / 2; // 0.18
const H = 0.36; // 피치 스타디움 반높이
const PITCH = Math.PI * M;
const L = (7 * PITCH) / 2; // 0.329867
const E = H - RP; // 0.18
const LC = 4 * L + TAU * E; // 한 바퀴 길이
const S2 = 2 * L + Math.PI * E;
const S3 = S2 + 2 * L;
const D = 1.7;

export const K394 = {
  G: [-0.64, 1.6] as V2,
  T: [1.06, 1.6] as V2,
  D,
  M,
  ZP,
  RP,
  H,
  L,
  E,
  LC,
  S2,
  S3,
  R_OUT: 0.443,
  ISLAND: 0.078,
  FLANGE_BIG: [0.165, 0.178] as V2,
  FLANGE_SMALL: 0.098,
  XPC: 1.91987,
  OMEGA: Math.PI,
  THETA0: 15 * DEG + Math.asin(E / D)
};

// ───────────── 고리 구멍 점열 ─────────────

const P20 = 20 * DEG;
const inv = (a: number): number => Math.tan(a) - a;

interface RingPt {
  x: number;
  y: number;
  /** 점을 만들 때 쓴 각(0 ~ 2π, 첫 이 앞쪽은 음수) */
  a: number;
}

/** involuteOutline 의 계산을 그대로 옮기되 N 24, 피치 0.36 고정, 빈자리 4 % 넓게, minTip 0, 이끝원 0.393, 이뿌리원 0.3255 */
function ringPts(): RingPt[] {
  const N = 24;
  const ra = 0.393;
  const rf = 0.3255;
  const rb = H * Math.cos(P20);
  const step = TAU / N;
  const psiP = (Math.PI / (2 * N)) * 1.04;
  const psi = (R: number): number => (R <= rb ? psiP + inv(P20) : psiP + inv(P20) - inv(Math.acos(rb / R)));
  const rT = ra;
  const pr = psi(rf);
  const gh = step / 2 - pr;
  const f = Math.max(0, Math.min((rT - rf) * 0.22, gh * rf * 0.6));
  const pol = (R: number, a: number): RingPt => ({ x: Math.cos(a) * R, y: Math.sin(a) * R, a });
  const r0 = rf + f;
  const nF = 24;
  const fl: number[] = [];
  for (let k = 0; k <= nF; k++) fl.push(r0 + (rT - r0) * (1 - Math.pow(1 - k / nF, 1.6)));
  if (r0 < rb && rb < rT) {
    fl.push(rb);
    fl.sort((p, q) => p - q);
  }
  const bez = (p0: RingPt, pc: RingPt, p1: RingPt, a0: number, ac: number, a1: number): RingPt[] =>
    [0.33, 0.66].map((t) => {
      const u = 1 - t;
      return {
        x: u * u * p0.x + 2 * u * t * pc.x + t * t * p1.x,
        y: u * u * p0.y + 2 * u * t * pc.y + t * t * p1.y,
        a: u * u * a0 + 2 * u * t * ac + t * t * a1
      };
    });
  const out: RingPt[] = [];
  const fr = f > 0 ? f / rf : 0;
  for (let i = 0; i < N; i++) {
    const c = i * step; // phase 0
    const fa = c - pr - fr;
    const p0 = pol(rf, fa);
    out.push(p0);
    if (f > 0) out.push(...bez(p0, pol(rf, c - pr), pol(r0, c - psi(r0)), fa, c - pr, c - psi(r0)));
    for (const R of fl) out.push(pol(R, c - psi(R)));
    const pt = psi(rT);
    for (const t of [0.25, 0.5, 0.75]) out.push(pol(rT, c - pt + 2 * pt * t));
    for (let k = fl.length - 1; k >= 0; k--) out.push(pol(fl[k]!, c + psi(fl[k]!)));
    const fb = c + pr + fr;
    if (f > 0) out.push(...bez(pol(r0, c + psi(r0)), pol(rf, c + pr), pol(rf, fb), c + psi(r0), c + pr, fb));
    out.push(pol(rf, fb));
    const nx = c + step - pr - fr;
    for (const t of [0.33, 0.66]) out.push(pol(rf, fb + (nx - fb) * t));
  }
  return out;
}

/** 고리 구멍 점열(반시계, 닫힘 생략) — 구멍 바깥 0.393 = 링 이뿌리, 안쪽 0.3255 = 링 이끝 */
export function ringCavity394(): V2[] {
  return ringPts().map((p) => [p.x, p.y] as V2);
}

/** 이 구멍 윤곽 — 오른쪽 반원 → 위 곧은 변(오른쪽 → 왼쪽) → 왼쪽 반원 → 아래 곧은 변(왼쪽 → 오른쪽), 반시계 */
export function rackCavity394(): V2[] {
  const ring = ringPts();
  const tol = 1e-9;
  // 각을 기준(−90° 또는 90°)부터 한 바퀴 안으로 접어 차례로 놓는다
  const half = (a0: number, a1: number): V2[] => {
    const sel: { a: number; x: number; y: number }[] = [];
    for (const p of ring) {
      const a = p.a - TAU * Math.floor((p.a - a0 + tol) / TAU);
      if (a <= a1 + tol) sel.push({ a, x: p.x, y: p.y });
    }
    sel.sort((p, q) => p.a - q.a);
    return sel.map((p) => [p.x, p.y] as V2);
  };
  const right = half(-Math.PI / 2, Math.PI / 2).map(([x, y]) => [x + L, y] as V2);
  const left = half(Math.PI / 2, (3 * Math.PI) / 2).map(([x, y]) => [x - L, y] as V2);
  const Y = 0.393;
  const ye = 0.3255;
  const a = 0.0245044 - (Y - H) * Math.tan(P20); // 0.012493
  const b = 0.0245044 - (ye - H) * Math.tan(P20); // 0.037061
  const xk = (k: number): number => -L + k * PITCH;
  const top: V2[] = [];
  for (let k = 7; k >= 0; k--) {
    const x = xk(k);
    if (k < 7) top.push([x + b, ye], [x + a, Y]);
    if (k > 0) top.push([x - a, Y], [x - b, ye]);
  }
  // k = 7 은 오른쪽 벽이 없고(오른쪽 반원이 끝남), k = 0 은 왼쪽 벽이 없다(왼쪽 반원 첫 점 (−L, 0.393) 으로 이어짐)
  const bottom: V2[] = top
    .slice()
    .reverse()
    .map(([x, y]) => [x, -y] as V2);
  return [...right, ...top, ...left, ...bottom];
}

// ───────────── 중심 길 · 자세 ─────────────

/** 틀에 대한 피니언 중심 c(s) — 곧은 변 y = ±e, 양 끝 반원 반지름 e. 한 바퀴 LC */
export function centerPath394(s: number): V2 {
  const q = ((s % LC) + LC) % LC;
  if (q < 2 * L) return [-L + q, E];
  if (q < S2) {
    const b = Math.PI / 2 - (q - 2 * L) / E;
    return [L + E * Math.cos(b), E * Math.sin(b)];
  }
  if (q < S3) return [L - (q - S2), -E];
  const b = 1.5 * Math.PI - (q - S3) / E;
  return [-L + E * Math.cos(b), E * Math.sin(b)];
}

export interface State394 {
  theta: number;
  s: number;
  c: V2;
  alpha: number;
  /** 틀 그룹 위치(세계 x, y) = G − R(α)·c */
  framePos: V2;
  /** 피스톤 축 좌표 */
  up: number;
  /** c_y > 0 이면 뒤 증기가 흰 빛(눌림) */
  steamBack: boolean;
  /** 0 위 줄, 1 오른쪽 반원, 2 아래 줄, 3 왼쪽 반원 */
  seg: number;
}

export function state394(t: number): State394 {
  const theta = K394.THETA0 + K394.OMEGA * t;
  let s = RP * (theta - 15 * DEG);
  for (let i = 0; i < 40; i++) {
    const c = centerPath394(s);
    s = RP * (theta - 15 * DEG - Math.asin(c[1] / D));
  }
  const c = centerPath394(s);
  const alpha = Math.asin(c[1] / D);
  const ca = Math.cos(alpha);
  const sa = Math.sin(alpha);
  const framePos: V2 = [K394.G[0] - (ca * c[0] - sa * c[1]), K394.G[1] - (sa * c[0] + ca * c[1])];
  const up = K394.XPC - D * ca - c[0];
  const q = ((s % LC) + LC) % LC;
  const seg = q < 2 * L ? 0 : q < S2 ? 1 : q < S3 ? 2 : 3;
  return { theta, s, c, alpha, framePos, up, steamBack: c[1] > 0, seg };
}

// ───────────── 랙 틀 ─────────────

function stadium(r: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(L, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.absarc(-L, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  s.closePath();
  return s;
}

function stadiumPath(r: number): THREE.Path {
  const p = new THREE.Path();
  p.absarc(L, 0, r, -Math.PI / 2, Math.PI / 2, false);
  p.absarc(-L, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  p.closePath();
  return p;
}

/** x 축 방향 원기둥(반지름 r, x0 ~ x1, 중심선 y = 0, z = 0) */
function xRod(r: number, x0: number, x1: number, c = 0.003, segs = 48): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, x0, x1, c, c), segs);
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** 이 판·옆 홈 틀·섬·막대 머리·막대·피스톤 한 벌(틀 로컬 좌표, 원점 = 틀 가운데) */
export function rackFrame394(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'frameGroup';

  // 이 판(끝없는 랙)
  const outline = rackCavity394();
  const plateShape = stadium(K394.R_OUT);
  plateShape.holes.push(pathFrom(outline));
  const teeth = mesh(zExt(plateShape, -0.04, 0.04, 0, 24), paint(0x4f6f8f, { roughness: 0.45 }));
  teeth.name = 'rackTeeth';
  teeth.userData.outline = outline;
  g.add(teeth);

  // 옆 홈 틀: 레일(바깥 − 피치 스타디움) z 0.038 ~ 0.135 + 앞 덮개 z 0.133 ~ 0.155 (덮개가 레일에 0.002 겹침 — 맞닿은 면이 겹치지 않게)
  const railShape = stadium(K394.R_OUT);
  railShape.holes.push(stadiumPath(H));
  const rail = zExt(railShape, 0.038, 0.135, 0, 24);
  const cover = zExt(stadium(K394.R_OUT), 0.133, 0.155, 0, 24);
  const side = mesh(merge([rail, cover]), glass(0xa8c4e0, 0.35));
  side.name = 'sideCase';
  side.castShadow = false;
  g.add(side);

  // 안쪽 섬 z 0.09 ~ 0.137(덮개에 박힘)
  const island = mesh(zExt(stadium(K394.ISLAND), 0.09, 0.137, 0, 24), paint(0x4f6f8f, { roughness: 0.45 }));
  island.name = 'island';
  g.add(island);

  // 막대 머리·막대·피스톤
  const boss = mesh(xRod(0.05, 0.74, 0.79, 0.004), castIron());
  boss.name = 'rodBoss';
  g.add(boss);
  const rodM = mesh(xRod(0.025, 0.78, K394.XPC, 0), steel());
  rodM.name = 'pistonRod';
  g.add(rodM);
  const piston = mesh(xRod(0.098, K394.XPC - 0.03, K394.XPC + 0.03, 0.003, 64), paint(0xd8432f, { roughness: 0.4 }));
  piston.name = 'piston';
  g.add(piston);
  return g;
}

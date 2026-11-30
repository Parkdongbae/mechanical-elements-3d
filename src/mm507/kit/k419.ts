// 419 스스로 흔들리는 요람 — 시간표(결정적)·띠 점 열·요람 그룹. 설계표 docs/mm507-sheets/419.md
// 바퀴 A 가 돌면 4절 기구(크랭크-흔들이)로 바퀴 B 가 ±29° 흔들리고, B 꼭대기의 띠 C·D 가 두 기둥을 번갈아 당겨
// 둥근 바닥 흔들개 E 의 요람이 바닥 위를 구른다. 요람 각 ψ 는 띠 길이 조건(이분법)에서 나온다.
import * as THREE from 'three';
import { circleIntersect, type V2 } from './index';
import { steel, wood } from '../../models/materials';
import { extrude, merge, mesh, shapeFrom, type V2 as GV2 } from '../../models/parts/geom';

const D2R = Math.PI / 180;

const OA: V2 = [0.0, 1.15];
const OB: V2 = [0.0, 2.48];
const RA = 0.21;
const RB = 0.44;
const LINK = 1.2;
const RBAND = 0.683;
const RE = 2.15;
const C0: V2 = [0.0, 2.38];
const PEG_L: V2 = [-1.2, 0.67];
const PEG_R: V2 = [1.2, 0.67];
const THA0 = 103 * D2R;
const OMEGA = (2 * Math.PI) / 3;

export type Which419 = 'C' | 'D';

/** A 각 → B 핀 각 φ (4절 기구) */
function phiOf(thA: number): number {
  const PA: V2 = [OA[0] + RA * Math.cos(thA), OA[1] + RA * Math.sin(thA)];
  const PB = circleIntersect(PA, LINK, OB, RB, false) ?? [OB[0] + RB, OB[1]];
  return Math.atan2(PB[1] - OB[1], PB[0] - OB[0]);
}

// B 흔들림의 가운데(한 주기 3001 시각의 최소·최대 평균) — 요람이 수평인 기준 자세
const PHI_REF = ((): number => {
  let lo = 9;
  let hi = -9;
  for (let k = 0; k <= 3000; k++) {
    const p = phiOf(THA0 + (OMEGA * k) / 1000);
    lo = Math.min(lo, p);
    hi = Math.max(hi, p);
  }
  return (lo + hi) / 2;
})();
const ANCHOR_C = 30 * D2R - PHI_REF; // 57.91°
const ANCHOR_D = 150 * D2R - PHI_REF; // 177.91°

/** 말뚝의 세계 좌표 P(ψ): 요람이 ψ 만큼 구른 뒤 */
function pegWorld(which: Which419, psi: number): V2 {
  const p = which === 'C' ? PEG_L : PEG_R;
  const c = Math.cos(psi);
  const s = Math.sin(psi);
  return [C0[0] - RE * psi + c * p[0] - s * p[1], C0[1] + s * p[0] + c * p[1]];
}

export interface Band419 {
  len: number;
  tau: number;
  wrap: number;
  P: V2;
  a0: number;
}

function bandCalc(phi: number, psi: number, which: Which419): Band419 {
  const P = pegWorld(which, psi);
  const dx = P[0] - OB[0];
  const dy = P[1] - OB[1];
  const d = Math.hypot(dx, dy);
  const be = Math.atan2(dy, dx);
  const ac = Math.acos(RBAND / d);
  const straight = Math.sqrt(d * d - RBAND * RBAND);
  if (which === 'C') {
    const a0 = ANCHOR_C + phi;
    const tau = be - ac;
    const wrap = tau - a0;
    return { len: RBAND * wrap + straight, tau, wrap, P, a0 };
  }
  const a0 = ANCHOR_D + phi;
  const tau = be + ac;
  const wrap = a0 - tau;
  return { len: RBAND * wrap + straight, tau, wrap, P, a0 };
}

export const K419 = {
  OA,
  OB,
  RA,
  RB,
  LINK,
  RBAND,
  RE,
  C0,
  PEG_L,
  PEG_R,
  ANCHOR_C,
  ANCHOR_D,
  LBAND: bandCalc(PHI_REF, 0, 'C').len, // 1.920643 (두 띠 같음)
  THA0,
  OMEGA,
  PHI_REF,
  Z_C: -0.19,
  Z_D: -0.14
} as const;

/** 띠 길이(φ, ψ). which 'C' 왼쪽, 'D' 오른쪽 */
export function bandLen419(phi: number, psi: number, which: Which419): Band419 {
  return bandCalc(phi, psi, which);
}

export interface State419 {
  thA: number;
  PA: V2;
  PB: V2;
  phi: number;
  psi: number;
  psiC: number;
  psiD: number;
}

/** 띠 길이가 LBAND 가 되는 ψ (−0.6 ~ 0.6 rad 이분법) */
function solvePsi(phi: number, which: Which419): number {
  let a = -0.6;
  let b = 0.6;
  let fa = bandCalc(phi, a, which).len - K419.LBAND;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    const fm = bandCalc(phi, m, which).len - K419.LBAND;
    if (fa < 0 === fm < 0) {
      a = m;
      fa = fm;
    } else b = m;
  }
  return (a + b) / 2;
}

export function state419(t: number): State419 {
  const thA = THA0 + OMEGA * t;
  const PA: V2 = [OA[0] + RA * Math.cos(thA), OA[1] + RA * Math.sin(thA)];
  const PB = circleIntersect(PA, LINK, OB, RB, false) ?? [OB[0] + RB, OB[1]];
  const phi = Math.atan2(PB[1] - OB[1], PB[0] - OB[0]);
  const psiC = solvePsi(phi, 'C');
  const psiD = solvePsi(phi, 'D');
  return { thA, PA, PB, phi, psi: (psiC + psiD) / 2, psiC, psiD };
}

const PEG_RADIUS = 0.025;
const ARC_N = 36; // 감긴 호 나눔 수(점 개수를 늘 같게 — 감긴 각이 변해도 띠 점 수는 일정)
const LINE_N = 10; // 곧은 선 나눔 수

/** 띠 점 열(세계 XY): 고정 못 → 감긴 원호(반지름 RBAND) → 접점 → 곧은 선 → 말뚝 점 */
export function bandPoints419(phi: number, psi: number, which: Which419): V2[] {
  const b = bandCalc(phi, psi, which);
  const pts: V2[] = [];
  for (let i = 0; i <= ARC_N; i++) {
    const a = b.a0 + ((b.tau - b.a0) * i) / ARC_N;
    pts.push([OB[0] + RBAND * Math.cos(a), OB[1] + RBAND * Math.sin(a)]);
  }
  const T = pts[ARC_N]!;
  // 말뚝(반지름 0.025)의 표면 안쪽 0.005 에서 끝낸다 — 띠 끝이 말뚝에 걸린 것으로 보이고 끝점이 표면에 닿음
  const dl = Math.hypot(b.P[0] - T[0], b.P[1] - T[1]);
  const k = (dl - PEG_RADIUS + 0.005) / dl;
  const E: V2 = [T[0] + (b.P[0] - T[0]) * k, T[1] + (b.P[1] - T[1]) * k];
  for (let i = 1; i <= LINE_N; i++) {
    const f = i / LINE_N;
    pts.push([T[0] + (E[0] - T[0]) * f, T[1] + (E[1] - T[1]) * f]);
  }
  return pts;
}

/** 요람 그룹 이름 'cradle' — 그룹 원점 = C0(바닥 위 흔들개 원호의 원점). 아래 좌표는 요람 좌표 = 세계 − C0.
 *  매 프레임 position = (C0x − RE·ψ, C0y, 0), rotation.z = ψ */
export function cradle419(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'cradle';
  g.position.set(C0[0], C0[1], 0);

  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
    const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return geo;
  };
  const cylX = (r: number, x0: number, x1: number, y: number, z: number): THREE.BufferGeometry => {
    const geo = new THREE.CylinderGeometry(r, r, x1 - x0, 16);
    geo.rotateZ(Math.PI / 2);
    geo.translate((x0 + x1) / 2, y, z);
    return geo;
  };
  const cylZ = (r: number, z0: number, z1: number, x: number, y: number): THREE.BufferGeometry => {
    const geo = new THREE.CylinderGeometry(r, r, z1 - z0, 20);
    geo.rotateX(Math.PI / 2);
    geo.translate(x, y, (z0 + z1) / 2);
    return geo;
  };

  // ── 흔들개 E: 현 y −1.59 와 원호(반지름 2.15, −132.31° → −47.69°) 활꼴, z −0.02 ~ 0.42 ──
  const a0 = -132.31 * D2R;
  const a1 = -47.69 * D2R;
  const arc: GV2[] = [];
  const NA = 80;
  for (let i = 0; i <= NA; i++) {
    const a = a0 + ((a1 - a0) * i) / NA;
    arc.push([RE * Math.cos(a), RE * Math.sin(a)]);
  }
  const rockerGeo = extrude(shapeFrom(arc), 0.44);
  rockerGeo.translate(0, 0, 0.2); // 가운데 정렬 extrude → z −0.02~0.42(바닥 널과 맞춤)
  const rocker = mesh(rockerGeo, wood(0xa0522d));
  rocker.name = 'rocker';

  // ── 바닥 널·머리·발 널 ──
  const bed = mesh(box(-1.16, 1.16, -1.59, -1.53, 0.0, 0.42), wood(0xc8a060));
  bed.name = 'cradleBed';
  const endShape = (x0: number, x1: number): THREE.BufferGeometry => {
    const w = x1 - x0;
    const r = 0.04;
    const yT = -0.7 - r;
    const pts: GV2[] = [[x0, -1.53], [x1, -1.53], [x1, yT]];
    // 위 모서리 둥글게(반지름 0.04, 폭 0.08 이라 반원)
    for (let k = 1; k < 10; k++) {
      const a = (Math.PI * k) / 10;
      pts.push([(x0 + x1) / 2 + (w / 2) * Math.cos(a), yT + r * Math.sin(a)]);
    }
    pts.push([x0, yT]);
    return extrude(shapeFrom(pts), 0.42);
  };
  // extrude 는 z 가운데 정렬(−0.21~0.21)이라 바닥 널(0~0.42)과 맞게 옮김 — 앞 옆 막대(z 0.40)가 널에 꽂히게(사용자 지적: 앞 막대가 떠 있음)
  const endsGeo = merge([endShape(-1.16, -1.08), endShape(1.08, 1.16)]);
  endsGeo.translate(0, 0, 0.21);
  const ends = mesh(endsGeo, wood(0xc8a060));
  ends.name = 'cradleEnds';

  // ── 옆 막대 넷(판화의 요람 옆선): 끝은 머리·발 널 속에 0.02 묻음 ──
  const railGeos: THREE.BufferGeometry[] = [];
  for (const y of [-0.78, -1.1]) for (const z of [0.02, 0.4]) railGeos.push(cylX(0.022, -1.1, 1.1, y, z));
  const rails = mesh(merge(railGeos), steel());
  rails.name = 'cradleRails';

  // ── 기둥 둘(위 덮개 구) + 말뚝 둘 ──
  const postMat = (): THREE.Material => wood(0x5a4028);
  const mkPost = (s: 1 | -1): THREE.Mesh => {
    const xa = s < 0 ? -1.24 : 1.18;
    const body = box(xa, xa + 0.06, -1.59, 0.72, -0.02, 0.04);
    const cap = new THREE.SphereGeometry(0.04, 20, 14);
    cap.translate(s * 1.21, 0.72, 0.01);
    const m = mesh(merge([body, cap]), postMat());
    m.name = s < 0 ? 'postL' : 'postR';
    return m;
  };
  const postL = mkPost(-1);
  const postR = mkPost(1);
  const pegL = mesh(cylZ(0.025, -0.21, 0.0, PEG_L[0], PEG_L[1]), steel());
  pegL.name = 'pegL';
  const pegR = mesh(cylZ(0.025, -0.21, 0.0, PEG_R[0], PEG_R[1]), steel());
  pegR.name = 'pegR';

  g.add(rocker, bed, ends, rails, postL, postR, pegL, pegR);
  return g;
}

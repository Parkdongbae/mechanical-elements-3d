// 405 쌍곡선 그리는 장치 전용 키트 — 상수·닫힌 식 운동(state405)·자(귀 구멍·묶음 못)·연필·실 관·자취 띠
// 설계표 docs/mm507-sheets/405.md 의 식·치수 그대로. 입력은 자 각 σ 하나, 연필 자리 t = b²/(c·cos σ − a)
import * as THREE from 'three';
import { brass, paint, steel, wood } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';
import { markAnchor } from './mm';

export const K405 = {
  O: [0, 1.8] as [number, number],
  A: 0.48,
  C: 0.696,
  B: 0.504,
  F1: [0, 2.496] as [number, number],
  F2: [0, 1.104] as [number, number],
  RHO: 0.018,
  L: 2.2,
  W: 0.12,
  SIG_MAX: 28,
  PERIOD: 18,
  /** 자 가운데 면 z(들리지 않을 때) */
  RULE_Z: -0.24,
  /** 자·연필을 들어 올리는 높이(귀 반지름 0.05 가 핀 꼭대기 −0.20 을 비켜 돌도록 설계표 0.08 → 0.10, 연필 0.27 → 0.30) */
  LIFT_RULE: 0.1,
  LIFT_PENCIL: 0.3,
  /** 묶음 못 자리(자 로컬) */
  PEG: [-0.058, -2.15] as [number, number],
  PEG_ZC: 0.025,
  THREAD_Z: -0.215,
  LOOP_Z: -0.245,
  /** 종이 윗면 */
  PAPER_TOP: -0.257,
  MARK_TOP: -0.2566,
  TRACE_W: 0.012
} as const;
const K = K405;
const DEG = Math.PI / 180;

export const ss405 = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** 자 각 σ(°) → 연필 중심 P(월드 xy). σ < 0 은 x 부호만 바뀐다 */
export function hyperPoint405(sigmaDeg: number): [number, number] {
  const s = sigmaDeg * DEG;
  const t = (K.B * K.B) / (K.C * Math.cos(s) - K.A);
  return [K.F1[0] - t * Math.sin(s), K.F1[1] - t * Math.cos(s)];
}

/** 연필 중심선을 따른 F₁ → P 거리 */
export function reach405(sigmaDeg: number): number {
  return (K.B * K.B) / (K.C * Math.cos(sigmaDeg * DEG) - K.A);
}

export interface State405 {
  /** 자 각(°) */
  sigma: number;
  P: [number, number];
  /** 돌림 핀에서 연필까지 */
  tt: number;
  t: number;
  /** 자 들림 */
  lift: number;
  /** 연필 들림 */
  pencilLift: number;
  /** 자 뒤집기 각(rad) */
  chi: number;
  sigmaL: number;
  sigmaR: number;
  traceOpacity: number;
}

/** t(초) → 자세. 주기 18 s */
export function state405(t: number): State405 {
  const u = ((t % K.PERIOD) + K.PERIOD) % K.PERIOD;
  const M = K.SIG_MAX;
  let sigma = 0;
  let up = 0; // 들림 0~1
  let flip = 0; // 뒤집기 0~1(0 = 원래, 1 = 180°)
  let chi01 = 0;
  let sigmaL = 0;
  let sigmaR = 0;
  let traceOpacity = 1;
  if (u < 1) {
    sigma = 0;
  } else if (u < 5) {
    sigma = M * ss405((u - 1) / 4);
  } else if (u < 6) {
    sigma = M;
  } else if (u < 8) {
    sigma = M * (1 - ss405((u - 6) / 2));
  } else if (u < 8.5) {
    up = ss405((u - 8) / 0.5);
  } else if (u < 9.5) {
    up = 1;
    flip = ss405(u - 8.5);
  } else if (u < 10) {
    up = 1 - ss405((u - 9.5) / 0.5);
    flip = 1;
  } else if (u < 14) {
    sigma = -M * ss405((u - 10) / 4);
    flip = 1;
  } else if (u < 15) {
    sigma = -M;
    flip = 1;
  } else if (u < 16) {
    sigma = -M * (1 - ss405(u - 15));
    flip = 1;
  } else if (u < 16.5) {
    up = ss405((u - 16) / 0.5);
    flip = 1;
  } else if (u < 17.5) {
    up = 1;
    flip = 1 - ss405(u - 16.5);
  } else {
    up = 1 - ss405((u - 17.5) / 0.5);
  }
  chi01 = flip;
  // 자취: 왼쪽 반은 1 ≤ u < 5 에서 σ, 그 뒤 28°. 오른쪽 반은 10 ≤ u < 14 에서 −σ, 그 뒤 28°
  if (u >= 1) sigmaL = u < 5 ? sigma : M;
  if (u >= 10) sigmaR = u < 14 ? -sigma : M;
  if (u >= 16.5) traceOpacity = Math.max(0, Math.min(1, 17.5 - u));
  const tt = reach405(sigma);
  const P = hyperPoint405(sigma);
  return {
    sigma,
    P,
    tt,
    t: tt,
    lift: K.LIFT_RULE * up,
    pencilLift: K.LIFT_PENCIL * up,
    chi: chi01 * Math.PI,
    sigmaL,
    sigmaR,
    traceOpacity
  };
}

/** 자 묶음: 자(귀 구멍 포함) + 묶음 못 둘(앞면 `tiePeg`, 뒷면 `tiePegBack`). 로컬 원점 = 돌림 핀(F₁), 연필 중심선 = 로컬 y 축, 로컬 −y = 자 방향 */
export function rule405(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'ruleGroup';
  // 옆모습: 몸(x −0.138 ~ −0.018, y −2.20 ~ 0.05) + 귀 원판(반지름 0.05, 중심 (0,0)) − 구멍(0.021)
  const EAR = 0.05;
  const X1 = -0.018;
  const X0 = -0.138;
  const aa = Math.atan2(Math.sqrt(EAR * EAR - X1 * X1), X1); // 몸 가장자리와 귀 원이 만나는 각
  const shape = new THREE.Shape();
  shape.moveTo(X0, -K.L);
  shape.lineTo(X1, -K.L);
  shape.lineTo(X1, -Math.sqrt(EAR * EAR - X1 * X1));
  shape.absarc(0, 0, EAR, -aa, aa, false);
  shape.lineTo(X1, 0.05);
  shape.lineTo(X0, 0.05);
  shape.lineTo(X0, -K.L);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.021, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false, curveSegments: 32 });
  geo.translate(0, 0, -0.015);
  const rule = mesh(geo, wood(0xb07a3c));
  rule.name = 'rule';
  g.add(rule);

  // 묶음 못 둘: 앞면(z +0.015 ~ +0.035) · 뒷면(z −0.035 ~ −0.015)
  for (const [name, sgn] of [['tiePeg', 1], ['tiePegBack', -1]] as const) {
    const cg = new THREE.CylinderGeometry(0.01, 0.01, 0.02, 20);
    cg.rotateX(Math.PI / 2);
    cg.translate(0, 0, sgn * K.PEG_ZC);
    const peg = mesh(cg, brass());
    peg.name = name;
    peg.position.set(K.PEG[0], K.PEG[1], 0);
    markAnchor(peg, [0, 0, sgn * K.PEG_ZC]);
    g.add(peg);
  }
  return g;
}

/** 연필: 원점 = 심 끝 바로 위의 연필 축(심 끝 z −0.257). 그룹을 (P.x, P.y, λ) 에 둔다 */
export function pencil405(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pencilBody';
  const lead = new THREE.CylinderGeometry(0.018, 0.0012, 0.01, 16);
  lead.rotateX(Math.PI / 2); // 넓은 쪽(+y) → +z, 뾰족한 심 끝 → z −
  lead.translate(0, 0, -0.252);
  const leadM = mesh(lead, paint(0x333333));
  leadM.name = 'pencilLead';
  g.add(leadM);
  const shaft = new THREE.CylinderGeometry(0.018, 0.018, 0.057, 24);
  shaft.rotateX(Math.PI / 2);
  shaft.translate(0, 0, (-0.247 + -0.19) / 2);
  const hex = new THREE.CylinderGeometry(0.03, 0.03, 0.29, 6);
  hex.rotateX(Math.PI / 2);
  hex.translate(0, 0, (-0.19 + 0.1) / 2);
  const body = mesh(merge([shaft, hex]), paint(0xf2c230));
  body.name = 'pencilShaft';
  g.add(body);
  const er = new THREE.CylinderGeometry(0.026, 0.026, 0.03, 20);
  er.rotateX(Math.PI / 2);
  er.translate(0, 0, 0.115);
  const eraser = mesh(er, paint(0xe07a8a));
  eraser.name = 'pencilEraser';
  g.add(eraser);
  return g;
}

const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _q = new THREE.Quaternion();

function tubeSeg(a: THREE.Vector3, b: THREE.Vector3, r: number): THREE.BufferGeometry | null {
  _dir.subVectors(b, a);
  const len = _dir.length();
  if (len < 1e-5) return null;
  _dir.divideScalar(len);
  const geo = new THREE.CylinderGeometry(r, r, len, 8, 1);
  _q.setFromUnitVectors(_up, _dir);
  geo.applyQuaternion(_q);
  _mid.addVectors(a, b).multiplyScalar(0.5);
  geo.translate(_mid.x, _mid.y, _mid.z);
  return geo;
}

/** 실 관: 실 핀 고리(반지름 0.02, F₂) → 곧은 토막 → 연필 고리(반지름 0.023, P) → 곧은 토막 → 묶음 못 T. lift = 연필 들림 λ. T 는 세계 좌표(z 포함) */
export function threadPath405(F2: THREE.Vector3, P: THREE.Vector3, T: THREE.Vector3, lift: number): THREE.BufferGeometry {
  const r = 0.005;
  const f = new THREE.Vector3(F2.x, F2.y, K.LOOP_Z);
  const p = new THREE.Vector3(P.x, P.y, K.THREAD_Z + lift);
  const geos: THREE.BufferGeometry[] = [];
  const loopF = new THREE.TorusGeometry(0.02, r, 8, 32);
  loopF.translate(f.x, f.y, f.z);
  geos.push(loopF);
  const loopP = new THREE.TorusGeometry(0.023, r, 8, 32);
  loopP.translate(p.x, p.y, p.z);
  geos.push(loopP);
  for (const [a, b] of [[f, p], [p, T]] as const) {
    const s = tubeSeg(a, b, r);
    if (s) geos.push(s);
  }
  for (const c of [f, p, T]) {
    const sp = new THREE.SphereGeometry(r, 8, 6);
    sp.translate(c.x, c.y, c.z);
    geos.push(sp);
  }
  return merge(geos);
}

/** 납작 띠(닫힌 상자 모양). 점열 pts(xy), 폭 w, z0 ~ z1. 한 구간 = 삼각형 8개 → 24 정점, 끝 마개는 맨 뒤 */
export function ribbon405(pts: [number, number][], w: number, z0: number, z1: number): THREE.BufferGeometry {
  const h = w / 2;
  const n = pts.length;
  const L: [number, number][] = [];
  const R: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(n - 1, i + 1)]!;
    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    const nx = -ty;
    const ny = tx;
    L.push([pts[i]![0] + nx * h, pts[i]![1] + ny * h]);
    R.push([pts[i]![0] - nx * h, pts[i]![1] - ny * h]);
  }
  const pos: number[] = [];
  const v = (p: [number, number], z: number): number[] => [p[0], p[1], z];
  const tri = (a: number[], b: number[], c: number[]): void => {
    pos.push(...a, ...b, ...c);
  };
  for (let i = 0; i < n - 1; i++) {
    const L0 = L[i]!, L1 = L[i + 1]!, R0 = R[i]!, R1 = R[i + 1]!;
    // 윗면
    tri(v(L0, z1), v(R0, z1), v(L1, z1));
    tri(v(R0, z1), v(R1, z1), v(L1, z1));
    // 아랫면
    tri(v(L0, z0), v(L1, z0), v(R0, z0));
    tri(v(R0, z0), v(L1, z0), v(R1, z0));
    // 왼쪽 옆(+N)
    tri(v(L0, z0), v(L0, z1), v(L1, z0));
    tri(v(L1, z0), v(L0, z1), v(L1, z1));
    // 오른쪽 옆(−N)
    tri(v(R0, z0), v(R1, z0), v(R0, z1));
    tri(v(R1, z0), v(R1, z1), v(R0, z1));
  }
  // 마개
  const sL = L[0]!, sR = R[0]!, eL = L[n - 1]!, eR = R[n - 1]!;
  tri(v(sL, z0), v(sR, z0), v(sL, z1));
  tri(v(sR, z0), v(sR, z1), v(sL, z1));
  tri(v(eL, z0), v(eL, z1), v(eR, z0));
  tri(v(eR, z0), v(eL, z1), v(eR, z1));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** 자취 띠: σ′ = 0 → sigmaTo(0.5° 걸음, 끝 점 포함)의 연필 자리. sign = 1 왼쪽 반, −1 오른쪽 반 */
export function hyperTrace405(sigmaTo: number, sign: 1 | -1): THREE.BufferGeometry {
  const pts: [number, number][] = [];
  const n = Math.max(1, Math.ceil(sigmaTo / 0.5 - 1e-9));
  for (let i = 0; i <= n; i++) pts.push(hyperPoint405(sign * Math.min(sigmaTo, i * 0.5)));
  return ribbon405(pts, K.TRACE_W, K.PAPER_TOP - 0.001, K.MARK_TOP);
}

/** 자취 한 구간 = 24 정점. σ 까지 보이게 할 그리기 범위 정점 수 (σ ≥ 최대면 전부) */
export function traceDrawCount405(sigma: number, sigmaMax: number): number {
  if (sigma >= sigmaMax - 1e-9) return Infinity;
  return Math.ceil(Math.max(0, sigma) / 0.5 - 1e-9) * 24;
}

/** 돌림 핀 / 실 핀: z 로 선 원기둥(위쪽 둥글게). 메시 원점 = 핀 축 */
export function pin405(r: number, z0: number, z1: number, name: string): THREE.Mesh {
  const cg = new THREE.CylinderGeometry(r, r, z1 - z0, 28);
  cg.rotateX(Math.PI / 2);
  cg.translate(0, 0, (z0 + z1) / 2);
  const m = mesh(cg, steel());
  m.name = name;
  return m;
}

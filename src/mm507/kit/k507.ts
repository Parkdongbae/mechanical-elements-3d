// 507 아주 느린 회전의 기어열 — 원뿔 이 기어 · 허브 없는 평기어 · 시간 t 만의 닫힌 식 (설계표 docs/mm507-sheets/507.md)
import * as THREE from 'three';
import { paint } from '../../models/materials';
import { extrude, mesh, pathFrom, shapeFrom, TAU, type V2 } from '../../models/parts/geom';
import { involuteOutline } from '../../models/parts/gears';
import { setMM } from './mm';

export const K507 = {
  /** 세로축의 z */
  ZC: 0.275,
  /** 원뿔 이 기어의 꼭짓점 높이 */
  YO: 0.84,
  /** 원뿔 이 기어의 공통 모듈 */
  M: 0.0098,
  /** 이 바깥 끝·안쪽 끝까지의 꼭짓점 거리 */
  LO: Math.hypot(0.49, 0.049),
  LI: Math.hypot(0.49, 0.049) - 0.06,
  /** 팔이 한 바퀴 도는 시간(초) */
  PERIOD: 3
};

export interface Conic507Spec {
  teeth: number;
  /** 피치 원뿔 반각(rad) */
  delta: number;
  /** 이끝 반폭(피치각의 비율) */
  tip: number;
  /** 이뿌리 반폭(피치각의 비율) */
  root: number;
  bore: number;
  /** true 면 C 처럼 뒤가 평평한 고리 몸, false 면 가운데 구멍이 있는 A·D */
  flatBack: boolean;
  color: number;
  bodyName: string;
}

/**
 * 꼭짓점이 원점인 원뿔 이 기어. 로컬 +z = 이가 보는 쪽, 몸은 −z 쪽.
 * 꼭짓점에서의 거리 L, 축에서 잰 각 θ, 둘레 각 α 인 점 = (L sinθ cosα, L sinθ sinα, −L cosθ).
 * 이 0 의 가운데 = 로컬 +x(α = 0).
 */
export function conic507(s: Conic507Spec): THREE.Group {
  const m = K507.M;
  const Lo = K507.LO;
  const Li = K507.LI;
  const thT = s.delta + Math.atan((0.8 * m) / Lo);
  const thR = s.delta - Math.atan(m / Lo);
  const p = TAU / s.teeth;
  const N = s.teeth * 4;
  // 이 하나의 네 점: (θr, −root) (θt, −tip) (θt, +tip) (θr, +root)
  const offs: Array<[number, number]> = [
    [thR, -s.root],
    [thT, -s.tip],
    [thT, s.tip],
    [thR, s.root]
  ];
  const alpha: number[] = [];
  const theta: number[] = [];
  for (let i = 0; i < s.teeth; i++) {
    for (const [th, f] of offs) {
      theta.push(th);
      alpha.push(i * p + f * p);
    }
  }
  const sph = (L: number): THREE.Vector3[] => {
    const out: THREE.Vector3[] = [];
    for (let i = 0; i < N; i++) {
      const th = theta[i]!;
      const a = alpha[i]!;
      out.push(new THREE.Vector3(L * Math.sin(th) * Math.cos(a), L * Math.sin(th) * Math.sin(a), -L * Math.cos(th)));
    }
    return out;
  };
  const circ = (r: number, z: number): THREE.Vector3[] => {
    const out: THREE.Vector3[] = [];
    for (let i = 0; i < N; i++) out.push(new THREE.Vector3(r * Math.cos(alpha[i]!), r * Math.sin(alpha[i]!), z));
    return out;
  };
  const rings: THREE.Vector3[][] = [sph(Lo), sph(Li)];
  if (s.flatBack) {
    rings.push(circ(0.425, -0.1), circ(0.485, -0.1));
  } else {
    rings.push(circ(s.bore, -Li * Math.cos(thR)), circ(s.bore, -Lo * Math.cos(thR)));
  }
  rings.push(rings[0]!);
  const tris: number[] = [];
  const push = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): void => {
    tris.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  for (let j = 0; j < 4; j++) {
    const A = rings[j]!;
    const B = rings[j + 1]!;
    for (let i = 0; i < N; i++) {
      const k = (i + 1) % N;
      push(A[i]!, A[k]!, B[k]!);
      push(A[i]!, B[k]!, B[i]!);
    }
  }
  // 닫힌 몸의 부피가 음수면 감김 방향이 안쪽이므로 뒤집는다
  let vol = 0;
  for (let q = 0; q < tris.length; q += 9) {
    const ax = tris[q]!, ay = tris[q + 1]!, az = tris[q + 2]!;
    const bx = tris[q + 3]!, by = tris[q + 4]!, bz = tris[q + 5]!;
    const cx = tris[q + 6]!, cy = tris[q + 7]!, cz = tris[q + 8]!;
    vol += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  if (vol < 0) {
    for (let q = 0; q < tris.length; q += 9) {
      for (let c = 0; c < 3; c++) {
        const t = tris[q + 3 + c]!;
        tris[q + 3 + c] = tris[q + 6 + c]!;
        tris[q + 6 + c] = t;
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
  geo.computeVertexNormals();
  const body = mesh(geo, paint(s.color));
  body.name = s.bodyName;
  const g = new THREE.Group();
  g.add(body);
  const R = (s.teeth * m) / 2;
  setMM(g, {
    kind: 'gear',
    fn: 'coneBevelGear',
    teeth: s.teeth,
    module: m,
    internal: false,
    rp: R,
    ra: Lo * Math.sin(thT),
    rf: Lo * Math.sin(thR),
    width: 0.06,
    axis: 'z',
    delta: s.delta,
    apex: [0, 0, 0]
  });
  return g;
}

export interface Flat507Spec {
  teeth: number;
  module: number;
  bore: number;
  color: number;
  bodyName: string;
}

/** 허브 없는 평기어. 두께 0.040(로컬 z ±0.020), 회전축 = 로컬 z */
export function flat507(s: Flat507Spec): THREE.Group {
  const rp = (s.teeth * s.module) / 2;
  const ra = rp + s.module;
  const rf = rp - 1.25 * s.module;
  const outline = involuteOutline(s.teeth, ra, rf, Math.PI / s.teeth);
  const shape = shapeFrom(outline);
  const hole: V2[] = [];
  for (let i = 0; i < 48; i++) hole.push([Math.cos((i / 48) * TAU) * s.bore, Math.sin((i / 48) * TAU) * s.bore]);
  shape.holes.push(pathFrom(hole));
  const body = mesh(extrude(shape, 0.04, 0.001), paint(s.color));
  body.name = s.bodyName;
  const g = new THREE.Group();
  g.add(body);
  setMM(g, { kind: 'gear', fn: 'spurGear', teeth: s.teeth, module: s.module, internal: false, rp, ra, rf, width: 0.04, axis: 'z' });
  return g;
}

export interface State507 {
  /** 팔의 각 */
  n: number;
  /** E·D 의 각 */
  e: number;
  /** H·A 의 각 */
  h: number;
  /** C 의 각 */
  c: number;
  /** F·G 의 팔에 대한 자전 */
  fg: number;
}

export function state507(t: number): State507 {
  const n = (TAU * t) / K507.PERIOD;
  return { n, e: n / 2500, h: -n / 2500, c: n / 25000, fg: (61 / 49) * (n - n / 2500) };
}

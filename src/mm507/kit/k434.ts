// 434 푸르네이롱 터빈 키트 — 고정 안내 날개(초록)·도는 바퀴 날개(주황)의 굽은 윤곽, 물 입자 네 조각 길, 화살표.
// 설계표 docs/mm507-sheets/434.md. 바퀴 각 θ 하나만 시간표, 입자·바퀴 모두 시간 t 만의 닫힌 식.
import * as THREE from 'three';
import { glow } from '../../models/materials';
import { annularSector, mesh } from '../../models/parts/geom';

export const K434 = {
  O: [0, 1.74] as [number, number],
  OMEGA: 0.628319,
  PERIOD: 10,
  TB: 0.555556,
  KG: 80,
  RG: [0.44, 0.9] as [number, number],
  RW: [0.93, 1.4] as [number, number],
  TH: 0.035,
  AGE: 3.333333,
  C_I: [0.007778, 0.146667, 0.285556, 0.424444],
  LANES_Z: [-0.04, 0.02],
  ENDS: [0.58, 1.805, 2.745, 2.985],
  SUPPLY: [
    [1.75, 0.25, 0.3],
    [1.75, 1.74, 0.3],
    [0.1, 1.74, 0.3]
  ] as [number, number, number][]
};

const D2R = Math.PI / 180;

export interface State434 {
  theta: number;
}

/** 바퀴 각(rad, 시계 = 음수) */
export function state434(t: number): State434 {
  return { theta: -K434.OMEGA * t };
}

/** 안내 날개 i 중심선의 극각(도) */
export function guideAngle434(i: number, r: number): number {
  return 43 + 45 * i - K434.KG * (r - K434.RG[0]);
}

/** 바퀴 날개 j 중심선의 극각(도, 바퀴 로컬 θ 0) */
export function bucketAngle434(j: number, r: number): number {
  const u = r - K434.RW[0];
  return 1 + 20 * j + 12 * u + 74 * u * u;
}

/** 굽은 날개 윤곽 점 목록(중심선 13 점 ± 반두께 법선) */
export function vaneOutline434(kind: 'guide' | 'bucket', idx: number): [number, number][] {
  const [r0, r1] = kind === 'guide' ? K434.RG : K434.RW;
  const N = 13;
  const c: [number, number][] = [];
  for (let k = 0; k < N; k++) {
    const r = r0 + ((r1 - r0) * k) / (N - 1);
    const a = (kind === 'guide' ? guideAngle434(idx, r) : bucketAngle434(idx, r)) * D2R;
    c.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  const outer: [number, number][] = [];
  const inner: [number, number][] = [];
  const h = K434.TH / 2;
  for (let k = 0; k < N; k++) {
    const p0 = c[Math.max(0, k - 1)]!;
    const p1 = c[Math.min(N - 1, k + 1)]!;
    const tx = p1[0] - p0[0];
    const ty = p1[1] - p0[1];
    const L = Math.hypot(tx, ty) || 1;
    const nx = -ty / L;
    const ny = tx / L;
    outer.push([c[k]![0] + nx * h, c[k]![1] + ny * h]);
    inner.push([c[k]![0] - nx * h, c[k]![1] - ny * h]);
  }
  return [...outer, ...inner.reverse()];
}

export function vane434(kind: 'guide' | 'bucket', idx: number): THREE.Shape {
  const pts = vaneOutline434(kind, idx);
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

/** 물 입자 하나(통로 i, 나이 age) — 극좌표 r, phi(도) */
export function dropPos434(i: number, age: number): { r: number; phi: number; visible: boolean } {
  const [e1, e2, e3, e4] = K434.ENDS as [number, number, number, number];
  const base = 65.5 + 45 * i;
  const phiE = base - K434.KG * (K434.RW[0] - K434.RG[0]);
  if (age < 0 || age >= e4) return { r: 0, phi: 0, visible: false };
  if (age < e1) return { r: 0.15 + 0.5 * age, phi: base, visible: true };
  if (age < e2) {
    const r = 0.44 + 0.4 * (age - e1);
    return { r, phi: base - K434.KG * (r - 0.44), visible: true };
  }
  if (age < e3) {
    const r = 0.93 + 0.5 * (age - e2);
    const u = r - 0.93;
    return { r, phi: phiE - 36 * (age - e2) + 12 * u + 74 * u * u, visible: true };
  }
  const r = 1.4 + 0.5 * (age - e3);
  const uE = 1.4 - 0.93;
  return { r, phi: phiE - 36 * (e3 - e2) + 12 * uE + 74 * uE * uE, visible: true };
}

/** 관 속 물 입자 — 길 위 거리 s (0~3.14) */
export function supplyPos434(s: number): [number, number, number] {
  const [a, b, c] = K434.SUPPLY as [[number, number, number], [number, number, number], [number, number, number]];
  const L1 = b[1] - a[1];
  if (s <= L1) return [a[0], a[1] + s, a[2]];
  return [b[0] + (c[0] - b[0]) * ((s - L1) / (b[0] - c[0])), b[1], b[2]];
}

/** +x 곧은 화살표(원점 = 꼬리). 지시선 대상이 될 수 있게 레이어 0 */
export function flowArrow434(len: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(0x2f7fe0, 0.8);
  const hl = 0.14;
  const shaft = new THREE.CylinderGeometry(0.022, 0.022, len - hl, 16);
  shaft.rotateZ(-Math.PI / 2);
  shaft.translate((len - hl) / 2, 0, 0);
  const head = new THREE.ConeGeometry(0.06, hl, 20);
  head.rotateZ(-Math.PI / 2);
  head.translate(len - hl / 2, 0, 0);
  g.add(mesh(shaft, mat), mesh(head, mat));
  return g;
}

/** 호 화살표(a1 < a0 = 시계, 머리는 a1 끝). layer 1 */
export function arcArrow434(r: number, a0Deg: number, a1Deg: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(0xd8362f, 0.85);
  const a0 = a0Deg * D2R;
  const a1 = a1Deg * D2R;
  const sec = annularSector(r - 0.015, r + 0.015, Math.min(a0, a1), Math.max(a0, a1));
  const arc = new THREE.ExtrudeGeometry(sec, { depth: 0.014, bevelEnabled: false, curveSegments: 24 });
  arc.translate(0, 0, -0.007);
  const cw = a1 < a0;
  const ex = Math.cos(a1) * r;
  const ey = Math.sin(a1) * r;
  const tx = cw ? Math.sin(a1) : -Math.sin(a1);
  const ty = cw ? -Math.cos(a1) : Math.cos(a1);
  const head = new THREE.ConeGeometry(0.05, 0.14, 16);
  head.rotateZ(-Math.PI / 2); // +x 향함
  head.rotateZ(Math.atan2(ty, tx));
  head.translate(ex, ey, 0);
  g.add(mesh(arc, mat), mesh(head, mat));
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  return g;
}

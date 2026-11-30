// 386 접이식 서재 사다리 전용 키트 — 상수·구동 식(phi386)·반원 옆판(홈 구간 압출)·스타디움 가로대·사다리 한 틀.
// 설계표 docs/mm507-sheets/386.md 의 치수 그대로.
import * as THREE from 'three';
import { steel, paint, wood } from '../../models/materials';
import { circlePath, extrude, mesh, merge, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';

const D2R = Math.PI / 180;

export const K386 = {
  L: 0.56, // 가로대 핀 사이
  E: 0.056, // 핀이 납작한 면에서 들어간 거리
  W: 0.025, // 가로대 반폭
  R: 0.13, // 반원 반지름
  PHI_C: 1.365789, // 닫힘 각(78.254°)
  YK: [0.66, 1.3, 1.94, 2.58] as number[],
  ST: 0.4071, // 홈 위 길이
  SB: 0.045, // 홈 아래 길이
  SLOT_D: 0.11,
  SLOT_Z: 0.03,
  XS: [-1.4, -0.25, 1.3] as number[],
  T: 8,
  PIN_R: 0.012,
  HOLE_R: 0.013,
  PIN_HALF: 0.1173
} as const;

const ss = (u: number): number => {
  const c = Math.min(1, Math.max(0, u));
  return c * c * (3 - 2 * c);
};

/** 가운데 사다리 펼침 각 φ(t) — 주기 8 s */
export function phi386(t: number): number {
  const tc = ((t % K386.T) + K386.T) % K386.T;
  const pc = K386.PHI_C;
  if (tc < 1) return 0;
  if (tc < 3.5) return pc * ss((tc - 1) / 2.5);
  if (tc < 4.5) return pc;
  if (tc < 7) return pc * (1 - ss((tc - 4.5) / 2.5));
  return 0;
}

export interface State386 { phi: number; dx: number; dy: number; stage: number }

/** t 에서의 자세 — 닫힌 식. stage 0 펼침 · 1 접는 중 · 2 닫힘 · 3 펴는 중 */
export function state386(t: number): State386 {
  const tc = ((t % K386.T) + K386.T) % K386.T;
  const phi = phi386(t);
  const stage = tc < 1 || tc >= 7 ? 0 : tc < 3.5 ? 1 : tc < 4.5 ? 2 : 3;
  return { phi, dx: K386.L * Math.cos(phi) - K386.L, dy: K386.L * Math.sin(phi), stage };
}

export type Slot386 = [number, number];

/**
 * 반원 옆판 — 납작한 면이 로컬 x = 0, side 'L' 이면 둥근 면이 -x, 'R' 이면 +x.
 * slots 안에서는 홈 단면(C 꼴), 그 밖은 통 단면. y 는 월드 높이 그대로(메시 위치는 x 만 옮긴다).
 */
export function stile386(side: 'L' | 'R', yBottom: number, yTop: number, slots: Slot386[], name?: string): THREE.Mesh {
  const sg = side === 'L' ? -1 : 1;
  const { R, SLOT_D, SLOT_Z } = K386;
  const N = 24;
  const arc = (): V2[] => {
    const out: V2[] = [];
    for (let i = 0; i <= N; i++) {
      const a = side === 'L' ? (270 - (180 * i) / N) * D2R : (-90 + (180 * i) / N) * D2R;
      out.push([R * Math.cos(a), R * Math.sin(a)]);
    }
    return out;
  };
  // 통 단면: (0, -R) → 반원호 → (0, R) → 닫힘
  const full: V2[] = arc();
  // 홈 단면(C 꼴): (0, SLOT_Z) → 홈 안쪽 → (0, -SLOT_Z) → (0, -R) → 반원호 → (0, R) → 닫힘
  const slot: V2[] = [[0, SLOT_Z], [sg * SLOT_D, SLOT_Z], [sg * SLOT_D, -SLOT_Z], [0, -SLOT_Z], ...arc()];
  const sorted = [...slots].sort((a, b) => a[0] - b[0]);
  const geos: THREE.BufferGeometry[] = [];
  const piece = (y0: number, y1: number, pts: V2[]): void => {
    if (y1 - y0 < 1e-6) return;
    const g = extrude(shapeFrom(pts), y1 - y0, 0);
    g.rotateX(-Math.PI / 2);
    g.translate(0, (y0 + y1) / 2, 0);
    geos.push(g);
  };
  let y = yBottom;
  for (const [s0, s1] of sorted) {
    piece(y, s0, full);
    piece(s0, s1, slot);
    y = s1;
  }
  piece(y, yTop, full);
  const m = mesh(merge(geos), wood(0x4a2c14));
  const mat = m.material as THREE.MeshStandardMaterial;
  mat.transparent = true;
  mat.opacity = 0.6;
  mat.depthWrite = false;
  if (name) m.name = name;
  return m;
}

/** 가로대 — 왼쪽 구멍 중심이 원점, +x 로 L 만큼 뻗음. z 두께 0.05, 구멍 둘 */
export function rung386(name?: string): THREE.Mesh {
  const { L, W, HOLE_R } = K386;
  const shape = stadiumShape(0, 0, L, 0, W);
  shape.holes.push(circlePath(0, 0, HOLE_R), circlePath(L, 0, HOLE_R));
  const m = mesh(extrude(shape, 2 * W, 0.002), paint(0xf2b619));
  if (name) m.name = name;
  return m;
}

export function pin386(name?: string): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(K386.PIN_R, K386.PIN_R, 2 * K386.PIN_HALF, 20);
  geo.rotateX(Math.PI / 2);
  const m = mesh(geo, steel());
  if (name) m.name = name;
  return m;
}

export interface Ladder386Names {
  stileL: string;
  stileR: string;
  rung: (k: number) => string;
  pinL: (k: number) => string;
  pinR: (k: number) => string;
}

export interface Ladder386 {
  group: THREE.Group;
  /** 오른쪽 옆판 그룹(핀 넷이 자식) */
  right: THREE.Group;
  rungs: THREE.Mesh[];
}

/** 사다리 한 틀 — 왼쪽 면 x = X. 옆판 둘·가로대 넷·핀 여덟. phi 자세로 놓는다 */
export function ladder386(X: number, phi: number, names: Ladder386Names): Ladder386 {
  const { L, E, YK, ST, SB } = K386;
  const g = new THREE.Group();
  const left = stile386('L', 0.18, 3.04, YK.map((y) => [y - SB, y + ST] as Slot386), names.stileL);
  left.position.x = X;
  g.add(left);

  const right = new THREE.Group();
  const stR = stile386('R', 0.21, 2.68, YK.map((y) => [y - ST, y + SB] as Slot386), names.stileR);
  stR.position.x = X + L - 2 * E;
  right.add(stR);
  g.add(right);

  const rungs: THREE.Mesh[] = [];
  YK.forEach((y, i) => {
    const k = i + 1;
    const r = rung386(names.rung(k));
    r.position.set(X - E, y, 0);
    r.rotation.z = phi;
    g.add(r);
    rungs.push(r);
    const pf = pin386(names.pinL(k));
    pf.position.set(X - E, y, 0);
    g.add(pf);
    const pm = pin386(names.pinR(k));
    pm.position.set(X - E + L, y, 0);
    right.add(pm);
  });
  right.position.set(L * Math.cos(phi) - L, L * Math.sin(phi), 0);
  return { group: g, right, rungs };
}

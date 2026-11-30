// 425 편심 회전 기관 전용 키트 — 상수 K425, 닫힌 식 자세(state425), 초승달 방 다각형(crescent425), 반원 끝 칸막이 D, 나선 용수철.
// 설계표 docs/mm507-sheets/425.md 의 치수·식 그대로. 편심 방향 u(t) = −90° − 60°·t 하나만 시간표(시계 방향, 주기 6 초).
import * as THREE from 'three';
import { brass, castIron, copper, darkSteel, ghost, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, polygonFace, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const PI = Math.PI;
const DEG = PI / 180;

export const K425 = {
  B: [0, 1.4] as V2,
  R_BORE: 0.85,
  R_OUT: 1.0,
  E: 0.192,
  RC: 0.655,
  R_NOSE: 0.05,
  GAP: 0.003,
  D_LEN: 0.55,
  CEIL: 2.95,
  PERIOD: 6,
  /** 들어오는·나가는 구멍의 각 범위(°) */
  PORT_IN: [76, 86.5] as V2,
  PORT_OUT: [93.5, 104] as V2,
  /** 칸막이 홈 가장자리(°) — 오른쪽 방은 86.5° 에서, 왼쪽 방은 93.5° 에서 끝난다 */
  SLOT: [86.5, 93.5] as V2
};

const [BX, BY] = K425.B;
const REACH = K425.RC + K425.R_NOSE + K425.GAP;

const arcPts = (r: number, a0: number, a1: number, stepDeg: number, includeEnds = false): V2[] => {
  const n = Math.max(1, Math.round(Math.abs(a1 - a0) / stepDeg));
  const out: V2[] = [];
  for (let i = includeEnds ? 0 : 1; i <= (includeEnds ? n : n - 1); i++) {
    const a = (a0 + ((a1 - a0) * i) / n) * DEG;
    out.push([BX + r * Math.cos(a), BY + r * Math.sin(a)]);
  }
  return out;
};

/** 실린더 A 바깥 윤곽(설계표 순서) */
export const OUTLINE: V2[] = [
  [0.32, 2.6],
  [0.098, 2.6],
  [0.098, 3.02],
  [-0.098, 3.02],
  [-0.098, 2.6],
  [-0.32, 2.6],
  [-0.32, 2.3474],
  ...arcPts(K425.R_OUT, 108.66, 431.34, 3, false)
];
/** 구멍(통 속 + D 홈 + 굴뚝 속) */
export const HOLE: V2[] = [
  [0.052, 2.95],
  [-0.052, 2.95],
  [-0.052, 2.2484],
  ...arcPts(K425.R_BORE, 93.51, 446.49, 3, false)
];

// ───────────── 닫힌 식 ─────────────

export interface State425 {
  /** 편심 방향(rad, 풀어쓴 값 — 시계 방향이라 줄어듦) */
  u: number;
  /** 0~360° */
  uDeg: number;
  c: V2;
  yn: number;
  inletOpen: boolean;
  outletOpen: boolean;
  /** 닿는 점이 칸막이 홈 아래에 있는 순간 — 통 속 초승달이 이어진 한 덩어리 */
  inSlot: boolean;
}

export function state425(t: number): State425 {
  const u = (-90 - (360 * t) / K425.PERIOD) * DEG;
  const uDeg = ((((u / DEG) % 360) + 360) % 360);
  const c: V2 = [BX + K425.E * Math.cos(u), BY + K425.E * Math.sin(u)];
  const yn = c[1] + Math.sqrt(REACH * REACH - c[0] * c[0]);
  const [i0, i1] = K425.PORT_IN;
  const [o0, o1] = K425.PORT_OUT;
  return {
    u,
    uDeg,
    c,
    yn,
    inletOpen: !(uDeg >= i0 && uDeg <= o0),
    outletOpen: !(uDeg >= i1 && uDeg <= o1),
    inSlot: uDeg > K425.SLOT[0] && uDeg < K425.SLOT[1]
  };
}

/** C 안쪽 경계: B 에서 각 a(rad) 방향으로 간 편심 원까지의 거리 */
export function innerR425(c: V2, a: number): number {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const qx = c[0] - BX;
  const qy = c[1] - BY;
  const dq = dx * qx + dy * qy;
  return dq + Math.sqrt(K425.RC * K425.RC - (qx * qx + qy * qy) + dq * dq);
}

/** 초승달 방 다각형 점 — a0(°)에서 a1(°)까지(시계 방향이면 a1 < a0), 바깥 0.85 점들과 안쪽 s_C 점들 */
export function crescent425(c: V2, a0: number, a1: number, stepDeg = 2): { outer: V2[]; inner: V2[] } {
  const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / stepDeg));
  const outer: V2[] = [];
  const inner: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (a0 + ((a1 - a0) * i) / n) * DEG;
    const s = innerR425(c, a);
    outer.push([BX + K425.R_BORE * Math.cos(a), BY + K425.R_BORE * Math.sin(a)]);
    inner.push([BX + s * Math.cos(a), BY + s * Math.sin(a)]);
  }
  return { outer, inner };
}

// ───────────── 도우미 ─────────────

const boxG = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry =>
  new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

/** z 방향으로 z0~z1 에 놓인 압출(extrude 는 가운데 정렬이라 옮김) */
const extrudeZ = (shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry => extrude(shape, z1 - z0).translate(0, 0, (z0 + z1) / 2);

const named = <T extends THREE.Object3D>(o: T, name: string): T => {
  o.name = name;
  return o;
};

const discShape = (r: number, holeR = 0): THREE.Shape => {
  const s = new THREE.Shape();
  s.absarc(BX, BY, r, 0, 2 * PI, false);
  if (holeR > 0) s.holes.push(circlePath(BX, BY, holeR));
  return s;
};

// ───────────── 고정 부품 ─────────────

export function basePlate425(): THREE.Mesh {
  return named(mesh(boxG(-1.1, 1.1, 0.18, 0.3, -0.21, 0.15), castIron()), 'basePlate');
}

/** 발 셋 — 앞면은 실린더 앞면(0.15)보다 0.002 물러서고 뒷면도 0.002 안으로 */
export function feet425(): THREE.Mesh {
  const z0 = -0.208;
  const z1 = 0.148;
  return named(
    mesh(merge([boxG(0.55, 0.95, 0.3, 0.7, z0, z1), boxG(-0.95, -0.55, 0.3, 0.7, z0, z1), boxG(-0.3, 0.3, 0.3, 0.47, z0, z1)]), castIron()),
    'feet'
  );
}

export function cylinderA425(): THREE.Mesh {
  const s = shapeFrom(OUTLINE);
  s.holes.push(new THREE.Path(HOLE.map(([x, y]) => new THREE.Vector2(x, y))));
  return named(mesh(extrudeZ(s, -0.15, 0.15), castIron({ color: 0x69717a })), 'cylinderA'); // 판정: 받침·발과 구분되게 조금 밝은 회색
}

/** 뒤 덮개: 철 몸통(z −0.21 ~ −0.152) + 밝은 회색 앞판(−0.152 ~ −0.15) + 축 보스 */
export function backCover425(): THREE.Group {
  const g = new THREE.Group();
  const shapes = (): THREE.Shape[] => [
    discShape(K425.R_OUT, 0.102),
    shapeFrom([[-0.32, 2.2], [0.32, 2.2], [0.32, 2.6], [-0.32, 2.6]]),
    shapeFrom([[-0.098, 2.6], [0.098, 2.6], [0.098, 3.02], [-0.098, 3.02]])
  ];
  const iron = merge(shapes().map((s) => extrudeZ(s, -0.21, -0.152)));
  g.add(named(mesh(iron, castIron()), 'backCover'));
  const face = merge(shapes().map((s) => extrudeZ(s, -0.152, -0.15)));
  g.add(named(mesh(face, paint(0x8a8f96)), 'backCoverFace'));
  const boss = lathe(tubeProfile(0.102, 0.16, -0.25, -0.21), 48).rotateX(PI / 2).translate(BX, BY, 0);
  g.add(named(mesh(boss, castIron()), 'bossBack'));
  return g;
}

/** 통로 띠 — 통 벽 76°~86.5° 입구에서 위 관까지(나감은 x 를 뒤집음) */
export function port425(inlet: boolean): THREE.Mesh {
  const base: V2[] = [[0.2056, 2.2248], [0.052, 2.2484], [0.1, 2.4], [0.1, 2.6], [0.2, 2.6], [0.2, 2.4]];
  const pts = inlet ? base : base.map(([x, y]) => [-x, y] as V2);
  const m = mesh(polygonFace(pts).translate(0, 0, 0.152), paint(0x1d2633));
  m.castShadow = false;
  return named(m, inlet ? 'portIn' : 'portOut');
}

function pipeMesh(inlet: boolean): THREE.Mesh {
  const x = inlet ? 0.15 : -0.15;
  const body = lathe([[0, 2.6], [0.045, 2.6], [0.045, 2.85], [0, 2.85]], 32).translate(x, 0, 0);
  const ring = lathe(tubeProfile(0.045, 0.08, 2.85, 2.88), 32).translate(x, 0, 0);
  // 반투명 0.6 — 0.6 미만이면 이름표 지시선 대상에서 빠진다(설계표 0.5 에서 0.6 으로)
  const mat = inlet ? copper() : darkSteel();
  mat.transparent = true;
  mat.opacity = 0.6;
  mat.depthWrite = false;
  return named(mesh(merge([body, ring]), mat), inlet ? 'steamInlet' : 'exhaustPipe');
}
export const steamInlet425 = (): THREE.Mesh => pipeMesh(true);
export const exhaustPipe425 = (): THREE.Mesh => pipeMesh(false);

// ───────────── 도는 부품 ─────────────

/** 축 B(그룹, B 자리) — 몸통 z −0.25 ~ 0.155, 앞 끝 키 표시, 앞 끝 둘레 링 */
export function shaft425(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'shaftB';
  g.position.set(BX, BY, 0);
  const body = new THREE.CylinderGeometry(0.1, 0.1, 0.405, 40).rotateX(PI / 2).translate(0, 0, -0.0475);
  g.add(named(mesh(body, steel()), 'shaftBody'));
  g.add(named(mesh(boxG(-0.01, 0.01, 0.01, 0.09, 0.154, 0.16), paint(0xf2b619)), 'shaftKey'));
  const ring = lathe(tubeProfile(0.098, 0.15, 0.145, 0.147), 48).rotateX(PI / 2);
  g.add(named(mesh(ring, darkSteel()), 'shaftRing'));
  return g;
}

/** 편심 C — 지름 1.31 놋쇠 원판. 그룹 로컬에서 y −0.192 자리가 가운데(t = 0 에서 패킹이 맨 아래) */
export function eccentric425(): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(K425.RC, K425.RC, 0.29, 96).rotateX(PI / 2).translate(0, -K425.E, 0);
  return named(mesh(geo, brass()), 'eccentricC');
}

export function packing425(): THREE.Mesh {
  return named(mesh(boxG(-0.03, 0.03, -0.847, -0.807, -0.14, 0.148), steel()), 'packing');
}

// ───────────── 칸막이 D · 용수철 ─────────────

/** 칸막이 D(그룹, 원점 = 끝 반원 중심) — 막대 폭 0.10 · 길이 0.55 + 아래 반원, 앞면 빗금 셋 */
export function abutment425(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'abutmentD';
  const pts: V2[] = [[0.05, K425.D_LEN], [-0.05, K425.D_LEN], [-0.05, 0]];
  for (let a = 180 + 7; a < 360; a += 7) pts.push([0.05 * Math.cos(a * DEG), 0.05 * Math.sin(a * DEG)]);
  pts.push([0.05, 0]);
  g.add(named(mesh(extrudeZ(shapeFrom(pts), -0.145, 0.145), paint(0xc0392b)), 'abutmentBody'));
  const hatch = merge(
    [0.15, 0.3, 0.45].map((y) => boxG(-0.05, 0.05, -0.004, 0.004, 0.145, 0.147).rotateZ(PI / 4).translate(0, y, 0))
  );
  g.add(named(mesh(hatch, paint(0x7a1f17)), 'abutmentHatch'));
  return g;
}

/** 나선 용수철(길이 1 — scale.y 로 늘임): 반지름 0.035, 철사 0.008 */
export function coil425(turns: number, r: number, wire: number): THREE.Mesh {
  const n = turns * 24;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const a = 2 * PI * turns * s;
    pts.push(new THREE.Vector3(r * Math.cos(a), s, r * Math.sin(a)));
  }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, wire, 8, false);
  return named(mesh(geo, steel()), 'spring');
}

// ───────────── 증기 방 색판 ─────────────

const MAXPTS = 184;

/** 방 색판 — 매 프레임 모양을 다시 쓰는 띠(안쪽 경계 ↔ 바깥 0.85). 쓰지 않는 점은 끝 점에 접어 둔다 */
export function chamberPlate425(name: string, mat: THREE.Material): THREE.Mesh {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXPTS * 2 * 3), 3));
  const nrm = new Float32Array(MAXPTS * 2 * 3);
  for (let i = 0; i < MAXPTS * 2; i++) nrm[i * 3 + 2] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  const idx: number[] = [];
  for (let i = 0; i < MAXPTS - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(BX, BY, -0.148), 1);
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  m.frustumCulled = false;
  m.renderOrder = 1;
  return m;
}

/** 색판 모양 갱신 — a0(°)에서 spanDeg 만큼 시계 방향. 넓이 반환 */
export function setPlate425(plate: THREE.Mesh, c: V2, a0: number, spanDeg: number): number {
  const pos = plate.geometry.getAttribute('position') as THREE.BufferAttribute;
  const span = Math.max(0, Math.min(spanDeg, 360));
  const { outer, inner } = crescent425(c, a0, a0 - span, 2);
  const n = Math.min(outer.length, MAXPTS);
  const z = -0.148;
  let area = 0;
  for (let i = 0; i < MAXPTS; i++) {
    const k = Math.min(i, n - 1);
    pos.setXYZ(i * 2, outer[k]![0], outer[k]![1], z);
    pos.setXYZ(i * 2 + 1, inner[k]![0], inner[k]![1], z);
    if (i < n - 1) {
      const [ox0, oy0] = outer[i]!;
      const [ox1, oy1] = outer[i + 1]!;
      const [ix0, iy0] = inner[i]!;
      const [ix1, iy1] = inner[i + 1]!;
      // 두 삼각형 넓이(절댓값)
      area += Math.abs((ox1 - ox0) * (iy0 - oy0) - (oy1 - oy0) * (ix0 - ox0)) / 2 + Math.abs((ix1 - ix0) * (oy1 - iy0) - (iy1 - iy0) * (ox1 - ix0)) / 2;
    }
  }
  pos.needsUpdate = true;
  return area;
}

/** 방 재질: 흰 새 증기 / 막힘(연회색 푸른빛) / 배기(짙은 남색) */
export function plateMats425(): { fresh: THREE.MeshStandardMaterial; blocked: THREE.MeshStandardMaterial; exhaust: THREE.MeshStandardMaterial } {
  const mk = (color: number, emissive: number, ei: number): THREE.MeshStandardMaterial => {
    const m = ghost(color, 0.6);
    m.side = THREE.DoubleSide;
    m.emissive.set(emissive);
    m.emissiveIntensity = ei;
    return m;
  };
  return { fresh: mk(0xffffff, 0xffffff, 0.4), blocked: mk(0xc9d3de, 0x000000, 0), exhaust: mk(0x2f3e55, 0x000000, 0) };
}

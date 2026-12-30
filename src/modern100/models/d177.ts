// 177 돌아서는 배 추진기 — 예인선 배꼬리 바닥에 달린 돌아서는 추진기(Z드라이브).
// 엔진 가로축 → 꺾인 기어 1쌍 → 세로축 → 꺾인 기어 2쌍 → 프로펠러축. 조종 모터가 큰 기어 고리를 돌리면
// 아래유닛(기둥 + 기어 상자 + 물길 통 + 프로펠러)이 세로축 둘레를 통째로 돌아 물을 미는 방향이 바뀐다.
// 설계표 docs/modern100-sheets/177.md 「업그레이드 결과」 · 식 kit/k177.ts.
// 좌표: −x 뱃머리, +x 배꼬리, y 위, +z 배의 왼쪽(카메라 쪽). 추진기 부품은 세로축을 원점으로 한 driveG 로컬.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { leaderTo, setMM, tag } from '../../mm507/kit';
import { bronze, castIron, darkSteel, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import {
  TAU,
  circlePts,
  creased,
  extrude,
  hexPrism,
  lathe,
  loft,
  merge,
  mesh,
  polygonFace,
  rodProfile,
  shapeFrom,
  stadiumShape,
  tint,
  tubeProfile,
  type V2
} from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k177';

type V3 = [number, number, number];
const PI = Math.PI;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────────── 큰 치수 ─────────────
const XS = 1.2; //    세로축(= 조종축)의 배 위 자리
const PIVOT = -0.3; // 배가 돌아 보이는 중심
const PY = 0.62; //   프로펠러축 높이 = 아래 꺾인 기어 쌍의 꼭짓점
const AY = 1.44; //   엔진축 높이 = 위 꺾인 기어 쌍의 꼭짓점
const POD_R = 0.145;
const TUBE_IN = 0.095;
const TUBE_R = 0.118;
const PROP_X = 0.335;
const PROP_R = 0.283;
const RING_Y0 = 1.172;
const RING_Y1 = 1.212;
const PIN_X = (K.MR * (K.ZR + K.ZP)) / 2; // 0.27
const SEA = 1.44; //  물 높이
const WATER_Z = -0.88;

// ───────────── 모양 도우미 ─────────────
/** 점 격자 → 면. (i 방향) × (j 방향) 이 바깥 */
function grid(rows: V3[][], flip = false, crease = 40): THREE.BufferGeometry {
  const pos: number[] = [];
  const tri = (a: V3, b: V3, c: V3): void => {
    const p = flip ? [a, c, b] : [a, b, c];
    for (const q of p) pos.push(...q);
  };
  for (let i = 0; i < rows.length - 1; i++) {
    const A = rows[i]!;
    const B = rows[i + 1]!;
    for (let j = 0; j < A.length - 1; j++) {
      tri(A[j]!, B[j]!, B[j + 1]!);
      tri(A[j]!, B[j + 1]!, A[j + 1]!);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return creased(g, crease);
}

/** 둥근 사각형(겹친 점 없이) */
function rrect(x0: number, y0: number, x1: number, y1: number, r: number): THREE.Shape {
  const pts: V2[] = [];
  for (const [cx, cy, a0] of [
    [x1 - r, y0 + r, -PI / 2],
    [x1 - r, y1 - r, 0],
    [x0 + r, y1 - r, PI / 2],
    [x0 + r, y0 + r, PI]
  ] as V3[]) {
    for (let k = 0; k <= 8; k++) pts.push([cx + r * Math.cos(a0 + (PI / 16) * k), cy + r * Math.sin(a0 + (PI / 16) * k)]);
  }
  return shapeFrom(pts);
}

/** 위에서 본 모양(X = x, Y = z)을 y0 ~ y1 두께로 */
function flat(shape: THREE.Shape, y0: number, y1: number, c = 0.004, segs = 32): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, c, segs, 2);
  g.rotateX(PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 둥근 상자 */
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 0.03, c = 0.006): THREE.BufferGeometry =>
  flat(rrect(x0, z0, x1, z1, r), y0, y1, c);

/** 단면(반지름, 축 방향)을 x 축 둘레로 */
function latheX(p: V2[], segs = 48, a0 = 0, len = TAU): THREE.BufferGeometry {
  const g = lathe(p, segs, a0, len);
  g.rotateZ(-PI / 2);
  return g;
}

interface Cut {
  back: THREE.BufferGeometry;
  front: THREE.BufferGeometry;
  face: THREE.BufferGeometry;
}
/**
 * 회전체를 z ≤ 0 반쪽(뒤)·z ≥ 0 반쪽(앞)·잘린 면으로 나눈다.
 * gap: 한쪽(축이 y 면 −x, 축이 x 면 위)을 이 각만큼 비운다 — 축이나 기둥이 지나는 자리.
 */
function cutLathe(p: V2[], axis: 'x' | 'y', gap = 0): Cut {
  const L = axis === 'x' ? latheX : lathe;
  const back = L(p, 40, PI / 2, PI - gap);
  const front = L(p, 40, 1.5 * PI + gap, PI - gap);
  const closed = p[0]![0] === p[p.length - 1]![0] && p[0]![1] === p[p.length - 1]![1] ? p.slice(0, -1) : p;
  const at = (s: number): V2[] => closed.map(([r, a]) => (axis === 'x' ? [a, s * r] : [s * r, a]) as V2);
  const faces = [polygonFace(at(axis === 'x' ? -1 : 1))];
  if (gap === 0) faces.push(polygonFace(at(axis === 'x' ? 1 : -1)));
  const face = merge(faces);
  return { back: merge([back, face.clone()]), front: capFront(front, face), face: face.translate(0, 0, 0.0008) };
}
/** 앞쪽 반의 가운데 면을 막는다(앞을 보는 면 face 를 뒤집어 붙임 — 속이 빈 껍데기가 되지 않게) */
function capFront(front: THREE.BufferGeometry, face: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = face.getAttribute('position');
  const pos: number[] = [];
  for (let i = 0; i < p.count; i += 3) for (const k of [0, 2, 1]) pos.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k));
  const back = new THREE.BufferGeometry();
  back.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  back.computeVertexNormals();
  return merge([front, back]);
}
function joinCuts(cs: Cut[]): Cut {
  return { back: merge(cs.map((c) => c.back)), front: merge(cs.map((c) => c.front)), face: merge(cs.map((c) => c.face)) };
}

/** 아래 끝이 가로 원통(반지름 podR, 중심 높이 PY)에 얹히는 세로 관 */
function saddleTube(rIn: number, rOut: number, yTop: number, podR: number): Cut {
  const yb = (r: number, a: number): number => PY + Math.sqrt(podR * podR - (r * Math.cos(a)) ** 2) - 0.006;
  const half = (a0: number): THREE.BufferGeometry => {
    const rows: V3[][] = [];
    for (let i = 0; i <= 36; i++) {
      const a = a0 + (PI * i) / 36;
      const pt = (r: number, y: number): V3 => [r * Math.sin(a), y, r * Math.cos(a)];
      rows.push([pt(rOut, yb(rOut, a)), pt(rOut, yTop), pt(rIn, yTop), pt(rIn, yb(rIn, a)), pt(rOut, yb(rOut, a))]);
    }
    return grid(rows);
  };
  const b = PY + podR - 0.006;
  const sec = (s: number): THREE.BufferGeometry =>
    polygonFace([
      [s * rIn, b],
      [s * rOut, b],
      [s * rOut, yTop],
      [s * rIn, yTop]
    ]);
  const face = merge([sec(1), sec(-1)]);
  return { back: merge([half(PI / 2), face.clone()]), front: capFront(half(-PI / 2), face), face: face.translate(0, 0, 0.0008) };
}

/**
 * 꺾인(베벨) 기어 — 이가 원뿔 꼭짓점(원점)으로 모인다. 이 모양은 뒤 원뿔 위의 인벌류트.
 * A: 꼭짓점 → 기어 쪽 축 방향, C: 상대 기어와 맞닿는 쪽(A 에 수직). phase: C 에서 첫 이까지의 각.
 */
function bevelGeo(N: number, Nm: number, m: number, face: number, bore: number, phase: number, A: THREE.Vector3, C: THREE.Vector3, hubR: number, hubTo: number): THREE.BufferGeometry {
  const S = v3(0, 0, 0).crossVectors(A, C);
  const del = Math.atan2(N, Nm);
  const cd = Math.cos(del);
  const sd = Math.sin(del);
  const rp = (m * N) / 2;
  const Rc = rp / sd;
  const z0 = Rc * cd;
  const Rv = rp / cd;
  const al = (20 * PI) / 180;
  const inv = (x: number): number => Math.tan(x) - x;
  const Rb = Rv * Math.cos(al);
  const half = (h: number): number => {
    const R = Rv + h;
    const p = ((PI * cd) / (2 * N)) * 0.95;
    return (p + inv(al) - (R <= Rb ? 0 : inv(Math.acos(Rb / R)))) / cd;
  };
  const at = (h: number, a: number, s: number): V3 => {
    const r = (rp + h * cd) * s;
    const z = (z0 - h * sd) * s;
    const p = v3(0, 0, 0).addScaledVector(C, r * Math.cos(a)).addScaledVector(S, r * Math.sin(a)).addScaledVector(A, z);
    return [p.x, p.y, p.z];
  };
  const step = TAU / N;
  const pts: V2[] = []; // (h, 각)
  const hs = [-1.25, -0.95, -0.6, -0.25, 0.1, 0.45, 0.75, 1].map((x) => x * m);
  for (let i = 0; i < N; i++) {
    const c = phase + i * step;
    for (const h of hs) pts.push([h, c - half(h)]);
    pts.push([m, c]);
    for (let k = hs.length - 1; k >= 0; k--) pts.push([hs[k]!, c + half(hs[k]!)]);
    pts.push([-1.25 * m, c + step / 2]);
  }
  pts.push([pts[0]![0], pts[0]![1] + TAU]);
  const s1 = (Rc - face) / Rc;
  const hub = (r: number, z: number, a: number): V3 => {
    const p = v3(0, 0, 0).addScaledVector(C, r * Math.cos(a)).addScaledVector(S, r * Math.sin(a)).addScaledVector(A, z);
    return [p.x, p.y, p.z];
  };
  const zs = (z0 + 1.25 * m * sd) * s1;
  const zb = z0 + 2.3 * m * sd;
  // 한 줄: 작은 쪽 구멍 → 작은 쪽 이뿌리 → 이(작은 끝) → 이(큰 끝) → 뒤 원뿔 → 뒷면 → 허브 → 구멍
  const rows = pts.map(([h, a]) => [
    hub(bore, zs, a),
    at(-1.25 * m, a, s1),
    at(h, a, s1),
    at(h, a, 1),
    at(-2.3 * m, a, 1),
    hub(hubR, zb, a),
    hub(hubR, hubTo - 0.004, a),
    hub(hubR - 0.004, hubTo, a),
    hub(bore, hubTo, a)
  ]);
  return grid(rows, false, 32);
}

/** 위에서 본 평기어 */
function gearGeo(z: number, m: number, bore: number, phase: number, y0: number, y1: number): THREE.BufferGeometry {
  const rp = (m * z) / 2;
  const h = y1 - y0;
  const c = 0.003;
  const s = (rp + m - c) / (rp + m);
  const g = loft(involuteOutline(z, rp + m, rp - 1.25 * m, phase), [circlePts(bore, 48)], [
    { z: -h / 2, s },
    { z: -h / 2 + c, s: 1 },
    { z: h / 2 - c, s: 1 },
    { z: h / 2, s }
  ]);
  g.rotateX(PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 프로펠러 날개 하나(축 x, 원점은 날개 가운데) — 비틀린 나사면에 두께를 준다. +x 둘레로 돌면 물을 +x 로 민다 */
function bladeGeo(): THREE.BufferGeometry {
  const P = 0.52; // 피치
  const nr = 14;
  const nc = 14;
  const rows: V3[][] = [];
  for (let i = 0; i <= nr; i++) {
    const u = i / nr;
    const r = 0.05 + (PROP_R - 0.05) * u;
    const beta = Math.atan(P / (TAU * r));
    let c = 0.125 + 0.105 * K.smooth(u / 0.8);
    if (u > 0.82) c *= 1 - 0.16 * ((u - 0.82) / 0.18) ** 2;
    const th = 0.017 * (1 - u) + 0.0045;
    const loop: V3[] = [];
    const put = (s: number, side: number): void => {
      const n = side * th * 0.5 * Math.sqrt(Math.max(0, 1 - (2 * s) ** 2));
      const d = s * c;
      const a = (d * Math.cos(beta) + n * Math.sin(beta)) / r;
      const x = -d * Math.sin(beta) + n * Math.cos(beta);
      loop.push([x, r * Math.cos(a), r * Math.sin(a)]);
    };
    for (let k = 0; k <= nc; k++) put(-0.5 + k / nc, 1);
    for (let k = nc; k >= 0; k--) put(-0.5 + k / nc, -1);
    rows.push(loop);
  }
  // 끝막이
  const last = rows[nr]!;
  const n = last.length;
  const tip: V3[] = last.map((_, k) => {
    const a = last[k]!;
    const b = last[n - 1 - k]!;
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  });
  rows.push(tip);
  return grid(rows, true, 50);
}

/** 육각 볼트 머리들(축 y, 반지름 R 의 원 위) */
function boltRing(R: number, n: number, y: number, af: number, a0 = 0): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + (TAU * i) / n;
    out.push(hexPrism(af, af * 0.6, false, true).translate(R * Math.cos(a), y + af * 0.3, R * Math.sin(a)));
  }
  return out;
}

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// ───────────── 배 모양 ─────────────
const sm = K.smooth;
const HULL_X0 = -1.55;
const PLATE = 0.028; // 배 껍데기 두께
const HOLE = 0.158; //  배 바닥 구멍 반지름
const HULL_X1 = 2.0;
const beam = (x: number): number => {
  if (x < -0.4) return 0.8 * Math.pow(Math.max(0, 1 - ((-0.4 - x) / 1.15) ** 2), 0.55);
  if (x > 1.2) return 0.8 - 0.15 * ((x - 1.2) / 0.8) ** 2;
  return 0.8;
};
const sheer = (x: number): number => 1.86 + 0.34 * sm((0.2 - x) / 1.8);
const keel = (x: number): number => 0.98 + 0.75 * Math.max(0, (-0.85 - x) / 0.7) ** 1.7 + 0.1 * sm((x - 0.55) / 0.3) + 0.14 * sm((x - 1.72) / 0.34);
const boxy = (x: number): number => 0.4 + 0.5 * sm((-0.3 - x) / 1.1);
/** 배 옆 단면의 점: 높이 y 에서의 반폭 */
function sectionAt(x: number, y: number): V2 {
  const e = boxy(x);
  const k = keel(x);
  const H = sheer(x) - k;
  const c = Math.pow(K.clamp(1 - (y - k) / H, 0, 1), 1 / e);
  return [beam(x) * Math.pow(Math.sqrt(Math.max(0, 1 - c * c)), e), Math.max(y, k)];
}
const hullStations = ((): number[] => {
  const xs: number[] = [];
  for (let i = 0; i <= 22; i++) xs.push(HULL_X0 + 1.15 * (1 - Math.cos((PI / 2) * (i / 22))));
  for (let x = -0.3; x < HULL_X1 - 0.01; x += 0.1) if (Math.abs(x - XS) > HOLE + 0.01) xs.push(x);
  for (let k = 0; k <= 14; k++) xs.push(XS - HOLE * Math.cos((PI * k) / 14));
  xs.push(HULL_X1);
  return xs.sort((a, b) => a - b);
})();
/** 배 바닥의 구멍(받침 고리가 끼는 자리) — 그 x 에서 바닥판이 시작하는 z */
const holeZ = (x: number): number => (Math.abs(x - XS) < HOLE ? Math.sqrt(HOLE * HOLE - (x - XS) ** 2) : 0);

/** 배 껍데기 반쪽 — 바깥 띠 셋 + 안쪽 면 + 가장자리를 이은, 두께가 있는 판. side +1 왼쪽(카메라 쪽), −1 오른쪽 */
function hullHalf(side: number): THREE.BufferGeometry {
  const t = PLATE;
  const parts: THREE.BufferGeometry[] = [];
  const n = hullStations.length - 1;
  const row = (x: number, lo: number, hi: number, m: number): V3[] => {
    const a = Math.max(lo, keel(x));
    const b = Math.max(hi, a);
    return Array.from({ length: m + 1 }, (_, j) => {
      const u = j / m;
      const [z, y] = sectionAt(x, a + (b - a) * (lo < 0 ? u * u * u : u)); // 바닥 가까이는 촘촘히
      return [x, y, side * Math.max(z, holeZ(x))] as V3;
    });
  };
  const bands: [number, number, number, number][] = [
    [-1, 1.47, 26, 0xa8392f],
    [1.47, 1.52, 2, 0xeef1f4],
    [1.52, 9, 8, 0x27405f]
  ];
  for (const [lo, hi, m, color] of bands) {
    const rows = hullStations.map((x) => row(x, lo, Math.min(hi, sheer(x)), m));
    const last = rows[n]!;
    parts.push(tint(grid(rows, side < 0, 60), color));
    parts.push(tint(grid([last.map(([x, y]) => [x, y, 0] as V3), last], side > 0, 30), color)); // 배꼬리 끝판
  }
  const full = hullStations.map((x) => row(x, -1, sheer(x), 30));
  const inner = full.map((r, i) =>
    r.map(([x, y, z]) => [Math.min(x, HULL_X1 - t), Math.max(y, Math.min(keel(x) + t, sheer(x))), side * Math.max(Math.abs(z) - t, holeZ(hullStations[i]!))] as V3)
  );
  const pale = 0xd3dbe2;
  const cut = 0xf2c79b;
  const endIn = inner[n]!;
  const endOut = full[n]!;
  const mid = (r: V3[]): V3[] => r.map(([x, y]) => [x, y, 0] as V3);
  parts.push(tint(grid(inner, side > 0, 60), pale));
  parts.push(tint(grid([mid(endIn), endIn], side < 0, 30), pale));
  // 가장자리: 가운데(잘린 면) · 위 테 · 배꼬리판
  parts.push(tint(grid(full.map((r, i) => [r[0]!, inner[i]![0]!]), side > 0, 20), cut));
  parts.push(tint(grid(full.map((r, i) => [r[30]!, inner[i]![30]!]), side < 0, 20), 0x27405f));
  parts.push(tint(grid([mid(endIn), mid(endOut)], side > 0, 20), cut));
  parts.push(tint(grid([[mid(endIn)[30]!, mid(endOut)[30]!], [endIn[30]!, endOut[30]!]], side < 0, 20), 0x27405f));
  return merge(parts);
}

interface HullParts {
  far: THREE.Group;
  near: THREE.Group;
  top: THREE.Group;
}
function buildHull(): HullParts {
  const red = plastic(0xa8392f, { roughness: 0.6 });
  const navy = plastic(0x27405f, { roughness: 0.5 });
  const deckMat = paint(0x5f7f78, { roughness: 0.8, metalness: 0 });
  const halves = [1, -1].map((side) => {
    const h = new THREE.Group();
    const mat = plastic(0xffffff, { roughness: 0.6 });
    mat.vertexColors = true;
    h.add(named(mesh(hullHalf(side), mat), `hullSkin${side > 0 ? 'L' : 'R'}`));
    setMM(h, { kind: 'block' });
    return h;
  });
  // 배 옆 갈비(속을 볼 때 보인다)
  const ribs: THREE.BufferGeometry[] = [];
  for (const x of [-0.25, 0.15, 0.55, 0.95, 1.35, 1.75]) {
    const cols: V3[][] = [];
    for (let j = 0; j <= 22; j++) {
      const [z, y] = sectionAt(x, keel(x) + 0.0002 + (sheer(x) - 0.1 - keel(x)) * (j / 22) ** 2);
      const cy = 1.5;
      const q = 0.93;
      const iz = -z * q;
      const iy = cy + (y - cy) * q;
      cols.push([
        [x - 0.014, y, -z],
        [x - 0.014, iy, iz],
        [x + 0.014, iy, iz],
        [x + 0.014, y, -z]
      ]);
    }
    ribs.push(grid(cols, false, 20), grid(cols, true, 20));
  }
  const ribMat = paint(0xaab6c0, { roughness: 0.7 });
  halves[1]!.add(named(mesh(merge(ribs), ribMat), 'hullRibs'));

  // 갑판과 그 위
  const top = named(new THREE.Group(), 'topside');
  const deckRows = hullStations.map((x) => {
    const b = Math.max(0, beam(x) - PLATE + 0.004);
    const y = sheer(x) - 0.075;
    return [
      [x, y, b],
      [x, y, 0],
      [x, y, -b]
    ] as V3[];
  });
  top.add(named(mesh(grid(deckRows), deckMat), 'deck'));
  // 둘레 고무 방현재 + 난간 테
  const loop: THREE.Vector3[] = [];
  const st = hullStations.filter((_, i) => i % 2 === 0 || i > 30);
  for (const x of st) loop.push(v3(x, sheer(x) - 0.035, beam(x) + 0.012));
  loop.push(v3(HULL_X1 + 0.03, sheer(HULL_X1) - 0.035, 0.45), v3(HULL_X1 + 0.03, sheer(HULL_X1) - 0.035, 0), v3(HULL_X1 + 0.03, sheer(HULL_X1) - 0.035, -0.45));
  for (const x of [...st].reverse()) if (beam(x) > 0.02) loop.push(v3(x, sheer(x) - 0.035, -beam(x) - 0.012));
  top.add(named(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), 220, 0.042, 14, true), rubber()), 'fender'));
  // 옆구리 타이어
  const tireGeos: THREE.BufferGeometry[] = [];
  const addTire = (m: THREE.Matrix4): void => {
    tireGeos.push(new THREE.TorusGeometry(0.105, 0.045, 14, 32).applyMatrix4(m));
  };
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  for (let i = 0; i < 5; i++) {
    const x = -0.72 + i * 0.5;
    const nx = (beam(x - 0.02) - beam(x + 0.02)) / 0.04;
    for (const s of [1, -1]) {
      Q.setFromUnitVectors(v3(0, 0, 1), v3(nx, 0, s).normalize());
      addTire(M.compose(v3(x, sheer(x) - 0.17, s * (beam(x) + 0.035)), Q, v3(1, 1, 1)));
    }
  }
  for (const z of [0.33, -0.33]) {
    Q.setFromUnitVectors(v3(0, 0, 1), v3(1, 0, 0));
    addTire(M.compose(v3(HULL_X1 + 0.03, sheer(HULL_X1) - 0.17, z), Q, v3(1, 1, 1)));
  }
  top.add(named(mesh(merge(tireGeos), rubber({ color: 0x24262b })), 'tires'));
  // 선실 · 조타실
  const cream = paint(0xf3f0e6, { roughness: 0.5 });
  const house = merge([box(-1.18, 0.02, 1.76, 2.24, -0.5, 0.5, 0.16, 0.012), box(-0.98, -0.3, 2.2, 2.66, -0.37, 0.37, 0.1, 0.012)]);
  top.add(named(mesh(house, cream), 'house'));
  const orange = paint(0xe8792b, { roughness: 0.45 });
  const roofs = merge([box(-1.22, 0.06, 2.235, 2.265, -0.54, 0.54, 0.18, 0.008), box(-1.04, -0.24, 2.655, 2.69, -0.43, 0.43, 0.12, 0.01)]);
  top.add(named(mesh(roofs, orange), 'roofs'));
  const panes: THREE.BufferGeometry[] = [];
  const pane = (w: number, h: number, x: number, y: number, z: number, ry: number): void => {
    const g = extrude(rrect(-w / 2, -h / 2, w / 2, h / 2, 0.02), 0.012, 0.003, 8);
    g.rotateY(ry);
    g.translate(x, y, z);
    panes.push(g);
  };
  for (const s of [1, -1]) {
    for (const x of [-0.79, -0.49]) pane(0.23, 0.2, x, 2.5, s * 0.372, 0);
    for (const x of [-0.85, -0.55, -0.25]) pane(0.15, 0.12, x, 2.07, s * 0.502, 0);
  }
  for (const z of [-0.2, 0, 0.2]) {
    pane(0.16, 0.2, -0.982, 2.5, z, PI / 2);
    pane(0.16, 0.2, -0.298, 2.5, z, PI / 2);
  }
  top.add(named(mesh(merge(panes), plastic(0x1d2b3a, { roughness: 0.18, metalness: 0.3 })), 'windows'));
  // 굴뚝 둘, 돛대, 예인 기둥, 구명 고리
  const stacks: THREE.BufferGeometry[] = [];
  for (const s of [1, -1]) stacks.push(lathe([[0, 2.24], [0.075, 2.24], [0.07, 2.62], [0.055, 2.62], [0.055, 2.58], [0, 2.58]], 32).translate(-0.1, 0, s * 0.3));
  top.add(named(mesh(merge(stacks), navy.clone()), 'stacks'));
  const mast = merge([
    lathe(rodProfile(0.016, 2.68, 2.88, 0, 0.005), 20).translate(-0.62, 0, 0),
    lathe(rodProfile(0.008, -0.15, 0.15, 0.002, 0.002), 14).rotateX(PI / 2).translate(-0.62, 2.79, 0),
    lathe(rodProfile(0.028, 2.86, 2.92, 0.006, 0.01), 20).translate(-0.62, 0, 0)
  ]);
  top.add(named(mesh(mast, steel()), 'mast'));
  const y0 = 1.775;
  const tow: THREE.BufferGeometry[] = [];
  for (const s of [1, -1]) tow.push(lathe([[0, y0], [0.045, y0], [0.045, y0 + 0.24], [0.06, y0 + 0.25], [0.06, y0 + 0.275], [0, y0 + 0.28]], 28).translate(0.62, 0, s * 0.16));
  tow.push(lathe(rodProfile(0.032, -0.24, 0.24, 0.006, 0.006), 24).rotateX(PI / 2).translate(0.62, y0 + 0.17, 0));
  top.add(named(mesh(merge(tow), darkSteel()), 'towPost'));
  const ringG = new THREE.TorusGeometry(0.075, 0.022, 12, 32).translate(-0.68, 2.09, 0.515);
  top.add(named(mesh(ringG, orange.clone()), 'lifeRing'));
  // 선실과 그 위의 것들은 배 길이에 맞춰 한꺼번에 옮긴다
  for (const c of top.children) if (!['deck', 'fender', 'tires'].includes(c.name)) c.position.set(0.32, c.name === 'towPost' ? 0 : -0.1, 0);
  setMM(top, { kind: 'block' });

  // 배 바닥 가운데의 곧은 지느러미(배가 곧게 가게 한다)
  const fin = extrude(shapeFrom([[-0.88, 0.99], [-0.6, 0.8], [0.35, 0.8], [0.62, 0.99]]), 0.05, 0.01, 4);
  halves[1]!.add(named(mesh(fin, red.clone()), 'keelFin'));
  return { near: named(halves[0]!, 'hullL'), far: named(halves[1]!, 'hullR'), top };
}

/** 배 엔진(6기통) + 받침 틀 */
function buildEngine(): THREE.Group {
  const g = named(new THREE.Group(), 'engine');
  const grey = paint(0x6f8794, { roughness: 0.5, metalness: 0.2 });
  const prof = shapeFrom([[-0.08, 1.2], [0.08, 1.2], [0.12, 1.26], [0.15, 1.36], [0.15, 1.5], [0.1, 1.6], [-0.1, 1.6], [-0.15, 1.5], [-0.15, 1.36], [-0.12, 1.26]]);
  const along = (geo: THREE.BufferGeometry, x: number): THREE.BufferGeometry => geo.rotateY(PI / 2).translate(x, 0, 0);
  const parts = [along(extrude(prof, 0.6, 0.01), 0.28)];
  parts.push(latheX([[0, 0.55], [0.19, 0.55], [0.2, 0.56], [0.2, 0.625], [0.19, 0.635], [0.07, 0.65], [0, 0.65]], 48).translate(0, AY, 0));
  g.add(named(mesh(merge(parts), grey), 'engineBlock'));
  const covers: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) covers.push(box(0.005 + i * 0.093, 0.088 + i * 0.093, 1.595, 1.67, -0.075, 0.075, 0.02, 0.008));
  g.add(named(mesh(merge(covers), paint(0xd9dee4, { roughness: 0.4 })), 'engineCovers'));
  const pipes: THREE.BufferGeometry[] = [lathe(rodProfile(0.032, 0.0, 0.56, 0.008, 0.008), 24).rotateZ(-PI / 2).translate(0, 1.52, 0.2)];
  for (let i = 0; i < 6; i++) pipes.push(lathe(rodProfile(0.018, 0.12, 0.2), 16).rotateX(PI / 2).translate(0.047 + i * 0.093, 1.52, 0));
  g.add(named(mesh(merge(pipes), castIron()), 'exhaust'));
  const rails: THREE.BufferGeometry[] = [];
  for (const s of [1, -1]) {
    rails.push(box(-0.06, 0.56, 1.004, 1.3, s * 0.165 - 0.022, s * 0.165 + 0.022, 0.015));
  }
  g.add(named(mesh(merge(rails), paint(0x9aa8b3, { roughness: 0.6 })), 'engineBed'));
  setMM(g, { kind: 'block' });
  return g;
}

/** 물 덩어리 한 개(윗면은 잔물결, 앞면·오른면은 잘라 보인 물속) */
function waterBlock(x0: number, x1: number, z0: number, z1: number, right: boolean): { top: THREE.BufferGeometry; side: THREE.BufferGeometry } {
  const h = (x: number, z: number): number => SEA + 0.012 * Math.sin(5.1 * x + 1.7 * z) + 0.009 * Math.sin(3.3 * z - 6.7 * x) + 0.006 * Math.sin(9 * z + 4 * x);
  const nx = Math.ceil((x1 - x0) * 16);
  const nz = Math.ceil((z1 - z0) * 16);
  const topRows: V3[][] = [];
  for (let i = 0; i <= nx; i++) {
    const x = x0 + ((x1 - x0) * i) / nx;
    topRows.push(Array.from({ length: nz + 1 }, (_, j) => {
      const z = z1 - ((z1 - z0) * j) / nz;
      return [x, h(x, z), z] as V3;
    }));
  }
  const col = (x: number, z: number): V3[] => Array.from({ length: 9 }, (_, j) => [x, 0.002 + (h(x, z) - 0.002) * (j / 8), z] as V3);
  const faces = [grid(Array.from({ length: nx + 1 }, (_, i) => col(x0 + ((x1 - x0) * i) / nx, z1)))];
  if (right) faces.push(grid(Array.from({ length: nz + 1 }, (_, i) => col(x1, z1 - ((z1 - z0) * i) / nz))));
  const side = merge(faces);
  // 깊을수록 짙게
  const p = side.getAttribute('position');
  const c = new Float32Array(p.count * 3);
  const a = new THREE.Color(0x4f9fc6);
  const b = new THREE.Color(0xa9dcec);
  const q = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    q.copy(a).lerp(b, Math.min(1, p.getY(i) / SEA));
    c.set([q.r, q.g, q.b], i * 3);
  }
  side.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return { top: grid(topRows, false, 60), side };
}

interface TagDef {
  st: number;
  text: string;
  target: THREE.Object3D;
  k: number;
  p: V3;
  /** 아래유닛과 함께 도는 이름표 */
  pod?: boolean;
  still?: boolean;
}

export default function buildD177(): ModernModel {
  const g = new THREE.Group();
  const boatG = named(new THREE.Group(), 'boat');
  boatG.position.x = PIVOT;
  const inBoat = new THREE.Group();
  inBoat.position.x = -PIVOT;
  boatG.add(inBoat);
  g.add(boatG);

  // ───────────── 재질 ─────────────
  const matUnit = paint(0xf2b619, { roughness: 0.4, metalness: 0.15 }); // 통째로 도는 아래유닛
  const matFixed = paint(0x8fa0ad, { roughness: 0.5, metalness: 0.2 }); // 배에 붙은 틀
  const matCut = paint(0xf2c79b, { roughness: 0.7, metalness: 0 });
  const matIn = paint(0x2f7fd8, { roughness: 0.32, metalness: 0.35 }); // 가로축
  const matVert = paint(0x2f9e6b, { roughness: 0.32, metalness: 0.35 }); // 세로축
  const matProp = bronze({ color: 0xc98a45, roughness: 0.28 }); // 프로펠러축
  const matBolt = darkSteel();
  const matBearing = steel();

  // ───────────── 배 ─────────────
  const hull = buildHull();
  inBoat.add(hull.far, hull.near, hull.top);
  const engine = buildEngine();
  inBoat.add(engine);

  // ───────────── 물 ─────────────
  const waterG = named(new THREE.Group(), 'water');
  const matTop = plastic(0x4b9cc4, { roughness: 0.22 });
  const matSide = plastic(0xffffff, { roughness: 0.6 });
  matSide.vertexColors = true;
  const wBack = waterBlock(-1.8, 2.2, -1.5, WATER_Z, true);
  const wBow = waterBlock(-1.8, -0.1, WATER_Z, 1.0, true);
  const bowWater = named(new THREE.Group(), 'waterBow');
  waterG.add(mesh(wBack.top, matTop), mesh(wBack.side, matSide));
  bowWater.add(mesh(wBow.top, matTop), mesh(wBow.side, matSide));
  waterG.add(bowWater);
  waterG.traverse((o) => {
    o.castShadow = false;
  });
  setMM(waterG, { kind: 'flow' });
  g.add(waterG);

  // ───────────── 추진기: 배에 붙은 틀 ─────────────
  const driveG = named(new THREE.Group(), 'drive');
  driveG.position.x = XS;
  inBoat.add(driveG);
  const fixedG = named(new THREE.Group(), 'fixedFrame');
  setMM(fixedG, { kind: 'block', axis: 'y' });
  driveG.add(fixedG);
  /** 앞쪽 반(잘라 낼 때 숨김)과 잘린 면(잘라 낼 때만 보임) */
  const fronts: THREE.Object3D[] = [];
  const faces: THREE.Object3D[] = [];
  const addCut = (parent: THREE.Object3D, c: Cut, mat: THREE.Material, name: string, faceMat: THREE.Material = matCut): void => {
    parent.add(named(mesh(c.back, mat), name));
    const f = named(mesh(c.front, mat), `${name}Front`);
    const s = named(mesh(c.face, faceMat), `${name}Cut`);
    parent.add(f, s);
    fronts.push(f);
    faces.push(s);
  };
  // 배 바닥에 붙는 받침 고리(아래유닛의 관을 감싸 버틴다)
  addCut(
    fixedG,
    cutLathe([[0.1205, 1.045], [0.156, 1.045], [0.156, 1.106], [0.33, 1.106], [0.33, 1.13], [0.324, 1.136], [0.19, 1.138], [0.158, 1.146], [0.158, 1.158], [0.1205, 1.158], [0.1205, 1.045]], 'y'),
    matFixed,
    'baseRing'
  );
  // 위 판: 앞뒤 반쪽
  const plateHalf = (s: number): THREE.BufferGeometry => {
    const pts: V2[] = [[-0.24, 0], [-0.06, 0]];
    for (let k = 1; k < 16; k++) pts.push([-0.06 * Math.cos((PI * k) / 16), 0.06 * Math.sin((PI * k) / 16)]);
    pts.push([0.06, 0], [PIN_X - 0.02, 0]);
    for (let k = 1; k < 12; k++) pts.push([PIN_X - 0.02 * Math.cos((PI * k) / 12), 0.02 * Math.sin((PI * k) / 12)]);
    pts.push([PIN_X + 0.02, 0], [0.36, 0], [0.36, 0.1], [0.34, 0.14]);
    for (let k = 0; k <= 6; k++) pts.push([0.2 + 0.05 * Math.sin((PI / 2) * (k / 6)) + 0.03 * (1 - k / 6), 0.185 + 0.05 * (k / 6)]);
    pts.push([-0.2, 0.235], [-0.23, 0.22], [-0.24, 0.19]);
    return flat(shapeFrom(pts.map(([x, z]) => [x, s * z] as V2)), 1.25, 1.275, 0);
  };
  const plateFace = merge([
    polygonFace([[-0.24, 1.25], [-0.06, 1.25], [-0.06, 1.275], [-0.24, 1.275]]),
    polygonFace([[0.06, 1.25], [PIN_X - 0.02, 1.25], [PIN_X - 0.02, 1.275], [0.06, 1.275]]),
    polygonFace([[PIN_X + 0.02, 1.25], [0.36, 1.25], [0.36, 1.275], [PIN_X + 0.02, 1.275]])
  ]).translate(0, 0, 0.0008);
  const posts = (s: number): THREE.BufferGeometry[] =>
    [-0.2, 0.2].flatMap((x) => [
      lathe(rodProfile(0.015, 1.133, 1.252), 24).translate(x, 0, s * 0.2),
      hexPrism(0.042, 0.018, false, true).translate(x, 1.284, s * 0.2),
      hexPrism(0.042, 0.018, false, true).translate(x, 1.146, s * 0.2)
    ]);
  addCut(fixedG, { back: plateHalf(-1), front: plateHalf(1), face: plateFace }, matFixed, 'topPlate');
  const postB = named(mesh(merge(posts(-1)), matBolt), 'postsBack');
  const postF = named(mesh(merge(posts(1)), matBolt), 'postsFront');
  fixedG.add(postB, postF);
  fronts.push(postF);
  // 위 기어 상자: 아래·가운데(가로축이 지나는 자리를 비움)·위 + 가로축 받침
  const R0 = 0.17;
  const R1 = 0.188;
  const gap = Math.asin(0.047 / R1);
  const boss = tubeProfile(0.03, 0.055, -0.255, -0.15, 0.004);
  addCut(
    fixedG,
    joinCuts([
      cutLathe([[R0, 1.274], [0.204, 1.274], [0.204, 1.292], [R1 + 0.006, 1.298], [R1, 1.306], [R1, AY - 0.045], [R0, AY - 0.045], [R0, 1.274]], 'y'),
      cutLathe([[R0, AY - 0.045], [R1, AY - 0.045], [R1, AY + 0.045], [R0, AY + 0.045], [R0, AY - 0.045]], 'y', gap),
      cutLathe([[R0, AY + 0.045], [R1, AY + 0.045], [R1, 1.565], [0.205, 1.57], [0.205, 1.592], [0.19, 1.6], [0.12, 1.622], [0, 1.63], [0, 1.612], [0.115, 1.605], [R0, 1.58], [R0, AY + 0.045]], 'y'),
      ((): Cut => {
        const c = cutLathe(boss, 'x');
        for (const q of [c.back, c.front, c.face]) q.translate(0, AY, 0);
        return c;
      })()
    ]),
    matFixed,
    'gearbox'
  );
  const boltsB = boltRing(0.197, 10, 1.584, 0.02, TAU / 20).concat(boltRing(0.196, 10, 1.29, 0.013, TAU / 20));
  const boltsAll = named(mesh(merge(boltsB.map((q) => q.clone())), matBolt), 'gearboxBolts');
  const boltsBack = named(
    mesh(
      merge(
        boltsB.filter((q) => {
          q.computeBoundingBox();
          return q.boundingBox!.max.z < 0;
        })
      ),
      matBolt
    ),
    'gearboxBoltsBack'
  );
  fixedG.add(boltsAll, boltsBack);
  fronts.push(boltsAll);
  faces.push(boltsBack);
  // 조종 모터(위 판에 볼트로 붙음)
  const motorG = named(new THREE.Group(), 'steerMotor');
  motorG.position.x = PIN_X;
  setMM(motorG, { kind: 'block', axis: 'y' });
  {
    const fins: V2[] = [];
    for (let i = 0; i < 24; i++) {
      const a = (TAU * i) / 24;
      for (const [da, r] of [[-0.07, 0.048], [-0.05, 0.06], [0.05, 0.06], [0.07, 0.048]] as V2[]) fins.push([r * Math.cos(a + da), r * Math.sin(a + da)]);
    }
    const body = merge([
      lathe([[0.02, 1.275], [0.061, 1.275], [0.064, 1.278], [0.064, 1.29], [0.061, 1.294], [0.05, 1.3], [0.05, 1.32], [0.02, 1.32], [0.02, 1.275]], 40),
      flat(shapeFrom(fins), 1.318, 1.47, 0.002),
      lathe([[0, 1.468], [0.062, 1.468], [0.064, 1.472], [0.064, 1.505], [0.052, 1.52], [0, 1.523]], 40),
      box(0.05, 0.092, 1.37, 1.44, -0.03, 0.03, 0.008, 0.004)
    ]);
    motorG.add(named(mesh(body, paint(0x3d4a58, { roughness: 0.45, metalness: 0.3 })), 'motorBody'));
    motorG.add(named(mesh(merge(boltRing(0.056, 4, 1.293, 0.013, PI / 4)), matBolt), 'motorBolts'));
    const cable = new THREE.CatmullRomCurve3([v3(0.09, 1.405, 0), v3(0.14, 1.4, -0.02), v3(0.2, 1.5, -0.2), v3(0.2, 1.6, -0.45), v3(0.18, 1.62, -0.73)]);
    motorG.add(named(mesh(new THREE.TubeGeometry(cable, 48, 0.009, 10), rubber()), 'motorCable'));
  }
  driveG.add(motorG);

  // ───────────── 조종 모터의 작은 기어(모터 축과 한 몸) ─────────────
  const pinionG = named(new THREE.Group(), 'steerPinion');
  pinionG.position.x = PIN_X;
  {
    const pg = named(mesh(merge([gearGeo(K.ZP, K.MR, 0.015, PI / K.ZP, RING_Y0 - 0.004, RING_Y1 + 0.004), lathe(rodProfile(0.0165, 1.158, 1.3, 0.003), 28)]), steel({ color: 0xe2e7ec })), 'pinion');
    setMM(pg, { kind: 'gear', axis: 'y', teeth: K.ZP, module: K.MR, rp: (K.MR * K.ZP) / 2, ra: (K.MR * K.ZP) / 2 + K.MR, rf: (K.MR * K.ZP) / 2 - 1.25 * K.MR, width: 0.04 });
    pinionG.add(pg);
  }
  driveG.add(pinionG);

  // ───────────── 아래유닛(조종축 둘레로 통째로 돈다) ─────────────
  const swivelG = named(new THREE.Group(), 'swivel');
  setMM(swivelG, { kind: 'block', axis: 'y' });
  driveG.add(swivelG);
  // 돌아가는 기둥(관) + 이음 테
  addCut(
    swivelG,
    joinCuts([
      saddleTube(TUBE_IN, TUBE_R, 1.246, POD_R),
      cutLathe([[TUBE_R - 0.003, 0.862], [0.142, 0.862], [0.146, 0.866], [0.146, 0.898], [0.142, 0.902], [TUBE_R - 0.003, 0.902], [TUBE_R - 0.003, 0.862]], 'y')
    ]),
    matUnit,
    'strut'
  );
  const tubeBolts = boltRing(0.133, 10, 0.902, 0.016, TAU / 20);
  const tbAll = named(mesh(merge(tubeBolts.map((q) => q.clone())), matBolt), 'strutBolts');
  const tbBack = named(mesh(merge(tubeBolts.filter((_, i) => i >= 5)), matBolt), 'strutBoltsBack');
  swivelG.add(tbAll, tbBack);
  fronts.push(tbAll);
  faces.push(tbBack);
  // 기어 상자(어뢰 모양): 코 · 가운데(위가 기둥으로 트임) · 꼬리
  const nose: V2[] = [[0, -0.31]];
  for (let k = 1; k <= 14; k++) {
    const a = (PI / 2) * (k / 14);
    nose.push([POD_R * Math.sin(a), -0.12 - 0.19 * Math.cos(a)]);
  }
  nose.push([POD_R, -0.082], [0.128, -0.082], [0.128, -0.11], [0.1, -0.16], [0, -0.185]);
  const podGap = Math.asin(0.08 / POD_R);
  addCut(
    swivelG,
    ((): Cut => {
      const c = joinCuts([
        cutLathe(nose, 'x'),
        cutLathe([[0.128, -0.082], [POD_R, -0.082], [POD_R, 0.082], [0.128, 0.082], [0.128, -0.082]], 'x', podGap),
        cutLathe([[0.128, 0.082], [POD_R, 0.082], [POD_R, 0.105], [0.135, 0.145], [0.112, 0.19], [0.08, 0.226], [0.031, 0.226], [0.031, 0.172], [0.097, 0.172], [0.097, 0.122], [0.128, 0.118], [0.128, 0.082]], 'x')
      ]);
      for (const q of [c.back, c.front, c.face]) q.translate(0, PY, 0);
      return c;
    })(),
    matUnit,
    'pod'
  );
  // 물길 통(노즐): 앞 입술은 둥글고 두껍게, 뒤로 갈수록 얇은 날개꼴 고리
  const noz: V2[] = [[0.352, 0.2], [0.356, 0.225], [0.352, 0.27], [0.335, 0.37], [0.317, 0.475], [0.31, 0.482], [0.303, 0.475], [0.295, 0.42], [0.292, 0.36], [0.292, 0.3], [0.298, 0.25], [0.312, 0.205], [0.325, 0.19], [0.34, 0.19], [0.352, 0.2]];
  addCut(
    swivelG,
    ((): Cut => {
      const c = cutLathe(noz, 'x');
      for (const q of [c.back, c.front, c.face]) q.translate(0, PY, 0);
      return c;
    })(),
    matUnit,
    'nozzle'
  );
  // 물길 통을 붙드는 위·아래 판
  const webs = merge([
    extrude(shapeFrom([[0.1, 0.92], [0.14, 0.9], [0.185, 0.925], [0.21, 0.955], [0.36, 0.945], [0.36, 0.965], [0.24, 1.01], [0.1, 1.03]]), 0.03, 0.006, 4),
    extrude(shapeFrom([[-0.1, 0.49], [0.21, 0.275], [0.3, 0.275], [0.21, 0.31], [0.14, 0.42], [0.11, 0.49]]), 0.026, 0.006, 4)
  ]);
  swivelG.add(named(mesh(webs, matUnit), 'nozzleWebs'));
  // 베어링(기둥 속 둘, 꼬리 속 하나)
  addCut(
    swivelG,
    ((): Cut => {
      const t = cutLathe(tubeProfile(0.0275, 0.0965, 0.125, 0.165, 0.002), 'x');
      for (const q of [t.back, t.front, t.face]) q.translate(0, PY, 0);
      return joinCuts([cutLathe(tubeProfile(0.0275, 0.0965, 1.19, 1.225, 0.002), 'y'), cutLathe(tubeProfile(0.0275, 0.0965, 0.84, 0.875, 0.002), 'y'), t]);
    })(),
    matBearing,
    'bearings',
    matBearing
  );
  // 큰 기어 고리
  const ringGear = named(mesh(gearGeo(K.ZR, K.MR, TUBE_R - 0.002, 0, RING_Y0, RING_Y1), steel({ color: 0xb9c3cc })), 'ringGear');
  setMM(ringGear, { kind: 'gear', axis: 'y', teeth: K.ZR, module: K.MR, rp: (K.MR * K.ZR) / 2, ra: (K.MR * K.ZR) / 2 + K.MR, rf: (K.MR * K.ZR) / 2 - 1.25 * K.MR, width: 0.04 });
  swivelG.add(ringGear);
  const ringBolts = named(mesh(merge(boltRing(0.16, 12, RING_Y1, 0.02, PI / 12)), matBolt), 'ringBolts');
  swivelG.add(ringBolts);
  // 고리 위의 빨간 표시(돌아간 만큼 보인다)
  const mark = named(mesh(flat(stadiumShape(0, 0.15, 0, 0.195, 0.011), RING_Y1 - 0.002, RING_Y1 + 0.004, 0), plastic(0xd8362f)), 'ringMark');
  swivelG.add(mark);

  // ───────────── 가로축(엔진 → 위 꺾인 기어) ─────────────
  const inputG = named(new THREE.Group(), 'inputShaft');
  inputG.position.y = AY;
  {
    const flange = (x: number): V2[] => [[0.027, x - 0.03], [0.04, x - 0.026], [0.04, x - 0.014], [0.068, x - 0.014], [0.068, x + 0.014], [0.04, x + 0.014], [0.04, x + 0.026], [0.027, x + 0.03]];
    const body = merge([
      latheX(rodProfile(0.026, -0.56, -0.076, 0, 0.003), 36),
      latheX(flange(-0.32), 40),
      latheX(flange(-0.5), 40),
      bevelGeo(K.Z1, K.Z1, K.M1, 0.046, 0.022, 0, v3(-1, 0, 0), v3(0, -1, 0), 0.055, 0.148)
    ]);
    inputG.add(named(mesh(body, matIn), 'inputBody'));
    const bolts: THREE.BufferGeometry[] = [];
    for (const x of [-0.32, -0.5]) for (const s of [1, -1]) for (const q of boltRing(0.054, 6, 0.013, 0.015)) bolts.push(q.rotateZ((-s * PI) / 2).translate(x, 0, 0));
    inputG.add(named(mesh(merge(bolts), matBolt), 'inputBolts'));
  }
  setMM(inputG, { kind: 'gear', axis: 'x', fn: 'bevelGear', teeth: K.Z1 });
  driveG.add(inputG);

  // ───────────── 세로축(위 기어 + 축 + 아래 작은 기어) ─────────────
  const vertG = named(new THREE.Group(), 'verticalShaft');
  {
    const up = bevelGeo(K.Z1, K.Z1, K.M1, 0.046, 0.022, PI / K.Z1, v3(0, -1, 0), v3(-1, 0, 0), 0.055, 0.15).translate(0, AY, 0);
    const dn = bevelGeo(K.ZE, K.ZF, K.M2, 0.042, 0.022, 0, v3(0, 1, 0), v3(1, 0, 0), 0.05, 0.175).translate(0, PY, 0);
    const rod = lathe(rodProfile(0.026, PY + 0.078, AY - 0.074, 0.003, 0.003), 36);
    vertG.add(named(mesh(merge([up, dn, rod]), matVert), 'verticalBody'));
  }
  setMM(vertG, { kind: 'gear', axis: 'y', fn: 'bevelGear', teeth: K.ZE });
  driveG.add(vertG);

  // ───────────── 프로펠러축(아래 큰 기어 + 축 + 프로펠러) ─────────────
  const propG = named(new THREE.Group(), 'propShaft');
  propG.position.y = PY;
  {
    const gear = bevelGeo(K.ZF, K.ZE, K.M2, 0.042, 0.022, PI / K.ZF, v3(1, 0, 0), v3(0, 1, 0), 0.05, 0.12);
    const rod = latheX(rodProfile(0.026, 0.05, 0.3, 0.003), 36);
    propG.add(named(mesh(merge([gear, rod]), matProp), 'propGear'));
    const hubP: V2[] = [[0, 0.231], [0.076, 0.231], [0.08, 0.236], [0.078, 0.4], [0.07, 0.425]];
    for (let k = 0; k <= 8; k++) hubP.push([0.066 * Math.cos((PI / 2) * (k / 8)), 0.43 + 0.055 * Math.sin((PI / 2) * (k / 8))]);
    const wheel: THREE.BufferGeometry[] = [latheX(hubP, 40)];
    for (let i = 0; i < 4; i++) wheel.push(bladeGeo().rotateX((TAU * i) / 4 + PI / 4).translate(PROP_X, 0, 0));
    propG.add(named(mesh(merge(wheel), matProp), 'propeller'));
  }
  setMM(propG, { kind: 'gear', axis: 'x', fn: 'bevelGear', teeth: K.ZF });
  swivelG.add(propG);

  // ───────────── 물의 흐름(아래유닛과 함께 방향이 돈다) ─────────────
  const LANES: { a: number; r: number }[] = [];
  for (const [d, r] of [[35, 0.23], [70, 0.17], [105, 0.235], [140, 0.18], [175, 0.225], [215, 0.18], [250, 0.235], [285, 0.17], [325, 0.23]] as V2[]) LANES.push({ a: d * K.RAD, r });
  const PER = 7;
  const flow = named(new THREE.InstancedMesh(new THREE.SphereGeometry(0.017, 12, 10), glow(0x1f6fe0, 0.55), LANES.length * PER), 'waterFlow');
  flow.frustumCulled = false;
  flow.userData.noAO = true;
  flow.castShadow = false;
  setMM(flow, { kind: 'flow' });
  swivelG.add(flow);
  const X0 = -0.45;
  const X1 = 1.12;
  const T1 = (PROP_X - X0) / 0.5;
  const T2 = (X1 - PROP_X) / 0.95;
  const fm = new THREE.Matrix4();
  const drawFlow = (t: number, cut: boolean): void => {
    let n = 0;
    LANES.forEach((L, i) => {
      for (let k = 0; k < PER; k++) {
        const s = (T1 + T2) * K.mod(k / PER + i * 0.377 + t / (T1 + T2), 1);
        const x = s < T1 ? X0 + 0.5 * s : PROP_X + 0.95 * (s - T1);
        const r = L.r + 0.13 * sm((0.17 - x) / 0.45);
        let q = Math.min(1, (x - X0) / 0.1, (X1 - x) / 0.12);
        if (cut && Math.sin(L.a) > 0.05) q = 0; // 속을 볼 때는 앞쪽 물줄기를 뺀다
        fm.makeScale(q, q, q).setPosition(x, PY + r * Math.cos(L.a), r * Math.sin(L.a));
        flow.setMatrixAt(n++, fm);
      }
    });
    flow.instanceMatrix.needsUpdate = true;
  };
  const arrow = (name: string, color: number, r: number, from: number, to: number): THREE.Group => {
    const s = Math.sign(to - from);
    const L = Math.abs(to - from);
    const h = r * 4.2;
    const m = glow(color, 0.75);
    const a = named(new THREE.Group(), name);
    a.add(mesh(latheX([[0, 0], [r, 0], [r, L - h], [r * 2.4, L - h], [0, L]], 28), m));
    a.position.set(from, PY, 0);
    if (s < 0) a.rotation.y = PI;
    a.traverse((o) => {
      o.castShadow = false;
      o.receiveShadow = false;
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(a, { kind: 'arrow' });
    swivelG.add(a);
    return a;
  };
  const jet = arrow('jetArrow', 0x1f6fe0, 0.026, 0.56, 1.06);
  const push = arrow('pushArrow', 0xd8362f, 0.03, -0.33, -0.86);

  // ───────────── 지시선 끝 ─────────────
  const tProp = tip('tipProp', driveG, PROP_X + 0.03, PY + 0.14, 0.12);
  swivelG.add(tProp);
  const tHub = tip('tipHub', swivelG, 0.45, PY + 0.03, 0.045);
  const tPod = tip('tipPod', swivelG, -0.12, PY + 0.06, 0.133);
  const tPodCut = tip('tipPodCut', swivelG, -0.2, PY - 0.1, 0.003);
  const tJet = tip('tipJet', swivelG, 0.8, PY, 0);
  const tPush = tip('tipPush', swivelG, -0.62, PY, 0);
  const tIn = tip('tipIn', driveG, -0.41, AY + 0.005, 0.027);
  const tVert = tip('tipVert', driveG, 0, 1.02, 0.027);
  const tG1 = tip('tipG1', driveG, -0.09, AY - 0.085, 0.05);
  const tG2 = tip('tipG2', swivelG, 0.075, PY + 0.085, 0.05);
  const tEng = tip('tipEng', inBoat, 0.35, 1.44, 0.152);
  const tMotor = tip('tipMotor', driveG, PIN_X + 0.02, 1.43, 0.058);
  const tRing = tip('tipRing', driveG, -0.12, RING_Y1, 0.17);
  const tPin = tip('tipPin', driveG, PIN_X + 0.04, 1.19, 0.045);

  // ───────────── 이름표 ─────────────
  const TAGS: TagDef[] = [
    { st: 0, text: '프로펠러', target: tHub, k: 0.68, p: [2.05, 0.98, 0.3] },
    { st: 0, text: '아래유닛', target: tPod, k: 0.68, p: [0.8, 0.34, 0.75] },
    { st: 0, text: '밀려 나가는 물', target: tJet, k: 0.68, p: [1.72, 0.36, 0.72] },
    { st: 0, text: '배를 미는 힘', target: tPush, k: 0.68, p: [0.2, 0.62, 0.95] },
    { st: 1, text: '엔진', target: tEng, k: 0.42, p: [0.52, 1.28, 0.3] },
    { st: 1, text: '가로축', target: tIn, k: 0.42, p: [0.72, 1.16, 0.3] },
    { st: 1, text: '꺾인 기어', target: tG1, k: 0.42, p: [1.62, 1.6, 0.2] },
    { st: 1, text: '세로축', target: tVert, k: 0.42, p: [0.86, 0.95, 0.2] },
    { st: 1, text: '꺾인 기어', target: tG2, k: 0.42, p: [1.62, 1.1, 0.2] },
    { st: 1, text: '프로펠러', target: tProp, k: 0.42, p: [1.95, 0.8, 0.2] },
    { st: 1, text: '아래유닛', target: tPodCut, k: 0.42, p: [0.8, 0.34, 0.2] },
    { st: 2, text: '조종 모터', target: tMotor, k: 0.42, p: [1.85, 1.62, 0.2] },
    { st: 2, text: '작은 기어', target: tPin, k: 0.42, p: [1.95, 1.2, 0.2] },
    { st: 2, text: '큰 기어 고리', target: tRing, k: 0.42, p: [0.62, 1.1, 0.4] },
    { st: 2, text: '아래유닛', target: tPod, k: 0.42, p: [0.6, 0.45, 0.4] }
  ];
  const wraps = TAGS.map((td) => {
    const w = named(new THREE.Group(), `label_${td.st}_${td.text}`);
    const sp = tag(td.text, v3(0, 0, 0));
    if (td.still === true) sp.userData.leaderStill = true;
    w.add(leaderTo(sp, td.target));
    w.scale.set(td.k, td.k, 1);
    w.position.set(...td.p);
    g.add(w);
    return w;
  });

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  type Mode = 'auto' | 'manual' | 'return';
  let mode: Mode = 'auto';
  let uCur = 0; // 조종 −1 ~ +1
  let uTgt = 0;
  let yCur = 0; // 배가 돌아간 정도
  let lastUpd = -1e9;
  let lastSpeed = 0;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  const uNow = (): number => (mode === 'auto' ? K.steerOf(tm) : uCur);

  const apply = (): void => {
    const u = uNow();
    const psi = K.psiOf(u);
    boatG.rotation.y = stage === 0 ? (mode === 'auto' ? K.yawOf(tm) : yCur) * K.YAW_MAX * K.RAD : 0;
    inputG.rotation.x = K.inputAng(tm);
    vertG.rotation.y = K.vertAng(tm);
    swivelG.rotation.y = psi;
    propG.rotation.x = K.propAng(tm, psi);
    pinionG.rotation.y = K.pinionAng(psi);
    // 오른쪽으로 돌면 프로펠러 끝이 물길 통에 가리므로, 지시선 끝을 앞에서 보이는 자리로 옮긴다
    if (psi > 0.2) tHub.position.set(0.25, PY + 0.02, 0.075);
    else tHub.position.set(0.45, PY + 0.03, 0.045);
    drawFlow(tm, stage === 1);
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    const cut = stage === 1;
    hull.near.visible = stage === 0;
    hull.top.visible = stage === 0;
    bowWater.visible = stage === 0;
    // 「꺾인 기어」는 모두 자르고, 「조종」은 큰 기어 고리를 덮는 위쪽 틀만 자른다
    const cutOf = (o: THREE.Object3D): boolean => cut || (stage === 2 && o.parent === fixedG && !o.name.startsWith('baseRing'));
    for (const o of fronts) o.visible = !cutOf(o);
    for (const o of faces) o.visible = cutOf(o);
    jet.visible = stage !== 1;
    push.visible = stage === 0;
    apply();
  };
  setStage(0);

  /** 멈춘 채 조작하면 목표 자세로 바로 간다 */
  const settle = (): void => {
    if (mode === 'auto' || !stopped()) return;
    if (mode === 'return') mode = 'auto';
    else if (uCur === uTgt && yCur === -uTgt) return;
    uCur = uTgt;
    yCur = -uTgt;
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    settle();
    const u = uNow();
    const deg = u * K.SWIVEL_MAX;
    const out: MovementNote[] = [];
    out.push({ label: '조종각', value: `${deg > 0.05 ? '+' : ''}${(Math.abs(deg) < 0.05 ? 0 : deg).toFixed(1)}°` });
    out.push({ label: '프로펠러', value: `${K.PROP_RPM.toFixed(0)} rpm(모형)` });
    out.push({ label: '방향', value: u < -0.1 ? '좌회전' : u > 0.1 ? '우회전' : '직진' });
    const principle = [
      '아래유닛이 통째로 돌아 프로펠러 방향이 바뀌어요.',
      '꺾인 기어 두 쌍이 회전을 두 번 꺾어 전해요.',
      '조종 모터의 작은 기어가 큰 기어 고리를 돌리면, 거기 붙은 아래유닛이 통째로 돌아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    if (stage === 0) {
      out.push({ label: '메모', value: '파란 점과 화살표 = 프로펠러가 뒤로 미는 물, 빨간 화살표 = 그 물이 되밀어 배를 미는 힘.' });
      out.push({ label: '메모', value: '추진기가 보이게 배꼬리 둘레의 물은 잘라 냈어요. 추진기는 배에 견주어 조금 크게, 배는 조금만 돌게 그렸어요.' });
    } else if (stage === 1) {
      out.push({ label: '메모', value: '속이 보이게 배와 기어 상자의 앞쪽 반을 잘라 냈어요. 같은 색은 한 몸으로 도는 부품이에요.' });
    } else {
      out.push({ label: '메모', value: '배의 앞쪽 반을 잘라 냈어요. 실물에는 한 바퀴 빙 돌 수 있는 것이 많지만 여기서는 40°까지만 돌려요.' });
    }
    out.push({ label: '메모', value: '회전 속도를 아주 느리게 그렸어요(실물은 엔진으로 빠르게 돌아요).' });
    return out;
  };

  const VIEW0 = { pos: [2.97, 1.09, 4.03] as V3, target: [0.54, 1.14, 0] as V3 };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '아래유닛이 통째로 돌아 프로펠러 방향이 바뀌어요.', view: VIEW0 },
      { id: 'gears', label: '꺾인 기어', hint: '꺾인 기어 두 쌍이 회전을 두 번 꺾어 전해요.', view: { pos: [1.42, 1.27, 2.1], target: [1.15, 0.95, 0] } },
      {
        id: 'steer',
        label: '조종',
        hint: '조종 모터의 작은 기어가 큰 기어 고리를 돌리면, 거기 붙은 아래유닛이 통째로 돌아요.',
        view: { pos: [1.72, 1.9, 2.05], target: [1.24, 0.92, 0] }
      }
    ],
    setStage,
    controls: [{ id: 'steer', label: '조종', min: -100, max: 100, step: 25, value: 0, unit: '%' }],
    presets: [
      { label: '좌회전', values: { steer: -100 } },
      { label: '직진', values: { steer: 0 } },
      { label: '우회전', values: { steer: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'steer') return;
      if (mode === 'auto') {
        uCur = K.steerOf(tm);
        yCur = K.yawOf(tm);
      }
      uTgt = K.clamp(v, -100, 100) / 100;
      mode = 'manual';
      if (stopped()) {
        uCur = uTgt;
        yCur = -uTgt;
      }
      apply();
    },
    resetControls(): void {
      if (mode === 'auto') return;
      mode = stopped() ? 'auto' : 'return';
      apply();
    },
    isManual: () => {
      settle();
      return mode === 'manual';
    },
    followPoint: () => {
      settle();
      return null;
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      if (mode !== 'auto') {
        const step = Math.abs(dt * speed);
        const to = (a: number, b: number, d: number): number => (Math.abs(b - a) <= d ? b : a + Math.sign(b - a) * d);
        const uGoal = mode === 'return' ? K.steerOf(tm) : uTgt;
        const yGoal = mode === 'return' ? K.yawOf(tm) : -uTgt;
        uCur = to(uCur, uGoal, step * K.STEER_RATE);
        yCur = to(yCur, yGoal, step * K.YAW_RATE);
        if (mode === 'return' && uCur === uGoal && yCur === yGoal) mode = 'auto';
      }
      apply();
    },
    view: VIEW0,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}

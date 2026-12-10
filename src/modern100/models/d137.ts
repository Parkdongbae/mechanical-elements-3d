// 137 세 발 물림 척 — 척 핸들로 피니언을 돌리면 소용돌이 판이 돌고, 판 앞면의 소용돌이 홈이 세 발 뒤의 이를 밀어 세 발이 똑같이 모인다.
// 설계표 docs/modern100-sheets/137.md · 식은 kit/k137.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 16 초).
// 척 묶음 chuck: position (−1.40, 1.70, 0), rotation.y = π/2 (로컬 +z = 세계 +x, 로컬 +x = 세계 −z, 로컬 y = 세계 y). 부품은 모두 척 로컬 좌표.
// 조작(핸들 돌린 바퀴)은 모든 단계에서 되고, 정지 중에도 바로 바뀐다(마지막 update 뒤 250ms 면 정지).
// 2단계(자른 그림)는 재질 셰이더에서 세계 z > 0 쪽을 버리고(렌더러의 클리핑 평면 대신), 부품마다 삼각형을 평면 z = 0 으로 잘라 얻은 단면 고리를 메운
// 단면 뚜껑을 그 부품의 자식으로 얹는다(부품 로컬에서 평면이 바뀔 때마다 다시 만들므로 판이 돌고 발이 움직이면 단면도 따라 바뀐다).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import { circlePts, creased, extrude, lathe, merge, mesh, pathFrom, rodProfile, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k137';

const DEG = K.DEG;
const TAU = K.TAU;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const CHUCK: readonly [number, number, number] = [-1.4, 1.7, 0];
/** 척 로컬 → 세계 */
const cw = (x: number, y: number, z: number): [number, number, number] => [CHUCK[0] + z, CHUCK[1] + y, CHUCK[2] - x];

// ───────────── 모양 도우미 ─────────────
const arcPts = (r: number, a0: number, a1: number, step = 2 * DEG): V2[] => {
  const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / step));
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  return out;
};

/** 척 축(z)으로 z0 ~ z1 압출 */
function extZ(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, 8);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

interface Notch {
  a: number;
  w: number;
  uIn: number;
}

/** 바깥 반지름 rOut 의 원판에, 테에서 안쪽 uIn 까지 폭 ±w 인 홈(반지름 방향)을 낸 윤곽 + 가운데 구멍 */
function notchedShape(rOut: number, notches: Notch[], rHole: number): THREE.Shape {
  const ns = [...notches].sort((p, q) => p.a - q.a);
  const pts: V2[] = [];
  const P = (n: Notch, u: number, t: number): V2 => [u * Math.cos(n.a) - t * Math.sin(n.a), u * Math.sin(n.a) + t * Math.cos(n.a)];
  const edge = (n: Notch): number => Math.asin(n.w / rOut);
  ns.forEach((n, i) => {
    const prev = ns[(i + ns.length - 1) % ns.length]!;
    let a0 = prev.a + edge(prev);
    if (i === 0) a0 -= TAU;
    pts.push(...arcPts(rOut, a0, n.a - edge(n)));
    pts.push(P(n, n.uIn, -n.w), P(n, n.uIn, n.w));
  });
  const s = shapeFrom(pts);
  s.holes.push(pathFrom(circlePts(rHole, 72)));
  return s;
}

function ringShape(rOut: number, rIn: number, n = 96): THREE.Shape {
  const s = shapeFrom(circlePts(rOut, n));
  s.holes.push(pathFrom(circlePts(rIn, n)));
  return s;
}

/** 직선 a→b 를 n 등분한 점(a 는 넣고 b 는 뺀다) */
const lineSub = (a: V2, b: V2, n: number): V2[] => {
  const out: V2[] = [];
  for (let i = 0; i < n; i++) out.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
  return out;
};

/**
 * 반지름 방향(각 a)으로 뻗는 조각: 윤곽 (t, z) 을 안쪽 면 uStart(t) 에서 바깥쪽 면 uEnd(t) 까지 쓸어 만든다(양 끝 면이 둥근 테를 따르도록 꼭짓점을 옮긴다).
 */
function radialPiece(outline: V2[], a: number, uStart: (t: number) => number, uEnd: (t: number) => number): THREE.BufferGeometry {
  const ex = new THREE.ExtrudeGeometry(shapeFrom(outline), { depth: 1, bevelEnabled: false, steps: 1, curveSegments: 4 });
  const src = ex.index !== null ? ex.toNonIndexed() : ex;
  const sp = src.getAttribute('position') as THREE.BufferAttribute;
  // 끝면(둥근 테를 따르는 면)의 삼각형이 t 로 길면 현이 테 안쪽으로 파고든다(2026-12-10: 판 테와 겹침) → t 폭 .02 넘는 모서리를 반으로 나눈다.
  // 나눔 여부는 모서리 양 끝만으로 정하므로 이웃 삼각형도 같은 점에서 나뉘어 틈이 생기지 않는다.
  const tris: number[] = [];
  type Q = [number, number, number];
  const mid = (p: Q, q: Q): Q => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
  const long = (p: Q, q: Q): boolean => Math.abs(p[0] - q[0]) > 0.02;
  const split = (A: Q, B: Q, C: Q, depth: number): void => {
    const l0 = long(A, B) && depth < 8;
    const l1 = long(B, C) && depth < 8;
    const l2 = long(C, A) && depth < 8;
    const d = depth + 1;
    if (!l0 && !l1 && !l2) tris.push(...A, ...B, ...C);
    else if (l0 && l1 && l2) {
      const m0 = mid(A, B);
      const m1 = mid(B, C);
      const m2 = mid(C, A);
      split(A, m0, m2, d);
      split(m0, B, m1, d);
      split(m2, m1, C, d);
      split(m0, m1, m2, d);
    } else if (l0 && l1) {
      const m0 = mid(A, B);
      const m1 = mid(B, C);
      split(m0, B, m1, d);
      split(A, m0, m1, d);
      split(A, m1, C, d);
    } else if (l1 && l2) {
      const m1 = mid(B, C);
      const m2 = mid(C, A);
      split(m2, m1, C, d);
      split(B, m1, m2, d);
      split(B, m2, A, d);
    } else if (l2 && l0) {
      const m2 = mid(C, A);
      const m0 = mid(A, B);
      split(m0, m2, A, d);
      split(C, m2, m0, d);
      split(C, m0, B, d);
    } else if (l0) {
      const m0 = mid(A, B);
      split(A, m0, C, d);
      split(m0, B, C, d);
    } else if (l1) {
      const m1 = mid(B, C);
      split(B, m1, A, d);
      split(m1, C, A, d);
    } else {
      const m2 = mid(C, A);
      split(C, m2, B, d);
      split(m2, A, B, d);
    }
  };
  const P = (i: number): Q => [sp.getX(i), sp.getY(i), sp.getZ(i)];
  for (let i = 0; i + 2 < sp.count; i += 3) split(P(i), P(i + 1), P(i + 2), 0);
  if (src !== ex) src.dispose();
  ex.dispose();
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const out = new Float32Array(tris.length);
  for (let i = 0; i < tris.length; i += 3) {
    const t = tris[i]!;
    const z = tris[i + 1]!;
    const s = tris[i + 2]!;
    const u = uStart(t) * (1 - s) + uEnd(t) * s;
    out[i] = u * ca - t * sa;
    out[i + 1] = u * sa + t * ca;
    out[i + 2] = z;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  return creased(g, 34);
}

type P3 = [number, number, number];
const cross3 = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub3 = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot3 = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** 사각형 abcd 를 want 쪽이 앞면이 되게 삼각형 둘로 */
function quadTo(pos: number[], a: P3, b: P3, c: P3, d: P3, want: P3): void {
  const n = cross3(sub3(b, a), sub3(c, a));
  const tris = dot3(n, want) >= 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c];
  for (const p of tris) pos.push(p[0], p[1], p[2]);
}

function toGeo(pos: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return creased(g, 34);
}

/** 평면 위의 띠(안쪽 가장자리 · 바깥쪽 가장자리 두 줄, 같은 개수) 를 높이 z0 ~ z1 로 세운 입체 */
function stripSolid(inner: V2[], outer: V2[], z0: number, z1: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const n = inner.length;
  const q = (p: V2, z: number): P3 => [p[0], p[1], z];
  for (let i = 0; i < n - 1; i++) {
    const i0 = inner[i]!;
    const i1 = inner[i + 1]!;
    const o0 = outer[i]!;
    const o1 = outer[i + 1]!;
    quadTo(pos, q(i0, z1), q(o0, z1), q(o1, z1), q(i1, z1), [0, 0, 1]);
    quadTo(pos, q(i0, z0), q(o0, z0), q(o1, z0), q(i1, z0), [0, 0, -1]);
    const w: P3 = [o0[0] - i0[0], o0[1] - i0[1], 0];
    quadTo(pos, q(o0, z0), q(o1, z0), q(o1, z1), q(o0, z1), w);
    quadTo(pos, q(i0, z0), q(i1, z0), q(i1, z1), q(i0, z1), [-w[0], -w[1], 0]);
  }
  const a0 = inner[0]!;
  const a1 = inner[1]!;
  quadTo(pos, q(a0, z0), q(outer[0]!, z0), q(outer[0]!, z1), q(a0, z1), [a0[0] - a1[0], a0[1] - a1[1], 0]);
  const b0 = inner[n - 1]!;
  const b1 = inner[n - 2]!;
  quadTo(pos, q(b0, z0), q(outer[n - 1]!, z0), q(outer[n - 1]!, z1), q(b0, z1), [b0[0] - b1[0], b0[1] - b1[1], 0]);
  return toGeo(pos);
}

/** 꼭짓점 여덟(아래 네 · 위 네)의 볼록 입체 */
function hexa(c: number[][]): THREE.BufferGeometry {
  const pos: number[] = [];
  const cen: P3 = [0, 0, 0];
  for (const p of c) {
    cen[0] += p[0]! / 8;
    cen[1] += p[1]! / 8;
    cen[2] += p[2]! / 8;
  }
  const P = (i: number): P3 => [c[i]![0]!, c[i]![1]!, c[i]![2]!];
  const face = (a: number, b: number, cc: number, d: number): void => {
    const m: P3 = [(P(a)[0] + P(cc)[0]) / 2, (P(a)[1] + P(cc)[1]) / 2, (P(a)[2] + P(cc)[2]) / 2];
    quadTo(pos, P(a), P(b), P(cc), P(d), sub3(m, cen));
  };
  face(0, 1, 2, 3);
  face(4, 5, 6, 7);
  face(0, 1, 5, 4);
  face(1, 2, 6, 5);
  face(2, 3, 7, 6);
  face(3, 0, 4, 7);
  return toGeo(pos);
}

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tipMesh(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

// ───────────── 평면으로 자른 면(단면 뚜껑) ─────────────
/** 입체 하나의 삼각형(비인덱스 위치 배열) + 감싸는 구(빨리 거르기용) */
interface Soup {
  p: Float32Array;
  c: [number, number, number];
  r: number;
}

function soupOf(geo: THREE.BufferGeometry): Soup {
  const g = geo.index !== null ? geo.toNonIndexed() : geo;
  const p = Float32Array.from((g.getAttribute('position') as THREE.BufferAttribute).array as ArrayLike<number>);
  if (g !== geo) g.dispose();
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < p.length; i += 3) {
    x0 = Math.min(x0, p[i]!); x1 = Math.max(x1, p[i]!);
    y0 = Math.min(y0, p[i + 1]!); y1 = Math.max(y1, p[i + 1]!);
    z0 = Math.min(z0, p[i + 2]!); z1 = Math.max(z1, p[i + 2]!);
  }
  const c: [number, number, number] = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
  return { p, c, r: Math.hypot(x1 - c[0], y1 - c[1], z1 - c[2]) + 1e-4 };
}

/**
 * 닫힌 입체(soup) 하나를 평면 n·p = c0 로 잘라, 잘린 곳의 단면을 평면 위 삼각형으로 out 에 더한다(앞면이 +n 쪽).
 * 남기는 쪽은 n·p ≤ c0. 이웃 삼각형이 같은 모서리에서 똑같은 점을 내도록 모서리 양 끝을 정해진 차례로 놓고 교점을 구한다.
 */
function capSoup(s: Soup, n: P3, c0: number, ax: P3, ay: P3, out: number[]): void {
  if (Math.abs(dot3(n, s.c) - c0) > s.r) return;
  const p = s.p;
  const segs: number[] = [];
  const vs = [0, 0, 0];
  for (let i = 0; i < p.length; i += 9) {
    for (let k = 0; k < 3; k++) {
      // 평면 위에 놓인 점(sin π 같은 1e-17 찌꺼기)은 정확히 0 으로 — 부호가 제멋대로면 교점이 모서리 엉뚱한 곳에 생겨 고리가 끊긴다
      const v = n[0] * p[i + 3 * k]! + n[1] * p[i + 3 * k + 1]! + n[2] * p[i + 3 * k + 2]! - c0;
      vs[k] = Math.abs(v) < 1e-7 ? 0 : v;
    }
    const hit: number[] = [];
    for (let k = 0; k < 3; k++) {
      const a = k;
      const b = (k + 1) % 3;
      if (vs[a]! <= 0 === vs[b]! <= 0) continue;
      const ia = i + 3 * a;
      const ib = i + 3 * b;
      // 정해진 차례: 위치를 사전 순으로
      let lo = ia;
      let hi = ib;
      if (p[ia]! > p[ib]! || (p[ia] === p[ib] && (p[ia + 1]! > p[ib + 1]! || (p[ia + 1] === p[ib + 1] && p[ia + 2]! > p[ib + 2]!)))) {
        lo = ib;
        hi = ia;
      }
      const dl = lo === ia ? vs[a]! : vs[b]!;
      const dh = lo === ia ? vs[b]! : vs[a]!;
      const t = dl / (dl - dh);
      const qx = p[lo]! + (p[hi]! - p[lo]!) * t;
      const qy = p[lo + 1]! + (p[hi + 1]! - p[lo + 1]!) * t;
      const qz = p[lo + 2]! + (p[hi + 2]! - p[lo + 2]!) * t;
      hit.push(qx * ax[0] + qy * ax[1] + qz * ax[2], qx * ay[0] + qy * ay[1] + qz * ay[2]);
    }
    if (hit.length === 4 && (Math.abs(hit[0]! - hit[2]!) > 1e-9 || Math.abs(hit[1]! - hit[3]!) > 1e-9)) segs.push(hit[0]!, hit[1]!, hit[2]!, hit[3]!);
  }
  const ns = segs.length / 4;
  if (ns < 3) return;
  // 선분을 이어 고리로
  const key = (x: number, y: number): string => `${Math.round(x * 2e5)}|${Math.round(y * 2e5)}`;
  const adj = new Map<string, number[]>();
  for (let i = 0; i < ns; i++) {
    for (const e of [0, 2]) {
      const k = key(segs[4 * i + e]!, segs[4 * i + e + 1]!);
      const l = adj.get(k);
      if (l) l.push(i);
      else adj.set(k, [i]);
    }
  }
  const used = new Uint8Array(ns);
  const loops: THREE.Vector2[][] = [];
  for (let i = 0; i < ns; i++) {
    if (used[i] === 1) continue;
    used[i] = 1;
    const startKey = key(segs[4 * i]!, segs[4 * i + 1]!);
    const ring: THREE.Vector2[] = [new THREE.Vector2(segs[4 * i]!, segs[4 * i + 1]!)];
    let cx = segs[4 * i + 2]!;
    let cy = segs[4 * i + 3]!;
    let cur = key(cx, cy);
    let closed = false;
    while (ring.length < 100000) {
      if (cur === startKey) {
        closed = true;
        break;
      }
      ring.push(new THREE.Vector2(cx, cy));
      const next = (adj.get(cur) ?? []).find((j) => used[j] === 0);
      if (next === undefined) break;
      used[next] = 1;
      const ka = key(segs[4 * next]!, segs[4 * next + 1]!);
      if (ka === cur) {
        cx = segs[4 * next + 2]!;
        cy = segs[4 * next + 3]!;
      } else {
        cx = segs[4 * next]!;
        cy = segs[4 * next + 1]!;
      }
      cur = key(cx, cy);
    }
    if (closed && ring.length >= 3 && Math.abs(THREE.ShapeUtils.area(ring)) > 1e-10) loops.push(ring);
  }
  // 바깥 고리와 구멍 고리 나누기(감싸는 고리 수가 짝수면 바깥)
  const inside = (q: THREE.Vector2, poly: THREE.Vector2[]): boolean => {
    let ins = false;
    for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
      const pa = poly[a]!;
      const pb = poly[b]!;
      if (pa.y > q.y !== pb.y > q.y && q.x < ((pb.x - pa.x) * (q.y - pa.y)) / (pb.y - pa.y) + pa.x) ins = !ins;
    }
    return ins;
  };
  const area = loops.map((l) => Math.abs(THREE.ShapeUtils.area(l)));
  const depth = loops.map((l, i) => loops.reduce((m, o, j) => (j !== i && inside(l[0]!, o) ? m + 1 : m), 0));
  loops.forEach((outer, i) => {
    if (depth[i]! % 2 !== 0) return;
    const holes = loops.filter((h, j) => {
      if (depth[j] !== depth[i]! + 1 || !inside(h[0]!, outer)) return false;
      return loops.every((o2, k) => k === i || depth[k] !== depth[i] || !inside(h[0]!, o2) || area[k]! >= area[i]!);
    });
    const faces = THREE.ShapeUtils.triangulateShape(outer, holes);
    const all = [...outer, ...holes.flat()];
    for (const f of faces) {
      const a = all[f[0]!]!;
      let b = all[f[1]!]!;
      let cc = all[f[2]!]!;
      // ax × ay = n 이므로 2D 넓이가 양이면 +n 쪽을 본다
      if ((b.x - a.x) * (cc.y - a.y) - (b.y - a.y) * (cc.x - a.x) < 0) {
        const tmp = b;
        b = cc;
        cc = tmp;
      }
      for (const q of [a, b, cc]) out.push(n[0] * c0 + ax[0] * q.x + ay[0] * q.y, n[1] * c0 + ax[1] * q.x + ay[1] * q.y, n[2] * c0 + ax[2] * q.x + ay[2] * q.y);
    }
  });
}

// ───────────── 화살표 ─────────────
const arrowMat = (color: number): THREE.MeshStandardMaterial => {
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  return m;
};

function finishArrow(grp: THREE.Group): void {
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
    const me = o as THREE.Mesh;
    if (me.isMesh === true) {
      me.castShadow = false;
      me.receiveShadow = false;
      me.renderOrder = 8;
    }
  });
  setMM(grp, { kind: 'arrow' });
}

/** +x 방향 곧은 화살표(길이 len) */
function straightArrow(name: string, color: number, len: number): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const m = arrowMat(color);
  const l = Math.max(0.01, len - 0.07);
  const barG = new THREE.CylinderGeometry(0.012, 0.012, l, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(l / 2, 0, 0);
  const headG = new THREE.ConeGeometry(0.035, 0.07, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(l + 0.035, 0, 0);
  grp.add(mesh(barG, m), mesh(headG, m));
  finishArrow(grp);
  return grp;
}

interface ArcArrow {
  grp: THREE.Group;
  headPos: THREE.Mesh;
  headNeg: THREE.Mesh;
}

/** z 축 둘레의 굽은 화살표: 반지름 r, 가운데 각 0 둘레 ±span/2. 양 끝에 촉이 하나씩 있고 보이기를 바꿔 방향을 정한다(+ 는 z 축에서 보아 반시계) */
function arcArrow(name: string, color: number, r: number, span: number): ArcArrow {
  const grp = named(new THREE.Group(), name);
  const m = arrowMat(color);
  const head = 0.07 / r;
  const pts: THREE.Vector3[] = [];
  const half = span / 2 - head * 0.5;
  for (let i = 0; i <= 24; i++) {
    const a = -half + (2 * half * i) / 24;
    pts.push(v3(r * Math.cos(a), r * Math.sin(a), 0));
  }
  grp.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.012, 8, false), m));
  const coneAt = (a: number, dir: number): THREE.Mesh => {
    const g = new THREE.ConeGeometry(0.035, 0.07, 16);
    g.translate(0, 0.035, 0);
    const c = mesh(g, m);
    c.position.set(r * Math.cos(a), r * Math.sin(a), 0);
    c.rotation.z = a + (dir > 0 ? 0 : Math.PI);
    return c;
  };
  const headPos = coneAt(span / 2 - head, 1);
  const headNeg = coneAt(-(span / 2 - head), -1);
  grp.add(headPos, headNeg);
  finishArrow(grp);
  return { grp, headPos, headNeg };
}

// ───────────── 이름표 ─────────────
interface TagDef {
  stage: number;
  text: string;
  k: number;
  /** 세계 자리 */
  pos: () => [number, number, number];
  target: string;
  still?: boolean;
  /** 도는 부품을 가리키는 이름표는 주축이 돌 때 숨긴다 */
  hideSpin?: boolean;
  /** 핸들에 붙은 이름표는 핸들이 숨으면 함께 숨는다 */
  needKey?: boolean;
}

interface Cur {
  tau: number;
  rate: number;
  ell: number;
  keyOn: boolean;
  spin: number;
  g: number;
  d: number;
}

export default function buildD137(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.2));

  // ───────────── 재질 (2단계 자름용 셰이더를 붙인다) ─────────────
  const cutU = { value: 0 };
  const cutMeshes: THREE.Mesh[] = [];
  /** 자른 단계의 단면 뚜껑: 부품마다 하나, 부품의 자식이라 부품과 함께 움직이고, 부품 로컬에서 평면이 바뀔 때만 다시 만든다 */
  interface CutCap {
    part: THREE.Mesh;
    soups: Soup[];
    cap: THREE.Mesh;
    key: string;
  }
  const caps: CutCap[] = [];
  const capMats = new Map<THREE.Material, THREE.MeshBasicMaterial>();
  // cutMix: 단면 색에 부품 색을 섞는 비율. 몸통·주축대·일감은 살구색(.28), 판·발·피니언·핸들은 제 색을 밝게(.9) — 산과 이, 판 기어와 피니언이 서로 구별되게
  const paintCut = (color: number, o?: { metalness?: number; roughness?: number }, cutMix = 0.28): THREE.MeshPhysicalMaterial => {
    const m = paint(color, o);
    m.side = THREE.DoubleSide;
    m.onBeforeCompile = (sh): void => {
      sh.uniforms.uCut = cutU;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      // 잘린 곳의 속(뒷면)은 단면 뚜껑이 가린다. 혹시 보이면 단면으로 착각하지 않게 어두운 속 색
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nuniform float uCut;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uCut > 0.5 && vWPos.z > 0.0) discard;')
        .replace('#include <opaque_fragment>', 'if (uCut > 0.5 && !gl_FrontFacing) outgoingLight = diffuseColor.rgb * 0.22;\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = (): string => 'md137cut';
    // 단면 뚜껑 재질: 지금까지의 단면 색 규칙 그대로(살구색과 부품 색을 cutMix 로 섞음)
    const pc = new THREE.Color(color).lerp(new THREE.Color(1, 1, 1), 0.12);
    const cc = new THREE.Color(0.9, 0.6, 0.36).lerp(pc, cutMix);
    // 빛을 받지 않는 단색(예전 단면 칠과 같은 밝기) — 한 평면 위에서 얼룩 없이 고른 색
    const capM = new THREE.MeshBasicMaterial({ color: cc, side: THREE.FrontSide });
    capM.polygonOffset = true;
    capM.polygonOffsetFactor = -2;
    capM.polygonOffsetUnits = -2;
    capMats.set(m, capM);
    return m;
  };
  const matHead = paintCut(0xd8d2c0, { roughness: 0.55 });
  const matNose = paintCut(0x7d8a96);
  const matBody = paintCut(0x9aa6b0);
  const matFront = paintCut(0xb8c2ca);
  const matScroll = paintCut(0x2fae5a, undefined, 0.9);
  const matJaw = paintCut(0x2f7fd8, undefined, 0.9);
  const matPin = paintCut(0xf08c1e, { metalness: 0.3, roughness: 0.35 }, 0.9);
  const matBar = paintCut(0xc9a25a, { metalness: 0.5, roughness: 0.3 });
  const matKey = paintCut(0x4d5a64, undefined, 0.9);
  const matDot = paintCut(0x27313a);
  // 주축 코는 주축대 옆면에 .005 묻혀 있어 두 단면이 그만큼 겹친다 — 주축대 단면을 한 칸 뒤로 물려 깜박이지 않게
  capMats.get(matHead)!.polygonOffsetFactor = -1;
  capMats.get(matHead)!.polygonOffsetUnits = -1;
  /** 부품 등록: soups 는 합치기 전 낱낱의 닫힌 입체(겹친 조각끼리 단면이 엉키지 않게 조각마다 따로 자른다) */
  const reg = (m: THREE.Mesh, parent: THREE.Object3D, name: string, soups?: Soup[]): THREE.Mesh => {
    named(m, name);
    parent.add(m);
    cutMeshes.push(m);
    const cap = named(new THREE.Mesh(new THREE.BufferGeometry(), capMats.get(m.material as THREE.Material)!), `${name}Section`);
    cap.castShadow = false;
    cap.receiveShadow = false;
    cap.userData.noAO = true;
    cap.renderOrder = 1;
    cap.visible = false;
    m.add(cap);
    caps.push({ part: m, soups: soups ?? [soupOf(m.geometry)], cap, key: '' });
    return m;
  };
  /** 합치기 전에 조각마다 soup 를 뜬 뒤 합친다 */
  const mergeCut = (parts: THREE.BufferGeometry[]): { geo: THREE.BufferGeometry; soups: Soup[] } => {
    const soups = parts.map(soupOf);
    return { geo: merge(parts), soups };
  };
  const _n: P3 = [0, 0, 1];
  /** 자른 단계: 부품마다 세계 평면 z = 0 을 부품 로컬로 옮겨, 바뀌었으면 단면 뚜껑을 다시 만든다 */
  const updateCaps = (on: boolean): void => {
    if (on) g.updateMatrixWorld(true);
    for (const c of caps) {
      if (!on) {
        c.cap.visible = false;
        continue;
      }
      const e = c.part.matrixWorld.elements;
      const len = Math.hypot(e[2]!, e[6]!, e[10]!);
      _n[0] = e[2]! / len;
      _n[1] = e[6]! / len;
      _n[2] = e[10]! / len;
      const c0 = -e[14]! / len;
      const key = `${_n[0].toFixed(7)},${_n[1].toFixed(7)},${_n[2].toFixed(7)},${c0.toFixed(7)}`;
      if (key === c.key) {
        c.cap.visible = c.cap.geometry.getAttribute('position')?.count > 0;
        continue;
      }
      c.key = key;
      // 평면 위의 두 축(ax × ay = n)
      const ref: P3 = Math.abs(_n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
      const ay0 = cross3(_n, ref);
      const la = Math.hypot(ay0[0], ay0[1], ay0[2]);
      const ay: P3 = [ay0[0] / la, ay0[1] / la, ay0[2] / la];
      const ax = cross3(ay, _n);
      const out: number[] = [];
      for (const s of c.soups) capSoup(s, _n, c0, ax, ay, out);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
      c.cap.geometry.dispose();
      c.cap.geometry = geo;
      // 평면에 닿지 않는 부품(통째로 남거나 통째로 잘려 나감)은 뚜껑이 비므로 숨긴다
      c.cap.visible = out.length > 0;
    }
  };

  // ───────────── 주축대(고정, 세계 좌표) ─────────────
  reg(mesh(boxGeo(-2.15, -1.55, 0.18, 2.45, -0.8, 0.8), matHead), g, 'headstock');

  // ───────────── 척 ─────────────
  const chuck = named(new THREE.Group(), 'chuck');
  chuck.position.set(CHUCK[0], CHUCK[1], CHUCK[2]);
  chuck.rotation.y = Math.PI / 2;
  g.add(chuck);
  const spinG = named(new THREE.Group(), 'spinG');
  chuck.add(spinG);

  reg(mesh(cylGeo('z', 0.45, -0.155, -0.1, 0, 0, 64), matNose), spinG, 'spindleNose');

  // 척 몸통 뒤쪽: 바닥 판(피니언 구멍 자리를 파냄) + 가운데 턱 + 바깥 벽 + 구멍 조각
  const bodyFront = (() => {
    const W = K.HOLE_W;
    const notches: Notch[] = K.PIN_ANG.map((a) => ({ a: a * DEG, w: W, uIn: 0.62 }));
    const parts: THREE.BufferGeometry[] = [];
    parts.push(extZ(notchedShape(K.BODY_R, notches, 0.22), -0.1, K.FLOOR_TOP));
    parts.push(extZ(ringShape(0.25, 0.22, 64), K.FLOOR_TOP, 0.655));
    // 바깥 벽 r .955~1.00, z .40~.655: 구멍 조각 사이의 세 호
    const ns = [...notches].sort((p, q) => p.a - q.a);
    ns.forEach((n, i) => {
      const prev = ns[(i + ns.length - 1) % ns.length]!;
      let a0o = prev.a + Math.asin(W / K.BODY_R);
      let a0i = prev.a + Math.asin(W / K.WALL_R_IN);
      if (i === 0) {
        a0o -= TAU;
        a0i -= TAU;
      }
      const outer = arcPts(K.BODY_R, a0o, n.a - Math.asin(W / K.BODY_R));
      const inner = arcPts(K.WALL_R_IN, n.a - Math.asin(W / K.WALL_R_IN), a0i);
      parts.push(extZ(shapeFrom([...outer, ...inner]), K.FLOOR_TOP, 0.655));
    });
    // 피니언 구멍(반지름 .62~테)을 둘러싼 조각: 아래(바닥 높이)와 위(벽 높이)
    const tc = Math.sqrt(K.HOLE_R * K.HOLE_R - (K.FLOOR_TOP - K.PIN_Z) ** 2);
    const phi1 = Math.atan2(K.FLOOR_TOP - K.PIN_Z, tc);
    const circ = (a0: number, a1: number, n: number): V2[] => {
      const o: V2[] = [];
      for (let i = 0; i <= n; i++) {
        const a = a0 + ((a1 - a0) * i) / n;
        o.push([K.HOLE_R * Math.cos(a), K.PIN_Z + K.HOLE_R * Math.sin(a)]);
      }
      return o;
    };
    const zb = -0.1;
    const zt = K.FLOOR_TOP;
    const lowOutline: V2[] = [
      ...lineSub([-W, zb], [W, zb], 24),
      ...lineSub([W, zb], [W, zt], 2),
      ...lineSub([W, zt], [tc, zt], 3),
      ...circ(phi1, -Math.PI - phi1, 28),
      ...lineSub([-tc, zt], [-W, zt], 3),
      [-W, zt]
    ];
    const hiOutline: V2[] = [
      ...lineSub([-W, zt], [-tc, zt], 3),
      ...circ(Math.PI - phi1, phi1, 20),
      ...lineSub([tc, zt], [W, zt], 3),
      ...lineSub([W, zt], [W, 0.655], 2),
      ...lineSub([W, 0.655], [-W, 0.655], 24),
      [-W, 0.655]
    ];
    // 점 중복(윤곽 이음새)을 줄인다
    const dedupe = (p: V2[]): V2[] => p.filter((q, i) => i === 0 || Math.hypot(q[0] - p[i - 1]![0], q[1] - p[i - 1]![1]) > 1e-6);
    for (const n of notches) {
      parts.push(
        radialPiece(dedupe(lowOutline), n.a, () => 0.62, (t) => K.uOnCircle(K.BODY_R, t)),
        radialPiece(dedupe(hiOutline), n.a, (t) => K.uOnCircle(K.WALL_R_IN, t), (t) => K.uOnCircle(K.BODY_R, t))
      );
    }
    const bb = mergeCut(parts);
    reg(mesh(bb.geo, matBody), spinG, 'bodyBack', bb.soups);
    // 앞판(안내 길 셋): 30°·150°·270°, 폭 ±.13, 반지름 .25~테에서 열림
    const gn: Notch[] = K.JAW_ANG.map((a) => ({ a: a * DEG, w: 0.13, uIn: 0.25 }));
    return reg(mesh(extZ(notchedShape(1.0, gn, 0.22), 0.655, 0.85), matFront), spinG, 'bodyFront');
  })();

  // ───────────── 소용돌이 판(β): 판 + 앞면 소용돌이 산 + 뒷면 판 기어 ─────────────
  const scrollG = named(new THREE.Group(), 'scrollG');
  spinG.add(scrollG);
  {
    const parts: THREE.BufferGeometry[] = [extZ(ringShape(0.94, 0.26, 96), 0.5, 0.6)];
    // 산: 가운데 선 r = .26 + .09φ/2π. 안쪽 가장자리가 판 구멍(.26) 안으로 들지 않게 r .28 에서 시작해 .92 에서 끝난다
    const phi0 = TAU * ((0.28 - K.R_SCROLL0) / K.PITCH);
    const n = Math.ceil(((K.PHI_MAX - phi0) / TAU) * 96);
    const inner: V2[] = [];
    const outer: V2[] = [];
    for (let i = 0; i <= n; i++) {
      const phi = phi0 + ((K.PHI_MAX - phi0) * i) / n;
      const r = K.ridgeR(phi);
      inner.push([(r - 0.02) * Math.cos(phi), (r - 0.02) * Math.sin(phi)]);
      outer.push([(r + 0.02) * Math.cos(phi), (r + 0.02) * Math.sin(phi)]);
    }
    parts.push(stripSolid(inner, outer, 0.6, 0.645));
    for (let k = 0; k < K.CROWN_N; k++) parts.push(hexa(K.crownTooth(k)));
    const sc = mergeCut(parts);
    reg(mesh(sc.geo, matScroll), scrollG, 'scroll', sc.soups);
  }

  // ───────────── 세 발(발 안쪽 면 g) ─────────────
  const jawRots: THREE.Group[] = [];
  const jawSlides: THREE.Group[] = [];
  K.JAW_ANG.forEach((ang, j) => {
    const rot = named(new THREE.Group(), `jawRot${j + 1}`);
    rot.rotation.z = ang * DEG;
    spinG.add(rot);
    const slide = named(new THREE.Group(), `jawSlide${j + 1}`);
    rot.add(slide);
    jawRots.push(rot);
    jawSlides.push(slide);
    // 미끄럼 쇠 바닥 z .655(몸통 바깥 벽 윗면과 같은 높이). 전에는 .65 라 열림 쪽에서 벽 윗면에 .005 묻혀, 잘라 본 속에서 두 단면이 겹쳐 깜박였다(2026-12-10)
    const parts: THREE.BufferGeometry[] = [boxGeo(0.02, 0.46, -0.12, 0.12, 0.655, 0.85)];
    // 물림 덩어리: (u, z) 윤곽을 t 방향으로 ±.12 압출. 물림 면(u 0)에 가는 홈 3줄
    const prof: V2[] = [
      [0, 0.85],
      [0.46, 0.85],
      [0.46, 1.0],
      [0.22, 1.0],
      [0.22, 1.15],
      [0, 1.15]
    ];
    for (const zc of [1.06, 1.0, 0.94]) prof.push([0, zc + 0.008], [0.012, zc + 0.008], [0.012, zc - 0.008], [0, zc - 0.008]);
    const bite = extrude(shapeFrom(prof), 0.24, 0, 4);
    bite.rotateX(Math.PI / 2);
    parts.push(bite);
    // 뒤의 이 셋(소용돌이 홈에 낌): 발 로컬 (u', t) 곡선을 폭 .03 띠로
    for (const c of K.TOOTH_C[j]!) {
      const e = K.toothEdges(c, 20);
      parts.push(stripSolid(e.inner, e.outer, 0.605, 0.655));
    }
    const jm = mergeCut(parts);
    reg(mesh(jm.geo, matJaw), slide, `jaw${j + 1}`, jm.soups);
  });

  // ───────────── 일감 ─────────────
  const barG = named(new THREE.Group(), 'barG');
  spinG.add(barG);
  {
    const geo = lathe(rodProfile(0.4, 0.87, 1.8, 0, 0.02), 64);
    geo.rotateX(Math.PI / 2);
    reg(mesh(geo, matBar), barG, 'bar');
    reg(mesh(cylGeo('z', 0.03, 1.8, 1.806, 0, 0, 24), matDot), barG, 'barCenterDot');
  }

  // ───────────── 피니언 셋(κ) ─────────────
  const pinSpins: THREE.Group[] = [];
  K.PIN_ANG.forEach((ang, k) => {
    const pos = named(new THREE.Group(), `pinPos${k + 1}`);
    pos.position.z = K.PIN_Z;
    pos.rotation.z = ang * DEG;
    spinG.add(pos);
    const sp = named(new THREE.Group(), `pinSpin${k + 1}`);
    pos.add(sp);
    pinSpins.push(sp);
    const gear = extrude(shapeFrom(involuteOutline(K.PIN_TEETH, K.PIN_RA, K.PIN_RF, 0)), K.CROWN_R1 - K.CROWN_R0, 0, 4);
    gear.rotateY(-Math.PI / 2);
    gear.translate((K.CROWN_R0 + K.CROWN_R1) / 2, 0, 0);
    // 축: 안쪽 몸은 원기둥, 바깥 끝 .08 은 네모 구멍이 뚫린 고리
    const sock = shapeFrom(circlePts(0.07, 32));
    sock.holes.push(pathFrom([[-0.025, -0.025], [-0.025, 0.025], [0.025, 0.025], [0.025, -0.025]]));
    const ring = extrude(sock, 0.08, 0, 4);
    ring.rotateY(-Math.PI / 2);
    ring.translate(0.955, 0, 0);
    const pm = mergeCut([gear, cylGeo('x', 0.07, 0.62, 0.915, 0, 0, 32), ring]);
    reg(mesh(pm.geo, matPin), sp, `pinion${k + 1}`, pm.soups);
  });

  // ───────────── 척 핸들(90° 피니언에 꽂힘) ─────────────
  const keyPos = named(new THREE.Group(), 'keyPos');
  keyPos.position.z = K.PIN_Z;
  keyPos.rotation.z = 90 * DEG;
  spinG.add(keyPos);
  const keyRot = named(new THREE.Group(), 'keyRot');
  keyPos.add(keyRot);
  const keyG = named(new THREE.Group(), 'keyG');
  keyRot.add(keyG);
  const km = mergeCut([boxGeo(0.915, 1.35, -0.023, 0.023, -0.023, 0.023), cylGeo('z', 0.03, -0.25, 0.25, 1.38, 0, 24)]);
  reg(mesh(km.geo, matKey), keyG, 'key', km.soups);

  // ───────────── 화살표 ─────────────
  const PURPLE = 0x7a4fd0;
  const handArrow = arcArrow('handForce', PURPLE, 0.3, 70 * DEG);
  handArrow.grp.position.x = 1.45;
  handArrow.grp.rotation.y = Math.PI / 2; // 호의 축(z)을 핸들 축(+x, 바깥쪽)으로
  keyPos.add(handArrow.grp);
  const scrollArrow = arcArrow('scrollTurn', 0xf5f5f5, 0.97, 60 * DEG);
  scrollArrow.grp.position.z = 0.66;
  scrollArrow.grp.rotation.z = 90 * DEG;
  chuck.add(scrollArrow.grp);
  const jawArrows: THREE.Group[] = jawSlides.map((s, j) => {
    const a = straightArrow(`jawMove${j + 1}`, 0xf5f5f5, 0.2);
    a.position.set(0.6, 0, 1.2);
    s.add(a);
    return a;
  });

  // ───────────── 지시선 끝 ─────────────
  const tipRim = tipMesh('tipRim', chuck, Math.cos(240 * DEG), Math.sin(240 * DEG), 0.4);
  void tipRim;
  tipMesh('tipJaw', jawSlides[0]!, 0.4, 0, 1.0);
  const tipBar = tipMesh('tipBar', chuck, 0, 0.4, 1.795);
  tipMesh('tipKey', keyG, 1.41, 0, 0);
  tipMesh('tipHead', g, -1.85, 2.1, 0.8);
  const tipScroll = tipMesh('tipScroll', chuck, 0, 0, 0.645);
  tipMesh('tipJawTooth', jawSlides[2]!, 0.46, 0, 0.7);
  tipMesh('tipPinHole', chuck, 0, 1.0, K.PIN_Z);
  tipMesh('tipPinion', chuck, 0, 0.82, K.PIN_Z);
  tipMesh('tipCrown', chuck, 0, 0.8, 0.46);
  const tipRidge = tipMesh('tipRidge', chuck, 0, -0.75, 0.625);
  tipMesh('tipTooth2', jawSlides[2]!, 0.175, 0, 0.63);
  tipMesh('tipSquare', keyG, 1.1, 0, 0);

  // ───────────── 이름표 ─────────────
  const cur: Cur = { tau: 0, rate: 0, ell: 0, keyOn: true, spin: 0, g: K.G_OPEN, d: K.G_OPEN - K.R_BAR };
  const jawTagPos = (): [number, number, number] => {
    const p = cw((cur.g + 0.4) * Math.cos(30 * DEG), (cur.g + 0.4) * Math.sin(30 * DEG), 1.0);
    return [p[0] + 0.45, p[1] + 0.75, p[2] - 0.35];
  };
  /** 1단계용(390 폭에서 잘리지 않게 발 가까이) */
  const jawTagPos1 = (): [number, number, number] => {
    const p = cw((cur.g + 0.4) * Math.cos(30 * DEG), (cur.g + 0.4) * Math.sin(30 * DEG), 1.0);
    return [p[0] + 0.1, p[1] + 0.5, p[2] - 0.05];
  };
  const lowJawTagPos = (): [number, number, number] => {
    const p = cw(0, -(cur.g + 0.46), 0.7);
    return [p[0] + 0.3, p[1] - 0.12, p[2] - 0.55];
  };
  const keyTagPos = (): [number, number, number] => {
    const p = cw(0, 1.41 + cur.ell, 0);
    return [p[0] + 0.5, p[1] - 0.15, p[2] - 0.7];
  };
  const TAGS: TagDef[] = [
    { stage: 0, text: '척 몸통', k: 0.62, pos: () => [-0.95, 0.7, 1.15], target: 'tipRim', still: true },
    { stage: 0, text: '세 발', k: 0.62, pos: jawTagPos, target: 'tipJaw', hideSpin: true },
    { stage: 0, text: '일감', k: 0.6, pos: () => [0.55, 2.35, 0.35], target: 'tipBar', still: true },
    { stage: 0, text: '척 핸들', k: 0.58, pos: keyTagPos, target: 'tipKey', needKey: true },
    { stage: 0, text: '주축대(속에 모터)', k: 0.58, pos: () => [-1.85, 2.7, 0.55], target: 'tipHead' },
    { stage: 1, text: '소용돌이 판', k: 0.52, pos: () => [-1.0, 0.72, 0.75], target: 'tipScroll', still: true },
    { stage: 1, text: '발 뒤의 이(홈에 낌)', k: 0.5, pos: lowJawTagPos, target: 'tipJawTooth', hideSpin: true },
    { stage: 1, text: '피니언 구멍', k: 0.5, pos: () => [-1.55, 3.0, 0.55], target: 'tipPinHole', hideSpin: true, still: true },
    { stage: 1, text: '세 발', k: 0.5, pos: jawTagPos1, target: 'tipJaw', hideSpin: true },
    { stage: 2, text: '피니언', k: 0.48, pos: () => [-1.8, 2.62, 0.4], target: 'tipPinion', still: true },
    { stage: 2, text: '판 기어', k: 0.48, pos: () => [-0.25, 2.3, 0.4], target: 'tipCrown', still: true },
    { stage: 2, text: '소용돌이 산', k: 0.46, pos: () => [-0.35, 1.05, 0.4], target: 'tipRidge', still: true },
    { stage: 2, text: '발의 이', k: 0.46, pos: () => [-0.4, 0.7, 0.4], target: 'tipTooth2' },
    { stage: 2, text: '척 핸들(네모 구멍)', k: 0.46, pos: () => [-0.2, 2.72, 0.4], target: 'tipSquare', needKey: true }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    if (def.still === true) t.userData.leaderStill = true;
    w.add(leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let mt = 0; // 조작 시계(정지 중에는 가지 않는다)
  const man = {
    tauA: 0,
    tauT: 0,
    mt0: 0, // 지금 τ 구간의 시작 시각
    ts: 0,
    mtS: 0, // 처음 만진 시각(주축·핸들 높이를 정리하는 시계)
    spinF0: 0, // 처음 만졌을 때 주축이 돌다 만 쪽수(0~1 바퀴 안의 위치). 앞으로 한 바퀴 채워 멈춘다
    ell0: 0,
    key0: true
  };
  let lastDir = 1;
  let lastSpeed = -1;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  const SPIN_STOP = 0.6;
  const ELL_STOP = 0.4;
  const frac = (x: number): number => x - Math.floor(x);
  const blend = { on: false, t0: 0, spinA: 0, ellA: 0, keyA: true };

  const manTauAt = (m: number): number => K.manTau(man.tauA, man.tauT, m, man.ts);
  const rateOf = (f: (x: number) => number, x: number): number => (f(x + 0.01) - f(x - 0.01)) / 0.02;

  const stateNow = (): Omit<Cur, 'g' | 'd'> => {
    if (manual) {
      const m = mt - man.mt0;
      const ms = mt - man.mtS;
      const tau = manTauAt(m);
      const settled = man.spinF0 === 0 || ms >= SPIN_STOP;
      // 한 바퀴를 채워 멈추면 0 바퀴와 같은 자세 — 0 으로 돌려 「도는 중」으로 남지 않게 한다
      const spinTurns = settled ? 0 : man.spinF0 + (1 - man.spinF0) * K.S(ms / SPIN_STOP);
      return { tau, rate: rateOf(manTauAt, m), ell: man.ell0 * (1 - K.S(ms / ELL_STOP)), keyOn: man.key0 || settled, spin: spinTurns };
    }
    const c = K.mod(tm, K.T);
    const base = { tau: K.tauAuto(c), rate: rateOf(K.tauAuto, c), ell: K.ellAuto(c), keyOn: K.keyShownAuto(c), spin: K.spinAuto(c) };
    if (blend.on) {
      // 「자동으로 보기」로 돌아왔을 때 주축이 덜 멈췄거나 핸들이 덜 꽂혔으면 마저 잇는다
      const bt = tm - blend.t0;
      if (bt >= SPIN_STOP || bt < 0) blend.on = false;
      else {
        base.spin = blend.spinA > 0 ? blend.spinA + (1 - blend.spinA) * K.S(bt / SPIN_STOP) : base.spin;
        base.ell = base.ell + (blend.ellA - base.ell) * (1 - K.S(bt / ELL_STOP));
        base.keyOn = base.keyOn && blend.keyA;
      }
    }
    return base;
  };

  const apply = (): void => {
    const s = stateNow();
    cur.tau = s.tau;
    cur.rate = s.rate;
    cur.ell = s.ell;
    cur.keyOn = s.keyOn;
    cur.spin = s.spin;
    cur.g = K.gOf(s.tau);
    cur.d = K.dOf(s.tau);
    const cutOn = stage === 2;
    const beta = K.betaOf(s.tau);
    const kappa = K.kappaOf(s.tau);

    spinG.rotation.z = cutOn ? 0 : TAU * s.spin;
    scrollG.rotation.z = beta;
    jawSlides.forEach((j) => (j.position.x = cur.g));
    barG.position.y = -cur.d;
    pinSpins.forEach((p) => (p.rotation.x = -kappa));
    keyRot.rotation.x = -kappa;
    keyG.position.x = s.ell;
    keyPos.visible = s.keyOn;

    // 보이기·자르기
    bodyFront.visible = stage !== 1;
    barG.visible = stage !== 1; // 1단계: 일감이 소용돌이 판 가운데와 아래 발을 가려 숨긴다(notes)
    cutU.value = cutOn ? 1 : 0;
    for (const m of cutMeshes) {
      m.castShadow = !cutOn;
      m.userData.noAO = cutOn;
    }
    updateCaps(cutOn);

    // 화살표
    const turning = Math.abs(s.rate) > 0.3;
    handArrow.grp.visible = turning && s.keyOn;
    handArrow.headNeg.visible = s.rate > 0; // 바깥에서 보아 시계 방향이 +
    handArrow.headPos.visible = s.rate < 0;
    scrollArrow.grp.visible = stage === 1 && turning;
    scrollArrow.headPos.visible = s.rate > 0;
    scrollArrow.headNeg.visible = s.rate < 0;
    jawArrows.forEach((a) => {
      a.visible = stage === 1 && turning;
      a.rotation.z = s.rate > 0 ? Math.PI : 0;
    });

    // 지시선 끝: 일감 위, 소용돌이 산(판이 돌면 산 가운데 선이 따라 움직인다)
    tipBar.position.y = 0.4 - cur.d;
    const ridgeAt = (theta: number, rWant: number): number => {
      const base = theta - beta;
      const m = Math.round((rWant - K.R_SCROLL0) / K.PITCH - base / TAU);
      return K.ridgeR(base + TAU * m);
    };
    const rs = ridgeAt(215 * DEG, 0.7);
    tipScroll.position.set(rs * Math.cos(215 * DEG), rs * Math.sin(215 * DEG), 0.645);
    tipRidge.position.set(0, -ridgeAt(270 * DEG, 0.75), 0.625);

    const spinning = s.spin > 0.001 && s.spin < 4.999;
    for (const { w, def } of wraps) {
      let vis = def.stage === stage;
      if (def.hideSpin === true && spinning) vis = false;
      if (def.needKey === true && !s.keyOn) vis = false;
      const p = def.pos();
      w.position.set(p[0], p[1], p[2]);
      w.visible = vis;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 조작 ─────────────
  const setControl = (id: string, v: number): void => {
    if (id !== 'turn') return;
    const target = K.clamp(v, 0, 7);
    const now = stateNow();
    if (!manual) {
      // 처음 만짐: 주축은 멈추고 핸들은 꽂힌 채가 되도록, 지금 자세에서 이어서 정리한다
      manual = true;
      man.mtS = mt;
      man.spinF0 = frac(now.spin);
      man.ell0 = now.ell;
      man.key0 = now.keyOn;
    }
    if (target !== now.tau) lastDir = target > now.tau ? 1 : -1;
    if (stopped()) {
      // 정지 중이거나 아직 움직인 적이 없으면 바로 목표 자세(주축·핸들도 바로 정리)
      man.tauA = target;
      man.tauT = target;
      man.ts = 0;
      man.mt0 = mt;
      man.spinF0 = 0;
      man.ell0 = 0;
      man.key0 = true;
    } else {
      man.tauA = now.tau;
      man.tauT = target;
      man.ts = K.manTime(target - now.tau);
      man.mt0 = mt;
      // 움직이기 시작한 바로 뒤에 정지 단추를 누르면 update 가 더 오지 않아 도중 자세에 멈춘다 → 정지를 알아채면 바로 목표 자세로
      setTimeout(settleIfStopped, 320);
    }
    apply();
  };
  function settleIfStopped(): void {
    if (!stopped()) {
      // 아직 재생 중이면 움직임(조작 τ, 주축 멈춤, 되돌림 잇기)이 끝날 때까지 다시 본다
      const busy = manual ? mt - man.mt0 < man.ts || (man.spinF0 !== 0 && mt - man.mtS < SPIN_STOP) || mt - man.mtS < ELL_STOP : blend.on;
      if (busy) setTimeout(settleIfStopped, 300);
      return;
    }
    if (manual) {
      man.tauA = man.tauT;
      man.ts = 0;
      man.spinF0 = 0;
      man.ell0 = 0;
      man.key0 = true;
    }
    blend.on = false;
    apply();
  }

  // ───────────── 화면 문구 ─────────────
  const phaseText = (): string => {
    if (manual) return '손으로 조작';
    const c = K.mod(tm, K.T);
    if (c < 0.8 || (c >= 10.6 && c < 11.4)) return '핸들을 꽂음';
    if (c < 4.0) return '조임';
    if (c < 4.6 || (c >= 14.6 && c < 15.2)) return '핸들을 뺌';
    if (c < 10.6) return '주축이 돎';
    if (c < 14.6) return '풂';
    return '기다림';
  };

  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '핸들 돌린 바퀴', value: `${cur.tau.toFixed(1)}바퀴` });
    out.push({ label: '소용돌이 판이 돈 양', value: `${(cur.tau / 4).toFixed(2)}바퀴` });
    out.push({ label: '발 안쪽 면(가운데에서)', value: cur.g.toFixed(3) });
    out.push({ label: '일감 가운데 어긋남', value: cur.d.toFixed(3) });
    out.push({ label: '지금', value: phaseText() });
    const principle = [
      '핸들을 돌리면 세 발이 똑같이 움직여요. 그래서 둥근 일감이 저절로 가운데에 물려요.',
      '소용돌이 판이 돌면 홈이 발의 이를 가운데로 밀어요. 판이 한 바퀴 돌아야 발이 홈 한 칸만큼 움직여요.',
      '핸들이 피니언을 4바퀴 돌리면 판이 1바퀴 돌아요. 발마다 이의 자리가 1/3 칸씩 달라 발에 번호가 있어요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '색', value: '보라 화살표는 손이 핸들을 돌리는 힘이에요. 흰 곡선 화살표는 판이 도는 쪽, 흰 곧은 화살표는 발이 가는 쪽이에요. 「잘라 본 속」에서 몸통·주축대·일감의 잘린 면은 살구색, 판·발·피니언·핸들의 잘린 면은 제 색을 밝게 칠했어요.' });
    out.push({ label: '메모', value: '원뿔 기어를 판 기어와 곧은 이 피니언으로 단순하게 그렸어요. 발을 붙드는 T 홈, 발의 겉발·속발 나눔, 몸통을 주축에 다는 볼트는 뺐어요.' });
    out.push({ label: '메모', value: '일감은 처음부터 아래 발에 얹혀 있고, 핸들을 꽂고 빼는 손은 그리지 않았어요. 핸들은 주축이 돌 때 안 보이게 숨겨요. 손 대신 보라 화살표로 돌리는 힘을 보여요.' });
    out.push({ label: '메모', value: '핸들은 꼭 빼고 돌려요. 주축이 돌 때는 도는 부품을 가리키는 이름표(세 발·피니언 구멍 등)를 숨겨요. 이름표 선 끝이 척과 함께 빙빙 돌아 엉뚱한 곳을 가리키지 않게 하려는 거예요.' });
    out.push({ label: '메모', value: '소용돌이 산은 판 구멍 가까이에서 시작해 한 바퀴에 .09 씩 감겨요(모형 값). 판 기어 이 48개, 피니언 이 12개예요.' });
    if (stage === 1) out.push({ label: '메모', value: '발의 안내 길이 있는 앞판과, 판 가운데를 가리는 일감은 숨겼어요. 발은 그 길 안에서 반지름 방향으로만 미끄러져요. 발 뒤의 이가 소용돌이 산 사이 홈에 끼어 있어요.' });
    if (stage === 2) out.push({ label: '메모', value: '앞쪽 반을 잘라 낸 그림이라 주축이 돌 때도 척은 멈춘 채 보여요. 주축대 속의 모터는 그리지 않았어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '물리고 돌리기', hint: '핸들을 돌리면 세 발이 함께 모여 일감을 가운데로 들어 올려 물어요. 핸들을 뺀 뒤에 돌아요.', view: { pos: [2.75, 2.6, 2.45], target: [-0.7, 1.55, 0] } },
      { id: 'scroll', label: '소용돌이 판', hint: '초록 소용돌이 판이 돌면 홈이 안쪽으로 감기는 것처럼 보여요. 세 발이 똑같이 움직이는지 보세요.', view: { pos: [1.85, 2.25, 1.05], target: [-0.55, 1.7, 0] } },
      { id: 'cut', label: '잘라 본 속', hint: '위의 주황 피니언이 판 뒤의 기어를 돌리고, 아래 발의 이는 소용돌이 홈 사이에 끼어 있어요.', view: { pos: [-0.65, 1.93, 3.1], target: [-0.95, 1.7, 0] } }
    ],
    setStage,
    controls: [{ id: 'turn', label: '핸들 돌린 바퀴(0 열림 · 7 물림)', min: 0, max: 7, step: 0.5, value: 0, unit: '바퀴' }],
    presets: [
      { label: '열림', values: { turn: 0 } },
      { label: '반쯤', values: { turn: 3.5 } },
      { label: '물림', values: { turn: 7 } }
    ],
    setControl,
    resetControls(): void {
      if (!manual) return;
      // 지금 자세와 같은 자동 시각으로 이어 붙인다(마지막으로 움직인 쪽을 이어 간다). 핸들이 꽂힌 채·주축이 선 구간이라 튀지 않는다
      // 주축이 아직 덜 멈췄거나 핸들이 덜 꽂혔으면(재생 중 조작 직후) .6초 동안 마저 이어 준다
      const now = stateNow();
      tm = tm - K.mod(tm, K.T) + K.autoTimeFor(now.tau, lastDir);
      const spinA = frac(now.spin);
      blend.on = !stopped() && (spinA > 0.0005 || now.ell > 0.0005 || !now.keyOn);
      blend.t0 = tm;
      blend.spinA = spinA;
      blend.ellA = now.ell;
      blend.keyA = now.keyOn;
      if (blend.on) setTimeout(settleIfStopped, 320);
      manual = false;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      mt += dt * speed;
      apply();
    },
    view: { pos: [2.75, 2.6, 2.45], target: [-0.7, 1.55, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}

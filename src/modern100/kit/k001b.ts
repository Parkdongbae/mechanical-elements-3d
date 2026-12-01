// 001 로봇 청소기 — 모양 도우미(three). 식은 k001.ts.
// 좌표: 로봇 로컬(+x 앞, +y 위, +z 오른쪽). 방향각 ψ: x = r cos ψ, z = r sin ψ (앞이 0°, 오른쪽이 +90°, 뒤가 180°).
import * as THREE from 'three';
import { annularSector, circlePath, extrude, mesh, roundedRect, shapeFrom, type V2 } from '../../models/parts/geom';
import { PILE } from './k001';

export const DEG = Math.PI / 180;

export function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

export function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

export function boxMesh(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  return named(mesh(boxGeo(x0, x1, y0, y1, z0, z1), mat), name);
}

/** 세로 모서리가 둥근 상자(모든 모서리 살짝 깎음) */
export function rboxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r: number, c = 0.004): THREE.BufferGeometry {
  const w = x1 - x0;
  const d = z1 - z0;
  const h = y1 - y0;
  const rr = Math.max(0.002, Math.min(r, w / 2 - 0.001, d / 2 - 0.001));
  const cc = Math.min(c, h / 2 - 0.001, w / 2 - 0.001, d / 2 - 0.001);
  const geo = extrude(roundedRect(-w / 2, -d / 2, w / 2, d / 2, rr), h, Math.max(0, cc), 8);
  geo.rotateX(-Math.PI / 2);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
}

export function rboxMesh(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r: number, mat: THREE.Material, name: string, c = 0.004): THREE.Mesh {
  return named(mesh(rboxGeo(x0, x1, y0, y1, z0, z1, r, c), mat), name);
}

/** 원기둥(뚜껑은 CylinderGeometry 의 평면 뚜껑). 축 'x'|'y'|'z', 축 방향 a0 ~ a1, 가운데 (u, w) — 나머지 두 축 */
export function cylGeo(axis: 'x' | 'y' | 'z', r: number, a0: number, a1: number, c1 = 0, c2 = 0, segs = 32, rTop?: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rTop ?? r, r, a1 - a0, segs);
  // 기본 축 = y. 윗면(rTop)이 a1 쪽
  const mid = (a0 + a1) / 2;
  if (axis === 'y') g.translate(c1, mid, c2);
  else if (axis === 'x') {
    g.rotateZ(-Math.PI / 2);
    g.translate(mid, c1, c2);
  } else {
    g.rotateX(Math.PI / 2);
    g.translate(c1, c2, mid);
  }
  return g;
}

export function cylMesh(axis: 'x' | 'y' | 'z', r: number, a0: number, a1: number, c1: number, c2: number, mat: THREE.Material, name: string, segs = 32): THREE.Mesh {
  return named(mesh(cylGeo(axis, r, a0, a1, c1, c2, segs), mat), name);
}

/** 둥근 고리 조각(위에서 본 부채꼴 고리): 반지름 rIn ~ rOut, y0 ~ y1, ψ 범위(도). 닫힌 입체 */
export function ringGeo(rIn: number, rOut: number, y0: number, y1: number, psiA: number, psiB: number, c = 0.003): THREE.BufferGeometry {
  const shape = annularSector(rIn, rOut, -psiB * DEG, -psiA * DEG);
  const segs = Math.max(4, Math.ceil(Math.abs(psiB - psiA) / 3));
  const geo = extrude(shape, y1 - y0, Math.min(c, (y1 - y0) / 2 - 0.001, (rOut - rIn) / 2 - 0.0005), segs);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, (y0 + y1) / 2, 0);
  return geo;
}

/**
 * z = 0 평면으로 자른 두 쪽: near(z ≥ 0), far(z ≤ 0). 삼각형을 평면에서 잘라 위치·법선·uv 를 보간한다.
 * 잘린 면은 만들지 않는다(주황 덮개는 모델이 따로 얹는다).
 */
export function splitZ(src: THREE.BufferGeometry): { near: THREE.BufferGeometry | null; far: THREE.BufferGeometry | null } {
  const g = src.index ? src.toNonIndexed() : src;
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const nor = g.getAttribute('normal') as THREE.BufferAttribute | undefined;
  const uv = g.getAttribute('uv') as THREE.BufferAttribute | undefined;
  type Vtx = [number, number, number, number, number, number, number, number];
  const outs = { near: { p: [] as number[], n: [] as number[], u: [] as number[] }, far: { p: [] as number[], n: [] as number[], u: [] as number[] } };
  const clip = (poly: Vtx[], sign: number): Vtx[] => {
    const res: Vtx[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i]!;
      const b = poly[(i + 1) % poly.length]!;
      const da = a[2] * sign;
      const db = b[2] * sign;
      if (da >= 0) res.push(a);
      if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
        const f = da / (da - db);
        const m = a.map((v, k) => v + (b[k]! - v) * f) as Vtx;
        m[2] = 0;
        res.push(m);
      }
    }
    return res;
  };
  const emit = (poly: Vtx[], o: { p: number[]; n: number[]; u: number[] }): void => {
    for (let k = 1; k + 1 < poly.length; k++) {
      for (const v of [poly[0]!, poly[k]!, poly[k + 1]!]) {
        o.p.push(v[0], v[1], v[2]);
        o.n.push(v[3], v[4], v[5]);
        o.u.push(v[6], v[7]);
      }
    }
  };
  const cnt = pos.count;
  for (let i = 0; i + 2 < cnt; i += 3) {
    const tri: Vtx[] = [];
    for (let k = 0; k < 3; k++) {
      const j = i + k;
      tri.push([
        pos.getX(j),
        pos.getY(j),
        pos.getZ(j),
        nor ? nor.getX(j) : 0,
        nor ? nor.getY(j) : 1,
        nor ? nor.getZ(j) : 0,
        uv ? uv.getX(j) : 0,
        uv ? uv.getY(j) : 0
      ]);
    }
    const zs = tri.map((t) => t[2]);
    if (Math.min(...zs) >= 0) emit(tri, outs.near);
    else if (Math.max(...zs) <= 0) emit(tri, outs.far);
    else {
      const a = clip(tri, 1);
      if (a.length >= 3) emit(a, outs.near);
      const b = clip(tri, -1);
      if (b.length >= 3) emit(b, outs.far);
    }
  }
  if (g !== src) g.dispose();
  const make = (o: { p: number[]; n: number[]; u: number[] }): THREE.BufferGeometry | null => {
    if (o.p.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2));
    return geo;
  };
  return { near: make(outs.near), far: make(outs.far) };
}

/** (X, Y, Z 압출) → 세계 (x = Y, y = Z, z = X) — 사이클 순열이라 앞뒤가 뒤집히지 않는다 */
export function permuteXYZtoYZX(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.applyMatrix4(new THREE.Matrix4().set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1));
  return geo;
}

/** (X, Y, Z 압출) → 세계 (x = Z, y = X, z = Y) */
export function permuteXYZtoZXY(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  return geo;
}

/** 홈이 24 개 난 타이어(축 z, 폭 w): 바깥 0.13 · 홈 바닥 0.121 · 안 0.095 */
export function tireGeo(w = 0.07): THREE.BufferGeometry {
  const pts: V2[] = [];
  const N = 24;
  const rO = 0.13;
  const rG = 0.121;
  const P = (r: number, a: number): V2 => [r * Math.cos(a * DEG), r * Math.sin(a * DEG)];
  for (let k = 0; k < N; k++) {
    const a0 = k * 15;
    pts.push(P(rO, a0 + 0.8), P(rO, a0 + 8.2), P(rG, a0 + 9.4), P(rG, a0 + 14.2));
  }
  const shape = shapeFrom(pts);
  shape.holes.push(circlePath(0, 0, 0.095));
  return extrude(shape, w, 0.006, 24);
}

/** 가운데 솔 털 줄: 반지름 r0 ~ r1, 폭 2·half 인 판이 z 를 따라 감기며 간다. ang0 + twist·(z / zFull) 만큼 돎(두 쪽이 z = 0 에서 이어진다) */
export function helixFin(r0: number, r1: number, half: number, zA: number, zB: number, ang0: number, twist: number, zFull: number, n = 20): THREE.BufferGeometry {
  const ring = (z: number): THREE.Vector3[] => {
    const a = ang0 + twist * (z / zFull);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const P = (r: number, t: number): THREE.Vector3 => new THREE.Vector3(r * c - t * s, r * s + t * c, z);
    return [P(r0, -half), P(r1, -half), P(r1, half), P(r0, half)];
  };
  const tris: number[] = [];
  const push = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): void => {
    tris.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  const rings: THREE.Vector3[][] = [];
  for (let k = 0; k <= n; k++) rings.push(ring(zA + ((zB - zA) * k) / n));
  for (let k = 0; k < n; k++) {
    const a = rings[k]!;
    const b = rings[k + 1]!;
    for (let e = 0; e < 4; e++) {
      const e2 = (e + 1) % 4;
      push(a[e]!, a[e2]!, b[e2]!);
      push(a[e]!, b[e2]!, b[e]!);
    }
  }
  const e0 = rings[0]!;
  const e1 = rings[n]!;
  push(e0[0]!, e0[2]!, e0[1]!);
  push(e0[0]!, e0[3]!, e0[2]!);
  push(e1[0]!, e1[1]!, e1[2]!);
  push(e1[0]!, e1[2]!, e1[3]!);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
  geo.computeVertexNormals();
  return geo;
}

/** 주름 필터 판: 지그재그(z 방향 주름, 깊이 방향 x). z0 ~ z1 (z0 에서 시작해 홀수 번째가 앞쪽) */
export function pleatGeo(xFront: number, xBack: number, y0: number, y1: number, zFrom: number, pitch: number, count: number, thick = 0.004): THREE.BufferGeometry {
  const front: V2[] = [];
  const back: V2[] = [];
  for (let k = 0; k <= count; k++) {
    const z = zFrom + k * pitch;
    const x = k % 2 === 0 ? xFront : xBack;
    front.push([z, x]);
    back.push([z, x - thick]);
  }
  const outline = [...front, ...back.reverse()];
  const geo = extrude(shapeFrom(outline), y1 - y0, 0, 2);
  permuteXYZtoYZX(geo);
  geo.translate(0, (y0 + y1) / 2, 0);
  return geo;
}

/** 쌓인 먼지 둔덕(타원 반구). 단위 높이 1(메시 scale.y 로 높이를 준다). side: z ≥ 0 쪽 / z ≤ 0 쪽(잘린 면 포함) */
export function heapGeo(side: 'near' | 'far'): THREE.BufferGeometry {
  const NR = 8;
  const NP = 16;
  const pos: number[] = [];
  const idx: number[] = [];
  const phi0 = side === 'near' ? 0 : Math.PI;
  const vtx = (rho: number, phi: number): [number, number, number] => [PILE.cx + PILE.rx * rho * Math.cos(phi), Math.sqrt(Math.max(0, 1 - rho * rho)), PILE.rz * rho * Math.sin(phi)];
  const id = (i: number, j: number): number => i * (NP + 1) + j;
  for (let i = 0; i <= NR; i++) {
    for (let j = 0; j <= NP; j++) {
      const p = vtx(i / NR, phi0 + (Math.PI * j) / NP);
      pos.push(p[0], p[1], p[2]);
    }
  }
  for (let i = 0; i < NR; i++) {
    for (let j = 0; j < NP; j++) {
      idx.push(id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j), id(i + 1, j + 1), id(i, j + 1));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  if (side === 'near') return geo;
  // 잘린 면(z = 0): 단면 윤곽 아래를 메운다
  const prof: [number, number][] = [];
  for (let i = NR; i >= 1; i--) prof.push([PILE.cx - PILE.rx * (i / NR), Math.sqrt(Math.max(0, 1 - (i / NR) ** 2))]);
  prof.push([PILE.cx, 1]);
  for (let i = 1; i <= NR; i++) prof.push([PILE.cx + PILE.rx * (i / NR), Math.sqrt(Math.max(0, 1 - (i / NR) ** 2))]);
  const wp: number[] = [];
  const wn: number[] = [];
  for (let k = 0; k + 1 < prof.length; k++) {
    const a = prof[k]!;
    const b = prof[k + 1]!;
    const tri = [a[0], a[1], 0, b[0], b[1], 0, b[0], 0, 0, a[0], a[1], 0, b[0], 0, 0, a[0], 0, 0];
    wp.push(...tri);
    for (let m = 0; m < 6; m++) wn.push(0, 0, 1);
  }
  const wall = new THREE.BufferGeometry();
  wall.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
  wall.setAttribute('normal', new THREE.Float32BufferAttribute(wn, 3));
  const body = geo.toNonIndexed();
  const merged = new THREE.BufferGeometry();
  const bp = body.getAttribute('position') as THREE.BufferAttribute;
  const bn = body.getAttribute('normal') as THREE.BufferAttribute;
  merged.setAttribute('position', new THREE.Float32BufferAttribute([...Array.from(bp.array), ...wp], 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute([...Array.from(bn.array), ...wn], 3));
  return merged;
}

/** 모서리가 굴어진 다각형 판(번개 무늬 등): 윤곽 pts 를 높이 h 로 압출, 앞(+z) 방향 */
export function plateOf(pts: V2[], h: number): THREE.BufferGeometry {
  return extrude(shapeFrom(pts), h, 0, 2);
}

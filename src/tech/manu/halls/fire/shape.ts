// 꼴 도우미 — 색칠한 기하(paint·join), 막대·원기둥, 돌덩이(rock)와 떼어 낸 자리(split), 돌림 그릇(pot), 단면 노(shaft), 땅을 자른 벽(cutBlock), 모양이 바뀌는 쇠 판(Slab).
// 약속: 보는 사람 쪽 = +z. 함께 움직이는 덩어리는 꼭짓점 색(paint)으로 칠해 재질 하나(c.M.vc·metal)로 합친다 — 덩어리 하나 = 그리기 호출 하나.
// 색칠한 기하는 모두 색인이 없다(join 으로 바로 합칠 수 있다). 이미 색인이 없는 기하에는 toNonIndexed 를 부르지 않는다(경고가 뜬다).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lerp, rng } from './common';

export type V2 = [number, number];
export type V3 = [number, number, number];
export const TAU = Math.PI * 2;
export const RAD = Math.PI / 180;

/** 모형 색 */
export const COL = {
  stone: 0x77726a,
  stoneDark: 0x6a6761,
  stoneFresh: 0xd3cec4,
  quartz: 0xb9b1a5,
  clay: 0xb5815a,
  clayWet: 0x8a5f42,
  clayDry: 0xc79a72,
  fired: 0xc8693c,
  firedHard: 0xb0573a,
  grey: 0x7f8488,
  earth: 0x7c5c40,
  earthDark: 0x4e3a2a,
  sand: 0xd8c096,
  wood: 0xa87848,
  woodDark: 0x6d4a2c,
  antler: 0xb08d58,
  charcoal: 0x2b2827,
  ore: 0x8c3f2c,
  oreRaw: 0x5e4a40,
  copper: 0xc8713e,
  bronze: 0xb88a3c,
  tin: 0xcfd4d8,
  lead: 0x6e7680,
  iron: 0x767b80,
  ironDark: 0x4a4e52,
  hot: 0xff7a2a,
  slag: 0x35302e,
  leather: 0x7a4c32,
  rope: 0xc9ab74,
  grain: 0xe0b85a,
  cream: 0xf0e4c8,
  water: 0x4f8fb8
};

/** 색을 칠한 기하(자리·법선·uv·색만 남긴다, 색인 없음). 넘긴 기하는 버린다 */
export function paint(geo: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const n = geo.index ? geo.toNonIndexed() : geo;
  if (n !== geo) geo.dispose();
  for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') n.deleteAttribute(k);
  const cnt = n.attributes.position!.count;
  if (!n.attributes.uv) n.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
  const c = new THREE.Color(color);
  const a = new Float32Array(cnt * 3);
  for (let i = 0; i < cnt; i++) a.set([c.r, c.g, c.b], i * 3);
  n.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return n;
}

export function join(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts, false) ?? new THREE.BufferGeometry();
  for (const p of parts) p.dispose();
  return g;
}

export const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
/** 축 = z 원기둥 */
export const cylZ = (r: number, len: number, x = 0, y = 0, z = 0, seg = 28): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2).translate(x, y, z);
/** 축 = x 원기둥 */
export const cylX = (r: number, len: number, x = 0, y = 0, z = 0, seg = 28): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2).translate(x, y, z);
/** 축 = y 원기둥 */
export const cylY = (r: number, len: number, x = 0, y = 0, z = 0, seg = 28): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).translate(x, y, z);
export const ball = (r: number, x = 0, y = 0, z = 0, seg = 20): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)).translate(x, y, z);
/** 축 = y 돌림 꼴(반지름·높이 점들) */
export const lathe = (pts: V2[], seg = 32, from = 0, len = TAU): THREE.BufferGeometry => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg, from, len);

/** 두 점을 잇는 둥근 막대(r2 = 끝 굵기) */
export function rodG(a: V3, b: V3, r: number, seg = 10, r2 = r): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const g = new THREE.CylinderGeometry(r2, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return g;
}

/** 납작한 꼴(앞 = +z, 두께 t, 가운데 z = 0) */
export function plate(pts: V2[], t: number, holes: V2[][] = []): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -t / 2);
}

// ───────── 돌 ─────────

/** 울퉁불퉁한 돌덩이(반지름 rx·ry·rz, 가운데가 원점). 면마다 각이 진다 */
export function rock(rx: number, ry: number, rz: number, seed: number, rough = 0.12, detail = 1): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position!;
  // 같은 자리의 꼭짓점은 같은 만큼 밀어 틈이 나지 않게
  const seen = new Map<string, number>();
  const r = rng(seed * 7919 + 13);
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let k = seen.get(key);
    if (k === undefined) {
      k = 1 + (r() - 0.5) * 2 * rough;
      seen.set(key, k);
    }
    p.setXYZ(i, p.getX(i) * rx * k, p.getY(i) * ry * k, p.getZ(i) * rz * k);
  }
  g.computeVertexNormals();
  return g;
}

/** 작은 덩이 여럿을 네모 자리 안에 흩어 놓는다(바닥 y = 0) */
export function lumps(n: number, w: number, d: number, r: number, color: number, seed: number, high = 0): THREE.BufferGeometry[] {
  const q = rng(seed);
  return Array.from({ length: n }, (_, i) => {
    const k = 0.7 + q() * 0.6;
    const x = (q() - 0.5) * w;
    const z = (q() - 0.5) * d;
    const edge = Math.max(0, 1 - Math.hypot((2 * x) / w, (2 * z) / d));
    return paint(rock(r * k, r * k * 0.8, r * k, seed + i, 0.2, 0).rotateY(q() * 6).translate(x, r * k * 0.6 + high * edge * q(), z), color);
  });
}

export interface Cut {
  n: V3;
  /** 원점에서 자른 면까지 */
  d: number;
}
/** 돌에서 조각을 떼어 낸다: body = 조각이 빠진 몸(빠진 자리는 밝은 새 면), caps = 떨어질 조각(원점 = 떼인 면의 가운데) */
export function split(rockGeo: THREE.BufferGeometry, cuts: Cut[], color: number, fresh: number): { body: THREE.BufferGeometry; caps: { geo: THREE.BufferGeometry; at: V3 }[] } {
  const src = rockGeo.attributes.position!;
  const v = new THREE.Vector3();
  const make = (move: (p: THREE.Vector3) => boolean): THREE.BufferGeometry => {
    const g = rockGeo.clone();
    const p = g.attributes.position!;
    const col = new Float32Array(p.count * 3);
    const a = new THREE.Color(color);
    const b = new THREE.Color(fresh);
    for (let i = 0; i < p.count; i += 3) {
      let on = 0;
      for (let k = 0; k < 3; k++) {
        v.fromBufferAttribute(src, i + k);
        if (move(v)) on++;
        p.setXYZ(i + k, v.x, v.y, v.z);
      }
      const c = on === 3 ? b : a;
      for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  };
  const ns = cuts.map((c) => new THREE.Vector3(...c.n).normalize());
  const body = make((p) => {
    let hit = false;
    ns.forEach((n, i) => {
      const over = p.dot(n) - cuts[i]!.d;
      if (over > 0) {
        p.addScaledVector(n, -over);
        hit = true;
      }
    });
    return hit;
  });
  const caps = ns.map((n, i) => {
    const d = cuts[i]!.d;
    // 떼인 면의 가운데: 면 밖으로 나간 꼭짓점들의 평균을 면에 내린 것
    const mid = new THREE.Vector3();
    let cnt = 0;
    for (let k = 0; k < src.count; k++) {
      v.fromBufferAttribute(src, k);
      if (v.dot(n) > d) {
        mid.add(v);
        cnt++;
      }
    }
    mid.divideScalar(Math.max(1, cnt));
    mid.addScaledVector(n, d - mid.dot(n));
    const geo = make((p) => {
      if (p.dot(n) >= d) return false;
      p.copy(mid);
      return true;
    }).translate(-mid.x, -mid.y, -mid.z);
    geo.computeVertexNormals();
    return { geo, at: mid.toArray() as V3 };
  });
  return { body, caps };
}

// ───────── 그릇 ─────────

/** 뾰족한 바닥 그릇의 바깥 옆선(아래 → 위, 높이 1) */
export const POINTED: V2[] = [[0.0, 0], [0.07, 0.03], [0.17, 0.14], [0.27, 0.32], [0.35, 0.55], [0.4, 0.8], [0.42, 1]];
/** 납작한 바닥 그릇의 바깥 옆선 */
export const FLAT: V2[] = [[0.0, 0], [0.24, 0], [0.28, 0.06], [0.35, 0.3], [0.39, 0.55], [0.39, 0.8], [0.36, 1]];

/** 옆선에서 높이 y(0~1)의 반지름 */
export function radiusAt(line: V2[], y: number): number {
  for (let i = 0; i + 1 < line.length; i++) {
    const [r0, y0] = line[i]!;
    const [r1, y1] = line[i + 1]!;
    if (y <= y1 && y1 > y0) return lerp(r0, r1, Math.max(0, (y - y0) / (y1 - y0)));
  }
  return line[line.length - 1]![0];
}

/** 두께가 있는 돌림 그릇(높이 h, 바닥 y = 0). half = 앞쪽을 잘라 안을 보인다(자른 면은 rim 색) */
export function pot(line: V2[], h: number, color: number, o: { rim?: number; inner?: number; half?: boolean; seg?: number; t?: number } = {}): THREE.BufferGeometry {
  const t = o.t ?? 0.045;
  const outer = line.map(([r, y]): V2 => [r * h, y * h]);
  const inner: V2[] = [];
  for (let y = 1; y > t; y -= 0.08) inner.push([Math.max(0.001, (radiusAt(line, y) - t) * h), y * h]);
  inner.push([0.001, t * 1.6 * h]);
  // 자를 때는 뒤쪽 반(z < 0)만 남긴다
  const from = o.half ? Math.PI / 2 : 0;
  const len = o.half ? Math.PI : TAU;
  const seg = o.seg ?? 36;
  const out = [paint(lathe(outer, seg, from, len), color)];
  const inn = lathe(inner, seg, from, len);
  out.push(paint(inn, o.inner ?? color));
  const lip = lathe([outer[outer.length - 1]!, inner[0]!], seg, from, len);
  out.push(paint(lip, o.rim ?? color));
  if (o.half) {
    for (const s of [-1, 1]) {
      const pts = [...outer, ...inner].map(([r, y]) => new THREE.Vector2(r * s, y));
      const g = new THREE.ShapeGeometry(new THREE.Shape(pts));
      out.push(paint(g, o.rim ?? color));
    }
  }
  return join(out);
}

/** 빗살무늬(그릇 바깥에 새긴 짧은 빗금 줄). half 면 뒤쪽 반에만 */
export function comb(line: V2[], h: number, color: number, y0 = 0.42, y1 = 0.92, rows = 5, half = false): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const n = half ? 18 : 34;
  for (let k = 0; k < rows; k++) {
    const y = lerp(y0, y1, k / (rows - 1));
    const r = radiusAt(line, y) * h + 0.0008;
    const lean = Math.atan2(radiusAt(line, Math.min(1, y + 0.05)) - radiusAt(line, y - 0.05), 0.1);
    for (let i = 0; i < n; i++) {
      const a = half ? Math.PI / 2 + ((i + 0.5) / n) * Math.PI : (i / n) * TAU;
      const g = new THREE.BoxGeometry(0.0035, h * 0.075, 0.003).rotateZ(k % 2 ? 0.6 : -0.6).rotateX(-lean * -1);
      g.translate(0, 0, r).rotateY(a).translate(0, y * h, 0);
      out.push(paint(g, color));
    }
  }
  return out;
}

// ───────── 노·가마의 단면 ─────────

/** 앞쪽 반을 잘라 안이 보이는 둥근 노: 바깥 옆선 outer·안쪽 옆선 inner(아래 → 위). 자른 면은 cut 색 */
export function shaft(outer: V2[], inner: V2[], color: number, innerColor: number, cut: number, seg = 36): THREE.BufferGeometry {
  const from = Math.PI / 2;
  const out = [paint(lathe(outer, seg, from, Math.PI), color), paint(lathe([...inner].reverse(), seg, from, Math.PI), innerColor)];
  out.push(paint(lathe([outer[outer.length - 1]!, inner[inner.length - 1]!], seg, from, Math.PI), color));
  for (const s of [-1, 1]) {
    const pts = [...outer, ...[...inner].reverse()].map(([r, y]) => new THREE.Vector2(r * s, y));
    out.push(paint(new THREE.ShapeGeometry(new THREE.Shape(pts)), cut));
  }
  return join(out);
}

/** 앞을 잘라 낸 땅·벽: outline 은 속이 찬 부분의 앞면(여러 조각), 뒤는 back 색 판으로 막는다 */
export function cutBlock(solids: V2[][], back: V2[], depth: number, color: number, backColor: number): THREE.BufferGeometry[] {
  const out = solids.map((s) => paint(plate(s, depth).translate(0, 0, 0), color));
  out.push(paint(plate(back, 0.02).translate(0, 0, -depth / 2 - 0.01), backColor));
  return out;
}

// ───────── 모양이 바뀌는 판 ─────────

/** 길이 방향(x)으로 너비가 다른 판. shape 로 너비·두께·길이를 바꾸면 꼭짓점만 옮긴다(덩이쇠 → 연장, 휘는 막대) */
export class Slab {
  readonly geo: THREE.BufferGeometry;
  private n: number;
  constructor(n = 28, color = 0xffffff) {
    this.n = n;
    // 네모 단면 고리 n+1 개를 이은 것: 옆 네 면 + 두 끝(색인 없음, 면마다 꼭짓점 넷)
    const cnt = (n * 4 + 2) * 6;
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cnt * 3), 3));
    this.geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(cnt * 3), 3));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
    this.geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cnt * 3), 3));
    this.tint(() => color);
  }
  /** s(0~1)에 따라 칠한다 */
  tint(f: (s: number) => number): void {
    const a = this.geo.attributes.color as THREE.BufferAttribute;
    const c = new THREE.Color();
    let k = 0;
    for (let i = 0; i < this.n; i++) {
      c.setHex(f((i + 0.5) / this.n));
      for (let q = 0; q < 24; q++) a.setXYZ(k++, c.r, c.g, c.b);
    }
    for (const s of [0, 1]) {
      c.setHex(f(s));
      for (let q = 0; q < 6; q++) a.setXYZ(k++, c.r, c.g, c.b);
    }
    a.needsUpdate = true;
  }
  /** half(s) = 그 자리 반 너비(z), thick(s) = 반 두께(y), y(s) = 가운데 높이 */
  shape(len: number, half: (s: number) => number, thick: (s: number) => number, y: (s: number) => number = () => 0): void {
    const p = this.geo.attributes.position as THREE.BufferAttribute;
    const ring = (i: number): V3[] => {
      const s = i / this.n;
      const x = (s - 0.5) * len;
      const w = half(s);
      const t = thick(s);
      const m = y(s);
      return [[x, m + t, w], [x, m + t, -w], [x, m - t, -w], [x, m - t, w]];
    };
    let k = 0;
    const quad = (a: V3, b: V3, c: V3, d: V3): void => {
      for (const q of [a, b, c, a, c, d]) p.setXYZ(k++, ...q);
    };
    let A = ring(0);
    const first = A;
    for (let i = 1; i <= this.n; i++) {
      const B = ring(i);
      for (let e = 0; e < 4; e++) quad(A[e]!, B[e]!, B[(e + 1) % 4]!, A[(e + 1) % 4]!);
      A = B;
    }
    quad(first[0]!, first[1]!, first[2]!, first[3]!);
    quad(A[3]!, A[2]!, A[1]!, A[0]!);
    p.needsUpdate = true;
    this.geo.computeVertexNormals();
    this.geo.computeBoundingSphere();
  }
}

/** 메·망치(머리 가운데가 원점, 자루는 +x 로 len). head = 머리 반 크기 */
export function hammer(headColor: number, len: number, hw: number, hh: number, wood = COL.wood): THREE.BufferGeometry {
  return join([paint(box(hw * 2, hh * 2, hw * 1.8), headColor), paint(rodG([-hw * 1.1, 0, 0], [len, 0, 0], Math.max(0.007, hw * 0.28), 10), wood)]);
}

// 쌓기 도우미 — 한 층의 길을 따라 놓이는 실(Bead: 노즐이 지나간 데까지만 그린다), 층마다 폭이 다른 모형(LayerStack: 두께에 따라 계단 무늬가 달라진다),
// 녹여 쌓는 기계의 머리(노즐 끝이 원점). 층은 언제나 받침판이나 아래층 위에 놓인다(허공에 쌓지 않는다).

import * as THREE from 'three';
import { COL, box, cylY, join, paint, pbox, type V2 } from './mech';
import { clamp01, lerp } from './common';

/** 길(닫힌 고리도 된다)을 따라 놓인 납작한 실. y 0 = 아랫면, h = 두께, w = 너비. at(k) = 길의 k(0~1) 자리 */
export class Bead {
  readonly geo: THREE.BufferGeometry;
  readonly len: number;
  private cum: number[] = [0];
  private per = 24;
  constructor(readonly pts: V2[], w: number, h: number, color = 0xffffff) {
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
    this.len = this.cum[this.cum.length - 1]!;
    const n = pts.length;
    const closed = Math.hypot(pts[0]![0] - pts[n - 1]![0], pts[0]![1] - pts[n - 1]![1]) < 1e-6;
    const side: V2[] = pts.map((_, i) => {
      const a = pts[i > 0 ? i - 1 : closed ? n - 2 : 0]!;
      const b = pts[i < n - 1 ? i + 1 : closed ? 1 : n - 1]!;
      const p = pts[i]!;
      // 앞뒤 두 토막의 방향을 고르게 섞어 모서리에서 너비가 좁아지지 않게
      const u = norm(p[0] - a[0], p[1] - a[1]) ?? norm(b[0] - p[0], b[1] - p[1])!;
      const v = norm(b[0] - p[0], b[1] - p[1]) ?? u;
      const m = norm(u[0] + v[0], u[1] + v[1]) ?? u;
      const c = Math.max(0.5, m[0] * u[0] + m[1] * u[1]);
      return [(-m[1] * w) / 2 / c, (m[0] * w) / 2 / c];
    });
    const pos: number[] = [];
    const ring = (i: number): [number, number, number][] => {
      const [x, z] = pts[i]!;
      const [sx, sz] = side[i]!;
      return [[x + sx, h, z + sz], [x - sx, h, z - sz], [x - sx, 0, z - sz], [x + sx, 0, z + sz]];
    };
    const quad = (a: number[], b: number[], c: number[], d: number[]): void => {
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    };
    for (let i = 0; i + 1 < n; i++) {
      const A = ring(i);
      const B = ring(i + 1);
      for (let e = 0; e < 4; e++) quad(A[e]!, B[e]!, B[(e + 1) % 4]!, A[(e + 1) % 4]!);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    this.geo = paint(g, color);
  }
  /** k(0~1)만큼 놓였다 */
  progress(mesh: THREE.Mesh, k: number): void {
    const n = this.pts.length - 1;
    const s = clamp01(k) * this.len;
    let i = 0;
    while (i < n && this.cum[i + 1]! <= s + 1e-6) i++;
    mesh.visible = k > 0;
    mesh.geometry.setDrawRange(0, Math.min(n, i + (k > 0 && k < 1 ? 1 : 0)) * this.per);
  }
  at(k: number): V2 {
    const s = clamp01(k) * this.len;
    let i = 0;
    while (i < this.pts.length - 2 && this.cum[i + 1]! < s) i++;
    const u = (s - this.cum[i]!) / Math.max(1e-6, this.cum[i + 1]! - this.cum[i]!);
    return [lerp(this.pts[i]![0], this.pts[i + 1]![0], u), lerp(this.pts[i]![1], this.pts[i + 1]![1], u)];
  }
}
function norm(x: number, y: number): V2 | null {
  const l = Math.hypot(x, y);
  return l < 1e-6 ? null : [x / l, y / l];
}

/** 닫힌 길: 동그라미 */
export const circlePath = (r: number, n = 48): V2[] => Array.from({ length: n + 1 }, (_, i): V2 => [Math.cos((i / n) * 2 * Math.PI) * r, Math.sin((i / n) * 2 * Math.PI) * r]);
/** 꼭짓점들을 잇는 닫힌 길(변마다 잘게) */
export function polyPath(corners: V2[], per = 12): V2[] {
  const out: V2[] = [];
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length]!;
    for (let k = 0; k < per; k++) out.push([lerp(a[0], b[0], k / per), lerp(a[1], b[1], k / per)]);
  });
  out.push([...corners[0]!]);
  return out;
}

/** 볼록한 꼴을 높이 y 에서 가로로 자른 범위 */
export function slice(poly: V2[], y: number): V2 | null {
  let a = Infinity;
  let b = -Infinity;
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length]!;
    if ((p[1] <= y && q[1] >= y) || (q[1] <= y && p[1] >= y)) {
      const u = Math.abs(q[1] - p[1]) < 1e-9 ? 0 : (y - p[1]) / (q[1] - p[1]);
      const x = lerp(p[0], q[0], u);
      a = Math.min(a, x);
      b = Math.max(b, x);
    }
  });
  return b - a > 1e-4 ? [a, b] : null;
}
/** 여러 볼록한 꼴을 합친 모형을 높이 y 에서 자른 범위들(겹치면 하나로) */
export function sliceAll(polys: V2[][], y: number, gap = 1e-3): V2[] {
  const list = polys.map((p) => slice(p, y)).filter((q): q is V2 => !!q).sort((a, b) => a[0] - b[0]);
  const out: V2[] = [];
  for (const s of list) {
    const last = out[out.length - 1];
    if (last && s[0] <= last[1] + gap) last[1] = Math.max(last[1], s[1]);
    else out.push([...s]);
  }
  return out;
}

/** 층 하나: 앞에서 본 가로 범위(여러 토막), 깊이 반, 색 */
export interface Row {
  spans: V2[];
  color?: number;
}
/** 앞에서 본 꼴을 층으로 나눈 모형. rows 를 아래부터 쌓는다. progress 로 몇 층까지 놓였는지, sag 로 처진 정도를 바꾼다 */
export class LayerStack {
  readonly mesh: THREE.Mesh;
  private base: Float32Array = new Float32Array(0);
  private ends: number[] = [];
  constructor(parent: THREE.Object3D, mat: THREE.Material) {
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    this.mesh.castShadow = true;
    parent.add(this.mesh);
  }
  /** h = 층 두께(그림), depth = z 두께. 층 옆면은 안쪽으로 조금 들어간 줄이 보이게 위아래를 0.88 만 채운다(두꺼울수록 골이 깊다) */
  set(rows: Row[], h: number, depth: number, color: number): void {
    const list: THREE.BufferGeometry[] = [];
    this.ends = [];
    let cnt = 0;
    rows.forEach((r, i) => {
      for (const [a, b] of r.spans) {
        const inset = Math.min(h * 0.16, (b - a) * 0.2);
        // 볼록한 층: 아래위가 조금 좁고 가운데가 넓다
        const lo = pbox(r.color ?? color, b - a - inset * 2, h * 0.24, depth - inset * 2, (a + b) / 2, (i + 0.12) * h, 0);
        const mid = pbox(r.color ?? color, b - a, h * 0.76, depth, (a + b) / 2, (i + 0.62) * h, 0);
        list.push(lo, mid);
        cnt += 72;
      }
      this.ends.push(cnt);
    });
    this.mesh.geometry.dispose();
    // 놓을 것이 하나도 없으면(받침 없음) 빈 모양
    this.mesh.geometry = list.length ? join(list) : new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([], 3));
    this.base = Float32Array.from(this.mesh.geometry.attributes.position!.array);
    this.progress(0);
  }
  get layers(): number {
    return this.ends.length;
  }
  /** n 층까지 보인다 */
  progress(n: number): void {
    const k = Math.min(this.ends.length, Math.floor(n));
    this.mesh.visible = k > 0;
    this.mesh.geometry.setDrawRange(0, k > 0 ? this.ends[k - 1]! : 0);
  }
  /** 처짐: f(x, y) = 그 자리가 내려앉는 만큼 */
  sag(f: (x: number, y: number) => number): void {
    const p = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, Math.max(0, this.base[i * 3 + 1]! - f(this.base[i * 3]!, this.base[i * 3 + 1]!)));
    p.needsUpdate = true;
  }
}

/** 층마다의 조각들을 아래부터 이어 붙인 기하. upTo(n) = n 층까지 그린다 */
export class Layered {
  readonly geo: THREE.BufferGeometry;
  private ends: number[] = [];
  constructor(layers: THREE.BufferGeometry[][]) {
    let n = 0;
    for (const l of layers) {
      for (const g of l) n += g.attributes.position!.count;
      this.ends.push(n);
    }
    this.geo = join(layers.flat());
  }
  get count(): number {
    return this.ends.length;
  }
  upTo(mesh: THREE.Mesh, n: number): void {
    const k = Math.min(this.ends.length, Math.floor(n + 1e-6));
    mesh.visible = k > 0;
    mesh.geometry.setDrawRange(0, k > 0 ? this.ends[k - 1]! : 0);
  }
}

/** 속이 빈 격자(2×2×2 칸): 기둥들이 비스듬히 기울어 칸 가운데에서 만났다가 다시 모서리로 벌어진다 — 층마다 아래층에 걸쳐 있어 허공에 놓이는 곳이 없다 */
export function latticeLayers(size: number, per: number, color: number, t = 0.115): THREE.BufferGeometry[][] {
  const cell = size / 2;
  const w = size * t;
  const h = cell / per;
  const out: THREE.BufferGeometry[][] = [];
  const span = size - w;
  for (let i = 0; i < per * 2; i++) {
    const f = ((i % per) + 0.5) / per;
    const k = 1 - Math.abs(2 * f - 1);
    const list: THREE.BufferGeometry[] = [];
    const seen = new Set<string>();
    for (const cx of [-1, 1]) for (const cz of [-1, 1]) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = ((cx / 4 + (sx / 4) * (1 - k)) * span);
      const z = ((cz / 4 + (sz / 4) * (1 - k)) * span);
      const key = `${x.toFixed(4)},${z.toFixed(4)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(pbox(color, w, h * 0.94, w, x, (i + 0.5) * h, z));
    }
    out.push(list);
  }
  return out;
}
/** 속이 찬 네모 덩이를 층으로 */
export const solidLayers = (size: number, n: number, color: number): THREE.BufferGeometry[][] =>
  Array.from({ length: n }, (_, i) => [pbox(color, size, (size / n) * 0.8, size, 0, ((i + 0.6) * size) / n, 0), pbox(color, size * 0.985, (size / n) * 0.2, size * 0.985, 0, ((i + 0.1) * size) / n, 0)]);

/** 녹여 쌓는 머리:데우는 덩이와 뾰족한 노즐(끝 = 원점), 위로 재료 실이 들어가는 관 */
export function headG(s = 1): THREE.BufferGeometry {
  return join([
    paint(new THREE.CylinderGeometry(0.02, 0.005, 0.035, 18).translate(0, 0.0175, 0), COL.brass),
    pbox(COL.steel, 0.07, 0.035, 0.05, 0, 0.0525, 0),
    pbox(COL.dark, 0.1, 0.09, 0.07, 0, 0.115, 0),
    paint(cylY(0.012, 0.05, 0, 0.185, 0, 12), COL.steelDark)
  ]).scale(s, s, s);
}
/** 재료 실이 감긴 실패(축 = z) */
export function spoolG(r: number, w: number, color: number): THREE.BufferGeometry[] {
  const disc = (z: number): THREE.BufferGeometry => paint(new THREE.CylinderGeometry(r, r, 0.008, 32).rotateX(Math.PI / 2).translate(0, 0, z), COL.dark);
  return [disc(-w / 2), disc(w / 2), paint(new THREE.CylinderGeometry(r * 0.82, r * 0.82, w - 0.008, 32).rotateX(Math.PI / 2), color), paint(box(0.02, 0.02, w + 0.05), COL.steelDark)];
}

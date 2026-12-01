// 008 한 손잡이 수도꼭지 — 식(겹친 넓이·자동 시나리오·흐른 점 수)과 모양 도우미. 설계표 docs/modern100-sheets/008.md
// 좌표: 세로축 O = (0, ·, ZA). 구멍의 각 b 는 O 에서 +z 를 0°, +x 를 90° 로 잰다(LatheGeometry 와 같다). θ>0 이면 손잡이 앞 끝이 +x(찬물 쪽).
import * as THREE from 'three';
import { extrude, merge, type V2 } from '../../models/parts/geom';

export const DEG = Math.PI / 180;
export const ZA = -0.55;
export const WG = 0.155; // 홈 반폭
export const RG = 0.225; // 홈 앞쪽 호의 반지름
export const R0 = 0.24;
export const R1 = 0.34;
export const B0 = 6 * DEG;
export const B1 = 76 * DEG;
export const NBIN = 64;
export const DB = (B1 - B0) / NBIN;
export const LB = 0.13 / (2 * Math.sin(12 * DEG));
export const PERIOD = 14;
export const ASIN_W = Math.asin(WG / R0); // 40.23°

export const thetaOf = (T: number): number => 36 * DEG * T;
export const psiOf = (L: number): number => (2 * L - 1) * 12 * DEG;
export const slideOf = (L: number): number => LB * Math.sin(psiOf(L)) + 0.065;

// ───────────── 겹친 넓이 ─────────────
/** 반직선 d(홈 기준 각)에서 구멍 안쪽 끝(0.24)부터 홈 끝까지의 반지름(자르기 전) */
export function rawRmax(d: number, s: number): number {
  const c = Math.cos(d);
  if (c <= 0) return R0;
  const sn = Math.sin(d);
  const a = Math.max(Math.abs(sn), 1e-6);
  const front = s * c + Math.sqrt(Math.max(0, RG * RG - s * s * sn * sn));
  return Math.min(front, WG / a);
}
export function rmax(d: number, s: number): number {
  return Math.min(R1, Math.max(R0, rawRmax(d, s)));
}
/** side +1 = 찬물, −1 = 더운물. 64칸 가운데 각으로 ½(rmax² − 0.24²)·Δb 를 더한다 */
export function areaSide(side: 1 | -1, theta: number, s: number): number {
  let a = 0;
  for (let k = 0; k < NBIN; k++) {
    const b = B0 + (k + 0.5) * DB;
    const r = rmax(side * b - theta, s);
    a += 0.5 * (r * r - R0 * R0) * DB;
  }
  return a;
}
/** 65개 반직선의 rmax (띠를 그릴 때) */
export function rays(side: 1 | -1, theta: number, s: number, out: Float64Array): void {
  for (let i = 0; i <= NBIN; i++) out[i] = rmax(side * (B0 + i * DB) - theta, s);
}
export const AM = areaSide(1, thetaOf(1), 0.13);

// ───────────── 자동 시나리오(주기 14초) ─────────────
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
const e = (u: number): number => u - Math.sin(2 * Math.PI * u) / (2 * Math.PI);
const ramp = (t: number, a: number, b: number): number => e(clamp((t - a) / (b - a), 0, 1));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function autoL(t: number): number {
  const u = mod(t, PERIOD);
  return 0.5 * ramp(u, 0.8, 2.0) + 0.5 * ramp(u, 2.6, 3.8) - ramp(u, 11.3, 13.3);
}
export function autoT(t: number): number {
  const u = mod(t, PERIOD);
  return ramp(u, 4.3, 5.7) - 2 * ramp(u, 6.5, 9.1) + ramp(u, 9.9, 11.3);
}

/** 찬물·더운물 비율(%, 100 = AM) */
export function pctAt(L: number, T: number, out: { c: number; h: number }): void {
  const th = thetaOf(T);
  const s = slideOf(L);
  out.c = (areaSide(1, th, s) / AM) * 100;
  out.h = (areaSide(-1, th, s) / AM) * 100;
}
const tmpP = { c: 0, h: 0 };
export function sumAuto(t: number): number {
  pctAt(autoL(t), autoT(t), tmpP);
  return tmpP.c + tmpP.h;
}

// ───────────── 흐른 점 수 표(Simpson, 1/120초) ─────────────
const NT = PERIOD * 120;
const HS = 1 / 120;
const cumC = new Float64Array(NT + 1);
const cumH = new Float64Array(NT + 1);
{
  const a = { c: 0, h: 0 };
  const m = { c: 0, h: 0 };
  const b = { c: 0, h: 0 };
  for (let i = 0; i < NT; i++) {
    const t0 = i * HS;
    pctAt(autoL(t0), autoT(t0), a);
    pctAt(autoL(t0 + HS / 2), autoT(t0 + HS / 2), m);
    pctAt(autoL(t0 + HS), autoT(t0 + HS), b);
    cumC[i + 1] = cumC[i]! + (HS / 6) * (a.c + 4 * m.c + b.c) / 100;
    cumH[i + 1] = cumH[i]! + (HS / 6) * (a.h + 4 * m.h + b.h) / 100;
  }
}
/** 찬물 한 주기 적분(%/100·초) */
export const INT_COLD = cumC[NT]!;
export const INT_HOT = cumH[NT]!;
export const KC = 18 / INT_COLD;
const tabC = new Float64Array(NT + 1);
const tabH = new Float64Array(NT + 1);
for (let i = 0; i <= NT; i++) {
  tabC[i] = (cumC[i]! * 18) / INT_COLD;
  tabH[i] = (cumH[i]! * 18) / INT_HOT;
}
function tabAt(tab: Float64Array, t: number): number {
  const k = Math.floor(t / PERIOD);
  const x = (t - k * PERIOD) * 120;
  const i = Math.min(NT - 1, Math.floor(x));
  const f = x - i;
  return tab[i]! + (tab[i + 1]! - tab[i]!) * f + 18 * k;
}
export const nColdAuto = (t: number): number => tabAt(tabC, t);
export const nHotAuto = (t: number): number => tabAt(tabH, t);

// ───────────── 섞은 색 ─────────────
const cBlue = new THREE.Color(0x2f7fd8);
const cMid = new THREE.Color(0x9a5fd0);
const cRed = new THREE.Color(0xe0392b);
/** 더운물 비율 r(0 파랑, 0.5 보라, 1 빨강) */
export function mixColor(r: number, out: THREE.Color): THREE.Color {
  const x = clamp(r, 0, 1);
  if (x < 0.5) return out.copy(cBlue).lerp(cMid, x / 0.5);
  return out.copy(cMid).lerp(cRed, (x - 0.5) / 0.5);
}

// ───────────── 물이 지나는 점(H, G) ─────────────
export interface HG {
  hx: number;
  hz: number;
  gx: number;
  gz: number;
}
export function hgPoint(side: 1 | -1, theta: number, s: number, o: HG): void {
  const c = side * theta;
  const lo = Math.max(B0, c - ASIN_W);
  const hi = Math.min(B1, c + ASIN_W);
  let bm: number;
  if (lo < hi) bm = (lo + hi) / 2;
  else bm = c + ASIN_W < B0 ? B0 : B1;
  bm = clamp(bm, 7.2 * DEG, 74.8 * DEG);
  const b = side * bm;
  const d = side * bm - theta;
  const rm = rmax(d, s);
  const rH = R0 + 0.5 * Math.max(0.01, rm - R0);
  const raw = rawRmax(d, s);
  const rG = Math.min(rH, Math.max(0.03, raw - 0.02));
  o.hx = rH * Math.sin(b);
  o.hz = ZA + rH * Math.cos(b);
  o.gx = rG * Math.sin(b);
  o.gz = ZA + rG * Math.cos(b);
}

// ───────────── 점이 지나는 길(미리 잡은 배열) ─────────────
export class PolyPath {
  readonly p: Float64Array;
  readonly cum: Float64Array;
  n = 0;
  constructor(max: number) {
    this.p = new Float64Array(max * 3);
    this.cum = new Float64Array(max);
  }
  set(i: number, x: number, y: number, z: number): void {
    this.p[i * 3] = x;
    this.p[i * 3 + 1] = y;
    this.p[i * 3 + 2] = z;
  }
  finish(n: number): number {
    this.n = n;
    this.cum[0] = 0;
    for (let i = 1; i < n; i++) {
      const dx = this.p[i * 3]! - this.p[i * 3 - 3]!;
      const dy = this.p[i * 3 + 1]! - this.p[i * 3 - 2]!;
      const dz = this.p[i * 3 + 2]! - this.p[i * 3 - 1]!;
      this.cum[i] = this.cum[i - 1]! + Math.hypot(dx, dy, dz);
    }
    return this.cum[n - 1]!;
  }
  get length(): number {
    return this.cum[this.n - 1]!;
  }
  at(d: number, out: THREE.Vector3): THREE.Vector3 {
    let i = 1;
    while (i < this.n - 1 && this.cum[i]! < d) i++;
    const c0 = this.cum[i - 1]!;
    const seg = this.cum[i]! - c0;
    const f = seg > 1e-12 ? clamp((d - c0) / seg, 0, 1) : 0;
    const a = (i - 1) * 3;
    const b = i * 3;
    return out.set(
      this.p[a]! + (this.p[b]! - this.p[a]!) * f,
      this.p[a + 1]! + (this.p[b + 1]! - this.p[a + 1]!) * f,
      this.p[a + 2]! + (this.p[b + 2]! - this.p[a + 2]!) * f
    );
  }
}

/** 나오는 관 중심선 [z, y] — 위에서 아래로 */
export function spoutLine(): [number, number][] {
  const p: [number, number][] = [[ZA, 1.36], [ZA, 1.15]];
  for (let i = 1; i <= 8; i++) {
    const a = Math.PI + (Math.PI / 2) * (i / 8);
    p.push([ZA + 0.07 + 0.07 * Math.cos(a), 1.15 + 0.07 * Math.sin(a)]);
  }
  p.push([0.6, 1.08]);
  for (let i = 1; i <= 8; i++) {
    const a = (Math.PI / 2) * (1 - i / 8);
    p.push([0.6 + 0.1 * Math.cos(a), 0.98 + 0.1 * Math.sin(a)]);
  }
  p.push([0.7, 0.93]);
  return p;
}

// ───────────── 모양 도우미 ─────────────
export const tubeLoop = (ri: number, ro: number, y0: number, y1: number): V2[] => [[ri, y0], [ro, y0], [ro, y1], [ri, y1], [ri, y0]];
export const discLoop = (r: number, y0: number, y1: number): V2[] => [[0, y0], [r, y0], [r, y1], [0, y1], [0, y0]];

/** 부채꼴 고리 외곽(모양 좌표 (x, ys = −z), 반시계). b 는 라디안 */
export function sectorPoly(r0: number, r1: number, b0: number, b1: number, n = 48): V2[] {
  const pts: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const b = b0 + ((b1 - b0) * i) / n;
    pts.push([r1 * Math.sin(b), -r1 * Math.cos(b)]);
  }
  for (let i = n; i >= 0; i--) {
    const b = b0 + ((b1 - b0) * i) / n;
    pts.push([r0 * Math.sin(b), -r0 * Math.cos(b)]);
  }
  return pts;
}
export function circlePoly(cx: number, cy: number, r: number, n = 48): V2[] {
  const pts: V2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

/** 모양을 y0~y1 로 눕힌 판(모양 y 는 세계 z 의 부호 반대). 모양 원점이 (x0, z0) */
export function plateGeo(shape: THREE.Shape, y0: number, y1: number, z0 = 0, x0 = 0, curveSegs = 48): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, 0, curveSegs);
  g.rotateX(-Math.PI / 2);
  g.translate(x0, (y0 + y1) / 2, z0);
  return g;
}

/** 위치·법선만 가진 한 장의 사각형(두 삼각형). 네 점은 차례로 돌아가게 */
export function quadGeo(a: number[], b: number[], c: number[], d: number[], normal?: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  if (normal) g.setAttribute('normal', new THREE.Float32BufferAttribute([...normal, ...normal, ...normal, ...normal], 3));
  else g.computeVertexNormals();
  return g;
}
/** 잘린 면: x = xc 에서 +x 쪽으로 0.004 두께인 닫힌 판(z0~z1, y0~y1). 몸은 x ≤ xc 쪽에 남는다 */
export function quadX(xc: number, z0: number, z1: number, y0: number, y1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(0.004, y1 - y0, z1 - z0);
  g.translate(xc + 0.002, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
/** 잘린 면: O 를 지나는 반지름 방향(각 φ, 반지름 ri~ro, y0~y1). side −1 은 φ 가 작아지는 쪽, +1 은 커지는 쪽으로 0.004 두께인 닫힌 판 */
export function quadRadial(ri: number, ro: number, y0: number, y1: number, phi: number, side: -1 | 1): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(0.004, y1 - y0, ro - ri);
  g.translate(side * 0.002, (y0 + y1) / 2, (ri + ro) / 2);
  g.rotateY(phi);
  g.translate(0, 0, ZA);
  return g;
}

/** 선 x = xc 가 고리들(짝홀 규칙)의 안쪽을 지나는 ys 구간 */
export function sectionY(rings: V2[][], xc: number): [number, number][] {
  const ys: number[] = [];
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i]!;
      const q = ring[(i + 1) % ring.length]!;
      if (p[0] < xc !== q[0] < xc) ys.push(p[1] + ((xc - p[0]) / (q[0] - p[0])) * (q[1] - p[1]));
    }
  }
  ys.sort((a, b) => a - b);
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < ys.length; i += 2) out.push([ys[i]!, ys[i + 1]!]);
  return out;
}

/** x ≤ xc(keepLess) 또는 x ≥ xc 쪽만 남긴다. 위치·법선은 보간, uv 는 0 */
export function clipX(src: THREE.BufferGeometry, xc: number, keepLess: boolean): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src;
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const nor = g.getAttribute('normal') as THREE.BufferAttribute | undefined;
  type Vtx = number[];
  const sg = keepLess ? -1 : 1;
  const P: number[] = [];
  const N: number[] = [];
  const cnt = pos.count;
  for (let i = 0; i + 2 < cnt; i += 3) {
    let poly: Vtx[] = [];
    for (let k = 0; k < 3; k++) {
      const j = i + k;
      poly.push([pos.getX(j), pos.getY(j), pos.getZ(j), nor ? nor.getX(j) : 0, nor ? nor.getY(j) : 1, nor ? nor.getZ(j) : 0]);
    }
    const res: Vtx[] = [];
    for (let k = 0; k < poly.length; k++) {
      const a = poly[k]!;
      const b = poly[(k + 1) % poly.length]!;
      const da = (a[0]! - xc) * sg;
      const db = (b[0]! - xc) * sg;
      if (da >= 0) res.push(a);
      if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
        const f = da / (da - db);
        const m = a.map((v, q) => v + (b[q]! - v) * f);
        m[0] = xc;
        res.push(m);
      }
    }
    poly = res;
    for (let k = 1; k + 1 < poly.length; k++) {
      for (const v of [poly[0]!, poly[k]!, poly[k + 1]!]) {
        P.push(v[0]!, v[1]!, v[2]!);
        N.push(v[3]!, v[4]!, v[5]!);
      }
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
  return out;
}

// ───────────── 관(스윕) 단면 — 로컬 (a, b): 점 = P + N·a + B·b, B = −x ─────────────
export function profileHalfAnnulus(ri: number, ro: number, n = 16): V2[] {
  const p: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * i) / n;
    p.push([ro * Math.cos(a), ro * Math.sin(a)]);
  }
  for (let i = n; i >= 0; i--) {
    const a = (Math.PI * i) / n;
    p.push([ri * Math.cos(a), ri * Math.sin(a)]);
  }
  return p;
}
export function profileHalfDisc(r: number, n = 16): V2[] {
  const p: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * i) / n;
    p.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  return p;
}
/** 온전한 관: 아래쪽(N 반대)에 가는 틈이 있는 고리 */
export function profileAnnulusSlit(ri: number, ro: number, n = 28): V2[] {
  const eps = 0.03;
  const a0 = Math.PI + eps;
  const a1 = 3 * Math.PI - eps;
  const p: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    p.push([ro * Math.cos(a), ro * Math.sin(a)]);
  }
  for (let i = n; i >= 0; i--) {
    const a = a0 + ((a1 - a0) * i) / n;
    p.push([ri * Math.cos(a), ri * Math.sin(a)]);
  }
  return p;
}
export { merge };

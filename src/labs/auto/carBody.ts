// 자율주행 실험 — 코드로 만든 자동차 차체(외부 모델 파일 없음).
// 아래 몸통: 길이 방향 단면(초타원)을 이어 붙인 로프트 + 앞뒤 둥근 마감, 바퀴집은 원호로 도려낸다.
// 위 유리 집(그린하우스): 앞 유리·지붕·뒷 유리·옆 유리를 한 겹으로 만들고 삼각형마다 부위(도장/유리/틀)를 나눈다.
// 덧붙임 띠: 문 선·보닛 선·트렁크 선·전조등·미등·깜빡이·흡기구·사이드 미러를 표면에 붙인다.
// 모든 부위는 정점 색 + mat(발광, 무광) 속성으로 칠해 차 한 대 = 그리기 호출 1번이 되게 한다.
// 차 좌표: 앞 = +X, 위 = +Y, 오른쪽 = +Z, 원점 = 앞뒤 차축 가운데 바닥, 1 단위 = 1 m.

import * as THREE from 'three';

// 부위
export const PAINT = 0;
export const GLASS = 1;
export const ROOFGLASS = 2;
export const TRIM = 3;
export const LINER = 4;
export const CHROME = 5;
export const HEAD = 6;
export const TAIL = 7;
export const AMBL = 8; // 왼쪽(−Z) 깜빡이
export const AMBR = 9; // 오른쪽(+Z) 깜빡이
export const NCLS = 10;

export interface BodySpec {
  xf: number;
  xr: number;
  W: number;
  axF: number;
  axR: number;
  wr: number;
  archR: number;
  yc: number;
  bot: [number, number][];
  top: [number, number][];
  gF: number;
  gR: number;
  roof: [number, number][]; // 유리 집 지붕 가장자리 높이(양 끝은 자동으로 몸통에 붙는다)
  crown: number;
  inset: number;
  tumble: number;
  cornerF: number;
  cornerR: number;
  endF: number;
  endR: number;
  bulgeF: number;
  bulgeR: number;
  /** 앞 유리 위 끝(이보다 앞이 앞 유리) */
  wsTop: number;
  header: number;
  roofRear: number;
  rearBar: number;
  bPillar: [number, number];
  cEnd: number;
  trunk: number | null; // 트렁크 앞 선(null 이면 해치백)
  tailY: number;
  headY: number;
}

/** 중형 세단(길이 4.74 m, 폭 1.85 m, 높이 1.45 m) */
export const SEDAN: BodySpec = {
  xf: 2.4,
  xr: -2.34,
  W: 0.925,
  axF: 1.54,
  axR: -1.54,
  wr: 0.355,
  archR: 0.415,
  yc: 0.56,
  bot: [
    [-2.34, 0.37],
    [-2.12, 0.27],
    [-1.75, 0.21],
    [-1.2, 0.19],
    [1.2, 0.19],
    [1.8, 0.21],
    [2.2, 0.24],
    [2.4, 0.3]
  ],
  top: [
    [-2.34, 0.95],
    [-2.25, 1.02],
    [-2.0, 1.045],
    [-1.6, 1.03],
    [-1.2, 1.0],
    [-0.6, 0.985],
    [0.2, 0.975],
    [0.8, 0.952],
    [1.3, 0.895],
    [1.9, 0.82],
    [2.25, 0.75],
    [2.4, 0.66]
  ],
  gF: 0.94,
  gR: -1.56,
  roof: [
    [-1.3, 1.18],
    [-1.05, 1.315],
    [-0.75, 1.405],
    [-0.4, 1.435],
    [-0.05, 1.42],
    [0.25, 1.32],
    [0.6, 1.13]
  ],
  crown: 0.028,
  inset: 0.07,
  tumble: 0.16,
  cornerF: 0.5,
  cornerR: 0.32,
  endF: 0.72,
  endR: 0.86,
  bulgeF: 0.05,
  bulgeR: 0.035,
  wsTop: -0.02,
  header: -0.1,
  roofRear: -0.8,
  rearBar: -0.9,
  bPillar: [-0.34, -0.24],
  cEnd: -1.0,
  trunk: -1.64,
  tailY: 0.875,
  headY: 0.59
};

/** 소형 SUV(해치백, 길이 4.5 m, 높이 1.6 m) */
export const CROSSOVER: BodySpec = {
  xf: 2.3,
  xr: -2.2,
  W: 0.93,
  axF: 1.54,
  axR: -1.54,
  wr: 0.37,
  archR: 0.435,
  yc: 0.62,
  bot: [
    [-2.2, 0.43],
    [-1.95, 0.31],
    [-1.5, 0.25],
    [1.3, 0.25],
    [1.95, 0.28],
    [2.3, 0.35]
  ],
  top: [
    [-2.2, 1.0],
    [-2.12, 1.075],
    [-1.8, 1.09],
    [-0.6, 1.06],
    [0.4, 1.045],
    [0.95, 1.02],
    [1.4, 0.975],
    [1.95, 0.91],
    [2.3, 0.78]
  ],
  gF: 0.98,
  gR: -2.08,
  roof: [
    [-1.98, 1.45],
    [-1.75, 1.565],
    [-1.3, 1.6],
    [-0.6, 1.61],
    [-0.1, 1.585],
    [0.25, 1.47],
    [0.62, 1.25]
  ],
  crown: 0.025,
  inset: 0.1,
  tumble: 0.2,
  cornerF: 0.45,
  cornerR: 0.3,
  endF: 0.74,
  endR: 0.84,
  bulgeF: 0.05,
  bulgeR: 0.02,
  wsTop: -0.08,
  header: -0.17,
  roofRear: -1.78,
  rearBar: -1.86,
  bPillar: [-0.42, -0.32],
  cEnd: -1.5,
  trunk: null,
  tailY: 0.93,
  headY: 0.7
};

/** 단조 3차 보간(넘침 없음) */
function curve(pts: [number, number][]): (x: number) => number {
  const n = pts.length;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1]! - ys[i]!) / (xs[i + 1]! - xs[i]!));
  const m: number[] = new Array<number>(n).fill(0);
  m[0] = d[0]!;
  m[n - 1] = d[n - 2]!;
  for (let i = 1; i < n - 1; i++) {
    const a = d[i - 1]!;
    const b = d[i]!;
    m[i] = a * b <= 0 ? 0 : (a + b) / 2;
  }
  for (let i = 0; i < n - 1; i++) {
    const a = d[i]!;
    if (a === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const al = m[i]! / a;
    const be = m[i + 1]! / a;
    const s = al * al + be * be;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * al * a;
      m[i + 1] = t * be * a;
    }
  }
  return (x: number): number => {
    if (x <= xs[0]!) return ys[0]!;
    if (x >= xs[n - 1]!) return ys[n - 1]!;
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]!) i++;
    const h = xs[i + 1]! - xs[i]!;
    const t = (x - xs[i]!) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i]! + (t3 - 2 * t2 + t) * h * m[i]! + (-2 * t3 + 3 * t2) * ys[i + 1]! + (t3 - t2) * h * m[i + 1]!;
  };
}

const P = 4.6; // 단면 옆 방향 지수
const QT = 4.4; // 위쪽
const QB = 3.6; // 아래쪽

/** 조각 모음: 부위별로 위치·법선·삼각형을 모은다 */
class Bucket {
  pos: number[] = [];
  nor: number[] = [];
  idx: number[] = [];
}

export class BodyShape {
  readonly s: BodySpec;
  readonly yb: (x: number) => number;
  readonly yt: (x: number) => number;
  private roofF: (x: number) => number;

  constructor(s: BodySpec) {
    this.s = s;
    this.yb = curve(s.bot);
    this.yt = curve(s.top);
    const r: [number, number][] = [[s.gR, this.baseY(s.gR)], ...s.roof, [s.gF, this.baseY(s.gF)]];
    this.roofF = curve(r);
  }

  plan(x: number): number {
    const s = this.s;
    if (x > s.xf - s.cornerF) {
      const d = Math.max(0, (s.xf - x) / s.cornerF);
      return s.endF + (1 - s.endF) * Math.sqrt(Math.max(0, 1 - (1 - d) * (1 - d)));
    }
    if (x < s.xr + s.cornerR) {
      const d = Math.max(0, (x - s.xr) / s.cornerR);
      return s.endR + (1 - s.endR) * Math.sqrt(Math.max(0, 1 - (1 - d) * (1 - d)));
    }
    return 1;
  }

  a(x: number): number {
    return this.s.W * this.plan(x);
  }

  yc(x: number): number {
    return Math.min(Math.max(this.s.yc, this.yb(x) + 0.05), this.yt(x) - 0.06);
  }

  /** 단면 위 점(반쪽, z ≥ 0). th: −π/2(바닥 가운데) … π/2(윗면 가운데) */
  sec(x: number, th: number, out: THREE.Vector3): THREE.Vector3 {
    const a = this.a(x);
    const yc = this.yc(x);
    const c = Math.cos(th);
    const sn = Math.sin(th);
    const z = a * Math.pow(Math.max(0, c), 2 / P);
    const y = sn >= 0 ? yc + (this.yt(x) - yc) * Math.pow(sn, 2 / QT) : yc - (yc - this.yb(x)) * Math.pow(-sn, 2 / QB);
    return out.set(x, y, z);
  }

  /** 옆면: (x, y) 에서 몸통 바깥 z */
  sideZ(x: number, y: number): number {
    const yc = this.yc(x);
    const dy = y - yc;
    const r = Math.min(1, dy >= 0 ? dy / (this.yt(x) - yc) : -dy / (yc - this.yb(x)));
    const sn = Math.pow(r, (dy >= 0 ? QT : QB) / 2);
    const c = Math.sqrt(Math.max(0, 1 - sn * sn));
    return this.a(x) * Math.pow(c, 2 / P);
  }

  /** 윗면: (x, z) 에서 몸통 높이 */
  topY(x: number, z: number): number {
    const a = this.a(x);
    const c = Math.pow(Math.min(1, Math.abs(z) / a), P / 2);
    const sn = Math.sqrt(Math.max(0, 1 - c * c));
    const yc = this.yc(x);
    return yc + (this.yt(x) - yc) * Math.pow(sn, 2 / QT);
  }

  /** 옆면 바깥 법선(대략) */
  sideNormal(x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    const a = this.a(x);
    const yc = this.yc(x);
    const dy = y - yc;
    const b = dy >= 0 ? this.yt(x) - yc : yc - this.yb(x);
    const q = dy >= 0 ? QT : QB;
    const nz = (P * Math.pow(Math.abs(z) / a, P - 1)) / a;
    const ny = ((q * Math.pow(Math.min(1, Math.abs(dy) / b), q - 1)) / b) * Math.sign(dy);
    const ex = 0.015;
    const dzdx = (this.a(x + ex) - this.a(x - ex)) / (2 * ex);
    return out.set(-dzdx * nz * 0.5, ny, nz * Math.sign(z || 1)).normalize();
  }

  baseY(x: number): number {
    return this.topY(x, this.wb(x)) - 0.008;
  }

  wb(x: number): number {
    return this.a(x) - this.s.inset;
  }

  roofY(x: number): number {
    return this.roofF(Math.min(this.s.gF, Math.max(this.s.gR, x)));
  }

  /** 지붕 가운데 높이 */
  roofTop(x: number): number {
    return this.roofY(x) + this.s.crown;
  }

  /** 앞·뒤 끝면: (z, y) 를 끝면 위 점으로. front = true 면 앞 */
  face(front: boolean, z: number, y: number, out: THREE.Vector3): THREE.Vector3 {
    const s = this.s;
    const xe = front ? s.xf : s.xr;
    const a = this.a(xe);
    const yc = this.yc(xe);
    const bt = this.yt(xe) - yc;
    const bb = yc - this.yb(xe);
    const dy = y - yc;
    const norm = (k: number): number => Math.pow(Math.abs(z) / (a * k), P) + Math.pow(Math.abs(dy) / ((dy >= 0 ? bt : bb) * k), dy >= 0 ? QT : QB);
    let lo = 0.001;
    let hi = 1;
    if (norm(1) > 1) {
      // 끝면 밖: 그 높이의 가장자리로 z 를 줄여 붙인다
      const b = dy >= 0 ? bt : bb;
      const r = Math.min(0.999, Math.abs(dy) / b);
      const zm = a * Math.pow(Math.max(0, 1 - Math.pow(r, dy >= 0 ? QT : QB)), 1 / P) * 0.995;
      z = Math.sign(z) * Math.min(Math.abs(z), zm);
      lo = 1;
    } else {
      for (let i = 0; i < 30; i++) {
        const mid = (lo + hi) / 2;
        if (norm(mid) > 1) lo = mid;
        else hi = mid;
      }
    }
    const k = Math.min(1, (lo + hi) / 2);
    const bulge = front ? s.bulgeF : s.bulgeR;
    const x = xe + (front ? 1 : -1) * bulge * (1 - k * k);
    return out.set(x, y, z);
  }
}

export interface BodyTemplate {
  shape: BodyShape;
  pos: Float32Array;
  nor: Float32Array;
  cls: Uint8Array; // 정점별 부위
  idx: Uint32Array; // 부위 순서로 정렬된 삼각형
  triRange: [number, number][]; // 부위별 index 범위 [start, count]
  vtxRange: [number, number][]; // 부위별 정점 범위
}

interface Built {
  bk: Bucket[];
}

function push(b: Bucket, p: THREE.Vector3, n: THREE.Vector3): number {
  const i = b.pos.length / 3;
  b.pos.push(p.x, p.y, p.z);
  b.nor.push(n.x, n.y, n.z);
  return i;
}

/** 격자(행 × 열 점)를 부위별 삼각형으로. clsOf(i, j) 는 칸(i,j)-(i+1,j+1) 의 부위 */
function gridToBuckets(B: Built, pts: THREE.Vector3[][], clsOf: (i: number, j: number) => number, flip: boolean, outward?: (p: THREE.Vector3) => THREE.Vector3): void {
  const rows = pts.length;
  const cols = pts[0]!.length;
  // 법선(격자 전체를 매끈하게)
  const g = new THREE.BufferGeometry();
  const arr = new Float32Array(rows * cols * 3);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) pts[i]![j]!.toArray(arr, (i * cols + j) * 3);
  g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const id: number[] = [];
  for (let i = 0; i < rows - 1; i++)
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      if (flip) id.push(a, c, b, b, c, d);
      else id.push(a, b, c, b, d, c);
    }
  g.setIndex(id);
  g.computeVertexNormals();
  const nr = g.getAttribute('normal') as THREE.BufferAttribute;
  let swap = false;
  if (outward) {
    let dot = 0;
    const n = new THREE.Vector3();
    for (let i = 0; i < rows; i += Math.max(1, rows >> 2))
      for (let j = 0; j < cols; j += Math.max(1, cols >> 2)) {
        const k = i * cols + j;
        n.fromBufferAttribute(nr, k);
        dot += n.dot(outward(pts[i]![j]!));
      }
    swap = dot < 0;
  }
  const map: Map<number, number>[] = B.bk.map(() => new Map<number, number>());
  const nv = new THREE.Vector3();
  const vi = (c: number, k: number): number => {
    const m = map[c]!;
    let r = m.get(k);
    if (r === undefined) {
      nv.fromBufferAttribute(nr, k);
      if (swap) nv.negate();
      r = push(B.bk[c]!, pts[Math.floor(k / cols)]![k % cols]!, nv);
      m.set(k, r);
    }
    return r;
  };
  for (let i = 0; i < rows - 1; i++)
    for (let j = 0; j < cols - 1; j++) {
      const c = clsOf(i, j);
      if (c < 0) continue;
      const a = i * cols + j;
      const b = a + 1;
      const cc = a + cols;
      const d = cc + 1;
      const tri = (flip !== swap ? [a, cc, b, b, cc, d] : [a, b, cc, b, d, cc]).map((k) => vi(c, k));
      B.bk[c]!.idx.push(...tri);
    }
  g.dispose();
}

/** 템플릿(차 모양 한 가지) 만들기 */
export function buildTemplate(spec: BodySpec, opts: { detail: number; glassRoof: boolean; open: boolean }): BodyTemplate {
  const sh = new BodyShape(spec);
  const s = spec;
  const B: Built = { bk: Array.from({ length: NCLS }, () => new Bucket()) };
  const hi = opts.detail > 0;

  // ── 아래 몸통 ──
  const step = hi ? 0.04 : 0.065;
  const xsSet = new Set<number>();
  for (let x = s.xr; x < s.xf; x += step) xsSet.add(+x.toFixed(4));
  xsSet.add(s.xf);
  for (const ax of [s.axF, s.axR]) for (const dx of [-s.archR, -s.archR + 0.02, s.archR - 0.02, s.archR]) xsSet.add(+(ax + dx).toFixed(4));
  // 끝 둥근 곳은 촘촘히
  for (let k = 1; k < 8; k++) {
    xsSet.add(+(s.xf - (s.cornerF * k * k) / 64).toFixed(4));
    xsSet.add(+(s.xr + (s.cornerR * k * k) / 64).toFixed(4));
  }
  const xs = [...xsSet].sort((a, b) => a - b);
  const NT = hi ? 30 : 20;
  const ths: number[] = [];
  for (let j = 0; j <= NT; j++) {
    const u = j / NT;
    ths.push(-Math.PI / 2 + Math.PI * u);
  }
  const zWell = 0.6;
  const archY = (x: number): number => {
    let y = -1;
    for (const ax of [s.axF, s.axR]) {
      const dx = x - ax;
      if (Math.abs(dx) < s.archR) y = Math.max(y, s.wr + Math.sqrt(s.archR * s.archR - dx * dx));
    }
    return y;
  };
  const NC = hi ? 9 : 6; // 끝면 고리 수
  for (const side of [1, -1]) {
    const rows: THREE.Vector3[][] = [];
    const lifted: boolean[][] = [];
    const ringAt = (x: number): { r: THREE.Vector3[]; l: boolean[] } => {
      const r: THREE.Vector3[] = [];
      const l: boolean[] = [];
      const ay = archY(x);
      for (const th of ths) {
        const p = sh.sec(x, th, new THREE.Vector3());
        let lf = false;
        if (ay > 0 && p.z > zWell && p.y < ay) {
          p.y = ay;
          lf = true;
        }
        p.z *= side;
        r.push(p);
        l.push(lf);
      }
      return { r, l };
    };
    // 뒤 끝면(가운데 → 가장자리)
    const capRing = (front: boolean, k: number): THREE.Vector3[] => {
      const xe = front ? s.xf : s.xr;
      const base = ringAt(xe).r;
      const yc = sh.yc(xe);
      const bulge = front ? s.bulgeF : s.bulgeR;
      const x = xe + (front ? 1 : -1) * bulge * (1 - k * k);
      return base.map((p) => new THREE.Vector3(x, yc + (p.y - yc) * k, p.z * k));
    };
    for (let k = 0; k < NC; k++) {
      const t = k / NC;
      rows.push(capRing(false, Math.sin((t * Math.PI) / 2)));
      lifted.push(ths.map(() => false));
    }
    for (const x of xs) {
      const { r, l } = ringAt(x);
      rows.push(r);
      lifted.push(l);
    }
    for (let k = NC - 1; k >= 0; k--) {
      const t = k / NC;
      rows.push(capRing(true, Math.sin((t * Math.PI) / 2)));
      lifted.push(ths.map(() => false));
    }
    const inCabin = (p: THREE.Vector3): boolean => p.x > s.gR + 0.03 && p.x < s.gF - 0.03 && Math.abs(p.z) < sh.wb(p.x) && p.y > sh.yc(p.x) + 0.1;
    gridToBuckets(
      B,
      rows,
      (i, j) => {
        const q = [rows[i]![j]!, rows[i]![j + 1]!, rows[i + 1]![j]!, rows[i + 1]![j + 1]!];
        if (opts.open && q.every(inCabin)) return -1;
        if (lifted[i]![j] || lifted[i]![j + 1] || lifted[i + 1]![j] || lifted[i + 1]![j + 1]) return LINER;
        return PAINT;
      },
      side < 0,
      (p) => new THREE.Vector3(0, p.y - 0.55, p.z).normalize()
    );
  }

  // ── 유리 집 ──
  const gxs = new Set<number>();
  const gstep = hi ? 0.035 : 0.06;
  for (let x = s.gR; x < s.gF; x += gstep) gxs.add(+x.toFixed(4));
  gxs.add(s.gF);
  const cut = [s.gF - 0.06, s.wsTop, s.header, s.roofRear, s.rearBar, s.bPillar[0], s.bPillar[1], s.cEnd, s.gR + 0.06];
  for (const c of cut) gxs.add(+c.toFixed(4));
  const gx = [...gxs].filter((x) => x >= s.gR && x <= s.gF).sort((a, b) => a - b);
  const NS = 8;
  const NCo = 4;
  const NTp = hi ? 8 : 6;
  const ghRing = (x: number, side: number): THREE.Vector3[] => {
    const yB = sh.baseY(x);
    const wb = sh.wb(x);
    const yR = Math.max(yB, sh.roofY(x));
    const H = yR - yB;
    const rc = Math.min(0.1, H * 0.42);
    const wt = wb - s.tumble * Math.min(1, H / 0.42);
    const out: THREE.Vector3[] = [];
    const sideTopY = yR - rc;
    for (let k = 0; k < NS; k++) {
      const t = k / NS;
      out.push(new THREE.Vector3(x, yB + (sideTopY - yB) * t, wb + (wt - wb) * t));
    }
    for (let k = 0; k < NCo; k++) {
      const a = ((k / NCo) * Math.PI) / 2;
      out.push(new THREE.Vector3(x, sideTopY + Math.sin(a) * rc, wt - rc + Math.cos(a) * rc));
    }
    const z0 = wt - rc;
    for (let k = 0; k <= NTp; k++) {
      const t = k / NTp;
      const z = z0 * (1 - t);
      out.push(new THREE.Vector3(x, yR + s.crown * (1 - (z / Math.max(0.01, z0)) ** 2) * Math.min(1, H / 0.2), z));
    }
    for (const p of out) p.z *= side;
    return out;
  };
  const roofCls = opts.glassRoof ? ROOFGLASS : PAINT;
  const ghCls = (xm: number, j: number): number => {
    // j: 단면 칸 번호(0 = 허리선)
    if (j < NS) {
      // 옆
      if (j === 0) return TRIM; // 허리선 몰딩
      if (xm < s.cEnd) return PAINT; // C 필러
      if (xm > s.bPillar[0] && xm < s.bPillar[1]) return TRIM; // B 필러(검정)
      if (j === NS - 1) return TRIM; // 창 위 고무
      if (xm > s.gF - 0.06) return TRIM;
      return GLASS;
    }
    if (j < NS + NCo) return PAINT; // A 필러·지붕 옆 레일
    const jt = j - NS - NCo;
    if (xm > s.gF - 0.06) return TRIM; // 앞 유리 아래 카울
    if (xm > s.wsTop) return jt === 0 ? TRIM : GLASS; // 앞 유리
    if (xm > s.header) return PAINT; // 앞 지붕 테
    if (xm > s.roofRear) return opts.glassRoof ? (jt === 0 ? TRIM : roofCls) : PAINT; // 지붕
    if (xm > s.rearBar) return PAINT; // 뒤 지붕 테
    if (xm < s.gR + 0.06) return TRIM;
    return jt === 0 ? TRIM : GLASS; // 뒷 유리
  };
  for (const side of [1, -1]) {
    const rows = gx.map((x) => ghRing(x, side));
    gridToBuckets(
      B,
      rows,
      (i, j) => ghCls((gx[i]! + gx[i + 1]!) / 2, j),
      side > 0,
      (p) => new THREE.Vector3(0, 0.6, p.z * 1.4).normalize()
    );
  }

  // ── 덧붙임 띠 ──
  const EPS = 0.0035;
  const nTmp = new THREE.Vector3();
  const onSide = (x: number, y: number, side: number, lift = EPS): THREE.Vector3 => {
    const z = sh.sideZ(x, y);
    const p = new THREE.Vector3(x, y, z * side);
    sh.sideNormal(x, y, z, nTmp);
    nTmp.z *= side;
    return p.addScaledVector(nTmp, lift);
  };
  const onTop = (x: number, z: number, lift = EPS): THREE.Vector3 => new THREE.Vector3(x, sh.topY(x, z) + lift, z);
  const onFace = (front: boolean, z: number, y: number, lift = EPS): THREE.Vector3 => {
    const p = sh.face(front, z, y, new THREE.Vector3());
    p.x += (front ? 1 : -1) * lift;
    return p;
  };
  /** 옆면 선(폴리라인, 폭 w) */
  const sideLine = (path: [number, number][], w: number, cls: number, n = 3): void => {
    for (const side of [1, -1]) {
      const rows: THREE.Vector3[][] = [];
      const dense: [number, number][] = [];
      for (let i = 0; i < path.length - 1; i++) {
        const [x0, y0] = path[i]!;
        const [x1, y1] = path[i + 1]!;
        const seg = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.05) * n);
        for (let k = 0; k < seg; k++) dense.push([x0 + ((x1 - x0) * k) / seg, y0 + ((y1 - y0) * k) / seg]);
      }
      dense.push(path[path.length - 1]!);
      for (let i = 0; i < dense.length; i++) {
        const a = dense[Math.max(0, i - 1)]!;
        const b = dense[Math.min(dense.length - 1, i + 1)]!;
        let tx = b[0] - a[0];
        let ty = b[1] - a[1];
        const L = Math.hypot(tx, ty) || 1;
        tx /= L;
        ty /= L;
        const [x, y] = dense[i]!;
        rows.push([onSide(x - ty * w, y + tx * w, side), onSide(x + ty * w, y - tx * w, side)]);
      }
      gridToBuckets(B, rows, () => cls, false, (p) => new THREE.Vector3(0, 0, Math.sign(p.z)));
    }
  };
  /** 옆면 사각 조각 */
  const sideRect = (x0: number, x1: number, y0: number, y1: number, cls: number, nx = 8, ny = 2, lift = EPS): void => {
    for (const side of [1, -1]) {
      const rows: THREE.Vector3[][] = [];
      for (let i = 0; i <= nx; i++) {
        const x = x0 + ((x1 - x0) * i) / nx;
        const r: THREE.Vector3[] = [];
        for (let j = 0; j <= ny; j++) r.push(onSide(x, y0 + ((y1 - y0) * j) / ny, side, lift));
        rows.push(r);
      }
      gridToBuckets(B, rows, () => cls, false, (p) => new THREE.Vector3(0, 0, Math.sign(p.z)));
    }
  };
  /** 윗면 선: z = k·a(x) 를 따라 */
  const topLine = (x0: number, x1: number, k: number, w: number, cls: number): void => {
    for (const side of [1, -1]) {
      const rows: THREE.Vector3[][] = [];
      const n = Math.max(2, Math.ceil(Math.abs(x1 - x0) / 0.04));
      for (let i = 0; i <= n; i++) {
        const x = x0 + ((x1 - x0) * i) / n;
        const z = sh.a(x) * k * side;
        rows.push([onTop(x, z - w), onTop(x, z + w)]);
      }
      gridToBuckets(B, rows, () => cls, false, () => new THREE.Vector3(0, 1, 0));
    }
  };
  /** 윗면 가로선(x = f(z)) */
  const topAcross = (xc: number, bow: number, k: number, w: number, cls: number): void => {
    const zm = sh.a(xc) * k;
    const rows: THREE.Vector3[][] = [];
    const n = 24;
    for (let i = 0; i <= n; i++) {
      const z = -zm + (2 * zm * i) / n;
      const x = xc + bow * (1 - (z / zm) ** 2);
      rows.push([onTop(x - w, z), onTop(x + w, z)]);
    }
    gridToBuckets(B, rows, () => cls, false, () => new THREE.Vector3(0, 1, 0));
  };
  /** 끝면 조각: 앞에서 본 모양 (z0..z1, y(z) ± h(z)) */
  const faceShape = (front: boolean, z0: number, z1: number, yAt: (z: number) => number, hAt: (z: number) => number, cls: number, mirror: boolean, n = 16, lift = EPS): void => {
    for (const side of mirror ? [1, -1] : [1]) {
      const rows: THREE.Vector3[][] = [];
      for (let i = 0; i <= n; i++) {
        const z = z0 + ((z1 - z0) * i) / n;
        const y = yAt(z);
        const h = hAt(z);
        rows.push([onFace(front, z * side, y - h, lift), onFace(front, z * side, y, lift), onFace(front, z * side, y + h, lift)]);
      }
      gridToBuckets(B, rows, () => cls, false, () => new THREE.Vector3(front ? 1 : -1, 0, 0));
    }
  };

  const yBelt = (x: number): number => sh.baseY(x) - 0.03;
  // 문 선
  const doorBot = sh.yb(0) + 0.12;
  const fdx = s.axF - s.archR - 0.08;
  const rdx = s.axR + s.archR + 0.06;
  sideLine(
    [
      [fdx, yBelt(fdx)],
      [fdx + 0.02, doorBot + 0.05],
      [fdx - 0.04, doorBot]
    ],
    0.0035,
    TRIM
  );
  const bx = (s.bPillar[0] + s.bPillar[1]) / 2;
  sideLine(
    [
      [bx, yBelt(bx)],
      [bx, doorBot]
    ],
    0.0035,
    TRIM
  );
  sideLine(
    [
      [s.cEnd + 0.02, yBelt(s.cEnd)],
      [rdx + 0.02, s.wr + s.archR + 0.06],
      [rdx + 0.06, doorBot]
    ],
    0.0035,
    TRIM
  );
  sideLine(
    [
      [rdx + 0.06, doorBot],
      [fdx - 0.04, doorBot]
    ],
    0.0035,
    TRIM
  );
  // 문 손잡이
  sideRect(bx + 0.18, bx + 0.33, yBelt(bx) - 0.075, yBelt(bx) - 0.055, CHROME, 4, 1, 0.006);
  sideRect(s.cEnd + 0.16, s.cEnd + 0.31, yBelt(s.cEnd) - 0.075, yBelt(s.cEnd) - 0.055, CHROME, 4, 1, 0.006);
  // 옆 스커트(검정)
  sideRect(s.axR + s.archR + 0.02, s.axF - s.archR - 0.02, sh.yb(0) + 0.05, doorBot - 0.03, TRIM, 20, 2);
  // 바퀴집 테
  for (const ax of [s.axF, s.axR]) {
    for (const side of [1, -1]) {
      const rows: THREE.Vector3[][] = [];
      const n = 28;
      for (let i = 0; i <= n; i++) {
        const a = 0.12 + ((Math.PI - 0.24) * i) / n;
        const r: THREE.Vector3[] = [];
        for (const R of [s.archR - 0.004, s.archR + 0.04]) {
          const x = ax + Math.cos(a) * R;
          const y = s.wr + Math.sin(a) * R;
          r.push(onSide(x, y, side, 0.006));
        }
        rows.push(r);
      }
      gridToBuckets(B, rows, () => TRIM, false, (p) => new THREE.Vector3(0, 0, Math.sign(p.z)));
    }
  }
  // 보닛 선
  topLine(s.gF + 0.03, s.xf - 0.28, 0.8, 0.003, TRIM);
  topAcross(s.xf - 0.28, 0.05, 0.8, 0.003, TRIM);
  // 트렁크 선
  if (s.trunk !== null) {
    topLine(s.trunk, s.xr + 0.06, 0.8, 0.003, TRIM);
    topAcross(s.trunk, 0.02, 0.8, 0.003, TRIM);
  }
  // 앞: 전조등(가는 띠) + 잇는 빛 띠 + 깜빡이 + 아래 흡기구
  const aF = sh.a(s.xf);
  const hy = s.headY;
  faceShape(true, aF * 0.42, aF * 0.97, (z) => hy + 0.025 * ((z - aF * 0.42) / (aF * 0.55)), () => 0.017, HEAD, true, 12);
  faceShape(true, -aF * 0.42, aF * 0.42, () => hy - 0.004, () => 0.0035, HEAD, false, 20);
  faceShape(true, aF * 0.7, aF * 0.95, (z) => hy - 0.038 + 0.02 * ((z - aF * 0.7) / (aF * 0.25)), () => 0.008, AMBR, false, 6);
  faceShape(true, -aF * 0.95, -aF * 0.7, (z) => hy - 0.038 + 0.02 * ((-z - aF * 0.7) / (aF * 0.25)), () => 0.008, AMBL, false, 6);
  const ybF = sh.yb(s.xf);
  faceShape(true, -aF * 0.72, aF * 0.72, (z) => ybF + 0.1 + 0.012 * (1 - (z / (aF * 0.72)) ** 2), (z) => 0.065 * Math.sqrt(Math.max(0.05, 1 - (z / (aF * 0.74)) ** 8)), TRIM, false, 24);
  // 전조등이 옆으로 살짝 감싼다
  for (const side of [1, -1]) {
    const rows: THREE.Vector3[][] = [];
    const n = 10;
    for (let i = 0; i <= n; i++) {
      const x = s.xf - 0.03 - 0.3 * (i / n);
      const y = hy + 0.03 + 0.02 * (i / n);
      const h = 0.016 * (1 - 0.7 * (i / n));
      rows.push([onSide(x, y - h, side), onSide(x, y + h, side)]);
    }
    gridToBuckets(B, rows, () => HEAD, false, (p) => new THREE.Vector3(0, 0, Math.sign(p.z)));
  }
  // 뒤: 가로 미등 + 모서리 미등 + 깜빡이 + 디퓨저
  const aR = sh.a(s.xr);
  const ty = s.tailY;
  faceShape(false, -aR * 0.95, aR * 0.95, () => ty, () => 0.009, TAIL, false, 30);
  faceShape(false, aR * 0.62, aR * 0.96, () => ty - 0.006, (z) => 0.026 - 0.008 * ((z - aR * 0.62) / (aR * 0.34)), TAIL, true, 8);
  faceShape(false, aR * 0.66, aR * 0.94, () => ty - 0.05, () => 0.008, AMBR, false, 6);
  faceShape(false, -aR * 0.94, -aR * 0.66, () => ty - 0.05, () => 0.008, AMBL, false, 6);
  // 번호판 자리(글자 없음) + 범퍼 선
  const plateY = (s.tailY + sh.yb(s.xr)) / 2 + 0.05;
  faceShape(false, -0.275, 0.275, () => plateY, () => 0.066, TRIM, false, 8);
  faceShape(false, -0.26, 0.26, () => plateY, () => 0.055, CHROME, false, 8, EPS * 2.2);
  faceShape(false, -aR * 0.97, aR * 0.97, () => plateY - 0.1, () => 0.003, TRIM, false, 30);
  const ybR = sh.yb(s.xr);
  faceShape(false, -aR * 0.7, aR * 0.7, () => ybR + 0.08, () => 0.045, TRIM, false, 20);
  for (const side of [1, -1]) {
    const rows: THREE.Vector3[][] = [];
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const x = s.xr + 0.03 + 0.24 * (i / n);
      const h = 0.022 * (1 - 0.6 * (i / n));
      rows.push([onSide(x, ty - 0.006 - h, side), onSide(x, ty - 0.006 + h, side)]);
    }
    gridToBuckets(B, rows, () => TAIL, false, (p) => new THREE.Vector3(0, 0, Math.sign(p.z)));
  }

  // ── 사이드 미러 ──
  const mx = s.gF - 0.3;
  for (const side of [1, -1]) {
    const yB = sh.baseY(mx);
    const zB = sh.wb(mx) + 0.02;
    const housing = new THREE.SphereGeometry(1, 16, 10);
    housing.scale(0.075, 0.055, 0.1);
    housing.translate(mx - 0.02, yB + 0.1, side * (zB + 0.12));
    addGeo(B, housing, PAINT);
    const glass = new THREE.CircleGeometry(1, 16);
    glass.scale(0.058, 0.048, 1);
    glass.rotateY(-Math.PI / 2);
    glass.translate(mx - 0.1, yB + 0.1, side * (zB + 0.125));
    addGeo(B, glass, CHROME);
    const arm = new THREE.BoxGeometry(0.08, 0.03, 0.1);
    arm.translate(mx + 0.0, yB + 0.06, side * (zB + 0.035));
    addGeo(B, arm, TRIM);
    // 거울 깜빡이
    const bl = new THREE.BoxGeometry(0.03, 0.012, 0.09);
    bl.translate(mx + 0.05, yB + 0.08, side * (zB + 0.15));
    addGeo(B, bl, side > 0 ? AMBR : AMBL);
    housing.dispose();
    glass.dispose();
    arm.dispose();
    bl.dispose();
  }
  // 바퀴집 안쪽 가림판(밑으로 반대편이 보이지 않게) + 바닥판
  for (const ax of [s.axF, s.axR]) {
    for (const side of [1, -1]) {
      const h = s.wr + s.archR - sh.yb(ax);
      const box = new THREE.BoxGeometry(2 * s.archR, h, 0.02);
      box.translate(ax, sh.yb(ax) + h / 2, side * (zWell - 0.02));
      addGeo(B, box, LINER);
      box.dispose();
    }
  }
  {
    const box = new THREE.BoxGeometry(s.xf - s.xr - 0.5, 0.02, 2 * zWell);
    box.translate((s.xf + s.xr) / 2, sh.yb(0) + 0.02, 0);
    addGeo(B, box, LINER);
    box.dispose();
  }

  // ── 합치기(부위 순서) ──
  let nv = 0;
  let ni = 0;
  for (const b of B.bk) {
    nv += b.pos.length / 3;
    ni += b.idx.length;
  }
  const pos = new Float32Array(nv * 3);
  const nor = new Float32Array(nv * 3);
  const cls = new Uint8Array(nv);
  const idx = new Uint32Array(ni);
  const triRange: [number, number][] = [];
  const vtxRange: [number, number][] = [];
  let vo = 0;
  let io = 0;
  B.bk.forEach((b, c) => {
    const n = b.pos.length / 3;
    pos.set(b.pos, vo * 3);
    nor.set(b.nor, vo * 3);
    cls.fill(c, vo, vo + n);
    for (let i = 0; i < b.idx.length; i++) idx[io + i] = b.idx[i]! + vo;
    triRange.push([io, b.idx.length]);
    vtxRange.push([vo, n]);
    vo += n;
    io += b.idx.length;
  });
  return { shape: sh, pos, nor, cls, idx, triRange, vtxRange };
}

function addGeo(B: Built, g: THREE.BufferGeometry, c: number): void {
  const b = B.bk[c]!;
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  const o = b.pos.length / 3;
  for (let i = 0; i < p.count; i++) {
    b.pos.push(p.getX(i), p.getY(i), p.getZ(i));
    b.nor.push(n.getX(i), n.getY(i), n.getZ(i));
  }
  const ix = g.getIndex();
  if (ix) for (let i = 0; i < ix.count; i++) b.idx.push(ix.getX(i) + o);
  else for (let i = 0; i < p.count; i++) b.idx.push(i + o);
}

// ───────────────────────── 정점 색 재질 ─────────────────────────

/** 부위별 [색, 발광, 무광] */
export function partLook(c: number, paint: THREE.Color): [THREE.Color, number, number] {
  switch (c) {
    case PAINT:
      return [paint, 0, 0];
    case GLASS:
      return [new THREE.Color(0x0b1218), 0, 0];
    case ROOFGLASS:
      return [new THREE.Color(0x0e161d), 0, 0];
    case TRIM:
      return [new THREE.Color(0x0d0e10), 0, 0.55];
    case LINER:
      return [new THREE.Color(0x0a0a0b), 0, 1];
    case CHROME:
      return [new THREE.Color(0xc9ced6), 0, 0];
    case HEAD:
      return [new THREE.Color(0xeef3fa), 0.55, 0];
    case TAIL:
      return [new THREE.Color(0xc0121c), 0.35, 0];
    default:
      return [new THREE.Color(0xe07c10), 0, 0.2];
  }
}

/** 정점 색 + mat(x = 발광 세기, y = 무광 정도) 을 쓰는 공용 재질 */
export function vcMaterial(o: { roughness?: number; metalness?: number; clearcoat?: number } = {}): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: o.roughness ?? 0.3,
    metalness: o.metalness ?? 0.25,
    clearcoat: o.clearcoat ?? 1,
    clearcoatRoughness: 0.05
  });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 mat;\nvarying vec2 vMat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = mat;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMat;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.9, vMat.y);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - vMat.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vMat.x;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1.0 - vMat.y;\n#endif');
  };
  m.customProgramCacheKey = () => 'auto-vc-1';
  return m;
}

/** 템플릿 → 한 대 분의 지오메트리(위치·법선·삼각형은 같이 쓰고, 색·mat 만 따로) */
export function bodyGeometry(t: BodyTemplate, paint: number, opts: { classes?: number[]; glass?: boolean } = {}): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(t.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(t.nor, 3));
  const n = t.cls.length;
  const pc = new THREE.Color(paint);
  const col = new Float32Array(n * (opts.glass ? 4 : 3));
  const mat = new Float32Array(n * 2);
  const looks = Array.from({ length: NCLS }, (_, c) => partLook(c, pc));
  for (let i = 0; i < n; i++) {
    const c = t.cls[i]!;
    const [cc, e, r] = looks[c]!;
    if (opts.glass) {
      const roof = c === ROOFGLASS;
      col[i * 4] = roof ? 0.1 : 0.1;
      col[i * 4 + 1] = roof ? 0.11 : 0.15;
      col[i * 4 + 2] = roof ? 0.12 : 0.19;
      col[i * 4 + 3] = roof ? 0.55 : 0.45;
    } else {
      col[i * 3] = cc.r;
      col[i * 3 + 1] = cc.g;
      col[i * 3 + 2] = cc.b;
    }
    mat[i * 2] = e;
    mat[i * 2 + 1] = r;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, opts.glass ? 4 : 3));
  g.setAttribute('mat', new THREE.BufferAttribute(mat, 2));
  const want = opts.classes ?? Array.from({ length: NCLS }, (_, c) => c);
  let cnt = 0;
  for (const c of want) cnt += t.triRange[c]![1];
  const idx = new Uint32Array(cnt);
  let o = 0;
  for (const c of want) {
    const [s, k] = t.triRange[c]!;
    idx.set(t.idx.subarray(s, s + k), o);
    o += k;
  }
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

/** 불빛 세기 바꾸기(부위 하나의 mat.x 를 모두) */
export function setGlow(g: THREE.BufferGeometry, t: BodyTemplate, c: number, v: number): void {
  const a = g.getAttribute('mat') as THREE.BufferAttribute;
  const [s, n] = t.vtxRange[c]!;
  const arr = a.array as Float32Array;
  for (let i = s; i < s + n; i++) arr[i * 2] = v;
  a.addUpdateRange(s * 2, n * 2);
  a.needsUpdate = true;
}

// ───────────────────────── 바퀴 ─────────────────────────

/** 타이어·휠·안쪽(브레이크 원판·통) 지오메트리. 축 = Z, 바깥 면 = +Z */
export function wheelGeometries(R: number, detail: number): { tire: THREE.BufferGeometry; rim: THREE.BufferGeometry; dark: THREE.BufferGeometry } {
  const hw = 0.118;
  const Ri = R * 0.68;
  const prof: THREE.Vector2[] = [];
  prof.push(new THREE.Vector2(Ri, -hw * 0.82));
  prof.push(new THREE.Vector2(Ri + 0.02, -hw * 0.97));
  for (let k = 0; k <= 4; k++) {
    const a = (k / 4) * (Math.PI / 2);
    prof.push(new THREE.Vector2(R - 0.04 + Math.sin(a) * 0.04, -hw + 0.04 - Math.cos(a) * 0.04 + 0.0));
  }
  // 트레드(홈 3줄)
  const grooves = [-0.42, 0, 0.42];
  const ys: [number, number][] = [];
  for (const g of grooves) {
    const gc = g * hw;
    ys.push([gc - 0.009, R], [gc - 0.007, R - 0.008], [gc + 0.007, R - 0.008], [gc + 0.009, R]);
  }
  for (const [yy, r] of ys) prof.push(new THREE.Vector2(r, yy));
  for (let k = 0; k <= 4; k++) {
    const a = (k / 4) * (Math.PI / 2);
    prof.push(new THREE.Vector2(R - 0.04 + Math.cos(a) * 0.04, hw - 0.04 + Math.sin(a) * 0.04));
  }
  prof.push(new THREE.Vector2(Ri + 0.02, hw * 0.97));
  prof.push(new THREE.Vector2(Ri, hw * 0.82));
  const seg = detail > 0 ? 48 : 30;
  const tire = new THREE.LatheGeometry(prof, seg).rotateX(Math.PI / 2);

  // 휠: 테두리 + 10갈래(5쌍) 살 + 허브 + 너트
  const parts: THREE.BufferGeometry[] = [];
  const lip = new THREE.LatheGeometry(
    [new THREE.Vector2(Ri + 0.002, hw * 0.45), new THREE.Vector2(Ri + 0.004, hw * 0.86), new THREE.Vector2(Ri - 0.006, hw * 0.92), new THREE.Vector2(Ri - 0.022, hw * 0.88), new THREE.Vector2(Ri - 0.024, hw * 0.78)],
    seg
  ).rotateX(Math.PI / 2);
  parts.push(lip);
  const r0 = 0.065;
  const r1 = Ri - 0.02;
  for (let k = 0; k < 5; k++) {
    for (const off of [-0.11, 0.11]) {
      const sp = new THREE.BoxGeometry(r1 - r0, 1, 1, 4, 1, 1);
      const p = sp.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const t = p.getX(i) / (r1 - r0) + 0.5; // 0 허브 → 1 테
        const w = 0.036 - 0.018 * t;
        const th = 0.026;
        const zc = hw * 0.95 - 0.028 * t * t; // 가운데가 볼록
        p.setXYZ(i, r0 + t * (r1 - r0), p.getY(i) * w, zc + p.getZ(i) * th);
      }
      sp.computeVertexNormals();
      sp.rotateZ((k / 5) * Math.PI * 2 + off * (1 - 0.0));
      parts.push(sp);
    }
  }
  parts.push(new THREE.CylinderGeometry(0.075, 0.08, 0.03, 24).rotateX(Math.PI / 2).translate(0, 0, hw * 0.95));
  parts.push(new THREE.CylinderGeometry(0.034, 0.034, 0.012, 20).rotateX(Math.PI / 2).translate(0, 0, hw * 0.95 + 0.02));
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + Math.PI / 5;
    parts.push(new THREE.CylinderGeometry(0.009, 0.009, 0.016, 8).rotateX(Math.PI / 2).translate(Math.cos(a) * 0.052, Math.sin(a) * 0.052, hw * 0.95 + 0.018));
  }
  const rim = mergeSimple(parts);
  parts.forEach((p) => p.dispose());

  // 안쪽: 브레이크 원판(밝은 회색) + 통·뒤판(어둡게)
  const dk: { g: THREE.BufferGeometry; c: number }[] = [];
  dk.push({ g: new THREE.CylinderGeometry(R * 0.5, R * 0.5, 0.026, seg).rotateX(Math.PI / 2).translate(0, 0, 0.0), c: 0x8a8f96 });
  dk.push({ g: new THREE.CylinderGeometry(0.09, 0.09, 0.05, 20).rotateX(Math.PI / 2).translate(0, 0, 0.03), c: 0x5a5f66 });
  dk.push({ g: new THREE.CylinderGeometry(Ri - 0.004, Ri - 0.004, hw * 1.4, seg, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0), c: 0x17181a });
  dk.push({ g: new THREE.CircleGeometry(Ri - 0.004, seg).translate(0, 0, -hw * 0.55), c: 0x111214 });
  const dark = mergeSimple(
    dk.map((d) => d.g),
    dk.map((d) => d.c)
  );
  dk.forEach((d) => d.g.dispose());
  return { tire, rim, dark };
}

/** 같은 속성(위치·법선)만 합친다. colors 를 주면 정점 색도 */
export function mergeSimple(list: THREE.BufferGeometry[], colors?: number[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color();
  list.forEach((g, gi) => {
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    const n = g.getAttribute('normal') as THREE.BufferAttribute;
    const o = pos.length / 3;
    if (colors) c.set(colors[gi]!);
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      if (colors) col.push(c.r, c.g, c.b);
    }
    const ix = g.getIndex();
    if (ix) for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + o);
    else for (let i = 0; i < p.count; i++) idx.push(i + o);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

// ───────────────────────── 여러 도형을 정점 색 한 덩어리로 ─────────────────────────

export class Merger {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private mat: number[] = [];
  private idx: number[] = [];
  private c = new THREE.Color();
  private nm = new THREE.Matrix3();

  /** geo 를 m 으로 옮겨 넣는다(geo 는 넣은 뒤 버림) */
  add(geo: THREE.BufferGeometry, color: number, m?: THREE.Matrix4, emis = 0, matte = 0): this {
    if (m) geo.applyMatrix4(m);
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    const p = geo.getAttribute('position') as THREE.BufferAttribute;
    const n = geo.getAttribute('normal') as THREE.BufferAttribute;
    const o = this.pos.length / 3;
    this.c.set(color);
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(this.c.r, this.c.g, this.c.b);
      this.mat.push(emis, matte);
    }
    const ix = geo.getIndex();
    if (ix) for (let i = 0; i < ix.count; i++) this.idx.push(ix.getX(i) + o);
    else for (let i = 0; i < p.count; i++) this.idx.push(i + o);
    geo.dispose();
    void this.nm;
    return this;
  }

  /** 위치·회전(오일러)·크기로 놓기 */
  put(geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, emis = 0, matte = 0): this {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
    return this.add(geo, color, m, emis, matte);
  }

  get empty(): boolean {
    return this.pos.length === 0;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('mat', new THREE.Float32BufferAttribute(this.mat, 2));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

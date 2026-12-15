// 지금의 SUV 모델 — 단면 곡선을 z 방향으로 이어 붙인 곡면 차체(아랫몸통 + 유리창 윗몸통), 휠·타이어·유리·램프·실내.
// 「전기 SUV」(낮고 길게 흐르는 지붕선)와 「수소 SUV」(조금 높고 곧은 지붕선)를 서로 다른 단면·지붕선·램프로 만든다.
// 특정 차의 디자인을 베끼지 않았고 엠블럼·글자·번호판은 없다. 원점 = 바닥 가운데, +z 가 앞, 1 = 1 m, +x 는 차의 왼쪽.
// 바퀴는 x 축으로 구르고 앞바퀴는 y 축으로 꺾인다. 그리기 호출: 차체·유리·검은 부품·램프 4 + 바퀴 4 = 8(속 부품은 겉을 벗길 때만).

import * as THREE from 'three';
import { carPaint } from '../../../../musk/kit/mats';
import { Bag, vcMat } from './bag';

type Pt = [number, number];
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** 단조 3차 보간(넘침 없는 부드러운 곡선) */
function spline(pts: Pt[]): (x: number) => number {
  const n = pts.length;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1]! - ys[i]!) / (xs[i + 1]! - xs[i]!));
  const m: number[] = [d[0]!];
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1]! * d[i]! <= 0 ? 0 : (d[i - 1]! + d[i]!) / 2);
  m.push(d[n - 2]!);
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i]! / d[i]!;
    const b = m[i + 1]! / d[i]!;
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * d[i]!;
      m[i + 1] = t * b * d[i]!;
    }
  }
  return (x: number): number => {
    if (x <= xs[0]!) return ys[0]!;
    if (x >= xs[n - 1]!) return ys[n - 1]!;
    let i = 0;
    while (x > xs[i + 1]!) i++;
    const h = xs[i + 1]! - xs[i]!;
    const t = (x - xs[i]!) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i]! + (t3 - 2 * t2 + t) * h * m[i]! + (-2 * t3 + 3 * t2) * ys[i + 1]! + (t3 - t2) * h * m[i + 1]!;
  };
}

export type SuvKind = 'ev' | 'fcev';

/** 차 모양 값(m). z 는 뒤(-)에서 앞(+) */
interface Style {
  L: number;
  W: number;
  H: number;
  R: number;
  tw: number;
  /** 앞·뒤 차축 z */
  zf: number;
  zr: number;
  wx: number;
  /** 바닥(차체 아래 판) 높이 */
  floor: number;
  /** 아랫몸통 윗선(후드·벨트라인·뒤 덱) */
  top: Pt[];
  /** 윗몸통(유리창) 지붕선 */
  roof: Pt[];
  /** 아랫몸통 반폭 */
  hw: Pt[];
  /** 윗몸통 아래 반폭 */
  hc: Pt[];
  /** 윗몸통 범위·창문·지붕 구간 */
  cabin: [number, number];
  windows: [number, number][];
  /** 지붕판(칠한 부분) z 범위 — 이 밖은 앞·뒤 유리 */
  roofPaint: [number, number];
  /** 아랫몸통 옆면 아래쪽 검은 덧판(SUV 느낌) 비율 */
  cladding: boolean;
  spokes: number;
}

const STYLES: Record<SuvKind, Style> = {
  ev: {
    L: 4.64,
    W: 1.89,
    H: 1.63,
    R: 0.372,
    tw: 0.25,
    zf: 1.5,
    zr: -1.5,
    wx: 0.8,
    floor: 0.2,
    top: [[-2.32, 0.93], [-2.1, 0.99], [-1.5, 1.0], [0, 1.0], [0.7, 0.99], [1.15, 0.97], [1.7, 0.93], [2.1, 0.84], [2.32, 0.76]],
    roof: [[-2.24, 1.12], [-2.0, 1.3], [-1.55, 1.5], [-0.9, 1.62], [-0.2, 1.63], [0.2, 1.615], [0.5, 1.55], [0.9, 1.28], [1.16, 1.0]],
    hw: [[-2.32, 0.84], [-2.1, 0.91], [-1.6, 0.945], [0, 0.945], [1.6, 0.945], [2.1, 0.92], [2.32, 0.85]],
    hc: [[-2.24, 0.78], [-1.8, 0.86], [-1.0, 0.9], [0.4, 0.9], [1.16, 0.8]],
    cabin: [-2.24, 1.16],
    windows: [[0.74, -0.12], [-0.3, -1.3], [-1.38, -1.78]],
    roofPaint: [-1.5, 0.22],
    cladding: false,
    spokes: 0
  },
  fcev: {
    L: 4.74,
    W: 1.88,
    H: 1.7,
    R: 0.38,
    tw: 0.255,
    zf: 1.45,
    zr: -1.45,
    wx: 0.8,
    floor: 0.25,
    top: [[-2.37, 1.0], [-2.2, 1.06], [-1.5, 1.07], [0, 1.06], [0.8, 1.03], [1.25, 1.0], [1.8, 0.94], [2.2, 0.86], [2.37, 0.8]],
    roof: [[-2.3, 1.55], [-2.2, 1.64], [-1.7, 1.69], [-0.8, 1.7], [0.1, 1.7], [0.45, 1.6], [0.9, 1.33], [1.2, 1.06]],
    hw: [[-2.37, 0.85], [-2.15, 0.915], [-1.6, 0.94], [0, 0.94], [1.6, 0.94], [2.1, 0.92], [2.37, 0.85]],
    hc: [[-2.3, 0.82], [-1.8, 0.88], [-0.8, 0.9], [0.4, 0.9], [1.2, 0.8]],
    cabin: [-2.3, 1.2],
    windows: [[0.74, -0.1], [-0.28, -1.34], [-1.42, -1.95]],
    roofPaint: [-2.0, 0.2],
    cladding: true,
    spokes: 5
  }
};

type Key = 'paint' | 'glass' | 'trim';
interface Tri {
  a: number;
  b: number;
  c: number;
  key: Key | null;
}

/** 이어 붙인 곡면 모으기: 점 공유(부드러운 법선), 재질 조각별 색인 */
class Mesher {
  pos: number[] = [];
  tris: Tri[] = [];

  /** zs 마다 단면 고리(닫힌 고리). keyFn(구간 번호, z 가운데) 이 null 이면 면을 만들지 않는다 */
  loft(zs: number[], ring: (z: number) => Pt[], keyFn: (seg: number, zm: number) => Key | null, capKey: Key): void {
    const base = this.pos.length / 3;
    const rings = zs.map(ring);
    const n = rings[0]!.length;
    rings.forEach((r, i) => r.forEach(([x, y]) => this.pos.push(x, y, zs[i]!)));
    const local: Tri[] = [];
    for (let i = 0; i < zs.length - 1; i++) {
      const zm = (zs[i]! + zs[i + 1]!) / 2;
      for (let k = 0; k < n; k++) {
        const key = keyFn(k, zm);
        const k2 = (k + 1) % n;
        const a = base + i * n + k;
        const b = base + (i + 1) * n + k;
        const c = base + (i + 1) * n + k2;
        const d = base + i * n + k2;
        local.push({ a, b: d, c: b, key }, { a: d, b: c, c: b, key });
      }
    }
    // 끝 뚜껑(따로 만든 점): 부채꼴
    const cap = (i: number, front: boolean): void => {
      const r = rings[i]!;
      const cx = r.reduce((s, p) => s + p[0], 0) / n;
      const cy = r.reduce((s, p) => s + p[1], 0) / n;
      const c0 = this.pos.length / 3;
      this.pos.push(cx, cy, zs[i]!);
      r.forEach(([x, y]) => this.pos.push(x, y, zs[i]!));
      for (let k = 0; k < n; k++) {
        const p = c0 + 1 + k;
        const q = c0 + 1 + ((k + 1) % n);
        local.push(front ? { a: c0, b: p, c: q, key: capKey } : { a: c0, b: q, c: p, key: capKey });
      }
    };
    cap(0, false);
    cap(zs.length - 1, true);
    // 바깥으로 향하게: 부피 부호로 맞춘다
    let vol = 0;
    for (const t of local) {
      const ax = this.pos[t.a * 3]!;
      const ay = this.pos[t.a * 3 + 1]!;
      const az = this.pos[t.a * 3 + 2]!;
      const bx = this.pos[t.b * 3]!;
      const by = this.pos[t.b * 3 + 1]!;
      const bz = this.pos[t.b * 3 + 2]!;
      const cx = this.pos[t.c * 3]!;
      const cy = this.pos[t.c * 3 + 1]!;
      const cz = this.pos[t.c * 3 + 2]!;
      vol += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
    }
    if (vol < 0) for (const t of local) [t.b, t.c] = [t.c, t.b];
    this.tris.push(...local);
  }

  /** 재질 조각별 geometry(점·법선은 공유) */
  build(): Record<Key, THREE.BufferGeometry> {
    const all = new THREE.BufferGeometry();
    all.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    all.setIndex(this.tris.map((t) => [t.a, t.b, t.c]).flat());
    all.computeVertexNormals();
    const out = {} as Record<Key, THREE.BufferGeometry>;
    for (const key of ['paint', 'glass', 'trim'] as Key[]) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', all.getAttribute('position'));
      g.setAttribute('normal', all.getAttribute('normal'));
      const idx: number[] = [];
      for (const t of this.tris) if (t.key === key) idx.push(t.a, t.b, t.c);
      g.setIndex(idx);
      out[key] = g;
    }
    return out;
  }
}

/** z 표본: 고른 간격 + 끝은 촘촘하게(둥근 코) */
function samples(z0: number, z1: number, step: number, endRound: number): number[] {
  const out: number[] = [];
  const cnt = Math.ceil((z1 - z0) / step);
  for (let i = 0; i <= cnt; i++) out.push(lerp(z0, z1, i / cnt));
  if (endRound > 0) {
    for (let i = 1; i < 14; i++) {
      const u = 1 - Math.pow(1 - i / 14, 2.2);
      out.push(z1 - endRound + endRound * u);
      out.push(z0 + endRound - endRound * u);
    }
  }
  out.sort((a, b) => a - b);
  const res: number[] = [];
  for (const z of out) if (!res.length || z - res[res.length - 1]! > 1e-4) res.push(z);
  return res;
}

const mirrorRing = (right: Pt[]): Pt[] => [...right, ...right.slice(1, -1).reverse().map(([x, y]) => [-x, y] as Pt)];

export interface SuvModel {
  group: THREE.Group;
  /** 바퀴 굴리기(라디안) */
  spin(angle: number): void;
  paint: THREE.MeshPhysicalMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  /** 속 부품(겉을 벗길 때만 보임) — 바깥 코드가 채운다 */
  inner: THREE.Group;
  /** 겉 벗기기: 0 = 그대로 ~ 1 = 거의 투명 */
  setPeel(k: number): void;
  dims: { L: number; W: number; H: number; R: number; tw: number; zf: number; zr: number; wx: number; floor: number };
  /** 겉 파트 메시(그림자·지움용) */
  meshes: THREE.Mesh[];
  dispose(): void;
}

/** 바퀴 한 개: 타이어 + 림(+ 바퀴살). x 축이 바퀴 축. 정점 색 한 묶음(그리기 1회) */
function wheelGeo(R: number, tw: number, spokes: number): THREE.BufferGeometry {
  const bag = new Bag();
  const hw = tw / 2;
  // 축 = y 로 만들고 마지막에 x 축으로 눕힌다
  const prof: THREE.Vector2[] = [
    [0.23, -hw * 0.82], [0.275, -hw], [R - 0.05, -hw], [R - 0.012, -hw * 0.78], [R, -hw * 0.35],
    [R, hw * 0.35], [R - 0.012, hw * 0.78], [R - 0.05, hw], [0.275, hw], [0.23, hw * 0.82]
  ].map(([r, a]) => new THREE.Vector2(r!, a!));
  bag.push(new THREE.LatheGeometry(prof, 32), 0x15171a);
  // 림 앞판(바깥쪽 = +y): 얕은 접시
  const rim: THREE.Vector2[] = [[0.0, hw * 0.5], [0.07, hw * 0.55], [0.2, hw * 0.74], [0.24, hw * 0.7], [0.245, hw * 0.1]].map(([r, a]) => new THREE.Vector2(r!, a!));
  bag.push(new THREE.LatheGeometry(rim, 28), spokes ? 0xb9bfc8 : 0xcfd5dc);
  // 허브 덮개
  bag.cylC(0.045, 0.02, 'y', 0, hw * 0.58, 0, 0x2a2e35, 16);
  if (spokes) {
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      bag.boxC(0.19, 0.022, 0.04, Math.cos(a) * 0.14, hw * 0.74, Math.sin(a) * 0.14, 0x2a2e35, 0, -a, 0);
    }
  } else {
    // 바람 가르는 덮개: 가는 홈 8개
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      bag.boxC(0.1, 0.012, 0.012, Math.cos(a) * 0.15, hw * 0.78, Math.sin(a) * 0.15, 0x3a3f48, 0, -a, 0);
    }
  }
  const g = bag.mesh(vcMat())!.geometry;
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** 실내(좌석·계기판·핸들) — 검은 부품 묶음에 넣는다 */
function interior(bag: Bag, st: Style, kind: SuvKind): void {
  const seat = 0x30343b;
  const lite = kind === 'ev' ? 0x8f98a3 : 0x9b8f80;
  const zc = kind === 'ev' ? 0.2 : 0.15;
  for (const sx of [-0.4, 0.4]) {
    bag.box(0.46, 0.14, 0.5, sx, 0.46, zc, seat);
    bag.boxC(0.44, 0.58, 0.1, sx, 0.9, zc - 0.28, seat, -0.22, 0, 0);
  }
  bag.box(1.46, 0.16, 0.52, 0, 0.5, zc - 0.95, seat);
  bag.boxC(1.4, 0.55, 0.1, 0, 0.92, zc - 1.25, seat, -0.18, 0, 0);
  // 계기판 + 앞유리 아래 판
  bag.box(1.6, 0.2, 0.36, 0, 0.68, zc + 0.7, 0x23262c);
  bag.box(1.0, 0.04, 0.26, 0, 0.88, zc + 0.7, lite);
  // 핸들(왼쪽)
  bag.cylC(0.17, 0.03, 'z', 0.4, 0.98, zc + 0.5, 0x15171a, 18);
  bag.box(0.9, 0.02, 1.0, 0, st.floor + 0.04, zc, 0x1d2025);
}

export function buildSuv(kind: SuvKind, color: number, o: { seats?: 'separate' | 'merge' } = {}): SuvModel {
  const st = STYLES[kind];
  const topF = spline(st.top);
  const roofF = spline(st.roof);
  const hwF = spline(st.hw);
  const hcF = spline(st.hc);
  const half = st.L / 2;
  const E = 0.22;
  const zsLow = samples(-half, half, 0.07, E);
  const zsCab = samples(st.cabin[0], st.cabin[1], 0.07, 0.06);

  /** 아랫몸통 끝 둥글림(평면에서 둥근 코·꼬리, 옆에서는 낮아짐) */
  const endK = (z: number): { w: number; h: number } => {
    const u = clamp((Math.abs(z) - (half - E)) / E, 0, 1);
    const p = 5;
    return { w: Math.pow(Math.max(0, 1 - Math.pow(u, p)), 1 / p), h: 0.62 + 0.38 * Math.pow(Math.max(0, 1 - Math.pow(u, 3)), 1 / 3) };
  };
  /** 바퀴 구멍 위쪽 선 */
  const arch = (z: number): number => {
    const ra = st.R + 0.075;
    let best = 0;
    for (const za of [st.zf, st.zr]) {
      const dz = z - za;
      if (Math.abs(dz) < ra) best = Math.max(best, st.R + Math.sqrt(ra * ra - dz * dz));
    }
    return best;
  };

  const ms = new Mesher();
  // 아랫몸통
  ms.loft(
    zsLow,
    (z) => {
      const e = endK(z);
      const hw = hwF(z) * e.w;
      const yb = st.floor + (1 - e.h) * 0.2;
      const yt0 = topF(z);
      const yt = lerp(yb + 0.1, yt0, e.h);
      const a = Math.max(yb + 0.07, arch(z));
      const gap = Math.max(0.05, yt - a);
      const side = (f: number): number => a + gap * f;
      const right: Pt[] = [
        [0, yb],
        [hw * 0.8, yb],
        [hw * 0.95, a],
        [hw, a + Math.min(0.04, gap * 0.2)],
        [hw, side(0.34)],
        [hw * 0.99, side(0.62)],
        [hw * 0.945, yt - Math.min(0.045, gap * 0.18)],
        [hw * 0.8, yt - 0.006],
        [hw * 0.45, yt + 0.008],
        [0, yt + 0.014]
      ];
      return mirrorRing(right);
    },
    (k) => {
      // 오른쪽 구간 번호 0..8, 왼쪽은 거울(구간 9..17)
      const s = k < 9 ? k : 17 - k;
      if (s === 0 || s === 1 || s === 2) return 'trim';
      if (st.cladding && s === 3) return 'trim';
      return 'paint';
    },
    'paint'
  );
  // 윗몸통(유리창 부분)
  ms.loft(
    zsCab,
    (z) => {
      const yb = topF(z) - 0.06;
      const yr = Math.max(yb + 0.04, roofF(z));
      const hc = hcF(z);
      const hh = yr - yb;
      const right: Pt[] = [
        [hc, yb],
        [hc * 0.985, yb + hh * 0.34],
        [hc * 0.85, yr - hh * 0.08],
        [hc * 0.72, yr - hh * 0.018],
        [hc * 0.4, yr - hh * 0.002],
        [0, yr]
      ];
      return mirrorRing(right);
    },
    (k, zm) => {
      if (k === 9) return null; // 바닥(몸통 속)
      const s = k < 5 ? k : 9 - k;
      // 옆 창: 창 구간 + 앞 유리 옆의 작은 삼각 창(앞 창 앞쪽) — 칠한 지느러미처럼 서 있지 않게
      if (s <= 1) return st.windows.some(([a, b]) => zm < a && zm > b) || zm >= st.windows[0]![0] ? 'glass' : 'paint';
      // 어깨 띠는 언제나 칠: 앞·뒤 유리 옆에서는 A·D 기둥이 된다
      if (s === 2) return 'paint';
      return zm >= st.roofPaint[0] && zm <= st.roofPaint[1] ? 'paint' : 'glass';
    },
    'paint'
  );
  const geos = ms.build();

  const paint = carPaint(color, { metal: 0.45, rough: 0.28 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x18222d, metalness: 0.55, roughness: 0.1, transparent: true, opacity: 0.86, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.7, depthWrite: false, side: THREE.DoubleSide });
  const trimMat = vcMat(0.55, 0.15);

  // 검은 부품 묶음: 아랫면·덧판(곡면, 정점 색 한 가지) + 거울·범퍼·실내
  const trimGeo = geos.trim;
  {
    const n = trimGeo.getAttribute('position').count;
    const c = new Float32Array(n * 3);
    const base = new THREE.Color(0x181a1e);
    for (let i = 0; i < n; i++) {
      c[i * 3] = base.r;
      c[i * 3 + 1] = base.g;
      c[i * 3 + 2] = base.b;
    }
    trimGeo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  /** 아랫몸통 겉면: 앞(뒤) 끝에서 반폭 ax 가 되는 z, 그 z 의 윗선 높이 — 램프·범퍼 부품을 몸통 겉에 붙이려고 */
  const surfZ = (ax: number, front: boolean): number => {
    for (let i = 0; i <= 400; i++) {
      const z = front ? half - i * 0.002 : -half + i * 0.002;
      if (hwF(z) * endK(z).w >= ax) return z;
    }
    return front ? half - E : -half + E;
  };
  const topAt = (z: number): number => {
    const e = endK(z);
    const yb = st.floor + (1 - e.h) * 0.2;
    return lerp(yb + 0.1, topF(z), e.h);
  };
  const bag = new Bag();
  const dark = 0x15171a;
  // 거울
  for (const sx of [-1, 1]) {
    bag.box(0.05, 0.06, 0.14, sx * 0.95, 1.0, 0.76, dark);
    bag.box(0.12, 0.085, 0.2, sx * 1.01, 1.03, 0.74, dark);
  }
  // 앞·뒤 판에 붙는 얇은 부품: 바깥 끝(반폭 ax)이 겉면에 닿는 z 에 둔다(떠 있거나 튀어나오지 않게)
  const onFace = (target: Bag, w: number, h: number, x: number, y: number, front: boolean, col: number, d = 0.04): void => {
    const z = surfZ(Math.abs(x) + w / 2, front);
    target.box(w, h, d, x, y, z + (front ? -d / 2 + 0.008 : d / 2 - 0.008), col);
  };
  const zF = half - 0.01;
  const zR = -half + 0.01;
  if (kind === 'ev') {
    // 낮은 앞 범퍼 흡기구·뒤 확산판·뒤 검은 띠
    onFace(bag, 1.16, 0.1, 0, 0.42, true, dark);
    onFace(bag, 0.9, 0.05, 0, 0.36, false, dark);
    onFace(bag, 1.3, 0.05, 0, topAt(zR) - 0.12, false, 0x23262c);
  } else {
    // 앞 범퍼 보호판·아래 흡기구·뒤 보호판·지붕 레일
    onFace(bag, 1.2, 0.12, 0, 0.4, true, dark);
    onFace(bag, 0.96, 0.16, 0, topAt(zF) - 0.27, true, 0x1d2025);
    onFace(bag, 1.1, 0.09, 0, 0.42, false, dark);
    for (const sx of [-1, 1]) bag.rod(new THREE.Vector3(sx * 0.64, roofF(-1.7) + 0.01, -1.7), new THREE.Vector3(sx * 0.64, roofF(-0.05) + 0.01, -0.05), 0.02, 0x1d2025, 6);
  }
  const seatBag = new Bag();
  interior(seatBag, st, kind);
  const mergeSeats = o.seats === 'merge';
  const seatMesh = seatBag.mesh(trimMat)!;
  const trimBox = bag.mesh(trimMat)!;
  // 곡면 검은 부분과 상자 검은 부분을 한 geometry 로 합친다
  const trimMesh = new THREE.Mesh(mergeInto(trimGeo, trimBox.geometry), trimMat);
  trimBox.geometry.dispose();

  // 램프(빛나는 색, 정점 색)
  const lamp = new Bag();
  const yF = topAt(zF);
  const yR = topAt(zR);
  if (kind === 'ev') {
    // 앞: 보닛 끝 바로 아래 가는 빛 띠 + 모서리 작은 등, 뒤: 가로 빛 띠
    for (const sx of [-1, 1]) {
      onFace(lamp, 0.38, 0.035, sx * 0.42, yF - 0.06, true, 0xfff6e0, 0.03);
      onFace(lamp, 0.1, 0.03, sx * 0.68, yF - 0.16, true, 0xfff6e0, 0.03);
    }
    onFace(lamp, 1.3, 0.04, 0, yR - 0.05, false, 0xff2d2d, 0.03);
  } else {
    // 앞: 가로로 이어진 가는 빛 띠 + 양쪽 전조등, 뒤: 가로 띠 + 뒤 기둥 세로 등
    onFace(lamp, 1.3, 0.025, 0, yF - 0.05, true, 0xfff6e0, 0.03);
    for (const sx of [-1, 1]) {
      onFace(lamp, 0.3, 0.035, sx * 0.52, yF - 0.11, true, 0xfff6e0, 0.03);
      lamp.box(0.05, 0.36, 0.03, sx * 0.72, topF(st.cabin[0]) + 0.12, st.cabin[0] - 0.005, 0xff2d2d);
      onFace(lamp, 0.3, 0.03, sx * 0.5, yR - 0.08, false, 0xff2d2d, 0.03);
    }
  }
  const lampMesh = lamp.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }))!;
  lampMesh.castShadow = false;

  const paintMesh = new THREE.Mesh(geos.paint, paint);
  const glassMesh = new THREE.Mesh(geos.glass, glassMat);
  paintMesh.castShadow = true;
  trimMesh.castShadow = true;
  glassMesh.renderOrder = 2;

  const group = new THREE.Group();
  group.add(paintMesh, glassMesh, trimMesh, lampMesh);
  if (mergeSeats) {
    trimMesh.geometry = mergeInto(trimMesh.geometry, seatMesh.geometry);
    seatMesh.visible = false;
  } else group.add(seatMesh);

  // 바퀴
  const wg = wheelGeo(st.R, st.tw, st.spokes);
  const wheelMat = vcMat(0.45, 0.35);
  wheelMat.side = THREE.DoubleSide;
  // 바퀴 네 개는 인스턴스 한 덩어리(그리기 1회). 구르기는 spin(각도)로 행렬을 다시 쓴다
  const wheelMesh = new THREE.InstancedMesh(wg, wheelMat, 4);
  wheelMesh.castShadow = true;
  wheelMesh.frustumCulled = false;
  const wpos: [number, number, number][] = [];
  for (const za of [st.zf, st.zr]) for (const sx of [-1, 1]) wpos.push([sx, za, 0]);
  const wm = new THREE.Matrix4();
  const wq = new THREE.Quaternion();
  const wv = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const spin = (angle: number): void => {
    wpos.forEach(([sx, za], i) => {
      // 림 면이 바깥으로: 왼쪽 바퀴는 y 축으로 뒤집고, 구르기는 x 축 회전
      wq.setFromEuler(new THREE.Euler(angle * (sx < 0 ? -1 : 1), sx < 0 ? Math.PI : 0, 0, 'YXZ'));
      wv.set(sx * st.wx, st.R, za);
      wm.compose(wv, wq, one);
      wheelMesh.setMatrixAt(i, wm);
    });
    wheelMesh.instanceMatrix.needsUpdate = true;
  };
  spin(0);
  group.add(wheelMesh);

  const inner = new THREE.Group();
  inner.visible = false;
  group.add(inner);

  let lastOn = false;
  const model: SuvModel = {
    group,
    spin,
    paint,
    glassMat,
    inner,
    dims: { L: st.L, W: st.W, H: st.H, R: st.R, tw: st.tw, zf: st.zf, zr: st.zr, wx: st.wx, floor: st.floor },
    meshes: [paintMesh, glassMesh, trimMesh, lampMesh, seatMesh, wheelMesh],
    setPeel(k: number): void {
      const kk = clamp(k, 0, 1);
      const on = kk > 0.02;
      if (on !== lastOn) {
        lastOn = on;
        paint.clearcoat = on ? 0 : 1;
        paint.envMapIntensity = on ? 0.35 : 1.2;
        paint.needsUpdate = true;
      }
      paint.transparent = on;
      paint.opacity = on ? 1 - kk * 0.92 : 1;
      paint.depthWrite = !on;
      glassMat.opacity = 0.86 * (1 - kk * 0.9);
      seatMesh.visible = kk < 0.35;
      inner.visible = on;
      paintMesh.renderOrder = on ? 1 : 0;
    },
    dispose(): void {
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry && m.geometry !== wg) m.geometry.dispose();
      });
      wg.dispose();
      paint.dispose();
      glassMat.dispose();
      trimMat.dispose();
      wheelMat.dispose();
    }
  };
  return model;
}

/** 곡면 검은 부분(점 공유 geometry)과 상자 모음을 하나로(둘 다 position·normal·color) */
function mergeInto(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  const A = a.toNonIndexed();
  const B = b.index ? b.toNonIndexed() : b;
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color'] as const) {
    const x = A.getAttribute(name) as THREE.BufferAttribute;
    const y = B.getAttribute(name) as THREE.BufferAttribute;
    const arr = new Float32Array(x.array.length + y.array.length);
    arr.set(x.array as Float32Array, 0);
    arr.set(y.array as Float32Array, x.array.length);
    out.setAttribute(name, new THREE.BufferAttribute(arr, 3));
  }
  A.dispose();
  return out;
}

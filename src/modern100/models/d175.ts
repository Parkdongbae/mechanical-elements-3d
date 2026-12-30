// 175 날개 각을 바꾸는 프로펠러 — 기름이 통 속 피스톤을 뒤로 밀면 밀대 머리의 가로 홈이 날개 밑동의 핀을 밀고,
// 핀은 날개가 도는 축에서 비켜나 있어서 두 날개가 함께 비틀린다. 기름이 빠지면 용수철이 되민다.
// 설계표 175.md · 식 k175.ts. 모양은 실물 cm 로 만들고 rig 의 배율로 줄이거나 키운다. +x 가 비행기 앞.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, darkSteel, glow, paint, rubber, steel } from '../../models/materials';
import { creased, extrude, hexPrism, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k175';

const PI = Math.PI;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

const CY = 1.75; // 프로펠러 축의 세계 높이
const S0 = 1.5 / 95; // 겉모습 배율(반지름 95 cm → 1.5)
const S1 = 0.068; // 속 보기 배율

// ───────────── 모양 도우미(cm) ─────────────
/** 단면 (r, y) 를 y 축 둘레로 뒤쪽 반(z<0)만 돌린 껍질 */
const backY = (p: V2[], segs = 40, trim = 0): THREE.BufferGeometry => lathe(p, segs, PI / 2 + trim, PI - 2 * trim);
/** 단면 (r, x) 를 x 축 둘레로 뒤쪽 반(z<0)만 */
const backX = (p: V2[], segs = 40): THREE.BufferGeometry => lathe(p, segs, PI / 2, PI).rotateZ(-PI / 2);
const fullX = (p: V2[], segs = 48): THREE.BufferGeometry => lathe(p, segs).rotateZ(-PI / 2);
/** z = 0 잘린 면: 단면 (r, x) 의 위아래 두 쪽 */
function faceX(p: V2[], z = 0): THREE.BufferGeometry {
  const f = (s: number): THREE.BufferGeometry => new THREE.ShapeGeometry(shapeFrom(p.map(([r, x]): V2 => [x, s * r])));
  return merge([f(1), f(-1)]).translate(0, 0, z);
}
function faceY(p: V2[]): THREE.BufferGeometry {
  const f = (s: number): THREE.BufferGeometry => new THREE.ShapeGeometry(shapeFrom(p.map(([r, y]): V2 => [s * r, y])));
  return merge([f(1), f(-1)]);
}
const flipY = (p: V2[]): V2[] => p.map(([r, y]): V2 => [r, -y]).reverse();
const closed = (p: V2[]): V2[] => [...p, p[0]!];

const lerpTab = (tab: V2[], y: number): number => {
  for (let i = 1; i < tab.length; i++) {
    const a = tab[i - 1]!;
    const b = tab[i]!;
    if (y <= b[0]) return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]);
  }
  return tab[tab.length - 1]![1];
};
const CHORD: V2[] = [[17, 7.6], [22, 9.6], [30, 12.6], [42, 15], [56, 15.6], [70, 14.6], [82, 12.4], [89, 10], [92.5, 7.6], [94.3, 4.6], [95, 1.6]];
const THICK: V2[] = [[17, 0.8], [22, 0.5], [30, 0.29], [42, 0.18], [56, 0.13], [70, 0.105], [95, 0.085]];
/** 날개 각에 더해지는 비틀림(도) — 밑동이 더 서 있다. 4분의 3 자리(71 cm)에서 0 */
const TWIST: V2[] = [[17, 20], [30, 16], [45, 9], [58, 4], [71, 0], [83, -3], [95, -5]];
const NTH = 44;

/** 높이 y 의 날개 단면 — 앞전이 +z, 볼록한 면이 +x(앞). 가운데 각만큼 미리 돌려 둔다 */
function bladeRing(y: number): THREE.Vector3[] {
  const w = K.smooth((y - 16.6) / 9);
  const c = lerpTab(CHORD, y);
  const tk = lerpTab(THICK, y);
  const al = (K.BETAM + lerpTab(TWIST, y)) * K.DEG;
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < NTH; i++) {
    const th = (i / NTH) * K.TAU;
    const q = (1 - Math.cos(th)) / 2; // 앞전 0 → 뒷전 1
    const h = 5 * tk * c * (0.2969 * Math.sqrt(q) - 0.126 * q - 0.3516 * q * q + 0.2843 * q ** 3 - 0.1015 * q ** 4) + 0.06;
    const sn = Math.sin(th);
    const ax = (sn >= 0 ? 1.35 : -0.55) * h * Math.min(1, Math.abs(sn) * 6);
    const az = (0.38 - q) * c;
    const x = 3.6 * sn * (1 - w) + ax * w;
    const z = 3.6 * Math.cos(th) * (1 - w) + az * w;
    out.push(v3(x * Math.cos(al) + z * Math.sin(al), y, -x * Math.sin(al) + z * Math.cos(al)));
  }
  return out;
}
/** y0~y1 날개 껍질(위끝 덮개는 따로) */
function bladeSkin(y0: number, y1: number, n: number, capTop: boolean): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= n; j++) for (const p of bladeRing(y0 + ((y1 - y0) * j) / n)) pos.push(p.x, p.y, p.z);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < NTH; i++) {
      const a = j * NTH + i;
      const b = j * NTH + ((i + 1) % NTH);
      idx.push(a, b, a + NTH, b, b + NTH, a + NTH);
    }
  }
  if (capTop) {
    const o = n * NTH;
    for (let i = 1; i < NTH - 1; i++) idx.push(o, o + i, o + i + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** 잘린 날개 끝면(+y 를 본다) */
function bladeCap(y: number): THREE.BufferGeometry {
  const r = bladeRing(y);
  const pos: number[] = [];
  for (let i = 1; i < NTH - 1; i++) for (const p of [r[0]!, r[i]!, r[i + 1]!]) pos.push(p.x, p.y, p.z);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

const SPX0 = -8;
const SPL = 38;
/** 코 덮개의 반지름 */
const spinR = (x: number): number => 17 * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (x - SPX0) / SPL), 2.2)), 0.75);
/** 날개가 나오는 구멍이 뚫린 코 덮개. half 면 뒤쪽 반만 */
function spinnerGeo(half: boolean): THREE.BufferGeometry {
  const N = 64;
  const M = half ? 60 : 120;
  /** 겉면(in = false)·속면 격자의 점 — 두께 0.4 cm */
  const at = (i: number, j: number, inner: boolean): THREE.Vector3 => {
    const x = SPX0 + SPL * (1 - (1 - i / N) ** 1.35); // 뾰족한 끝 쪽을 촘촘하게
    const a = half ? PI + (PI * j) / M : (K.TAU * j) / M;
    const r = Math.max(0, spinR(x) - (inner ? 0.4 : 0));
    return v3(x - (inner && i > N - 3 ? 0.3 : 0), r * Math.cos(a), r * Math.sin(a));
  };
  const keep = (i: number, j: number): boolean => {
    if (i < 0) return false;
    if (i >= N) return true; // 끝점은 한 점으로 모인다
    if (half && (j < 0 || j >= M)) return false;
    const c = at(i, j, false).add(at(i + 1, j + 1, false)).multiplyScalar(0.5);
    return Math.abs(c.y) < 8 || Math.hypot(c.x, c.z) >= 4.5;
  };
  const pos: number[] = [];
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3): void => {
    for (const p of [a, b, c, a, c, d]) pos.push(p.x, p.y, p.z);
  };
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      if (!keep(i, j)) continue;
      const cs: V2[] = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]];
      const o = cs.map(([p, q]) => at(p, q, false));
      const n = cs.map(([p, q]) => at(p, q, true));
      quad(o[0]!, o[1]!, o[2]!, o[3]!);
      quad(n[3]!, n[2]!, n[1]!, n[0]!);
      const nb: V2[] = [[i - 1, j], [i, j + 1], [i + 1, j], [i, j - 1]];
      nb.forEach(([p, q], e) => {
        // 이웃 칸이 없는 가장자리(날개 구멍·밑·잘린 곳)는 두께 면으로 막는다
        const f = (e + 1) % 4;
        if (!keep(p, q)) quad(o[f]!, o[e]!, n[e]!, n[f]!);
      });
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return creased(g, 36);
}
/** 반으로 자른 코 덮개의 잘린 테두리(z = 0). 날개 구멍 자리는 비운다 */
function spinnerRimCut(): THREE.BufferGeometry {
  const out: V2[] = [];
  for (let i = 0; i <= 40; i++) out.push([4.6 + (SPX0 + SPL - 4.6) * (1 - (1 - i / 40) ** 1.35), 0]);
  const strip = (xs: number[]): V2[] => [
    ...xs.map((x): V2 => [spinR(x), x]),
    ...[...xs].reverse().map((x): V2 => [Math.max(0, spinR(x) - 0.4), x])
  ];
  return merge([faceX(strip(out.map((p) => p[0])), 0.01), faceX(strip([-8, -7, -6, -5, -4.6]), 0.01)]);
}
/** 코 덮개 구멍의 테 —덮개의 굽은 면을 따라간다 */
function holeRing(sy: number, half: boolean): THREE.BufferGeometry {
  const prof: V2[] = [[3.8, -0.6], [3.8, 0.35], [4.2, 0.5], [5.0, 0.4], [5.7, 0.02], [5.7, -0.5], [3.8, -0.6]];
  const n = half ? 28 : 56;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= n; j++) {
    const a = half ? PI + (PI * j) / n : (K.TAU * j) / n;
    for (const [rho, off] of prof) {
      const x = rho * Math.cos(a);
      const z = rho * Math.sin(a);
      pos.push(x, sy * (Math.sqrt(spinR(x) ** 2 - z * z) + off), z);
    }
  }
  const m = prof.length;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < m - 1; i++) {
      const a = j * m + i;
      if (sy > 0) idx.push(a, a + m, a + 1, a + 1, a + m, a + m + 1);
      else idx.push(a, a + 1, a + m, a + 1, a + m + 1, a + m);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

interface Sec {
  x: number;
  w: number;
  h: number;
  dy: number;
  n: number;
}
/** 엔진 덮개: 앞은 둥글고 뒤로 갈수록 네모진 단면을 잇는다 */
const COWL: Sec[] = [
  { x: -9.6, w: 17, h: 17, dy: 0, n: 2 },
  { x: -9.7, w: 19, h: 18.4, dy: -0.3, n: 2 },
  { x: -10.6, w: 26, h: 21.5, dy: -1.4, n: 2.2 },
  { x: -12.6, w: 32, h: 24.5, dy: -2.6, n: 2.4 },
  { x: -16, w: 36.5, h: 27, dy: -3.6, n: 2.6 },
  { x: -22, w: 40, h: 29, dy: -4.4, n: 2.8 },
  { x: -34, w: 43.5, h: 31, dy: -4.8, n: 3 },
  { x: -52, w: 46, h: 33, dy: -4.6, n: 3 },
  { x: -72, w: 48, h: 35.5, dy: -4, n: 3 }
];
const NC = 72;
const cowlPt = (s: Sec, a: number, grow = 0): THREE.Vector3 => {
  const c = Math.cos(a);
  const d = Math.sin(a);
  return v3(s.x, s.dy + (s.h + grow) * Math.sign(d) * Math.abs(d) ** (2 / s.n), (s.w + grow) * Math.sign(c) * Math.abs(c) ** (2 / s.n));
};
/** 엔진 덮개 뒤로 이어지는 동체 앞부분: 앞유리 자리에서 지붕까지 솟고, 뒤는 잘린다 */
const FUSE: Sec[] = [
  COWL[COWL.length - 1]!,
  { x: -80, w: 49.5, h: 37, dy: -3.8, n: 3 },
  { x: -88, w: 51, h: 39, dy: -3.4, n: 3 },
  { x: -92, w: 51.6, h: 41, dy: -1.8, n: 3 },
  { x: -104, w: 53, h: 51, dy: 7, n: 3 },
  { x: -114, w: 54, h: 58, dy: 13, n: 3.1 },
  { x: -122, w: 54.6, h: 61, dy: 15.6, n: 3.2 },
  { x: -137.5, w: 55, h: 62, dy: 16.4, n: 3.2 }
];
/** 동체 면을 0.3 cm 띄워 덮는 조각: x0 → x1, 높이 y 를 정하는 식으로 위아래 끝을 준다 */
function fusePatch(xs: number[], aOf: (s: Sec, k: number) => [number, number], flip: boolean): THREE.BufferGeometry {
  const at = (x: number): Sec => {
    let i = 1;
    while (i < FUSE.length - 1 && FUSE[i]!.x > x) i++;
    const p = FUSE[i - 1]!;
    const q = FUSE[i]!;
    const u = (x - p.x) / (q.x - p.x);
    const L = (a: number, b: number): number => a + (b - a) * u;
    return { x, w: L(p.w, q.w), h: L(p.h, q.h), dy: L(p.dy, q.dy), n: L(p.n, q.n) };
  };
  const M = 24;
  const pos: number[] = [];
  const idx: number[] = [];
  xs.forEach((x, k) => {
    const s = at(x);
    const [a0, a1] = aOf(s, k / (xs.length - 1));
    for (let i = 0; i <= M; i++) {
      const p = cowlPt(s, a0 + ((a1 - a0) * i) / M, 0.35);
      pos.push(p.x, p.y, flip ? -p.z : p.z);
    }
  });
  for (let j = 0; j < xs.length - 1; j++) {
    for (let i = 0; i < M; i++) {
      const a = j * (M + 1) + i;
      const b = a + M + 1;
      if (flip) idx.push(a, b, a + 1, a + 1, b, b + 1);
      else idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** 단면 s 에서 높이가 y 인 옆면의 각 */
const angAt = (s: Sec, y: number): number => {
  const t = K.clamp((y - s.dy) / s.h, -1, 1);
  return Math.sign(t) * Math.asin(Math.abs(t) ** (s.n / 2));
};
function cowlGeo(secs: Sec[] = COWL): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const s of secs) for (let i = 0; i < NC; i++) pos.push(...cowlPt(s, (i / NC) * K.TAU).toArray());
  for (let j = 0; j < secs.length - 1; j++) {
    for (let i = 0; i < NC; i++) {
      const a = j * NC + i;
      const b = j * NC + ((i + 1) % NC);
      idx.push(a, b, a + NC, b, b + NC, a + NC);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** 엔진 덮개의 앞(+1)·뒤(−1) 막음 면 */
function cowlEnd(s: Sec, dir: 1 | -1): THREE.BufferGeometry {
  const pos: number[] = [];
  const c = v3(s.x, s.dy, 0);
  for (let i = 0; i < NC; i++) {
    const p = cowlPt(s, (i / NC) * K.TAU);
    const q = cowlPt(s, ((i + 1) / NC) * K.TAU);
    for (const v of dir > 0 ? [c, q, p] : [c, p, q]) pos.push(v.x, v.y, v.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

interface Arrow {
  grp: THREE.Group;
  set(len: number): void;
}
/** 화살촉 끝이 원점, dir 쪽(±x)을 가리킨다 */
function tipArrow(name: string, color: number, dir: 1 | -1, r = 0.38): Arrow {
  const grp = named(new THREE.Group(), name);
  const mat = glow(color, 0.35);
  const bar = mesh(new THREE.CylinderGeometry(r, r, 1, 20).rotateZ(PI / 2).translate(-0.5, 0, 0), mat);
  const head = mesh(new THREE.ConeGeometry(r * 2.3, r * 3.6, 24).rotateZ(-PI / 2).translate(-r * 1.8, 0, 0), mat);
  bar.position.x = -r * 3.4;
  for (const m of [bar, head]) {
    m.castShadow = false;
    grp.add(m);
  }
  if (dir < 0) grp.rotation.y = PI;
  setMM(grp, { kind: 'arrow' });
  return {
    grp,
    set(len: number): void {
      grp.visible = len > r * 4.4;
      bar.scale.x = Math.max(0.01, len - r * 3.4);
    }
  };
}

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.05, 0, 0, 0, 0.05, 0], 3));
  const t = named(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ visible: false })), name);
  t.position.set(x, y, z);
  parent.add(t);
  return t;
}

export default function buildD175(): ModernModel {
  const g = new THREE.Group();
  const rig = named(new THREE.Group(), 'rig');
  rig.position.set(0, CY, 0);
  g.add(rig);
  const spinG = named(new THREE.Group(), 'spinG');
  rig.add(spinG);

  // ───────────── 재질 ─────────────
  const mCowl = paint(0xdfe6ec, { roughness: 0.45 });
  const mTrim = paint(0x3d6fa8, { roughness: 0.42 });
  const mDark = paint(0x20262d, { roughness: 0.8 });
  const mSpin = paint(0xf3f5f7, { roughness: 0.3 });
  mSpin.side = THREE.DoubleSide;
  const mBlade = paint(0x59636e, { roughness: 0.36, metalness: 0.35 });
  const mTip = paint(0xf2c21b, { roughness: 0.45 });
  const mRoot = aluminum({ color: 0xc9d2da });
  const mHub = paint(0x8d99a5, { roughness: 0.45, metalness: 0.4 });
  const mCyl = paint(0xa9b4be, { roughness: 0.4, metalness: 0.4 });
  const mShaft = darkSteel();
  const mCut = paint(0xf2c79b, { roughness: 0.7 });
  const mRod = paint(0x2f7fd8, { roughness: 0.35, metalness: 0.2 });
  const mRodCut = paint(0x9cc6f2, { roughness: 0.6 });
  const mPin = paint(0xf08c1e, { roughness: 0.35, metalness: 0.15 });
  const mOil = paint(0xf0c437, { roughness: 0.25 });
  const mDot = glow(0x6b3a12, 0.15);

  // ───────────── 겉모습: 엔진 덮개(맥락) ─────────────
  const cowlG = named(new THREE.Group(), 'cowlG');
  cowlG.add(named(mesh(cowlGeo(), mCowl), 'cowl'));
  cowlG.add(named(mesh(cowlEnd(COWL[0]!, 1), mDark), 'cowlFront'));
  cowlG.add(named(mesh(cowlGeo(FUSE), mCowl), 'fuselage'));
  cowlG.add(named(mesh(cowlEnd(FUSE[FUSE.length - 1]!, -1), mCut), 'cowlCut'));
  {
    // 앞유리 · 옆 창 · 동체 줄무늬 · 덮개 이음선
    const mGlass = paint(0x2b3b4c, { roughness: 0.12, metalness: 0.2 });
    const range = (a: number, b: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
    const glass: THREE.BufferGeometry[] = [];
    const lines: THREE.BufferGeometry[] = [];
    for (const f of [false, true]) {
      // 가운데 기둥을 사이에 둔 앞유리 두 쪽
      glass.push(fusePatch(range(-93.5, -117, 10), (s) => [angAt(s, s.dy + s.h * 0.62), PI / 2 - 0.06], f));
      glass.push(fusePatch(range(-123, -137.5, 6), (s) => [angAt(s, 33), angAt(s, 64)], f));
      lines.push(fusePatch(range(-72.05, -137.5, 14), (s) => [angAt(s, -9.4), angAt(s, 9.6)], f));
    }
    cowlG.add(named(mesh(merge(glass), mGlass), 'windshield'));
    cowlG.add(named(mesh(merge(lines), mTrim), 'fuseStripe'));
    cowlG.add(named(mesh(fusePatch([-71.6, -72.4].map((x) => x - 0.4), () => [-PI / 2, PI / 2], false), mDark), 'cowlSeam'));
  }
  for (const s of [1, -1]) {
    // 엔진을 식히는 바람 구멍 — 둥근 테와 어두운 속
    const lip = new THREE.TorusGeometry(5.4, 1, 14, 44).scale(1.15, 0.85, 1.25).rotateY(PI / 2);
    const hole = new THREE.CircleGeometry(5.4, 40).scale(1.15, 0.85, 1).rotateY(PI / 2);
    const lm = named(mesh(lip, mCowl), `inletLip${s}`);
    const hm = named(mesh(hole, mDark), `inlet${s}`);
    for (const m of [lm, hm]) {
      m.position.set(m === lm ? -10.3 : -10.0, 0.4, s * 25.5);
      m.rotation.y = -s * 0.25;
      cowlG.add(m);
    }
  }
  {
    // 옆 줄무늬: 덮개 면을 0.15 cm 띄워 따라간다
    for (const s of [0, 1]) {
      const pos: number[] = [];
      const idx: number[] = [];
      const secs = COWL.slice(4);
      const M = 6;
      for (const c of secs) {
        for (let i = 0; i <= M; i++) {
          // 앞으로 갈수록 가늘어지는 줄무늬
          const wd = 0.3 * K.clamp((-15 - c.x) / 18, 0.06, 1);
          const a = 0.09 + wd * (i / M - 0.5);
          const p = cowlPt(c, a, 0.18);
          pos.push(p.x, p.y, s === 0 ? p.z : -p.z);
        }
      }
      for (let j = 0; j < secs.length - 1; j++) {
        for (let i = 0; i < M; i++) {
          const a = j * (M + 1) + i;
          if (s === 1) idx.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2);
          else idx.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1);
        }
      }
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      sg.setIndex(idx);
      sg.computeVertexNormals();
      cowlG.add(named(mesh(sg, mTrim), `stripe${s}`));
    }
  }
  setMM(cowlG, { kind: 'block' });
  rig.add(cowlG);

  // ───────────── 코 덮개 ─────────────
  const spinnerFull = named(new THREE.Group(), 'spinnerFull');
  const spinShell = named(mesh(spinnerGeo(false), mSpin), 'spinnerShell');
  spinnerFull.add(spinShell);
  for (const sy of [1, -1]) spinnerFull.add(named(mesh(holeRing(sy, false), rubber()), `spinnerRim${sy}`));
  spinnerFull.add(named(mesh(fullX(tubeProfile(5.2, 17.1, -8.5, -7.9, 0.2), 64), mTrim), 'spinnerPlate'));
  const spinnerHalf = named(new THREE.Group(), 'spinnerHalf');
  const mSpinIn = paint(0xd5dde4, { roughness: 0.6 });
  mSpinIn.side = THREE.DoubleSide;
  spinnerHalf.add(named(mesh(spinnerGeo(true), mSpinIn), 'spinnerBack'), named(mesh(spinnerRimCut(), mCut), 'spinnerBackCut'));
  for (const sy of [1, -1]) spinnerHalf.add(named(mesh(holeRing(sy, true), rubber()), `spinnerBackRim${sy}`));
  const plateP = tubeProfile(5.4, 17.1, -8.5, -7.9, 0.1);
  spinnerHalf.add(named(mesh(backX(plateP, 48), mTrim), 'spinnerPlateBack'), named(mesh(faceX(plateP), mCut), 'spinnerPlateCut'));
  spinG.add(spinnerFull, spinnerHalf);

  // ───────────── 허브(앞쪽 반을 잘라 냄) ─────────────
  const hubTopG = named(new THREE.Group(), 'hubTopG');
  const hubG = named(new THREE.Group(), 'hubG');
  const up: V2[] = [
    [6.6, 1.4], [7.8, 1.4], [7.8, 3], [7.2, 5.6], [6.2, 7.2], [5.6, 9], [5.5, 12.2], [5.9, 12.5], [5.9, 13.4], [3.75, 13.4], [3.75, 6.1], [5.1, 6.1], [5.1, 4.5], [6.6, 3.1]
  ];
  const dn = flipY(up);
  hubTopG.add(named(mesh(backY(closed(up)), mHub), 'hubUpper'), named(mesh(faceY(up), mCut), 'hubUpperCut'));
  hubG.add(named(mesh(backY(closed(dn)), mHub), 'hubLower'), named(mesh(faceY(dn), mCut), 'hubLowerCut'));
  const mid: V2[] = [[6.6, -1.4], [7.8, -1.4], [7.8, 1.4], [6.6, 1.4]];
  hubG.add(named(mesh(backY(closed(mid), 40, 0.22), mHub), 'hubMiddle'));
  const topCut = named(mesh(backY([[7.8, 1.41], [6.6, 1.41]], 40), mCut), 'hubTopCut');
  spinG.add(hubTopG, hubG, topCut);
  // 엔진 축에 붙는 뒤쪽 목
  const neck: V2[] = [[1.4, -10.2], [7.5, -10.2], [7.5, -9], [5.4, -8.7], [5.2, -5], [3, -6.2], [1.4, -6.6]];
  const cylP: V2[] = [
    [1.4, 6.6], [3, 6.2], [5.2, 5], [5.4, 7.6], [7, 7.9], [7, 9], [6.4, 9.3], [6.4, 23.2], [5.6, 24.2], [0, 24.2], [0, 22.9], [5.7, 22.9], [5.7, 8.6], [1.4, 8.6]
  ];
  hubG.add(named(mesh(backX(closed(neck)), mHub), 'hubNeck'), named(mesh(faceX(neck), mCut), 'hubNeckCut'));
  hubG.add(named(mesh(backX(closed(cylP)), mCyl), 'cylinder'), named(mesh(faceX(cylP), mCut), 'cylinderCut'));
  const shaftP: V2[] = [[1.4, -19], [4.4, -19], [4.4, -12.4], [5, -11.7], [7.5, -11.5], [7.5, -10.2], [1.4, -10.2]];
  hubG.add(named(mesh(backX(closed(shaftP)), mShaft), 'engineShaft'), named(mesh(faceX(shaftP), mCut), 'engineShaftCut'));
  const boltG: THREE.BufferGeometry[] = [];
  for (const a of [0.25, 0.75, 1.25, 1.75]) {
    // 엔진 축과 허브를 잇는 볼트 머리(뒤쪽 반에 넷)
    const an = PI + (PI * a) / 2;
    const b = hexPrism(1.5, 0.8, false, true).rotateZ(PI / 2);
    b.translate(-11.5, 6.2 * Math.cos(an), 6.2 * Math.sin(an));
    boltG.push(b);
  }
  hubG.add(named(mesh(merge(boltG), steel()), 'flangeBolts'));
  for (const o of [hubTopG, hubG]) setMM(o, { kind: 'block' });

  // ───────────── 날개 둘(위·아래). 아래 것은 위 것을 x 축으로 반 바퀴 돌린 것 ─────────────
  const rootP: V2[] = [[0, 3.2], [4.55, 3.2], [4.8, 3.45], [4.8, 4.55], [4.55, 4.8], [3.8, 4.95], [3.6, 5.3], [3.6, 16.1], [3.74, 16.25], [3.74, 16.75], [3.5, 16.9]];
  const pinP: V2[] = [[0, -1.35], [0.6, -1.35], [0.75, -1.2], [0.75, 2.5], [1.15, 2.7], [1.15, 3.3], [0, 3.3]];
  const gFull = bladeSkin(16.6, 86, 46, false);
  const gTip = bladeSkin(86, 95, 18, true);
  const gStub = bladeSkin(16.6, 21.6, 14, false);
  const gCap = bladeCap(21.6);
  const gRoot = lathe(rootP, 48);
  const gPin = lathe(pinP, 32);
  const gMark = extrude(shapeFrom([[2.6, -0.28], [4.5, -0.28], [4.5, 0.28], [2.6, 0.28]]), 0.12).rotateX(PI / 2).translate(0, 3.16, 0);
  // 밑동에 칠한 눈금 줄 — 앞에서 볼 때 날개가 얼마나 돌았는지 보인다(위 날개는 +z, 아래 날개는 −z 가 앞쪽)
  const gMark2 = [1, -1].map((s) =>
    new THREE.CylinderGeometry(3.66, 3.66, 2.4, 6, 1, true, (s > 0 ? 0 : PI) - 0.08, 0.16).translate(0, 14.9, 0)
  );
  const pitchGs: THREE.Group[] = [];
  const holders: THREE.Group[] = [];
  const fulls: THREE.Object3D[] = [];
  const stubs: THREE.Object3D[] = [];
  for (const k of [0, 1]) {
    const nm = k === 0 ? 'T' : 'B';
    const holder = named(new THREE.Group(), `bladeHolder${nm}`);
    holder.rotation.x = k * PI;
    const pg = named(new THREE.Group(), `bladeG${nm}`);
    pg.add(named(mesh(gRoot, mRoot), `root${nm}`));
    const pin = named(mesh(gPin, mPin), `pin${nm}`);
    pin.position.z = -K.E;
    const full = named(new THREE.Group(), `bladeFull${nm}`);
    full.add(named(mesh(gFull, mBlade), `blade${nm}`), named(mesh(gTip, mTip), `bladeTip${nm}`));
    const stub = named(new THREE.Group(), `bladeStub${nm}`);
    stub.add(named(mesh(gStub, mBlade), `stub${nm}`), named(mesh(gCap, mCut), `stubCut${nm}`));
    const mark = named(new THREE.Group(), `mark${nm}`);
    mark.add(mesh(gMark, mPin), mesh(gMark2[k]!, mPin));
    stub.add(mark, pin);
    pg.add(full, stub);
    setMM(pg, { kind: 'lever' });
    holder.add(pg);
    // 날개가 바깥으로 빠지지 않게 받치는 구슬 고리
    const balls = named(new THREE.InstancedMesh(new THREE.SphereGeometry(0.64, 18, 12), steel(), 18), `balls${nm}`);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 18; i++) balls.setMatrixAt(i, m4.makeTranslation(4.32 * Math.cos((i / 18) * K.TAU + 0.17), 5.45, 4.32 * Math.sin((i / 18) * K.TAU + 0.17)));
    balls.castShadow = true;
    holder.add(balls);
    stubs.push(stub, balls);
    fulls.push(full);
    spinG.add(holder);
    pitchGs.push(pg);
    holders.push(holder);
  }

  // ───────────── 밀대 묶음: 밀대 + 가로 홈 판 + 피스톤(가운데 자리 기준) ─────────────
  const rodG = named(new THREE.Group(), 'rodG');
  const RR = -12.5; // 밀대 뒤끝
  const RF = 20.1; // 밀대 앞끝
  const PF = 19; // 피스톤 앞면
  const PB = 16.6; // 피스톤 뒷면
  const rodP: V2[] = tubeProfile(0.65, 1.3, RR, RF, 0.12);
  rodG.add(named(mesh(backX(rodP), mRod), 'rod'), named(mesh(faceX(rodP.slice(0, -1)), mRodCut), 'rodCut'));
  const pisP: V2[] = [
    [1.3, PB], [5.4, PB], [5.62, PB + 0.2], [5.62, PB + 0.55], [5.25, PB + 0.55], [5.25, PB + 0.95], [5.62, PB + 0.95], [5.62, PB + 1.4], [5.25, PB + 1.4], [5.25, PB + 1.8], [5.62, PB + 1.8], [5.62, PF - 0.2], [5.4, PF], [1.3, PF]
  ];
  rodG.add(named(mesh(backX(closed(pisP)), mRod), 'piston'), named(mesh(faceX(pisP), mRodCut), 'pistonCut'));
  const ringA = tubeProfile(5.28, 5.68, PB + 0.58, PB + 0.92, 0);
  const ringB = tubeProfile(5.28, 5.68, PB + 1.43, PB + 1.77, 0);
  rodG.add(named(mesh(merge([backX(ringA), backX(ringB), faceX(ringA.slice(0, -1), 0.01), faceX(ringB.slice(0, -1), 0.01)]), rubber()), 'pistonRings'));
  const nutP: V2[] = [[1.3, PF], [2.3, PF], [2.3, PF + 0.7], [2.1, PF + 0.85], [1.3, PF + 0.85]];
  rodG.add(named(mesh(merge([backX(closed(nutP)), faceX(nutP)]), steel()), 'pistonNut'));
  // 가로 홈 판: 날개 핀 둘이 드나드는 길쭉한 구멍(±z) + 가운데 두꺼운 몸
  const plate = new THREE.Shape();
  plate.moveTo(-2.2, -5);
  plate.quadraticCurveTo(-2.1, -5.7, -1.4, -5.75);
  plate.lineTo(1.4, -5.75);
  plate.quadraticCurveTo(2.1, -5.7, 2.2, -5);
  plate.lineTo(2.2, 5);
  plate.quadraticCurveTo(2.1, 5.7, 1.4, 5.75);
  plate.lineTo(-1.4, 5.75);
  plate.quadraticCurveTo(-2.1, 5.7, -2.2, 5);
  plate.closePath();
  const SW = 0.79; // 홈 반폭(핀 0.75 + 틈 0.04)
  for (const s of [1, -1]) {
    const h = new THREE.Path();
    const a = Math.min(s * 2.95, s * 4.25);
    const b = Math.max(s * 2.95, s * 4.25);
    h.moveTo(SW, a);
    h.lineTo(SW, b);
    h.absarc(0, b, SW, 0, PI, false);
    h.lineTo(-SW, a);
    h.absarc(0, a, SW, PI, K.TAU, false);
    plate.holes.push(h);
  }
  const plateGeo = extrude(plate, 2, 0.12, 24).rotateX(PI / 2);
  rodG.add(named(mesh(plateGeo, mRod), 'slotPlate'));
  rodG.add(named(mesh(fullX([[1.31, -2.6], [1.7, -2.6], [2, -2.3], [2, 2.3], [1.7, 2.6], [1.31, 2.6]]), mRod), 'slotBoss'));
  // 멈춤 턱: 가장 잘게·가장 굵게에서 허브의 앞뒤 목에 닿아 더 가지 않는다
  for (const s of [1, -1]) {
    const c: V2[] = s > 0 ? [[1.3, 2.3], [1.7, 2.3], [1.7, 5.4], [1.6, 5.5], [1.3, 5.5]] : [[1.3, -5.5], [1.6, -5.5], [1.7, -5.4], [1.7, -2.3], [1.3, -2.3]];
    rodG.add(named(mesh(backX(closed(c)), mRod), `stop${s}`), named(mesh(faceX(c), mRodCut), `stopCut${s}`));
  }
  setMM(rodG, { kind: 'lever' });
  spinG.add(rodG);

  // ───────────── 용수철(피스톤 뒷면 ↔ 허브 앞벽) ─────────────
  const spring = coilSpring('spring', 6, 3.7, 0.38, 0x2f9e5b);
  spring.group.position.x = 8.6;
  spinG.add(spring.group);

  // ───────────── 기름: 엔진 축 속 → 밀대 속 → 피스톤 앞 방 ─────────────
  const oilG = named(new THREE.Group(), 'oilG');
  setMM(oilG, { kind: 'flow' });
  const slab = (r: number): THREE.BufferGeometry => merge([backX([[0, 0], [r, 0], [r, 1], [0, 1]], 24), faceX([[0, 0], [r, 0], [r, 1], [0, 1]])]).translate(0, 0, -0.06);
  const oilShaft = named(mesh(slab(1.38), mOil), 'oilShaft');
  const oilRod = named(mesh(slab(0.63), mOil), 'oilRod');
  const oilRoom = named(mesh(slab(5.66), mOil), 'oilRoom');
  oilShaft.position.x = -19;
  const NDOT = 22;
  const DOT_L = 44;
  const dots = named(new THREE.InstancedMesh(new THREE.SphereGeometry(0.36, 14, 10), mDot, NDOT), 'oilDots');
  dots.userData.noAO = true;
  dots.frustumCulled = false;
  oilG.add(oilShaft, oilRod, oilRoom, dots);
  spinG.add(oilG);

  // ───────────── 힘 화살표와 도는 축 ─────────────
  const oilArrow = tipArrow('oilForce', 0x7a4212, -1);
  const springArrow = tipArrow('springForce', 0x1d7f43, 1);
  oilArrow.grp.position.set(0, 3.9, 1.1);
  springArrow.grp.position.set(0, -3.9, 4.6);
  const rodArrow = tipArrow('rodMove', 0x7a4fd0, 1, 0.3);
  spinG.add(oilArrow.grp, springArrow.grp, rodArrow.grp);
  const axisG = named(new THREE.Group(), 'axisLine');
  for (let i = 0; i < 6; i++) axisG.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.75, 10).translate(0, 2.5 + i * 1.15, 0), mPin));
  setMM(axisG, { kind: 'arrow' });
  spinG.add(axisG);
  /** 아래 날개 밑동 둘레의 도는 방향 화살표(세계 좌표에서 y 축 둘레) */
  const arcArrow = (name: string, dir: 1 | -1, cen: number, R: number, y: number): THREE.Group => {
    const A = 0.62;
    const grp = named(new THREE.Group(), name);
    const a1 = cen + dir * A;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 20; i++) {
      const a = cen + dir * (-A + (2 * A * i) / 20);
      pts.push(v3(R * Math.cos(a), 0, R * Math.sin(a)));
    }
    const m = glow(0x7a4fd0, 0.35);
    grp.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.26, 10), m));
    const e = pts[20]!;
    const head = mesh(new THREE.ConeGeometry(0.7, 1.4, 20).translate(0, 0.5, 0), m);
    head.position.copy(e);
    head.quaternion.setFromUnitVectors(v3(0, 1, 0), v3(-Math.sin(a1) * dir, 0, Math.cos(a1) * dir));
    grp.add(head);
    grp.position.y = y;
    setMM(grp, { kind: 'arrow' });
    spinG.add(grp);
    return grp;
  };
  // 홈 단계: 아래 밑동 오른쪽. 통 속 단계: 위아래 밑동의 앞쪽(마주 본 날개라 앞에서 보면 서로 반대로 보인다)
  const turnUp = [arcArrow('turnUp', 1, 0.45, 5.8, -2.3)];
  const turnDown = [arcArrow('turnDown', -1, 0.5, 5.8, -2.3)];
  const twistUp = [arcArrow('twistUpT', -1, PI / 2, 4.9, 15), arcArrow('twistUpB', 1, PI / 2, 4.9, -15)];
  const twistDown = [arcArrow('twistDownT', 1, PI / 2, 4.9, 15), arcArrow('twistDownB', -1, PI / 2, 4.9, -15)];

  // ───────────── 맞바람 줄기(겉모습) ─────────────
  const NW = 16;
  const wind = named(new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.6, 17, 4, 10).rotateZ(PI / 2), glow(0x3f9fe0, 0.3), NW), 'windLines');
  wind.userData.noAO = true;
  wind.frustumCulled = false;
  wind.castShadow = false;
  setMM(wind, { kind: 'flow' });
  rig.add(wind);
  const windAt = Array.from({ length: NW }, (_, i) => {
    const a = i * 2.39996 + 0.4;
    const r = 52 + 36 * ((i * 0.618) % 1);
    return { y: r * Math.sin(a), z: r * Math.cos(a), off: ((i * 0.381966) % 1) * K.WR };
  });

  // ───────────── 이름표 ─────────────
  const tBlade = addTip('t_blade', pitchGs[0]!, 1.0, 52, 1);
  const tSpin = addTip('t_spin', spinG, 25.5, 0, 4.6);
  const tCowl = addTip('t_cowl', cowlG, -48, -16, 44.5);
  const tRoot = addTip('t_root', holders[0]!, 0, 9, 3.65);
  const tRootTop = addTip('t_rootTop', pitchGs[0]!, 0.2, 15.6, 3.6);
  const tHub = addTip('t_hub', hubG, -6.7, -5, 0.02);
  const tPiston = addTip('t_piston', rodG, 17.9, -3, 0.02);
  const tSpring = addTip('t_spring', spinG, 11.6, -3.7, 0.4);
  const tOil = addTip('t_oil', spinG, -16.5, 0.6, 0.1);
  const tRod = addTip('t_rod', rodG, 9.2, 1, 0.02);
  const tRod2 = addTip('t_rod2', rodG, -4.6, 1.5, 0.02);
  const tPin = addTip('t_pin', pitchGs[1]!, 0.1, 2.1, -K.E - 0.76);
  const tPin2 = addTip('t_pin2', pitchGs[1]!, 0, -1.36, -K.E);
  const tWall = addTip('t_wall', rodG, 1.5, 1.01, K.E + 0.6);
  const tAxis = addTip('t_axis', spinG, 0, 7.6, 0.1);
  const tRoot2 = addTip('t_root2', pitchGs[1]!, 4.79, 4, -0.6);
  tRoot.visible = true;

  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    at: readonly [number, number, number];
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '날개', target: tBlade, k: 0.8, at: [0.1, 0, 0] },
    { st: 0, text: '코 덮개', target: tSpin, k: 0.8, at: [1.05, 1.42, 0.1] },
    { st: 0, text: '엔진 덮개', target: tCowl, k: 0.8, at: [-1.05, 0.95, 0.6] },
    { st: 1, text: '날개 밑동', target: tRootTop, k: 0.6, at: [0.72, 3.0, 0.5] },
    { st: 1, text: '허브', target: tHub, k: 0.6, at: [-0.95, 1.05, 0.4] },
    { st: 1, text: '피스톤', target: tPiston, k: 0.6, at: [1.6, 1.02, 0.4] },
    { st: 1, text: '용수철', target: tSpring, k: 0.6, at: [0.95, 0.85, 0.5] },
    { st: 1, text: '밀대', target: tRod, k: 0.6, at: [0.98, 2.42, 0.4] },
    { st: 1, text: '핀', target: tPin, k: 0.6, at: [0.42, 1.05, 0.8] },
    { st: 1, text: '기름', target: tOil, k: 0.6, at: [-1.15, 2.3, 0.4] },
    { st: 2, text: '홈 벽', target: tWall, k: 0.42, at: [-0.12, 1.62, 0.76] },
    { st: 2, text: '핀', target: tPin2, k: 0.42, at: [-0.25, 1.98, 0.72] },
    { st: 2, text: '밀대', target: tRod2, k: 0.42, at: [-0.62, 2.1, 0.2] },
    { st: 2, text: '도는 축', target: tAxis, k: 0.42, at: [0.34, 2.36, 0] },
    { st: 2, text: '날개 밑동', target: tRoot2, k: 0.42, at: [0.78, 1.4, 0.45] }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps = TAGS.map((d) => {
    const w = named(new THREE.Group(), `label_${d.st}_${d.text}`);
    w.add(leaderTo(tag(d.text, v3(0, 0, 0)), d.target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(d.at[0], d.at[1], d.at[2]);
    tagRoot.add(w);
    return w;
  });

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let target = 0; // 조작 목표 u
  let mu = 0; // 조작 중 지금 u
  let curU = 0;
  let windShift = 0; // 조작하는 동안 쌓인 바람 자리 차이
  let blend: { u: number; t0: number } | null = null;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  const m4 = new THREE.Matrix4();
  const q0 = new THREE.Quaternion();
  const vp = new THREE.Vector3();
  const vs = new THREE.Vector3();

  const apply = (): void => {
    let u = K.autoU(tm);
    let rate = K.autoRate(tm);
    if (manual) {
      u = mu;
      rate = K.clamp((target - mu) * 5, -1, 1);
    } else if (blend !== null) {
      const k = K.smooth((tm - blend.t0) / 0.8);
      if (k >= 1 || tm < blend.t0) blend = null;
      else u += (blend.u - u) * (1 - k);
    }
    curU = u;
    const s = K.rodX(u);
    const phi = K.phiOf(u);
    const ang = stage === 0 ? (K.TAU * K.SPINS * tm) / K.T : 0;
    spinG.rotation.x = ang;
    rodG.position.x = s;
    for (const p of pitchGs) p.rotation.y = phi;

    if (stage === 0) {
      const d = K.windDist(tm) + windShift;
      for (let i = 0; i < NW; i++) {
        const w = windAt[i]!;
        const f = K.mod(w.off + d, K.WR) / K.WR;
        const k = K.smooth(Math.min(f, 1 - f) * 9);
        m4.compose(vp.set(88 - f * K.WR, w.y, w.z), q0, vs.set(Math.max(0.001, k), Math.max(0.001, k), Math.max(0.001, k)));
        wind.setMatrixAt(i, m4);
      }
      wind.instanceMatrix.needsUpdate = true;
      // 날개 이름표는 위 날개를 따라 돈다
      const c = Math.cos(ang);
      const n = Math.sin(ang);
      const Y = 54;
      const Z = 24;
      wraps[0]!.position.set(0.12, CY + (Y * c - Z * n) * S0, (Y * n + Z * c) * S0);
    } else {
      spring.set(PB + s - 8.6);
      oilShaft.scale.x = RR + s + 19;
      oilRod.position.x = RR + s;
      oilRod.scale.x = RF - RR;
      oilRoom.position.x = PF + s;
      oilRoom.scale.x = 22.88 - PF - s;
      const x1 = RF + s + 0.7;
      const L1 = x1 + 18.6; // 여기까지 곧게, 그다음 위아래로 갈라진다
      for (let i = 0; i < NDOT; i++) {
        const p = K.mod((i * DOT_L) / NDOT + 58 * u, DOT_L);
        const k = Math.max(0.001, K.smooth(p / 1.2) * K.smooth((DOT_L - p) / 1.2));
        const side = i % 2 === 0 ? 1 : -1;
        const over = Math.max(0, p - L1);
        vp.set(over > 0 ? x1 : -18.6 + p, side * Math.min(over, 4.9), 0.12);
        m4.compose(vp, q0, vs.set(k, k, k));
        dots.setMatrixAt(i, m4);
      }
      dots.instanceMatrix.needsUpdate = true;
      oilArrow.grp.position.x = PF + s + 0.05;
      oilArrow.set(3.1 * K.oilF(u, rate));
      springArrow.grp.position.x = PB + s;
      springArrow.set(5.2 * K.springF(u));
      if (stage !== 1) {
        oilArrow.grp.visible = false;
        springArrow.grp.visible = false;
      }
      const mv = Math.abs(rate) > 0.08;
      rodArrow.grp.visible = stage === 2 && mv;
      rodArrow.grp.rotation.y = rate > 0 ? PI : 0;
      rodArrow.grp.position.set(rate > 0 ? 3 : 6.4, 2.1, 0.4);
      for (const o of turnUp) o.visible = stage === 2 && rate > 0.08;
      for (const o of turnDown) o.visible = stage === 2 && rate < -0.08;
      for (const o of twistUp) o.visible = stage === 1 && rate > 0.08;
      for (const o of twistDown) o.visible = stage === 1 && rate < -0.08;
    }
  };
  rodArrow.set(3.4);

  const setStage = (i: number): void => {
    stage = K.clamp(Math.round(i), 0, 2);
    const out = stage === 0;
    rig.scale.setScalar(out ? S0 : S1);
    cowlG.visible = out;
    spinnerFull.visible = out;
    wind.visible = out;
    for (const o of fulls) o.visible = out;
    for (const o of stubs) o.visible = !out;
    spinnerHalf.visible = stage === 1;
    hubTopG.visible = stage === 1;
    topCut.visible = stage === 2;
    holders[0]!.visible = stage !== 2;
    hubG.visible = !out;
    rodG.visible = !out;
    spring.group.visible = !out;
    oilG.visible = !out;
    axisG.visible = stage === 2;
    if (out) for (const o of [oilArrow.grp, springArrow.grp, rodArrow.grp, ...turnUp, ...turnDown, ...twistUp, ...twistDown]) o.visible = false;
    for (let k = 0; k < TAGS.length; k++) wraps[k]!.visible = TAGS[k]!.st === stage;
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const PRINCIPLE = [
    '밀대가 앞뒤로 움직이며 두 날개의 각을 함께 바꿔요.',
    '기름이 피스톤을 뒤로 밀면 밀대가 핀을 끌고 가서 두 날개가 함께 비틀려요. 기름이 빠지면 용수철이 되밀어요.',
    '핀이 날개가 도는 축에서 비켜나 있어요. 그래서 홈 벽이 핀을 곧게 밀어도 날개 밑동은 돌아요.'
  ];
  const PHASE: Record<K.Phase, string> = {
    fine: '잘게 둠(이륙할 때)',
    up: '굵게 하는 중',
    coarse: '굵게 둠(빠르게 날 때)',
    down: '잘게로'
  };
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [
      { label: '피치 각', value: `${K.betaOf(curU).toFixed(0)}°` },
      { label: '밀대 이동', value: `${(K.TRAVEL * curU).toFixed(1)}cm` },
      { label: '단계', value: manual ? '피치 조절 중' : PHASE[K.autoPhase(tm)] },
      { label: '원리', value: PRINCIPLE[stage]! }
    ];
    if (stage === 0) {
      out.push({ label: '메모', value: '비행기는 앞부분만 잘라 그렸어요.' });
      out.push({ label: '메모', value: '지름 190cm 프로펠러로 잡은 모형 값이고, 도는 모습과 바람은 아주 느리게 그렸어요.' });
      out.push({ label: '메모', value: '하늘색 줄은 맞바람이에요. 비행기가 빨라지면 맞바람도 빨라져서 날개를 굵게 비틀어요.' });
    } else if (stage === 1) {
      out.push({ label: '메모', value: '앞쪽 반을 잘라 속을 보였어요. 살구색이 잘린 면이고, 날개는 밑동만 남기고 도는 모습은 멈췄어요.' });
      out.push({ label: '메모', value: '갈색 화살표는 기름이 미는 힘, 초록 화살표는 용수철이 미는 힘이에요. 보라색 화살표는 날개가 비틀리는 쪽인데, 두 날개가 마주 보고 있어서 앞에서 보면 서로 반대로 보여요.' });
      out.push({ label: '메모', value: '제품마다 미는 방법이 달라요. 여기서는 기름과 용수철을 쓰는 것을 골랐고, 기름을 보내는 조절 장치는 그리지 않았어요.' });
    } else {
      out.push({ label: '메모', value: '위 날개는 떼어 놓고 아래 날개의 핀을 위에서 봐요. 빈 홈은 위 날개의 핀 자리예요.' });
      out.push({ label: '메모', value: '보라색 화살표는 밀대와 날개 밑동이 움직이는 쪽이에요.' });
    }
    return out;
  };

  const views = [
    { pos: [3.55, 2.25, 2.8] as [number, number, number], target: [-0.05, 1.74, 0] as [number, number, number] },
    { pos: [1.0, 2.35, 4.4] as [number, number, number], target: [0.17, 1.72, 0] as [number, number, number] },
    { pos: [0.75, 3.35, 1.75] as [number, number, number], target: [0.08, 1.72, 0.08] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '도는 동안 두 날개가 함께 비틀려요. 이륙할 때는 잘게, 빠르게 날 때는 굵게 해요.', view: views[0]! },
      { id: 'root', label: '통 속', hint: '기름이 피스톤을 뒤로 밀면 밀대가 두 날개의 핀을 함께 밀어요. 기름이 빠지면 용수철이 되밀어요.', view: views[1]! },
      { id: 'cam', label: '홈', hint: '홈 벽이 핀을 밀면 날개 밑동이 도는 축 둘레로 돌아요.', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'pitch', label: '피치', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '잘게', values: { pitch: 0 } },
      { label: '중간', values: { pitch: 50 } },
      { label: '굵게', values: { pitch: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'pitch') return;
      if (!manual) mu = curU;
      manual = true;
      blend = null;
      target = K.clamp(v, 0, 100) / 100;
      if (stopped()) mu = target;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      blend = stopped() ? null : { u: mu, t0: tm };
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const d = dt * speed;
      if (manual) {
        mu += (target - mu) * (1 - Math.exp(-d / 0.22));
        if (Math.abs(target - mu) < 0.002) mu = target;
        // 조작 중에는 자동 바람 대신 지금 각에 맞는 빠르기로 흐르게 한다
        windShift += (K.WV0 + K.WDV * mu) * d - (K.windDist(tm + d) - K.windDist(tm));
      }
      tm += d;
      apply();
    },
    view: views[0]!,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}

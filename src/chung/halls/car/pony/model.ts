// 포니(1975, 4도어 패스트백) 실물 크기 모델 — 단면 곡선을 z 방향으로 이어 붙인 차체(로프트), 각진 쐐기형.
// 원점 = 바닥 가운데, +z = 앞, +x = 차의 왼쪽(운전석), 1 = 1 m. 엠블럼·회사 글자는 넣지 않는다.
// 치수는 값 표 C09(길이 3,970 · 폭 1,558 · 높이 1,360 · 축거 2,340 mm). 바퀴 크기·윤거·앞뒤 내민 길이는 비례를 맞춘 어림값.
// 조립 라인(line/)이 buildPony() 의 parts 를 하나씩 떼었다 붙인다 — 부품마다 조립된 자리가 userData.home(위치)에 있다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { carPaint, microNoise } from '../../../../musk/kit/mats';
import { mergeStatic } from '../../../../musk/kit/merge';

/** 치수(m) */
export const PONY = {
  L: 3.97,
  W: 1.558,
  H: 1.36,
  wheelbase: 2.34,
  /** 바퀴 반지름(13인치 휠 어림) */
  R: 0.289,
  /** 타이어 폭 */
  tw: 0.155,
  /** 바퀴 가운데 x(좌우) */
  wx: 0.645,
  /** 앞·뒤 차축 z */
  zf: 1.245,
  zr: 1.245 - 2.34
} as const;

export interface PonyParts {
  /** 차체 껍데기(옆판·지붕·기둥·앞뒤 판·범퍼·등·바닥) */
  shell: THREE.Group;
  /** 문 4짝 [앞왼, 앞오른, 뒤왼, 뒤오른] — 원점 = 경첩(문 앞 끝), rotation.y 로 연다 */
  doors: THREE.Group[];
  /** 보닛(원점 = 뒤 경첩, rotation.x 음수로 연다) */
  hood: THREE.Group;
  /** 트렁크 뚜껑(원점 = 앞 경첩, rotation.x 양수로 연다) */
  trunk: THREE.Group;
  /** 유리(앞·옆·뒤) */
  glass: THREE.Group;
  /** 바퀴 4개 [앞왼, 앞오른, 뒤왼, 뒤오른] — 원점 = 바퀴 가운데, 자식 spin 이 x축으로 구른다 */
  wheels: THREE.Group[];
  /** 엔진(라디에이터·팬 포함) */
  engine: THREE.Group;
  /** 변속기(4단 수동) */
  transmission: THREE.Group;
  /** 추진축 */
  propShaft: THREE.Group;
  /** 뒤차축(차동 기어 포함) */
  rearAxle: THREE.Group;
  /** 좌석·계기판·운전대 */
  seats: THREE.Group;
}

export interface PonyModel {
  group: THREE.Group;
  parts: PonyParts;
  /** 바퀴의 구르는 부분(x축 회전) */
  spins: THREE.Object3D[];
  /** 차체 도장 재질 */
  paint: THREE.MeshPhysicalMaterial;
  /** 겉 벗기기: 0 = 그대로, 1 = 차체·유리가 거의 투명(실내도 옅게) */
  setPeel(k: number): void;
  /** 동력이 흐르는 길(엔진 → 변속기 → 추진축 → 차동 기어 → 왼·오른 뒷바퀴) — 차 좌표 */
  powerPath(): PonyPowerPath;
}

export interface PonyPowerPath {
  main: THREE.CurvePath<THREE.Vector3>;
  left: THREE.Curve<THREE.Vector3>;
  right: THREE.Curve<THREE.Vector3>;
  /** main 위 단계 경계(0~1): 엔진 끝, 변속기 끝, 추진축 끝 */
  marks: number[];
}

export interface PonyOpts {
  /** 차체 색(기본 주황) */
  color?: number;
  /** 실내 좌석 색 */
  seat?: number;
  /** 단면 간격(m, 기본 0.05). 작게 줄인 모형은 0.1 */
  step?: number;
  /**
   * 전시용으로 재질별 한 덩어리로 합친다(그리기 호출 약 20). parts 는 비게 된다 — 조립 라인처럼 부품을 떼려면 쓰지 않는다.
   * keepWheels 면 바퀴 4개는 따로 남겨 굴릴 수 있다.
   */
  compact?: boolean;
  keepWheels?: boolean;
  /**
   * 재질 수 줄이기(그리기 호출 줄이기): 아랫면·그릴·실내 판 → 검은 덧판, 강철 휠 → 크롬, 동력 부품(밸브 덮개 빼고) → 한 가지 쇠 색.
   * compact 이면 기본으로 켠다. 조립 라인 체험 차처럼 부품 재질을 따로 다뤄야 하면 끈다.
   */
  fewMats?: boolean;
}

type P = [number, number];
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** 단조 3차 보간(넘침 없는 부드러운 곡선) */
function spline(pts: P[]): (x: number) => number {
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

function ringAt(r: P[], k: number): P {
  const n = r.length;
  const i = Math.floor(k);
  const f = k - i;
  const a = r[((i % n) + n) % n]!;
  const b = r[(((i + 1) % n) + n) % n]!;
  return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)];
}
function ringSub(r: P[], k0: number, k1: number, steps: number): P[] {
  const out: P[] = [];
  for (let s = 0; s <= steps; s++) out.push(ringAt(r, lerp(k0, k1, s / steps)));
  return out;
}

interface LoftOpts {
  closed?: boolean;
  /** 이 면(i 단면 ~ i+1, k ~ k+1)을 남길지 */
  keep?: (i: number, k: number) => boolean;
  /** 이 고리 번호에서 꼭짓점을 나눠 모서리를 날카롭게(법선을 따로) */
  sharp?: number[];
  /** 법선 방향으로 밀기(표면 위 띠·안쪽 내장) */
  offset?: number;
}

/** z 단면들을 이어 붙인 면(모서리 sharp 에서 끊어 각진 면은 각지게) */
function loft(zs: number[], ring: (z: number) => P[], o: LoftOpts = {}): THREE.BufferGeometry | null {
  const rings = zs.map(ring);
  const n = rings[0]!.length;
  const kmax = o.closed ? n : n - 1;
  // 고리를 sharp 자리에서 구간으로 나눈다
  const cuts = [...new Set((o.sharp ?? []).filter((k) => k > 0 && k < kmax))].sort((a, b) => a - b);
  const bounds = [0, ...cuts, kmax];
  const parts: THREE.BufferGeometry[] = [];
  for (let s = 0; s < bounds.length - 1; s++) {
    const ka = bounds[s]!;
    const kb = bounds[s + 1]!;
    const cols = kb - ka + 1;
    const pos: number[] = [];
    const uv: number[] = [];
    rings.forEach((r, i) => {
      for (let c = 0; c < cols; c++) {
        const [x, y] = r[(ka + c) % n]!;
        pos.push(x, y, zs[i]!);
        uv.push((ka + c) / n, i / Math.max(1, zs.length - 1));
      }
    });
    const idx: number[] = [];
    for (let i = 0; i < zs.length - 1; i++) {
      for (let k = ka; k < kb; k++) {
        if (o.keep && !o.keep(i, k)) continue;
        const c = k - ka;
        const a = i * cols + c;
        const b = (i + 1) * cols + c;
        const cc = (i + 1) * cols + c + 1;
        const d = i * cols + c + 1;
        idx.push(a, d, b, d, cc, b);
      }
    }
    if (!idx.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    if (o.offset) {
      const p = g.getAttribute('position') as THREE.BufferAttribute;
      const nm = g.getAttribute('normal') as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + nm.getX(i) * o.offset, p.getY(i) + nm.getY(i) * o.offset, p.getZ(i) + nm.getZ(i) * o.offset);
    }
    parts.push(g.toNonIndexed());
    g.dispose();
  }
  if (!parts.length) return null;
  if (parts.length === 1) return parts[0]!;
  const m = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return m;
}

/** 닫힌 고리의 평평한 끝면(가운데 부채꼴) */
function capGeo(r: P[], z: number): THREE.BufferGeometry {
  let cx = 0;
  let cy = 0;
  r.forEach(([x, y]) => {
    cx += x;
    cy += y;
  });
  cx /= r.length;
  cy /= r.length;
  const pos: number[] = [cx, cy, z];
  r.forEach(([x, y]) => pos.push(x, y, z));
  const idx: number[] = [];
  for (let k = 0; k < r.length; k++) idx.push(0, 1 + k, 1 + ((k + 1) % r.length));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0.5), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 평면 경로(x, z)를 따라 단면(바깥 a, 위 b)을 쓸어 만든 띠(범퍼) */
function sweep(path: [number, number][], y: number, prof: P[], closed = true): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(path.map(([x, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal');
  const N = 48;
  const pos: number[] = [];
  const uv: number[] = [];
  const m = prof.length;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = curve.getPointAt(t);
    const tg = curve.getTangentAt(t);
    // 바깥 방향(진행 방향의 오른쪽 수평) — 경로는 차의 바깥이 오른쪽이 되게 준다
    const nx = -tg.z;
    const nz = tg.x;
    const l = Math.hypot(nx, nz) || 1;
    prof.forEach(([a, b], j) => {
      pos.push(p.x + (nx / l) * a, p.y + b, p.z + (nz / l) * a);
      uv.push(j / m, t);
    });
  }
  const idx: number[] = [];
  const jm = closed ? m : m - 1;
  for (let i = 0; i < N; i++)
    for (let j = 0; j < jm; j++) {
      const j2 = (j + 1) % m;
      const a = i * m + j;
      const b = (i + 1) * m + j;
      const c = (i + 1) * m + j2;
      const d = i * m + j2;
      idx.push(a, b, d, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 둥근 네모 단면(가로 w, 세로 h, 모서리 r) — sweep 용, 바깥(+a) 쪽부터 시계 반대 */
function roundRectProf(w: number, h: number, r: number): P[] {
  const out: P[] = [];
  const corners: [number, number, number][] = [
    [w / 2 - r, h / 2 - r, 0],
    [-w / 2 + r, h / 2 - r, Math.PI / 2],
    [-w / 2 + r, -h / 2 + r, Math.PI],
    [w / 2 - r, -h / 2 + r, (Math.PI * 3) / 2]
  ];
  for (const [cx, cy, a0] of corners) for (let s = 0; s <= 3; s++) {
    const a = a0 + (s / 3) * (Math.PI / 2);
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return out;
}

function mesh(geo: THREE.BufferGeometry | null, mat: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Mesh | null {
  if (!geo) return null;
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}

// ───────── 재질 ─────────

function makeMats(color: number, seat: number) {
  const paint = carPaint(color, { metal: 0.25, rough: 0.34 });
  paint.side = THREE.DoubleSide;
  paint.envMapIntensity = 1.5;
  return {
    paint,
    glass: new THREE.MeshPhysicalMaterial({ color: 0xa9c4d2, metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.8, depthWrite: false, side: THREE.DoubleSide }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xe4e8ec, metalness: 1, roughness: 0.14, envMapIntensity: 1.6, side: THREE.DoubleSide }),
    trim: new THREE.MeshStandardMaterial({ color: 0x121315, metalness: 0.2, roughness: 0.5, side: THREE.DoubleSide }),
    under: new THREE.MeshStandardMaterial({ color: 0x1b1c1f, metalness: 0.1, roughness: 0.9, side: THREE.DoubleSide }),
    grille: new THREE.MeshStandardMaterial({ color: 0x0c0d0e, metalness: 0.4, roughness: 0.5 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x17181a, metalness: 0, roughness: 0.88 }),
    rim: new THREE.MeshStandardMaterial({ color: 0xb9bec4, metalness: 0.85, roughness: 0.3, roughnessMap: microNoise() }),
    head: new THREE.MeshStandardMaterial({ color: 0xf2f0e8, emissive: 0xfff3d6, emissiveIntensity: 1.6, metalness: 0.2, roughness: 0.15 }),
    tail: new THREE.MeshStandardMaterial({ color: 0x5a0408, emissive: 0xe0121e, emissiveIntensity: 1.3, roughness: 0.3 }),
    amber: new THREE.MeshStandardMaterial({ color: 0x5a3304, emissive: 0xff9a1a, emissiveIntensity: 1.1, roughness: 0.3 }),
    seat: new THREE.MeshStandardMaterial({ color: seat, metalness: 0, roughness: 0.6 }),
    dash: new THREE.MeshStandardMaterial({ color: 0x1d1c1b, metalness: 0.05, roughness: 0.7, side: THREE.DoubleSide }),
    block: new THREE.MeshStandardMaterial({ color: 0x4d535a, metalness: 0.7, roughness: 0.45, roughnessMap: microNoise() }),
    alu: new THREE.MeshStandardMaterial({ color: 0xa3a9b0, metalness: 0.8, roughness: 0.35, roughnessMap: microNoise() }),
    cover: new THREE.MeshStandardMaterial({ color: 0x7c2a22, metalness: 0.3, roughness: 0.4 }),
    rad: new THREE.MeshStandardMaterial({ color: 0x2b2e31, metalness: 0.6, roughness: 0.6 }),
    gearbox: new THREE.MeshStandardMaterial({ color: 0x8d9298, metalness: 0.75, roughness: 0.4, roughnessMap: microNoise() }),
    shaft: new THREE.MeshStandardMaterial({ color: 0x33373c, metalness: 0.8, roughness: 0.35 }),
    diff: new THREE.MeshStandardMaterial({ color: 0x3b3f45, metalness: 0.7, roughness: 0.45 })
  };
}

// ───────── 차체 모양 ─────────

const L = PONY.L;
const HW = PONY.W / 2;
const R = PONY.R;
const Ra = R + 0.05;
const ZN = L / 2;
const ZT = -L / 2;
/** 앞 유리 아래 끝(카울)·뒤 유리 아래 끝 */
const G1 = 0.62;
const G0 = -1.62;
/** 앞 유리 위 끝, 뒤 유리 위 끝(지붕 뒤 끝) — 지붕 뒤 끝에서 꼬리 가까이까지 비스듬히 떨어지는 패스트백 */
const WS_TOP = 0.2;
const BL_TOP = -0.56;
/** 문 경계 z */
const DOOR_F = 0.6;
const DOOR_M = -0.3;
const DOOR_R = -1.02;
/** 보닛·트렁크 범위 */
const HOOD = [0.66, 1.93] as const;
/** 패스트백의 짧게 잘린 꼬리: 뒤 유리 바로 아래의 짧은 트렁크 뚜껑 */
const TRUNK = [-1.95, -1.67] as const;
/** 앞뒤 끝 모서리 둥글기(평면) */
const CORNER = 0.09;
const ROOF_HW = 0.63;
const CROWN = 0.016;

// 옆에서 본 윤곽(z → y)
// 곧은 허리선이 앞으로 조금씩 낮아지는 쐐기(낮고 평평한 보닛), 꼬리는 뒤 유리 기울기를 이어 짧게 내려간다
const topF = spline([
  [ZT, 0.885],
  [-1.9, 0.905],
  [-1.75, 0.922],
  [G0, 0.934],
  [-1.2, 0.932],
  [-0.4, 0.918],
  [G1, 0.888],
  [1.2, 0.85],
  [1.75, 0.822],
  [1.93, 0.808],
  [ZN, 0.785]
]);
const floorF = spline([
  [ZT, 0.37],
  [-1.78, 0.31],
  [-1.5, 0.245],
  [-0.8, 0.22],
  [0.9, 0.22],
  [1.6, 0.27],
  [ZN, 0.35]
]);
// 지붕: 앞 유리 → 평평한 지붕 → 뒤 끝에서 꼬리 가까이까지 한 기울기(약 22°)로 떨어지는 뒤 유리
const roofF = spline([
  [G0, 0.934],
  [-1.42, 1.02],
  [-1.15, 1.13],
  [-0.85, 1.245],
  [BL_TOP, 1.318],
  [-0.4, 1.346],
  [-0.1, 1.36],
  [0.08, 1.354],
  [WS_TOP, 1.33],
  [0.42, 1.12],
  [G1, 0.888]
]);

/** 평면 반폭 비율(앞뒤 끝 모서리 둥글기) */
function hwAt(z: number): number {
  const zc1 = ZN - CORNER;
  const zc0 = ZT + CORNER;
  if (z > zc1) {
    const d = Math.min(CORNER, z - zc1);
    return HW - CORNER + Math.sqrt(Math.max(0, CORNER * CORNER - d * d));
  }
  if (z < zc0) {
    const d = Math.min(CORNER, zc0 - z);
    return HW - CORNER + Math.sqrt(Math.max(0, CORNER * CORNER - d * d));
  }
  return HW;
}

interface Frame {
  hw: number;
  yt: number;
  yf: number;
  yb: number;
  crease: number;
}
function frame(z: number): Frame {
  const hw = hwAt(z);
  const yt = topF(z);
  const yf = floorF(z);
  let yb = yf;
  for (const za of [PONY.zf, PONY.zr]) {
    const d = z - za;
    if (Math.abs(d) <= Ra) yb = Math.max(yb, R + Math.sqrt(Math.max(0, Ra * Ra - d * d)));
  }
  const crease = Math.min(0.72, yt - 0.06);
  yb = Math.min(yb, crease - 0.05);
  return { hw, yt, yf, yb, crease };
}

/** 아래 몸통 고리(오른쪽 반 12점 → 닫힌 22점). 오른쪽 반 = +x = 차의 왼쪽 */
const LOW_N = 22;
function lower(z: number): P[] {
  const f = frame(z);
  const xn = f.hw - (PONY.tw + 0.12);
  const right: P[] = [
    [0, f.yf],
    [xn, f.yf],
    [xn, f.yb],
    [f.hw * 0.985, f.yb],
    [f.hw, f.yb + 0.03],
    [f.hw, (f.yb + 0.03 + f.crease) / 2],
    [f.hw, f.crease],
    [f.hw - 0.012, f.yt - 0.028],
    [f.hw - 0.032, f.yt],
    [f.hw * 0.62, f.yt + CROWN * 0.62],
    [f.hw * 0.31, f.yt + CROWN * 0.9],
    [0, f.yt + CROWN]
  ];
  return [...right, ...right.slice(1, -1).reverse().map(([x, y]) => [-x, y] as P)];
}

/** 유리 집(창·지붕) 고리 — 열린 고리 21점(오른쪽 아래 → 지붕 → 왼쪽 아래) */
const GH_N = 21;
function greenhouse(z: number): P[] {
  const f = frame(z);
  const yb = f.yt - 0.004;
  const yr = Math.max(roofF(z), f.yt + 0.002);
  const H = yr - yb;
  const xb = f.hw - 0.032;
  const xr = lerp(xb, ROOF_HW, clamp(H / 0.34, 0, 1));
  const cr = Math.min(0.07, H * 0.35);
  const right: P[] = [];
  for (let i = 0; i <= 4; i++) right.push([lerp(xb, xr + cr * 0.3, i / 4), lerp(yb, yr - cr, i / 4)]);
  for (const a of [30, 60, 90]) {
    const r = (a * Math.PI) / 180;
    right.push([xr - cr + cr * Math.cos(r) + cr * 0.3 * (1 - a / 90), yr - cr + cr * Math.sin(r)]);
  }
  for (const u of [0.66, 0.33, 0]) right.push([(xr - cr) * u, yr + 0.012 * (1 - u * u) * clamp(H / 0.2, 0, 1)]);
  return [...right, ...right.slice(0, -1).reverse().map(([x, y]) => [-x, y] as P)];
}

/** z 표본: 균일 간격 + 꼭 넣을 자리 */
function samples(z0: number, z1: number, step: number, must: number[]): number[] {
  const out: number[] = [];
  const cnt = Math.ceil((z1 - z0) / step);
  for (let i = 0; i <= cnt; i++) out.push(lerp(z0, z1, i / cnt));
  for (const m of must) if (m > z0 && m < z1) out.push(m);
  out.sort((a, b) => a - b);
  const res: number[] = [];
  for (const z of out) if (!res.length || z - res[res.length - 1]! > 1e-4) res.push(z);
  return res;
}

// ───────── 바퀴 ─────────

function tireGeo(): THREE.BufferGeometry {
  const h = PONY.tw / 2;
  const rimR = 0.165;
  const pts: P[] = [
    [rimR + 0.012, -h + 0.012],
    [rimR + 0.03, -h],
    [R - 0.07, -h - 0.004],
    [R - 0.028, -h + 0.014],
    [R - 0.006, -h + 0.045],
    [R, -h * 0.45],
    [R, h * 0.45],
    [R - 0.006, h - 0.045],
    [R - 0.028, h - 0.014],
    [R - 0.07, h + 0.004],
    [rimR + 0.03, h],
    [rimR + 0.012, h - 0.012]
  ];
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 40);
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** 강철 휠 + 작은 크롬 휠캡(바깥 = +x) */
function rimGeo(): { steel: THREE.BufferGeometry; cap: THREE.BufferGeometry } {
  const a = PONY.tw / 2 - 0.02;
  const rimR = 0.165;
  const steel = new THREE.LatheGeometry(
    (
      [
        [rimR + 0.012, a - 0.06],
        [rimR + 0.01, a + 0.004],
        [rimR * 0.94, a + 0.008],
        [rimR * 0.86, a - 0.012],
        [rimR * 0.6, a - 0.03],
        [rimR * 0.5, a - 0.02],
        [0.001, a - 0.02]
      ] as P[]
    ).map(([r, y]) => new THREE.Vector2(r, y)),
    36
  );
  steel.rotateZ(-Math.PI / 2);
  const cap = new THREE.LatheGeometry(
    (
      [
        [0.095, a - 0.018],
        [0.092, a - 0.004],
        [0.075, a + 0.012],
        [0.045, a + 0.02],
        [0.001, a + 0.023]
      ] as P[]
    ).map(([r, y]) => new THREE.Vector2(r, y)),
    28
  );
  cap.rotateZ(-Math.PI / 2);
  return { steel, cap };
}

// ───────── 실내 ─────────

function seatGeo(width: number, back = 0.62): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.28, 0);
  s.lineTo(0.2, 0);
  s.quadraticCurveTo(0.26, 0.02, 0.25, 0.1);
  s.lineTo(-0.1, 0.13);
  s.quadraticCurveTo(-0.16, 0.15, -0.17, 0.28);
  s.lineTo(-0.2, back);
  s.quadraticCurveTo(-0.25, back + 0.05, -0.3, back - 0.02);
  s.lineTo(-0.32, 0.12);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: width - 0.06, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -(width - 0.06) / 2);
  g.rotateY(-Math.PI / 2);
  return g;
}

// ───────── 만들기 ─────────

export function buildPony(opts: PonyOpts = {}): PonyModel {
  const M = makeMats(opts.color ?? 0xd8641e, opts.seat ?? 0x3d2b22);
  if (opts.fewMats ?? !!opts.compact) {
    M.under = M.trim;
    M.grille = M.trim;
    M.dash = M.trim;
    M.rim = M.chrome;
    M.alu = M.block;
    M.rad = M.block;
    M.gearbox = M.block;
    M.shaft = M.block;
    M.diff = M.block;
  }
  const step = opts.step ?? 0.05;
  const group = new THREE.Group();
  group.name = 'pony';
  const mk = (name: string): THREE.Group => {
    const g = new THREE.Group();
    g.name = `pony:${name}`;
    group.add(g);
    return g;
  };
  const shell = mk('shell');
  const glassG = mk('glass');
  const seats = mk('seats');
  const engine = mk('engine');
  const transmission = mk('transmission');
  const propShaft = mk('propShaft');
  const rearAxle = mk('rearAxle');

  // ── 아래 몸통 ──
  const must = [PONY.zf - Ra, PONY.zf + Ra, PONY.zr - Ra, PONY.zr + Ra, G0, G1, DOOR_F, DOOR_M, DOOR_R, HOOD[0], HOOD[1], TRUNK[0], TRUNK[1]];
  for (let i = 1; i < 8; i++) {
    const th = (i / 8) * (Math.PI / 2);
    must.push(ZN - CORNER + CORNER * Math.sin(th), ZT + CORNER - CORNER * Math.sin(th));
  }
  const zs = samples(ZT, ZN, step, must);
  const zm = (i: number): number => (zs[i]! + zs[i + 1]!) / 2;
  const sideOf = (k: number): 'L' | 'R' | null => (k >= 4 && k <= 7 ? 'L' : k >= LOW_N - 8 && k <= LOW_N - 5 ? 'R' : null);
  const isTop = (k: number): boolean => k >= 8 && k <= LOW_N - 9;
  const isUnder = (k: number): boolean => k <= 2 || k >= LOW_N - 3;
  type LowCls = 'paint' | 'under' | 'none' | 'hood' | 'trunk' | 'd0' | 'd1' | 'd2' | 'd3';
  const lowCls = (i: number, k: number): LowCls => {
    const z = zm(i);
    if (isUnder(k)) return 'under';
    const s = sideOf(k);
    if (s) {
      if (z > DOOR_M && z < DOOR_F) return s === 'L' ? 'd0' : 'd1';
      if (z > DOOR_R && z < DOOR_M) return s === 'L' ? 'd2' : 'd3';
      return 'paint';
    }
    if (isTop(k)) {
      if (z > G0 && z < G1) return 'none';
      if (z > HOOD[0] && z < HOOD[1]) return 'hood';
      if (z > TRUNK[0] && z < TRUNK[1]) return 'trunk';
    }
    return 'paint';
  };
  const SHARP_LOW = [1, 2, 3, 6, LOW_N - 6, LOW_N - 3, LOW_N - 2, LOW_N - 1];
  const lowLoft = (c: LowCls, offset?: number): THREE.BufferGeometry | null => loft(zs, lower, { closed: true, keep: (i, k) => lowCls(i, k) === c, sharp: SHARP_LOW, offset });
  mesh(lowLoft('paint'), M.paint, shell);
  mesh(lowLoft('under'), M.under, shell);
  // 앞·뒤 끝면(평평한 판)
  mesh(capGeo(lower(ZN), ZN), M.paint, shell);
  mesh(capGeo(lower(ZT), ZT), M.paint, shell);

  // ── 문 4짝(경첩 = 문 앞 끝) ──
  const doors: THREE.Group[] = [];
  const doorDefs: { c: LowCls; z0: number; z1: number; side: 1 | -1 }[] = [
    { c: 'd0', z0: DOOR_M, z1: DOOR_F, side: 1 },
    { c: 'd1', z0: DOOR_M, z1: DOOR_F, side: -1 },
    { c: 'd2', z0: DOOR_R, z1: DOOR_M, side: 1 },
    { c: 'd3', z0: DOOR_R, z1: DOOR_M, side: -1 }
  ];
  for (const d of doorDefs) {
    const pivot = mk(`door${doors.length}`);
    const hx = d.side * (HW - 0.01);
    pivot.position.set(hx, 0, d.z1);
    const content = new THREE.Group();
    content.position.set(-hx, 0, -d.z1);
    pivot.add(content);
    mesh(lowLoft(d.c), M.paint, content);
    // 안쪽 내장판(검은 비닐)
    mesh(lowLoft(d.c, -0.03), M.dash, content);
    // 문틈(앞·뒤 끝 세로선)
    const kk = d.side > 0 ? [3.98, 8] : [LOW_N - 8, LOW_N - 3.98];
    for (const ze of [d.z0, d.z1]) {
      mesh(loft(samples(ze - 0.004, ze + 0.004, 0.004, []), (z) => ringSub(lower(z), kk[0]!, kk[1]!, 8), { offset: 0.004 }), M.trim, content);
    }
    // 손잡이
    const hy = frame(d.z0 + 0.12).crease + 0.09;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.16), M.chrome);
    handle.position.set(d.side * (HW + 0.004), hy, d.z0 + 0.13);
    content.add(handle);
    mergeStatic(content);
    pivot.userData.home = pivot.position.clone();
    doors.push(pivot);
  }

  // ── 보닛(뒤 경첩)·트렁크(앞 경첩) ──
  const hood = mk('hood');
  hood.position.set(0, topF(HOOD[0]) + CROWN, HOOD[0]);
  {
    const c = new THREE.Group();
    c.position.set(0, -hood.position.y, -HOOD[0]);
    hood.add(c);
    mesh(lowLoft('hood'), M.paint, c);
    for (const ze of HOOD) mesh(loft(samples(ze - 0.004, ze + 0.004, 0.004, []), (z) => ringSub(lower(z), 7.9, LOW_N - 7.9, 12), { offset: 0.004 }), M.trim, c);
    for (const k of [8, LOW_N - 8]) mesh(loft(samples(HOOD[0], HOOD[1], 0.05, []), (z) => ringSub(lower(z), k - 0.06, k + 0.06, 1), { offset: 0.004 }), M.trim, c);
    mergeStatic(c);
  }
  hood.userData.home = hood.position.clone();
  const trunk = mk('trunk');
  trunk.position.set(0, topF(TRUNK[1]) + CROWN, TRUNK[1]);
  {
    const c = new THREE.Group();
    c.position.set(0, -trunk.position.y, -TRUNK[1]);
    trunk.add(c);
    mesh(lowLoft('trunk'), M.paint, c);
    for (const ze of TRUNK) mesh(loft(samples(ze - 0.004, ze + 0.004, 0.004, []), (z) => ringSub(lower(z), 7.9, LOW_N - 7.9, 12), { offset: 0.004 }), M.trim, c);
    for (const k of [8, LOW_N - 8]) mesh(loft(samples(TRUNK[0], TRUNK[1], 0.05, []), (z) => ringSub(lower(z), k - 0.06, k + 0.06, 1), { offset: 0.004 }), M.trim, c);
    mergeStatic(c);
  }
  trunk.userData.home = trunk.position.clone();

  // ── 유리 집: 유리 / 기둥·지붕(도장) / B 기둥(검정) ──
  const gzs = samples(G0, G1, step * 0.8, [WS_TOP, BL_TOP, -0.36, -0.26, -1.0, DOOR_M]);
  const gzm = (i: number): number => (gzs[i]! + gzs[i + 1]!) / 2;
  type GhCls = 'glass' | 'paint' | 'trim';
  const isSide = (k: number): boolean => k <= 3 || k >= GH_N - 5;
  const isTopG = (k: number): boolean => k >= 5 && k <= GH_N - 7;
  const ghCls = (i: number, k: number): GhCls => {
    const z = gzm(i);
    if (z > WS_TOP) return isTopG(k) ? 'glass' : 'paint'; // 앞 유리 + A 기둥
    if (z > BL_TOP) {
      if (isSide(k)) return z > -0.36 && z < -0.26 ? 'trim' : 'glass'; // 옆 창 + B 기둥
      return 'paint'; // 지붕
    }
    if (isTopG(k)) return 'glass'; // 뒤 유리
    if (isSide(k) && z > -1.0) return 'glass'; // 뒷문 창
    return 'paint'; // C 기둥
  };
  const ghLoft = (c: GhCls): THREE.BufferGeometry | null => loft(gzs, greenhouse, { keep: (i, k) => ghCls(i, k) === c, sharp: [4, GH_N - 5] });
  mesh(ghLoft('paint'), M.paint, shell);
  mesh(ghLoft('trim'), M.trim, shell);
  const gl = mesh(ghLoft('glass'), M.glass, glassG);
  if (gl) {
    gl.castShadow = false;
    gl.renderOrder = 2;
  }
  // 창 아래 크롬 띠(벨트 몰딩)·와이퍼
  for (const [k0, k1] of [
    [0, 0.35],
    [GH_N - 1.35, GH_N - 1]
  ] as const)
    mesh(loft(samples(DOOR_R, G1 - 0.02, 0.05, []), (z) => ringSub(greenhouse(z), k0, k1, 1), { offset: 0.009 }), M.chrome, shell);
  for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.012, 0.02), M.trim);
    w.position.set(sx * 0.25 - 0.08, topF(G1 - 0.08) + 0.06, G1 - 0.08);
    w.rotation.set(-0.75, sx * 0.08, 0);
    shell.add(w);
  }

  // ── 앞모습: 검은 그릴 띠 + 둥근 전조등 + 크롬 막대 ──
  const zf = ZN + 0.004;
  {
    const band = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.2), M.grille);
    band.position.set(0, 0.645, zf);
    shell.add(band);
    for (let i = 0; i < 6; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.008, 0.01), M.chrome);
      bar.position.set(0, 0.575 + i * 0.028, zf + 0.008);
      shell.add(bar);
    }
    const frameBar = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.014, 0.014), M.chrome);
    frameBar.position.set(0, 0.75, zf + 0.006);
    shell.add(frameBar);
    for (const sx of [-1, 1]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 8, 0, Math.PI * 2, 0, 0.45), M.head);
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(sx * 0.565, 0.645, zf - 0.17);
      shell.add(lamp);
      const bez = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.011, 8, 32), M.chrome);
      bez.position.set(sx * 0.565, 0.645, zf + 0.01);
      shell.add(bez);
      // 방향 지시등(범퍼 아래)
      const amb = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.02), M.amber);
      amb.position.set(sx * 0.5, 0.5, zf + 0.012);
      shell.add(amb);
    }
  }
  // ── 뒷모습: 네모 미등 ──
  const zb = ZT - 0.004;
  for (const sx of [-1, 1]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.016), M.tail);
    t.position.set(sx * 0.53, 0.71, zb);
    shell.add(t);
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.018), M.amber);
    a.position.set(sx * 0.364, 0.71, zb); // 미등과 닿기만 하고 겹치지 않게(윗면·아랫면 높이도 다르게)
    shell.add(a);
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.01), M.chrome);
    r.position.set(sx * 0.5, 0.71, zb + 0.006);
    shell.add(r);
  }
  // ── 크롬 범퍼(평면 경로를 따라 쓸어 만듦) ──
  const bprof = roundRectProf(0.07, 0.11, 0.022);
  mesh(
    sweep(
      [
        [-HW - 0.005, ZN - 0.28],
        [-HW + 0.03, ZN - 0.02],
        [-HW + 0.16, ZN + 0.045],
        [0, ZN + 0.06],
        [HW - 0.16, ZN + 0.045],
        [HW - 0.03, ZN - 0.02],
        [HW + 0.005, ZN - 0.28]
      ] as [number, number][],
      0.39,
      bprof
    ),
    M.chrome,
    shell
  );
  mesh(
    sweep(
      [
        [-HW - 0.005, ZT + 0.28],
        [-HW + 0.03, ZT + 0.02],
        [-HW + 0.16, ZT - 0.045],
        [0, ZT - 0.06],
        [HW - 0.16, ZT - 0.045],
        [HW - 0.03, ZT + 0.02],
        [HW + 0.005, ZT + 0.28]
      ].reverse() as [number, number][],
      0.43,
      bprof
    ),
    M.chrome,
    shell
  );
  // 범퍼 받침(검은 고무 덧대)
  for (const [z, y] of [
    [ZN + 0.045, 0.39],
    [ZT - 0.045, 0.43]
  ] as const)
    for (const sx of [-1, 1]) {
      const o = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.07), M.trim);
      o.position.set(sx * 0.36, y, z + Math.sign(z) * 0.02);
      shell.add(o);
    }
  // ── 앞 펜더 위 거울(1975년형) ──
  for (const sx of [-1, 1]) {
    const z = 1.02;
    const y0 = topF(z) - 0.005;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.07, 8), M.chrome);
    stalk.position.set(sx * (HW - 0.09), y0 + 0.035, z);
    shell.add(stalk);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 10), M.chrome);
    head.scale.set(1, 0.7, 0.55);
    head.position.set(sx * (HW - 0.09), y0 + 0.095, z);
    shell.add(head);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.048, 16), M.trim);
    face.scale.set(1, 0.7, 1);
    face.position.set(sx * (HW - 0.09), y0 + 0.095, z - 0.031);
    face.rotation.y = Math.PI;
    shell.add(face);
  }

  // ── 바퀴 ──
  const tg = tireGeo();
  const rg = rimGeo();
  const wheels: THREE.Group[] = [];
  const spins: THREE.Object3D[] = [];
  for (const [z, name] of [
    [PONY.zf, 'f'],
    [PONY.zr, 'r']
  ] as const)
    for (const sx of [1, -1]) {
      const w = mk(`wheel-${name}${sx > 0 ? 'L' : 'R'}`);
      w.position.set(sx * PONY.wx, R, z);
      const spin = new THREE.Group();
      w.add(spin);
      const inner = new THREE.Group();
      if (sx < 0) inner.rotation.y = Math.PI;
      spin.add(inner);
      mesh(tg, M.tire, inner);
      mesh(rg.steel, M.rim, inner);
      mesh(rg.cap, M.chrome, inner);
      // 브레이크 드럼(안쪽)
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 20), M.shaft);
      drum.rotation.z = Math.PI / 2;
      drum.position.x = -0.03;
      inner.add(drum);
      w.userData.home = w.position.clone();
      wheels.push(w);
      spins.push(spin);
    }
  // 순서를 [앞왼, 앞오른, 뒤왼, 뒤오른]로(위 반복이 그 순서다)

  // ── 엔진(세로로 놓인 앞 엔진) ──
  {
    const e = engine;
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      e.add(m);
      return m;
    };
    add(new THREE.BoxGeometry(0.22, 0.08, 0.4), M.block, 0, 0.29, 1.27); // 기름통
    add(new THREE.BoxGeometry(0.3, 0.26, 0.46), M.block, 0, 0.46, 1.25); // 실린더 블록
    add(new THREE.BoxGeometry(0.27, 0.1, 0.44), M.alu, 0, 0.64, 1.25); // 실린더 헤드
    const cov = add(new THREE.CapsuleGeometry(0.075, 0.32, 4, 12), M.cover, 0, 0.72, 1.25); // 밸브 덮개
    cov.rotation.x = Math.PI / 2;
    cov.scale.set(1.3, 1, 0.55);
    // 흡기(왼쪽)·배기(오른쪽) 다기관
    for (let i = 0; i < 4; i++) {
      const z = 1.08 + i * 0.115;
      const ex = add(new THREE.CylinderGeometry(0.026, 0.026, 0.14, 8), M.shaft, -0.2, 0.6, z);
      ex.rotation.z = 0.9;
      const ix = add(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 8), M.alu, 0.19, 0.62, z);
      ix.rotation.z = -0.9;
    }
    const ac = add(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 20), M.rad, 0.22, 0.72, 1.18); // 공기 거르개
    ac.rotation.z = 0.0;
    // 앞쪽 풀리·팬·라디에이터
    const pul = add(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 20), M.shaft, 0, 0.42, 1.5);
    pul.rotation.x = Math.PI / 2;
    for (let i = 0; i < 4; i++) {
      const b = add(new THREE.BoxGeometry(0.05, 0.16, 0.008), M.rad, 0, 0.5, 1.56);
      b.rotation.z = (i * Math.PI) / 4;
      b.rotation.y = 0.3;
    }
    add(new THREE.BoxGeometry(0.6, 0.36, 0.05), M.rad, 0, 0.54, 1.74);
    add(new THREE.BoxGeometry(0.64, 0.04, 0.06), M.block, 0, 0.74, 1.74);
    mergeStatic(e);
  }
  // ── 변속기(클러치 하우징 + 기어 통) ──
  {
    const bell = new THREE.Mesh(
      new THREE.LatheGeometry(
        (
          [
            [0.001, 0],
            [0.17, 0],
            [0.17, 0.04],
            [0.12, 0.18],
            [0.1, 0.2],
            [0.095, 0.58],
            [0.06, 0.62],
            [0.04, 0.68],
            [0.001, 0.68]
          ] as P[]
        ).map(([r, y]) => new THREE.Vector2(r, y)),
        24
      ),
      M.gearbox
    );
    bell.rotation.x = -Math.PI / 2;
    bell.position.set(0, 0.42, 1.02);
    bell.castShadow = true;
    transmission.add(bell);
    const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6), M.shaft);
    lever.position.set(0, 0.56, 0.325);
    lever.rotation.x = -0.896;
    transmission.add(lever);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), M.trim);
    knob.position.set(0, 0.64, 0.245);
    transmission.add(knob);
    mergeStatic(transmission);
  }
  // ── 추진축(변속기 뒤 → 차동 기어) ──
  const pA = new THREE.Vector3(0, 0.41, 0.34);
  const pB = new THREE.Vector3(0, PONY.R + 0.01, PONY.zr + 0.18);
  {
    const d = new THREE.Vector3().subVectors(pB, pA);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, d.length() - 0.08, 14), M.shaft);
    tube.position.copy(pA).addScaledVector(d, 0.5);
    tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    tube.castShadow = true;
    propShaft.add(tube);
    for (const p of [pA, pB]) {
      const j = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 6, 14), M.gearbox);
      j.position.copy(p);
      j.quaternion.copy(tube.quaternion);
      j.rotateX(Math.PI / 2);
      propShaft.add(j);
    }
    mergeStatic(propShaft);
  }
  // ── 뒤차축(차동 기어 + 차축 관) ──
  {
    const diff = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), M.diff);
    diff.scale.set(1, 1, 0.85);
    diff.position.set(0, R, PONY.zr);
    rearAxle.add(diff);
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.16, 16), M.diff);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, R + 0.005, PONY.zr + 0.13);
    rearAxle.add(nose);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, PONY.wx * 2 - 0.12, 14), M.shaft);
    tube.rotation.z = Math.PI / 2;
    tube.position.set(0, R, PONY.zr);
    rearAxle.add(tube);
    for (const sx of [-1, 1]) {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 16), M.diff);
      plate.rotation.z = Math.PI / 2;
      plate.position.set(sx * (PONY.wx - 0.1), R, PONY.zr);
      rearAxle.add(plate);
      // 판 스프링(차축을 받치는 여러 겹 강판)
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 1.1), M.shaft);
      leaf.position.set(sx * (PONY.wx - 0.18), R - 0.06, PONY.zr);
      rearAxle.add(leaf);
    }
    rearAxle.traverse((o) => ((o as THREE.Mesh).castShadow = true));
    mergeStatic(rearAxle);
  }

  // ── 실내(앞 버킷 좌석 둘, 뒤 긴 좌석, 계기판, 운전대 — 운전석은 +x 왼쪽) ──
  {
    const fl = 0.28;
    const fs = seatGeo(0.5);
    for (const sx of [-1, 1]) mesh(fs, M.seat, seats, sx * 0.34, fl + 0.08, -0.05);
    mesh(seatGeo(1.0, 0.56), M.seat, seats, 0, fl + 0.06, -0.92);
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.9), M.dash);
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(0, fl - 0.02, -0.4);
    seats.add(carpet);
    const tg2 = new THREE.CylinderGeometry(0.11, 0.11, 1.6, 12, 1, false, 0, Math.PI);
    tg2.rotateX(Math.PI / 2);
    tg2.rotateZ(Math.PI / 2);
    const tunnel = new THREE.Mesh(tg2, M.dash);
    tunnel.position.set(0, fl - 0.02, -0.25);
    seats.add(tunnel);
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.2, 0.3), M.dash);
    dash.position.set(0, 0.8, G1 - 0.2);
    seats.add(dash);
    const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.06), M.trim);
    cluster.position.set(0.34, 0.9, G1 - 0.3);
    seats.add(cluster);
    for (const dx of [-0.08, 0.08]) {
      const g = new THREE.Mesh(new THREE.CircleGeometry(0.045, 18), M.rim);
      g.position.set(0.34 + dx, 0.9, G1 - 0.331);
      g.rotation.y = Math.PI;
      seats.add(g);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.016, 8, 36), M.trim);
    ring.position.set(0.34, 0.8, G1 - 0.5);
    ring.rotation.x = 0.45;
    seats.add(ring);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.035, 0.36, 10), M.trim);
    col.rotation.x = Math.PI / 2 + 0.45;
    col.position.set(0.34, 0.74, G1 - 0.37);
    seats.add(col);
    for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.018, 0.012), M.trim);
      sp.position.copy(ring.position);
      sp.rotation.x = 0.45;
      sp.rotateZ(a + Math.PI / 2);
      sp.translateX(0.085);
      seats.add(sp);
    }
    // 뒤 선반
    const shelf = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.4), M.dash);
    shelf.rotation.x = -Math.PI / 2;
    shelf.position.set(0, 0.9, -1.25);
    seats.add(shelf);
    mergeStatic(seats);
  }

  // 차체 껍데기 합치기(재질별)
  mergeStatic(shell);
  mergeStatic(glassG);

  for (const g of [shell, glassG, seats, engine, transmission, propShaft, rearAxle]) g.userData.home = g.position.clone();
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.material !== M.glass) m.castShadow = true;
  });

  // 겉 벗기기
  const skin: { m: THREE.Material; base: number; floor: number; transparent: boolean }[] = [
    { m: M.paint, base: 1, floor: 0.1, transparent: false },
    { m: M.glass, base: M.glass.opacity, floor: 0.05, transparent: true },
    { m: M.trim, base: 1, floor: 0.08, transparent: false },
    { m: M.under, base: 1, floor: 0.06, transparent: false },
    { m: M.chrome, base: 1, floor: 0.12, transparent: false },
    { m: M.grille, base: 1, floor: 0.1, transparent: false },
    { m: M.head, base: 1, floor: 0.2, transparent: false },
    { m: M.tail, base: 1, floor: 0.2, transparent: false },
    { m: M.amber, base: 1, floor: 0.2, transparent: false },
    { m: M.seat, base: 1, floor: 0.25, transparent: false },
    { m: M.dash, base: 1, floor: 0.15, transparent: false },
    // 바퀴도 옅게(안쪽 차축·차동 기어가 보이게) — 굴림 바퀴 강조는 turntable 이 따로 한다
    { m: M.tire, base: 1, floor: 0.22, transparent: false },
    { m: M.rim, base: 1, floor: 0.3, transparent: false }
  ];
  // 동력 부품(쇠 색·밸브 덮개 재질 메시): 겉이 닫혀 있으면 안 보이므로 setPeel(0) 에서 숨긴다(그리기 호출 줄이기).
  // setPeel 을 부르지 않는 조립 라인 차는 처음 그대로(보임).
  const innerMats = new Set<THREE.Material>([M.block, M.cover, M.alu, M.rad, M.gearbox, M.shaft, M.diff]);
  const setPeel = (k: number): void => {
    k = clamp(k, 0, 1);
    group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && innerMats.has(m.material as THREE.Material) && !wheels.some((w) => w === m.parent?.parent?.parent)) m.visible = k > 0.001;
    });
    for (const s of skin) {
      const on = k > 0.001;
      s.m.transparent = s.transparent || on;
      s.m.opacity = on ? lerp(s.base, s.floor, k) : s.base;
      s.m.depthWrite = !s.m.transparent;
      s.m.needsUpdate = true;
    }
    // 겉이 옅어질수록 안의 동력 부품이 껍데기보다 먼저 그려지게(투명 정렬은 three 가 거리로 한다)
  };

  const powerPath = (): PonyPowerPath => {
    const main = new THREE.CurvePath<THREE.Vector3>();
    const pts = [new THREE.Vector3(0, 0.42, 1.48), new THREE.Vector3(0, 0.42, 1.02), new THREE.Vector3(0, 0.42, 0.4), pA.clone(), pB.clone(), new THREE.Vector3(0, R, PONY.zr + 0.02)];
    for (let i = 0; i < pts.length - 1; i++) main.add(new THREE.LineCurve3(pts[i]!, pts[i + 1]!));
    const lens = main.getCurveLengths();
    const tot = main.getLength();
    const c = new THREE.Vector3(0, R, PONY.zr);
    const left = new THREE.LineCurve3(c.clone(), new THREE.Vector3(PONY.wx, R, PONY.zr));
    const right = new THREE.LineCurve3(c.clone(), new THREE.Vector3(-PONY.wx, R, PONY.zr));
    return { main, left, right, marks: [lens[0]! / tot, lens[2]! / tot, lens[3]! / tot] };
  };

  if (opts.compact) mergeStatic(group, opts.keepWheels ? wheels : []);

  return {
    group,
    parts: { shell, doors, hood, trunk, glass: glassG, wheels, engine, transmission, propShaft, rearAxle, seats },
    spins,
    paint: M.paint,
    setPeel,
    powerPath
  };
}

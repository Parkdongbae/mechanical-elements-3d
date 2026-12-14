// 테슬라 차 7종 모델 — 코드로 만든 곡면 차체(단면 곡선을 z 방향으로 이어 붙인 로프트), 유리·기둥, 휠·타이어, 등, 실내.
// 원점 = 바닥 가운데, +z 가 앞, 1 = 1 m. 바퀴(wheels)는 x축으로 구르고 frontWheels 는 y축으로 조향한다.
// +x 가 차의 왼쪽(운전석, 왼쪽 핸들). 로고·엠블럼은 넣지 않는다.
// 다른 구역(자율주행·운전 체험)이 buildCar 를 쓴다 — 함수 꼴은 바꾸지 않는다(덧붙인 필드만 있음).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { carPaint, emissive, microNoise } from '../../kit/mats';

export type CarId = 'model3' | 'modelY' | 'modelS' | 'modelX' | 'cybertruck' | 'semi' | 'cybercab';

export const CAR_IDS: CarId[] = ['model3', 'modelY', 'modelS', 'modelX', 'cybertruck', 'semi', 'cybercab'];

/** 비례·배치에 쓰는 치수(m) */
export interface CarDims {
  /** 길이·너비(거울 빼고)·높이 */
  L: number;
  W: number;
  H: number;
  /** 바퀴 반지름·타이어 폭 */
  R: number;
  tw: number;
  /** 앞·뒤 차축 z (세미는 뒤 차축 2개) */
  zf: number;
  zr: number[];
  /** 바퀴 가운데 x(좌우 대칭) */
  wx: number;
  /** 차체 바닥 판 높이(배터리 팩이 붙는 곳) */
  floorY: number;
  /** 앞 유리 아래 끝(카울) z — 실내 배치 기준 */
  cowl: number;
}

export interface CarModel {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  frontWheels: THREE.Object3D[];
  body: THREE.Material[];
  length: number;
  /** 덧붙인 것: 치수 */
  dims: CarDims;
  /** 모델 X: 팰컨 윙 문(0 닫힘 ~ 1 열림) */
  falcon?: (k: number) => void;
  /** 사이버트럭: 짐칸 덮개(0 닫힘 ~ 1 열림) */
  tonneau?: (k: number) => void;
  /** 실내(좌석·계기판). 유리가 짙어 평소에는 숨겨 둔다(visible = false) — 보여 줄 때 켠다 */
  interior: THREE.Group;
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

/** 오른쪽 반 단면(아래 가운데 → 위 가운데)을 왼쪽으로 뒤집어 붙여 닫힌 고리로 */
function mirrorClosed(right: P[]): P[] {
  return [...right, ...right.slice(1, -1).reverse().map(([x, y]) => [-x, y] as P)];
}
/** 열린 고리(오른쪽 아래 → 위 가운데 → 왼쪽 아래) */
function mirrorOpen(right: P[]): P[] {
  return [...right, ...right.slice(0, -1).reverse().map(([x, y]) => [-x, y] as P)];
}
/** 고리 위 소수 번호 자리(선형) */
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
  /** 각진 면(사이버트럭) */
  flat?: boolean;
  capStart?: boolean;
  capEnd?: boolean;
  /** 법선 방향으로 밀기(표면 위 띠·유리) */
  offset?: number;
}

/** z 단면들을 이어 붙인 면. 고리는 앞(+z)에서 볼 때 시계 반대(오른쪽 +x → 위 → 왼쪽) 순서 */
function loft(zs: number[], ring: (z: number) => P[], o: LoftOpts = {}): THREE.BufferGeometry {
  const rings = zs.map(ring);
  const n = rings[0]!.length;
  const pos: number[] = [];
  const uv: number[] = [];
  rings.forEach((r, i) =>
    r.forEach(([x, y], k) => {
      pos.push(x, y, zs[i]!);
      uv.push(k / Math.max(1, n - 1), i / Math.max(1, zs.length - 1));
    })
  );
  const idx: number[] = [];
  const kmax = o.closed ? n : n - 1;
  for (let i = 0; i < zs.length - 1; i++) {
    for (let k = 0; k < kmax; k++) {
      if (o.keep && !o.keep(i, k)) continue;
      const k2 = (k + 1) % n;
      const a = i * n + k;
      const b = (i + 1) * n + k;
      const c = (i + 1) * n + k2;
      const d = i * n + k2;
      idx.push(a, d, b, d, c, b);
    }
  }
  const cap = (i: number, front: boolean): void => {
    const r = rings[i]!;
    let cx = 0;
    let cy = 0;
    r.forEach(([x, y]) => {
      cx += x;
      cy += y;
    });
    const base = pos.length / 3;
    pos.push(cx / n, cy / n, zs[i]!);
    uv.push(0.5, 0.5);
    r.forEach(([x, y]) => {
      pos.push(x, y, zs[i]!);
      uv.push(0.5 + x * 0.2, y * 0.2);
    });
    for (let k = 0; k < n; k++) {
      const a = base + 1 + k;
      const b = base + 1 + ((k + 1) % n);
      if (front) idx.push(base, a, b);
      else idx.push(base, b, a);
    }
  };
  if (o.capStart) cap(0, false);
  if (o.capEnd) cap(zs.length - 1, true);
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  if (o.flat) g = g.toNonIndexed();
  g.computeVertexNormals();
  if (o.offset) {
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    const nm = g.getAttribute('normal') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + nm.getX(i) * o.offset, p.getY(i) + nm.getY(i) * o.offset, p.getZ(i) + nm.getZ(i) * o.offset);
  }
  return g;
}

/** z 표본: 균일 간격 + 꼭 넣을 자리 + 끝 둥글림(초타원 각도 표본) */
function samples(z0: number, z1: number, step: number, must: number[], ends?: { zc: number; n: number; end: number }[]): number[] {
  const out: number[] = [];
  const cnt = Math.ceil((z1 - z0) / step);
  for (let i = 0; i <= cnt; i++) out.push(lerp(z0, z1, i / cnt));
  for (const m of must) if (m > z0 && m < z1) out.push(m);
  for (const e of ends ?? []) {
    for (let i = 1; i < 13; i++) {
      const th = (i / 13) * (Math.PI / 2);
      out.push(e.zc + (e.end - e.zc) * Math.pow(Math.sin(th), 2 / e.n));
    }
  }
  out.sort((a, b) => a - b);
  const res: number[] = [];
  for (const z of out) if (!res.length || z - res[res.length - 1]! > 1e-4) res.push(z);
  return res;
}

// ───────── 재질 ─────────

interface Mats {
  paint: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  trim: THREE.MeshPhysicalMaterial;
  dark: THREE.MeshStandardMaterial;
  seat: THREE.MeshStandardMaterial;
  screen: THREE.MeshStandardMaterial;
  head: THREE.MeshStandardMaterial;
  tail: THREE.MeshStandardMaterial;
  tire: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  /** 번호판(글자 없는 밝은 판)·반사기(짙은 빨강) — unify 에서 검은 묶음으로 합쳐진다 */
  plate: THREE.MeshStandardMaterial;
  refl: THREE.MeshStandardMaterial;
  /** 실제로 그리는 재질: 검은 부품 묶음(꼭짓점 색으로 트림·고무·안쪽 구분), 빛 묶음(등·화면) */
  black: THREE.MeshStandardMaterial;
  lights: THREE.MeshBasicMaterial;
}

function makeMats(color: number, seat: number, steel: boolean): Mats {
  const paint = steel
    ? new THREE.MeshStandardMaterial({ color: 0xc9ced4, metalness: 0.72, roughness: 0.34, envMapIntensity: 2.2 })
    : carPaint(color, { metal: 0.45, rough: 0.3 });
  if (!steel) paint.envMapIntensity = 1.9;
  paint.side = THREE.DoubleSide;
  return {
    paint,
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x05080c,
      metalness: 0.3,
      roughness: 0.03,
      transparent: false,
      opacity: 0.86,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.9,
      depthWrite: true,
      side: THREE.DoubleSide
    }),
    trim: new THREE.MeshPhysicalMaterial({ color: 0x07080a, metalness: 0.35, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide }),
    dark: new THREE.MeshStandardMaterial({ color: 0x111215, metalness: 0.1, roughness: 0.85, side: THREE.DoubleSide }),
    seat: new THREE.MeshStandardMaterial({ color: seat, metalness: 0, roughness: 0.55 }),
    screen: emissive(0x8ec3ff, 1.3, 0x05070a),
    head: emissive(0xeef6ff, 4.5, 0x222222),
    tail: emissive(0xff0618, 2.4, 0x3a0006),
    tire: new THREE.MeshStandardMaterial({ color: 0x17181a, metalness: 0, roughness: 0.86 }),
    plate: new THREE.MeshStandardMaterial({ color: 0x8c8f94 }),
    refl: new THREE.MeshStandardMaterial({ color: 0x400306 }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.3, roughnessMap: microNoise(), envMapIntensity: 1.2 }),
    black: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.3, roughness: 0.42, envMapIntensity: 1.4, side: THREE.DoubleSide }),
    lights: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  };
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// ───────── 바퀴 ─────────

type WheelStyle = 'aero' | 'sport' | 'cover' | 'hex' | 'steel';

/** 타이어(옆면 둥근 단면) — 축은 x */
function tireGeo(R: number, w: number, rimR: number): THREE.BufferGeometry {
  const h = w / 2;
  const pts: P[] = [
    [rimR + 0.012, -h + 0.012],
    [rimR + 0.03, -h],
    [R - 0.075, -h - 0.004],
    [R - 0.03, -h + 0.012],
    [R - 0.006, -h + 0.045],
    [R, -h * 0.5],
    [R, h * 0.5],
    [R - 0.006, h - 0.045],
    [R - 0.03, h - 0.012],
    [R - 0.075, h + 0.004],
    [rimR + 0.03, h],
    [rimR + 0.012, h - 0.012]
  ];
  const g = new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r, y)),
    40
  );
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** 휠 앞면(접시 모양) + 무늬 색(꼭짓점 색) — 축은 x, 앞면은 +x */
function rimGeo(_R: number, w: number, rimR: number, style: WheelStyle): THREE.BufferGeometry {
  const a = w / 2 - 0.012;
  const prof: P[] = [
    [rimR + 0.014, a - 0.05],
    [rimR + 0.012, a + 0.004],
    [rimR * 0.96, a + 0.012],
    [rimR * 0.9, a - 0.004],
    [rimR * 0.62, a - (style === 'cover' ? 0.0 : 0.02)],
    [rimR * 0.3, a + 0.0],
    [rimR * 0.2, a + 0.012],
    [rimR * 0.12, a + 0.02],
    [0.001, a + 0.022]
  ];
  const g = new THREE.LatheGeometry(
    prof.map(([r, y]) => new THREE.Vector2(r, y)),
    50
  );
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const col: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const r = Math.hypot(x, z) / rimR;
    const ang = Math.atan2(z, x);
    let c = 0.8;
    if (style === 'aero') {
      // 다섯 날개 터빈(반지름 따라 비틀림)
      const s = Math.cos((ang + r * 1.1) * 5);
      c = r > 0.93 ? 0.85 : r < 0.22 ? 0.75 : s > 0.25 ? 0.82 : 0.1;
    } else if (style === 'sport') {
      const s = Math.cos(ang * 10);
      c = r > 0.93 ? 0.85 : r < 0.24 ? 0.6 : s > 0.55 ? 0.9 : 0.07;
    } else if (style === 'cover') {
      c = r > 0.9 ? 0.88 : Math.abs(r - 0.62) < 0.03 ? 0.15 : r < 0.18 ? 0.25 : 0.82;
    } else if (style === 'hex') {
      const sec = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 6);
      c = r > 0.95 ? 0.3 : r < 0.18 ? 0.55 : sec % 2 ? 0.34 : 0.2;
    } else {
      const holes = Math.cos(ang * 10) > 0.75 && Math.abs(r - 0.62) < 0.11;
      c = holes ? 0.05 : r < 0.3 ? 0.6 : 0.9;
    }
    col.push(c, c, c * 1.02);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.rotateZ(-Math.PI / 2);
  return g;
}

interface WheelSet {
  pivot: THREE.Group;
  spin: THREE.Group;
}

function makeWheel(m: Mats, R: number, w: number, style: WheelStyle, x: number, z: number, left: boolean, dual = 0): WheelSet {
  const pivot = new THREE.Group();
  pivot.position.set(x, R, z);
  const spin = new THREE.Group();
  pivot.add(spin);
  const inner = new THREE.Group();
  if (left) inner.rotation.y = Math.PI;
  spin.add(inner);
  const rimR = R * (style === 'steel' ? 0.55 : style === 'hex' ? 0.6 : 0.7);
  const tg = tireGeo(R, w, rimR);
  const rg = rimGeo(R, w, rimR, style);
  // 왼쪽 바퀴는 inner 가 뒤집혀 있으므로 바깥 = +x(inner)
  mesh(tg, m.tire, inner);
  mesh(rg, m.metal, inner);
  if (dual) {
    // 이중 타이어(세미 뒤): 안쪽에 한 벌 더
    mesh(tg.clone(), m.tire, inner, -dual);
    const back = rg.clone();
    back.rotateY(Math.PI);
    mesh(back, m.metal, inner, -dual - 0.02);
  }
  return { pivot, spin };
}

// ───────── 실내 ─────────

function seatGeo(width: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.3, 0);
  s.lineTo(0.22, 0);
  s.quadraticCurveTo(0.28, 0.02, 0.27, 0.11);
  s.lineTo(-0.1, 0.14);
  s.quadraticCurveTo(-0.16, 0.16, -0.17, 0.3);
  s.lineTo(-0.22, 0.66);
  s.quadraticCurveTo(-0.27, 0.72, -0.32, 0.66);
  s.lineTo(-0.34, 0.14);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: width - 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, -(width - 0.06) / 2);
  g.rotateY(-Math.PI / 2);
  return g;
}

interface InteriorSpec {
  floor: number;
  belt: number;
  cowl: number;
  halfW: number;
  rows: 1 | 2;
  wheel: boolean;
  bigScreen?: boolean;
  /** 앞좌석 엉덩이 위치 z */
  front: number;
  /** 바닥 판 길이(뒤 끝 z) */
  back: number;
}

function buildInterior(m: Mats, s: InteriorSpec): THREE.Group {
  const g = new THREE.Group();
  g.name = 'interior';
  const fs = seatGeo(0.5);
  for (const sx of [-1, 1]) mesh(fs, m.seat, g, sx * 0.36, s.floor + 0.2, s.front);
  if (s.rows === 2) mesh(seatGeo(s.halfW * 2 - 0.3), m.seat, g, 0, s.floor + 0.2, s.front - 0.92);
  // 바닥 깔개
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(s.halfW * 2 - 0.12, s.cowl - s.back), m.dark);
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.set(0, s.floor + 0.12, (s.cowl + s.back) / 2);
  g.add(carpet);
  // 계기판(가로로 긴 판) + 가운데 화면
  const dash = new THREE.Mesh(new THREE.BoxGeometry(s.halfW * 2 - 0.16, 0.16, 0.34), m.dark);
  dash.position.set(0, s.belt - 0.1, s.cowl - 0.32);
  g.add(dash);
  const sw = s.bigScreen ? 0.62 : 0.38;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(sw, s.bigScreen ? 0.3 : 0.24), m.screen);
  scr.position.set(0, s.belt + 0.1, s.cowl - 0.5);
  scr.rotation.set(-0.2, Math.PI, 0);
  g.add(scr);
  const back = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.02, (s.bigScreen ? 0.3 : 0.24) + 0.02, 0.03), m.trim);
  back.position.set(0, s.belt + 0.1, s.cowl - 0.485);
  back.rotation.x = 0.2;
  g.add(back);
  if (s.wheel) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 8, 36), m.trim);
    ring.position.set(0.36, s.belt - 0.02, s.cowl - 0.66);
    ring.rotation.x = 0.35;
    g.add(ring);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 16), m.trim);
    hub.rotation.x = Math.PI / 2 + 0.35;
    hub.position.copy(ring.position);
    g.add(hub);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.32, 10), m.dark);
    col.rotation.x = Math.PI / 2 + 0.35;
    col.position.set(0.36, s.belt - 0.08, s.cowl - 0.5);
    g.add(col);
  }
  return g;
}

// ───────── 곡면 차(모델 3·Y·S·X·사이버캡, 세미 운전실) ─────────

/** 표면 위 띠(등·문틈·검은 부품). k0/k1 은 오른쪽 반 고리 번호(z 따라 바뀔 수 있음) */
interface Strip {
  z0: number;
  z1: number;
  k0: number | ((z: number) => number);
  k1: number | ((z: number) => number);
  mat: 'head' | 'tail' | 'trim' | 'dark' | 'glass' | 'paint' | 'plate' | 'refl';
  /** 좌우 대칭 두 벌(기본) / 'across' = 한 벌(k 는 전체 고리 번호) */
  mode?: 'both' | 'across';
  off?: number;
}

interface SedanSpec {
  L: number;
  HW: number;
  R: number;
  tw: number;
  /** 바퀴 아치 자리 z */
  arches: number[];
  top: P[];
  floor: P[];
  /** 유리 지붕선(없으면 유리 없음 — 세미) */
  roof?: P[];
  g0: number;
  g1: number;
  noseZc: number;
  noseN: number;
  tailZc: number;
  tailN: number;
  roofHW: number;
  shoulder: number;
  crown: number;
  /** 뒤 끝을 평평한 면으로 닫기(세미 운전실 뒷벽) */
  capTail?: boolean;
  zStart?: number;
  /** 옆면이 위로 갈수록 안쪽으로 기우는 정도(세미 운전실: 지붕이 차체보다 좁다) */
  tumble?: number;
}

interface SedanShape {
  zs: number[];
  gzs: number[];
  lower: (z: number) => P[];
  gh: (z: number) => P[];
  plan: (z: number) => number;
  top: (z: number) => number;
  floor: (z: number) => number;
  roof: (z: number) => number;
}

/** 곡선을 살짝 고르게(이음점의 굽기 꺾임이 광택 도장에 띠로 비치지 않게) */
function soften(f: (x: number) => number, h: number | ((x: number) => number)): (x: number) => number {
  const hf = typeof h === 'number' ? () => h : h;
  return (x: number): number => {
    const k = hf(x);
    return (f(x - 2 * k) + 4 * f(x - k) + 6 * f(x) + 4 * f(x + k) + f(x + 2 * k)) / 16;
  };
}

function sedanShape(s: SedanSpec): SedanShape {
  // 꼬리(트렁크 끝 꺾임)는 덜 고르게 — 뒤 끝 모서리가 뭉개지면 녹은 덩어리처럼 보인다
  const top = soften(spline(s.top), (x) => lerp(0.012, 0.06, clamp((x - s.tailZc) / 0.4, 0, 1)));
  const floor = spline(s.floor);
  const roof = s.roof ? spline(s.roof) : () => 0;
  const zN = s.L / 2;
  const zT = s.zStart ?? -s.L / 2;
  const plan = (z: number): number => {
    if (z > s.noseZc) {
      const u = clamp((z - s.noseZc) / (zN - s.noseZc), 0, 1);
      return Math.pow(Math.max(0, 1 - Math.pow(u, s.noseN)), 1 / s.noseN);
    }
    if (z < s.tailZc) {
      const u = clamp((s.tailZc - z) / (s.tailZc - zT), 0, 1);
      return Math.pow(Math.max(0, 1 - Math.pow(u, s.tailN)), 1 / s.tailN);
    }
    return 1;
  };
  const Ra = s.R + 0.06;
  const frame = (z: number): { hw: number; yt: number; yf: number; yb: number; sd: number; sr: number; ysh: number; cx: number } => {
    const hw = s.HW * plan(z);
    const yt = top(z);
    const yf = floor(z);
    let yb = yf;
    for (const za of s.arches) {
      const d = z - za;
      if (Math.abs(d) <= Ra) yb = Math.max(yb, s.R + Math.sqrt(Math.max(0, Ra * Ra - d * d)));
    }
    // 어깨 둥글기는 바퀴 아치와 상관없이 z 따라 매끄럽게(아치 위에서 갑자기 줄면 보닛에 가로 주름이 비친다)
    let arch = 0;
    for (const za of s.arches) arch = Math.max(arch, Math.pow(Math.cos(clamp((z - za) / (Ra * 2.2), -1, 1) * (Math.PI / 2)), 2));
    const sd = clamp((yt - yf) * 0.45, 0.03, s.shoulder) * (1 - 0.45 * arch);
    // 뒤 바퀴 뒤쪽 범퍼 모서리는 바퀴 높이만큼 올려 뒤에서 타이어 접지면이 보이게(바깥 칸만)
    if (s.roof && z < s.arches[s.arches.length - 1]! - Ra) yb = Math.max(yb, s.R - 0.01);
    yb = Math.min(yb, yt - sd - 0.02, yt - 0.05);
    const sr = Math.min(sd * 1.3, hw * 0.3);
    const ysh = yt - sd;
    const cx = hw * 0.97 - sr;
    return { hw, yt, yf, yb, sd, sr, ysh, cx };
  };
  const lower = (z: number): P[] => {
    const f = frame(z);
    const xn = Math.max(f.hw * 0.45, f.hw - (s.tw + 0.1));
    const right: P[] = [
      [0, f.yf],
      [xn, f.yf],
      [xn, f.yb],
      [f.hw * 0.94, f.yb]
    ];
    [0.975, 0.993, 1.0, 0.995, 0.97].forEach((b, i) => right.push([f.hw * b, lerp(f.yb, f.ysh, (i + 1) / 5)]));
    for (const a of [22.5, 45, 67.5, 90]) {
      const r = (a * Math.PI) / 180;
      right.push([f.cx + f.sr * Math.cos(r), f.ysh + f.sd * Math.sin(r)]);
    }
    for (const u of [0.66, 0.33, 0]) right.push([f.cx * u, f.yt + s.crown * (1 - u * u)]);
    if (s.tumble) {
      const tb = s.tumble;
      for (const p of right) if (p[1] > f.yb) p[0] *= 1 - tb * Math.pow(clamp((p[1] - f.yb) / Math.max(0.01, f.yt - f.yb), 0, 1), 1.4);
    }
    return mirrorClosed(right);
  };
  const gh = (z: number): P[] => {
    const f = frame(z);
    const yb = f.yt - 0.012;
    const yr = Math.max(roof(z), f.yt);
    const H = yr - yb;
    const xb = f.cx + f.sr * 0.25;
    const xr = lerp(xb, Math.min(s.roofHW * plan(z), xb), clamp(H / 0.32, 0, 1));
    const cr = Math.min(0.1, H * 0.35);
    const right: P[] = [];
    for (let i = 0; i <= 4; i++) right.push([lerp(xb, xr + cr, i / 4), lerp(yb, yr - cr, i / 4)]);
    for (const a of [30, 60, 90]) {
      const r = (a * Math.PI) / 180;
      right.push([xr + cr * Math.cos(r), yr - cr + cr * Math.sin(r)]);
    }
    for (const u of [0.66, 0.33, 0]) right.push([xr * u, yr + 0.018 * (1 - u * u) * clamp(H / 0.2, 0, 1)]);
    return mirrorOpen(right);
  };
  const must: number[] = [];
  for (const za of s.arches) must.push(za - Ra - 0.003, za - Ra, za + Ra, za + Ra + 0.003);
  must.push(s.g0, s.g1);
  const ends = [{ zc: s.noseZc, n: s.noseN, end: zN }];
  if (!s.capTail) ends.push({ zc: s.tailZc, n: s.tailN, end: zT });
  const zs = samples(zT, zN, 0.06, must, ends);
  const gzs = samples(s.g0, s.g1, 0.06, []);
  return { zs, gzs, lower, gh, plan, top, floor, roof };
}

/** 표면 띠(좌우 두 벌 또는 가로지르는 한 벌) */
function strip(shape: (z: number) => P[], zsAll: number[], st: Strip, n: number): THREE.BufferGeometry[] {
  const zs = samples(st.z0, st.z1, 0.03, zsAll.filter((z) => z > st.z0 && z < st.z1));
  const kf = (v: number | ((z: number) => number)) => (typeof v === 'number' ? () => v : v);
  const k0 = kf(st.k0);
  const k1 = kf(st.k1);
  const off = st.off ?? 0.004;
  if (st.mode === 'across') return [loft(zs, (z) => ringSub(shape(z), k0(z), k1(z), 24), { offset: off })];
  const r = loft(zs, (z) => ringSub(shape(z), k0(z), k1(z), 6), { offset: off });
  const l = loft(zs, (z) => ringSub(shape(z), n - k1(z), n - k0(z), 6), { offset: off });
  return [r, l];
}

// ───────── 뒷모습(미등·트렁크 틈·번호판·디퓨저) ─────────

/** 닫힌 고리에서 높이 y 의 오른쪽 반폭(못 만나면 -1) */
function halfAt(r: P[], y: number): number {
  let best = -1;
  for (let i = 0; i < r.length; i++) {
    const a = r[i]!;
    const b = r[(i + 1) % r.length]!;
    if ((a[1] - y) * (b[1] - y) > 0 || a[1] === b[1]) continue;
    best = Math.max(best, lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])));
  }
  return best;
}
/** 닫힌 고리에서 x 자리의 가장 높은 y(못 만나면 -1) */
function topAt(r: P[], x: number): number {
  let best = -1;
  for (let i = 0; i < r.length; i++) {
    const a = r[i]!;
    const b = r[(i + 1) % r.length]!;
    if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) continue;
    best = Math.max(best, lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])));
  }
  return best;
}

/** 표면 위 조각: f(u, v) 가 표면 위 점을 돌려준다. 바깥(out) 쪽으로 off 만큼 띄운다 */
function decal(cols: number, rows: number, f: (u: number, v: number) => [number, number, number], off: number, out: [number, number, number]): THREE.BufferGeometry {
  const pos: number[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) pos.push(...f(i / cols, j / rows));
  const W = cols + 1;
  let idx: number[] = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const a = j * W + i;
      idx.push(a, a + 1, a + W + 1, a, a + W + 1, a + W);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const nm = g.getAttribute('normal') as THREE.BufferAttribute;
  let d = 0;
  for (let i = 0; i < nm.count; i++) d += nm.getX(i) * out[0] + nm.getY(i) * out[1] + nm.getZ(i) * out[2];
  if (d < 0) {
    const fl: number[] = [];
    for (let t = 0; t < idx.length; t += 3) fl.push(idx[t]!, idx[t + 2]!, idx[t + 1]!);
    idx = fl;
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const n2 = g.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n2.getX(i) * off, p.getY(i) + n2.getY(i) * off, p.getZ(i) + n2.getZ(i) * off);
  return g;
}

interface RearCfg {
  /** 미등 안쪽 끝(반폭 비율)·바깥 높이·안쪽 높이 */
  inner: number;
  hO: number;
  hI: number;
  /** 차폭을 가로지르는 빛 띠(사이버캡) */
  bar?: boolean;
  /** C 기둥(차체 색): 뒷유리 아래 끝 g0 에서 [벨트선 쪽, 지붕 쪽] 앞 끝까지 거리 */
  pillar: [number, number];
  /** 트렁크(세단)·뒷문(해치백): 해치백은 지붕 위 틈선이 없다 */
  hatch?: boolean;
  /** 번호판 없음 */
  noPlate?: boolean;
}

/** 곡면 차의 뒷면 부품: 모두 기존 재질(트림·등·번호판·반사기)로 만들어 그리기 호출이 늘지 않는다 */
function buildRear(shp: SedanShape, s: SedanSpec, rc: RearCfg, m: Mats, parent: THREE.Object3D): void {
  const zT = s.zStart ?? -s.L / 2;
  const zHi = s.tailZc + 0.15;
  /** 뒤에서 본 (x, y) 자리의 표면 z(맨 뒤에서 앞으로 찾아 처음 몸통 안에 드는 곳) */
  const surf = (x: number, y: number): number => {
    const ax = Math.abs(x);
    if (halfAt(shp.lower(zHi), y) < ax) return zHi;
    let lo = zT;
    let hi = zHi;
    for (let i = 0; i < 26; i++) {
      const md = (lo + hi) / 2;
      if (halfAt(shp.lower(md), y) >= ax) hi = md;
      else lo = md;
    }
    return hi;
  };
  const rings: P[][] = [];
  for (let z = zT + 0.03; z <= zHi + 1e-6; z += 0.03) rings.push(shp.lower(z));
  /** 높이 y 의 꼬리 쪽 최대 반폭 */
  const Wt = (y: number): number => Math.max(...rings.map((r) => halfAt(r, y)));
  const yTop = shp.top(zT + 0.02);
  const yBot = shp.floor(zT + 0.02);
  const back = (x: number, y: number): [number, number, number] => [x, y, surf(x, y)];
  const OUT: [number, number, number] = [0, 0, -1];
  const add = (g: THREE.BufferGeometry, mat: THREE.Material): void => void mesh(g, mat, parent);
  const yL = yTop - 0.04;
  // 미등
  if (rc.bar) {
    add(decal(48, 2, (u, v) => { const y = lerp(yL - rc.hO - 0.012, yL + 0.012, v); return back(lerp(-0.996, 0.996, u) * Wt(y), y); }, 0.004, OUT), m.trim);
    add(decal(48, 2, (u, v) => { const y = lerp(yL - rc.hO, yL, v); return back(lerp(-0.99, 0.99, u) * Wt(y), y); }, 0.007, OUT), m.tail);
  } else {
    const ltop = (u: number): number => yL - 0.006 * u;
    const lh = (u: number): number => lerp(rc.hO, rc.hI, Math.pow(u, 0.8));
    for (const sg of [1, -1]) {
      // 검은 틀(테두리) → 빛나는 날
      add(
        decal(30, 2, (u, v) => {
          const y = lerp(ltop(u) - lh(u) - 0.013, ltop(u) + 0.013, v);
          return back(sg * lerp(0.99, rc.inner - 0.022, u) * Wt(y), y);
        }, 0.004, OUT),
        m.trim
      );
      add(
        decal(30, 2, (u, v) => {
          const y = lerp(ltop(u) - lh(u), ltop(u), v);
          return back(sg * lerp(0.985, rc.inner, u) * Wt(y), y);
        }, 0.007, OUT),
        m.tail
      );
      // 반사기(범퍼 모서리, 빛나지 않는 짙은 빨강)
      add(decal(6, 1, (u, v) => { const y = yBot + 0.1 + v * 0.024; return back(sg * lerp(0.9, 0.74, u) * Wt(y), y); }, 0.004, OUT), m.refl);
    }
  }
  // 트렁크·뒷문 틈선: 범퍼 위 가로선 + 양옆 세로선(+ 트렁크는 지붕 위 틈선)
  const yS = lerp(yBot, yTop, 0.45);
  const xs = (rc.bar ? 0.97 : rc.inner - 0.01) * Wt(yS);
  const T = 0.0045;
  add(decal(32, 1, (u, v) => back(lerp(-xs - T, xs + T, u), yS + (v - 0.5) * 2 * T), 0.003, OUT), m.trim);
  const yE = rc.bar ? yL - rc.hO - 0.02 : yTop - 0.004;
  for (const sg of rc.bar ? [] : [1, -1]) {
    add(decal(1, 14, (u, v) => back(sg * (xs + (u - 0.5) * 2 * T), lerp(yS, yE, v)), 0.003, OUT), m.trim);
    if (!rc.hatch && !rc.bar) {
      const za = surf(xs, yTop - 0.004);
      add(
        decal(1, 20, (u, v) => {
          const x = sg * (xs + (u - 0.5) * 2 * T);
          const z = lerp(za, s.g0 - 0.012, v);
          return [x, topAt(shp.lower(z), Math.abs(x)), z];
        }, 0.003, [0, 1, 0]),
        m.trim
      );
    }
  }
  // 번호판(글자 없음) + 들어간 자리
  if (!rc.noPlate) {
    const py0 = yBot + 0.1;
    const py1 = py0 + 0.14;
    add(decal(10, 2, (u, v) => back(lerp(-0.218, 0.218, u), lerp(py0 - 0.018, py1 + 0.018, v)), 0.003, OUT), m.trim);
    add(decal(10, 2, (u, v) => back(lerp(-0.2, 0.2, u), lerp(py0, py1, v)), 0.006, OUT), m.plate);
  }
  // 디퓨저: 아래 검은 사다리꼴(위 변이 짧다), 아래쪽은 차 밑면으로 말려 들어간다
  const Wd = Wt(yBot + 0.08);
  const yd0 = Math.max(yBot - 0.05, s.R + 0.004);
  const yd1 = yBot + 0.09;
  add(decal(24, 6, (u, v) => { const y = lerp(yd0, yd1, v); return back(lerp(-1, 1, u) * lerp(0.7, 0.6, v) * Wd, y); }, 0.004, OUT), m.trim);
  // 디퓨저 세로 날개(조금 밝은 회색 줄)
  for (const fx of [-0.36, -0.12, 0.12, 0.36]) add(decal(1, 4, (u, v) => back(fx * Wd + (u - 0.5) * 0.014, lerp(yd0, yd1 - 0.012, v)), 0.006, OUT), m.dark);
}

/** 같은 재질 메시 합치기(꼭짓점 색 유지 — 키트의 mergeStatic 은 색을 버린다) */
export function mergeByMaterial(root: THREE.Object3D, keep: THREE.Object3D[] = []): void {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const keepSet = new Set(keep);
  const buckets = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; meshes: THREE.Mesh[] }>();
  const visit = (o: THREE.Object3D): void => {
    if (keepSet.has(o)) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m as unknown as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(m.material) && o !== root && m.visible) {
      const b = buckets.get(m.material as THREE.Material) ?? { geos: [], meshes: [] };
      b.meshes.push(m);
      buckets.set(m.material as THREE.Material, b);
    }
    for (const c of [...o.children]) visit(c);
  };
  for (const c of [...root.children]) visit(c);
  for (const [mat, b] of buckets) {
    if (b.meshes.length < 2) continue;
    const geos = b.meshes.map((m) => {
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      const out = new THREE.BufferGeometry();
      const pos = g.getAttribute('position') as THREE.BufferAttribute;
      out.setAttribute('position', pos);
      if (!g.getAttribute('normal')) g.computeVertexNormals();
      out.setAttribute('normal', g.getAttribute('normal'));
      out.setAttribute('uv', g.getAttribute('uv') ?? new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
      out.setAttribute('color', g.getAttribute('color') ?? new THREE.BufferAttribute(new Float32Array(pos.count * 3).fill(1), 3));
      g = out;
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      return g;
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mm = new THREE.Mesh(merged, mat);
    mm.castShadow = b.meshes.some((m) => m.castShadow);
    mm.receiveShadow = true;
    root.add(mm);
    for (const m of b.meshes) {
      m.removeFromParent();
      m.geometry.dispose();
    }
  }
}

/** 경첩 축(a→b) 둘레로 도는 묶음: content 안에는 차 좌표 그대로 넣는다 */
function hinge(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3): { rot: THREE.Group; content: THREE.Group } {
  const outer = new THREE.Group();
  outer.position.copy(a);
  outer.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize());
  parent.add(outer);
  const rot = new THREE.Group();
  outer.add(rot);
  const content = new THREE.Group();
  outer.updateMatrix();
  content.matrixAutoUpdate = false;
  content.matrix.copy(outer.matrix).invert();
  rot.add(content);
  return { rot, content };
}

interface SedanCfg {
  spec: SedanSpec;
  color: number;
  seat: number;
  style: WheelStyle;
  strips: Strip[];
  mirrors: boolean;
  rows: 1 | 2;
  wheel: boolean;
  bigScreen?: boolean;
  falcon?: { zC: number; zB: number };
  wx: number;
  rear?: RearCfg;
}

function buildSedan(id: CarId, c: SedanCfg, color?: number): CarModel {
  const s = c.spec;
  const m = makeMats(color ?? c.color, c.seat, false);
  const shp = sedanShape(s);
  const group = new THREE.Group();
  group.name = `car-${id}`;
  const bodyG = new THREE.Group();
  group.add(bodyG);
  const N = 30;
  const GN = 20;
  const fz = c.falcon;
  const inDoor = (zs: number[], i: number): boolean => !!fz && zs[i]! >= fz.zC - 1e-6 && zs[i + 1]! <= fz.zB + 1e-6;
  const cab = (z: number): boolean => z > s.g0 + 0.12 && z < s.g1 - 0.12;
  // 아래 차체(실내 자리 위는 열어 둠)
  const lowerKeep = (i: number, k: number): boolean => {
    const zm = (shp.zs[i]! + shp.zs[i + 1]!) / 2;
    if (s.roof && cab(zm) && k >= 12 && k < 18) return false;
    if (inDoor(shp.zs, i) && ((k >= 3 && k < 12) || (k >= 18 && k < 27))) return false;
    return true;
  };
  mesh(loft(shp.zs, shp.lower, { closed: true, keep: lowerKeep, capStart: !!s.capTail }), m.paint, bodyG);
  // 유리 온실
  if (s.roof) {
    mesh(loft(shp.gzs, shp.gh, { keep: (i) => !inDoor(shp.gzs, i) }), m.glass, bodyG);
    // 유리 틀(검은 띠): 앞 유리 아래 끝, 지붕 옆선, B 기둥
    const zb = lerp(s.g0, s.g1, 0.52);
    const sill = (z0: number, z1: number): Strip => ({ z0, z1, k0: 0, k1: 0.55, mat: 'trim', off: 0.003 });
    const frames: Strip[] = fz ? [sill(s.g0 + 0.02, fz.zC), sill(fz.zB, s.g1 - 0.02)] : [sill(s.g0 + 0.02, s.g1 - 0.02), { z0: zb - 0.05, z1: zb + 0.05, k0: 0, k1: 7, mat: 'trim', off: 0.004 }];
    for (const f of frames) strip(shp.gh, shp.gzs, f, GN).forEach((g) => mesh(g, m.trim, bodyG));
    // C 기둥(차체 색): 옆 창 뒤 끝은 뒷유리와 나란히 비스듬히, 뒷유리 양옆을 또렷하게 가른다
    if (c.rear) {
      const [pa, pb] = c.rear.pillar;
      const pillar: Strip = { z0: s.g0 + 0.004, z1: s.g0 + pb, k0: (z) => clamp((z - s.g0 - pa) / (pb - pa), 0, 1) * 5.3, k1: (z) => lerp(8.1, 6.1, clamp((z - s.g0) / pb, 0, 1)), mat: 'paint', off: 0.005 };
      strip(shp.gh, shp.gzs, pillar, GN).forEach((g) => mesh(g, m.paint, bodyG));
    }
  }
  // 바퀴 아치 안쪽 검은 덮개
  const Ra = s.R + 0.06;
  for (const za of s.arches) {
    for (const sx of [-1, 1]) {
      const hw = s.HW * shp.plan(za);
      const xn = Math.max(hw * 0.45, hw - (s.tw + 0.1));
      // 반원통(위쪽 절반)이 바퀴 위를 덮게: 축 y → x
      const liner = new THREE.Mesh(new THREE.CylinderGeometry(Ra - 0.008, Ra - 0.008, hw - xn, 28, 1, true, 0, Math.PI), m.dark);
      liner.rotation.z = Math.PI / 2;
      liner.position.set((sx * (xn + hw)) / 2, s.R, za);
      bodyG.add(liner);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(Ra - 0.008, 28, 0, Math.PI), m.dark);
      disc.rotation.y = (sx * Math.PI) / 2;
      disc.position.set(sx * (xn + 0.004), s.R, za);
      bodyG.add(disc);
    }
  }
  // 표면 띠(등·흡기구·문틈)
  const matOf = (k: Strip['mat']): THREE.Material => m[k];
  for (const st of c.strips) strip(shp.lower, shp.zs, st, N).forEach((g) => mesh(g, matOf(st.mat), bodyG));
  if (c.rear) {
    buildRear(shp, s, c.rear, m, bodyG);
    // 차 밑면·바퀴집 안쪽 벽은 검게(뒤에서 낮게 볼 때 밑면이 도장 색으로 번쩍이지 않게)
    const under: Strip = { z0: (s.zStart ?? -s.L / 2) + 0.004, z1: s.arches[0]! - Ra, k0: 0, k1: 3.05, mat: 'dark', off: 0.003 };
    strip(shp.lower, shp.zs, under, N).forEach((g) => mesh(g, m.dark, bodyG));
  }
  // 거울
  if (c.mirrors && s.roof) {
    const zmz = s.g1 - 0.2;
    const gr = shp.gh(zmz);
    const base = gr[1]!;
    for (const sx of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), m.paint);
      cap.scale.set(0.075, 0.062, 0.115);
      cap.position.set(sx * (base[0] + 0.16), base[1] + 0.03, zmz - 0.02);
      bodyG.add(cap);
      const face = new THREE.Mesh(new THREE.CircleGeometry(1, 20), m.trim);
      face.scale.set(0.07, 0.056, 1);
      face.position.set(sx * (base[0] + 0.16), base[1] + 0.03, zmz - 0.07);
      face.rotation.y = Math.PI;
      bodyG.add(face);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.05), m.trim);
      arm.position.set(sx * (base[0] + 0.07), base[1] + 0.01, zmz);
      bodyG.add(arm);
    }
  }
  // 실내
  const yt = shp.top((s.g0 + s.g1) / 2);
  const interior = buildInterior(m, {
    floor: shp.floor(0),
    belt: yt,
    cowl: s.g1,
    halfW: s.HW - 0.14,
    rows: c.rows,
    wheel: c.wheel,
    bigScreen: c.bigScreen,
    front: s.g1 - (c.rows === 1 ? 1.15 : 0.98),
    back: s.g0 + 0.25
  });
  interior.visible = false;
  group.add(interior);

  // 팰컨 윙 문(모델 X)
  let falcon: ((k: number) => void) | undefined;
  const doorParts: THREE.Object3D[] = [];
  if (fz) {
    const dzs = shp.zs.filter((z) => z >= fz.zC - 1e-6 && z <= fz.zB + 1e-6);
    const gdz = shp.gzs.filter((z) => z >= fz.zC - 1e-6 && z <= fz.zB + 1e-6);
    const pivots: { a: THREE.Group; b: THREE.Group; sx: number }[] = [];
    for (const sx of [1, -1]) {
      const R = (z: number): P[] => shp.gh(z);
      const roofC = (z: number): THREE.Vector3 => {
        const p = R(z)[10]!;
        return new THREE.Vector3(0, p[1], z);
      };
      const edge = (z: number): THREE.Vector3 => {
        const p = R(z)[sx > 0 ? 7 : 13]!;
        return new THREE.Vector3(p[0], p[1], z);
      };
      const h1 = hinge(group, roofC(fz.zC), roofC(fz.zB));
      const roofPart = loft(gdz, (z) => {
        const r = R(z);
        return sx > 0 ? r.slice(7, 11) : r.slice(10, 14);
      });
      mesh(roofPart, m.glass, h1.content);
      const h2 = hinge(h1.content, edge(fz.zC), edge(fz.zB));
      const side = loft(gdz, (z) => {
        const r = R(z);
        return sx > 0 ? r.slice(0, 8) : r.slice(13, 21);
      });
      mesh(side, m.glass, h2.content);
      // 아래 문짝(차체 색) + 유리 틀
      const lowerPart = loft(dzs, (z) => {
        const r = shp.lower(z);
        return sx > 0 ? r.slice(3, 13) : r.slice(18, 28);
      });
      mesh(lowerPart, m.paint, h2.content);
      const sill = loft(gdz, (z) => ringSub(R(z), sx > 0 ? 0 : 19.45, sx > 0 ? 0.55 : 20, 3), { offset: 0.003 });
      mesh(sill, m.trim, h2.content);
      // 문 가장자리 검은 띠(문틈)
      for (const ze of [fz.zC, fz.zB]) {
        const seam = loft([ze - 0.006, ze + 0.006], (z) => ringSub(shp.lower(z), sx > 0 ? 3.2 : 18, sx > 0 ? 12 : 26.8, 10), { offset: 0.004 });
        mesh(seam, m.trim, bodyG);
      }
      pivots.push({ a: h1.rot, b: h2.rot, sx });
      doorParts.push(h1.rot.parent!);
    }
    falcon = (k: number): void => {
      const e = k * k * (3 - 2 * k);
      for (const p of pivots) {
        p.a.rotation.z = p.sx * e * 1.32;
        p.b.rotation.z = -p.sx * e * 0.62;
      }
    };
  }

  // 바퀴
  const wheels: THREE.Object3D[] = [];
  const frontWheels: THREE.Object3D[] = [];
  const pivotsW: THREE.Object3D[] = [];
  s.arches.forEach((za, ai) => {
    for (const sx of [1, -1]) {
      const w = makeWheel(m, s.R, s.tw, c.style, sx * c.wx, za, sx < 0);
      group.add(w.pivot);
      wheels.push(w.spin);
      pivotsW.push(w.pivot);
      if (ai === 0) frontWheels.push(w.pivot);
    }
  });
  mergeByMaterial(bodyG);
  mergeByMaterial(interior);
  group.userData.keep = [...pivotsW, ...doorParts];
  group.userData.moving = doorParts;
  const dims: CarDims = {
    L: s.L,
    W: s.HW * 2,
    H: Math.max(...(s.roof ?? s.top).map((p) => p[1])),
    R: s.R,
    tw: s.tw,
    zf: s.arches[0]!,
    zr: s.arches.slice(1),
    wx: c.wx,
    floorY: shp.floor(0),
    cowl: s.g1
  };
  group.userData.mats = m;
  return { group, wheels, frontWheels, body: [m.paint, m.glass], length: s.L, dims, falcon, interior };
}

// ───────── 차종별 모양 ─────────

const SEAMS = (zs: number[], k0 = 3.6, k1 = 11.6): Strip[] => zs.map((z) => ({ z0: z - 0.004, z1: z + 0.004, k0, k1, mat: 'trim' as const, off: 0.003 }));

function sedanCfg(id: Exclude<CarId, 'cybertruck' | 'semi'>): SedanCfg {
  switch (id) {
    case 'model3':
      return {
        color: 0xa90f1c,
        seat: 0x1b1c1f,
        style: 'aero',
        mirrors: true,
        rows: 2,
        wheel: true,
        wx: 0.79,
        spec: {
          L: 4.72,
          HW: 0.925,
          R: 0.335,
          tw: 0.235,
          arches: [1.52, -1.355],
          top: [[-2.36, 0.95], [-2.335, 1.02], [-2.24, 1.015], [-2.1, 1.0], [-1.8, 1.0], [-0.5, 0.97], [0.6, 0.94], [0.88, 0.92], [1.5, 0.82], [2.05, 0.7], [2.36, 0.5]],
          floor: [[-2.36, 0.37], [-2.18, 0.25], [-1.9, 0.165], [1.9, 0.165], [2.2, 0.22], [2.36, 0.36]],
          roof: [[-1.8, 0.99], [-1.42, 1.22], [-0.9, 1.39], [-0.35, 1.44], [0.05, 1.41], [0.5, 1.2], [0.88, 0.92]],
          g0: -1.8,
          g1: 0.88,
          noseZc: 1.55,
          noseN: 2.4,
          tailZc: -1.95,
          tailN: 4.0,
          roofHW: 0.6,
          shoulder: 0.12,
          crown: 0.03
        },
        strips: [
          { z0: 1.9, z1: 2.27, k0: (z) => lerp(8.4, 9.0, (z - 1.9) / 0.37), k1: (z) => lerp(9.6, 9.9, (z - 1.9) / 0.37), mat: 'head' },
          { z0: 2.22, z1: 2.36, k0: 3.4, k1: 6.2, mat: 'trim' },
          ...SEAMS([0.86, -0.18, -1.05])
        ],
        rear: { inner: 0.42, hO: 0.085, hI: 0.026, pillar: [0.1, 0.6] }
      };
    case 'modelY':
      return {
        color: 0xe9ecef,
        seat: 0xe6e2da,
        style: 'aero',
        mirrors: true,
        rows: 2,
        wheel: true,
        wx: 0.81,
        spec: {
          L: 4.75,
          HW: 0.96,
          R: 0.355,
          tw: 0.255,
          arches: [1.515, -1.375],
          top: [[-2.375, 1.06], [-2.35, 1.13], [-2.26, 1.12], [-2.12, 1.1], [-1.9, 1.09], [-0.5, 1.06], [0.6, 1.03], [0.88, 1.01], [1.5, 0.9], [2.05, 0.78], [2.375, 0.58]],
          floor: [[-2.375, 0.42], [-2.2, 0.29], [-1.9, 0.2], [1.9, 0.2], [2.2, 0.27], [2.375, 0.42]],
          roof: [[-2.12, 1.1], [-1.75, 1.38], [-1.2, 1.57], [-0.45, 1.62], [0.05, 1.6], [0.5, 1.36], [0.88, 1.01]],
          g0: -2.12,
          g1: 0.88,
          noseZc: 1.55,
          noseN: 2.4,
          tailZc: -2.0,
          tailN: 4.2,
          roofHW: 0.64,
          shoulder: 0.13,
          crown: 0.03
        },
        strips: [
          { z0: 1.92, z1: 2.3, k0: (z) => lerp(8.5, 9.1, (z - 1.92) / 0.38), k1: (z) => lerp(9.6, 9.9, (z - 1.92) / 0.38), mat: 'head' },
          { z0: 2.24, z1: 2.375, k0: 3.4, k1: 6.0, mat: 'trim' },
          { z0: -1.7, z1: 1.2, k0: 3.0, k1: 4.2, mat: 'trim', off: 0.005 },
          ...SEAMS([0.86, -0.2, -1.08])
        ],
        rear: { inner: 0.4, hO: 0.1, hI: 0.03, pillar: [0.08, 0.5], hatch: true }
      };
    case 'modelS':
      return {
        color: 0x1b2b4d,
        seat: 0x1b1c1f,
        style: 'sport',
        mirrors: true,
        rows: 2,
        wheel: true,
        wx: 0.84,
        spec: {
          L: 5.02,
          HW: 0.98,
          R: 0.35,
          tw: 0.245,
          arches: [1.56, -1.4],
          top: [[-2.51, 0.95], [-2.485, 1.015], [-2.4, 1.01], [-2.26, 1.0], [-0.5, 0.97], [0.75, 0.93], [0.98, 0.91], [1.6, 0.8], [2.15, 0.67], [2.51, 0.5]],
          floor: [[-2.51, 0.37], [-2.3, 0.24], [-2.0, 0.155], [2.0, 0.155], [2.3, 0.22], [2.51, 0.36]],
          roof: [[-2.26, 1.0], [-1.75, 1.2], [-1.05, 1.38], [-0.35, 1.43], [0.15, 1.4], [0.6, 1.18], [0.98, 0.91]],
          g0: -2.26,
          g1: 0.98,
          noseZc: 1.6,
          noseN: 2.2,
          tailZc: -2.1,
          tailN: 4.0,
          roofHW: 0.62,
          shoulder: 0.12,
          crown: 0.03
        },
        strips: [
          { z0: 2.0, z1: 2.42, k0: (z) => lerp(8.2, 8.6, (z - 2.0) / 0.42), k1: (z) => lerp(9.4, 9.5, (z - 2.0) / 0.42), mat: 'head' },
          { z0: 2.38, z1: 2.51, k0: 3.4, k1: 6.0, mat: 'trim' },
          ...SEAMS([0.95, -0.15, -1.12])
        ],
        rear: { inner: 0.36, hO: 0.07, hI: 0.022, pillar: [0.12, 0.66] }
      };
    case 'modelX':
      return {
        color: 0x50555d,
        seat: 0xe8e4dc,
        style: 'sport',
        mirrors: true,
        rows: 2,
        wheel: true,
        wx: 0.85,
        falcon: { zC: -1.12, zB: -0.12 },
        spec: {
          L: 5.06,
          HW: 1.0,
          R: 0.37,
          tw: 0.265,
          arches: [1.6, -1.37],
          top: [[-2.53, 1.07], [-2.505, 1.135], [-2.42, 1.13], [-2.28, 1.12], [-0.5, 1.08], [0.6, 1.05], [0.95, 1.02], [1.6, 0.92], [2.15, 0.8], [2.53, 0.6]],
          floor: [[-2.53, 0.44], [-2.3, 0.3], [-2.0, 0.21], [2.0, 0.21], [2.3, 0.28], [2.53, 0.44]],
          roof: [[-2.28, 1.12], [-2.02, 1.33], [-1.55, 1.53], [-0.85, 1.65], [-0.2, 1.68], [0.3, 1.63], [0.64, 1.44], [0.95, 1.02]],
          g0: -2.28,
          g1: 0.95,
          noseZc: 1.65,
          noseN: 2.3,
          tailZc: -2.12,
          tailN: 4.2,
          roofHW: 0.66,
          shoulder: 0.13,
          crown: 0.03
        },
        strips: [
          { z0: 2.02, z1: 2.42, k0: (z) => lerp(8.3, 8.8, (z - 2.02) / 0.4), k1: (z) => lerp(9.5, 9.7, (z - 2.02) / 0.4), mat: 'head' },
          { z0: 2.38, z1: 2.53, k0: 3.4, k1: 6.0, mat: 'trim' },
          ...SEAMS([0.92])
        ],
        rear: { inner: 0.38, hO: 0.085, hI: 0.026, pillar: [0.08, 0.48], hatch: true }
      };
    case 'cybercab':
      return {
        color: 0xc9b27a,
        seat: 0xc9ccd1,
        style: 'cover',
        mirrors: false,
        rows: 1,
        wheel: false,
        bigScreen: true,
        wx: 0.8,
        spec: {
          L: 4.2,
          HW: 0.95,
          R: 0.36,
          tw: 0.24,
          arches: [1.42, -1.43],
          top: [[-2.1, 0.86], [-2.08, 0.935], [-2.02, 0.93], [-1.98, 0.92], [-0.5, 0.92], [0.5, 0.89], [0.78, 0.87], [1.4, 0.76], [1.85, 0.63], [2.1, 0.48]],
          floor: [[-2.1, 0.37], [-1.95, 0.23], [-1.7, 0.18], [1.7, 0.18], [1.95, 0.22], [2.1, 0.34]],
          // 물방울처럼 앞쪽이 높고 뒤 끝까지 길게 내려오는 지붕(2인승 로보택시)
          roof: [[-1.98, 0.92], [-1.6, 1.05], [-1.0, 1.23], [-0.35, 1.33], [0.12, 1.31], [0.5, 1.12], [0.78, 0.87]],
          g0: -1.98,
          g1: 0.78,
          noseZc: 1.5,
          noseN: 2.2,
          tailZc: -1.75,
          tailN: 4.4,
          roofHW: 0.58,
          shoulder: 0.11,
          crown: 0.03
        },
        strips: [
          // 앞·뒤를 가로지르는 빛 띠(사이버캡의 특징)
          { z0: 1.98, z1: 2.03, k0: 10.2, k1: 19.8, mat: 'head', mode: 'across' },
          { z0: 2.0, z1: 2.1, k0: 3.6, k1: 6.0, mat: 'trim' },
          ...SEAMS([0.62, -0.62], 3.4, 11.6)
        ],
        rear: { inner: 0, hO: 0.032, hI: 0.032, bar: true, pillar: [0.14, 0.8], hatch: true }
      };
  }
}

// ───────── 사이버트럭(각진 스테인리스) ─────────

function buildCybertruck(): CarModel {
  const m = makeMats(0, 0x1b1c1f, true);
  const L = 5.68;
  const HW = 1.015;
  const R = 0.44;
  const tw = 0.33;
  const zf = 1.88;
  const zr = -1.93;
  const zA = -0.1; // 지붕 꼭짓점
  const zBed = -0.95; // 짐칸 앞 끝
  const top = (z: number): number => (z >= zA ? lerp(1.79, 1.03, (z - zA) / (L / 2 - zA)) : lerp(1.79, 1.19, (zA - z) / (zA + L / 2)));
  const floor = spline([
    [-2.84, 0.64],
    [-2.6, 0.45],
    [2.42, 0.45],
    [2.7, 0.74],
    [2.84, 0.99]
  ]);
  const hwAt = (z: number): number => HW - Math.max(0, z - 2.6) * 0.45;
  const arch = (z: number): number => {
    let y = -1;
    for (const za of [zf, zr]) {
      const d = Math.abs(z - za);
      if (d <= 0.3) y = Math.max(y, 0.99);
      else if (d <= 0.66) y = Math.max(y, lerp(0.99, 0.54, (d - 0.3) / 0.36));
    }
    return y;
  };
  const frame = (z: number): { hw: number; yt: number; yf: number; yb: number; ybl: number; xt: number } => {
    const hw = hwAt(z);
    const yt = top(z);
    const yf = Math.min(floor(z), yt - 0.03);
    const yb = Math.min(Math.max(yf, arch(z)), yt - 0.05);
    const ybl = Math.max(yb + 0.06, Math.min(1.13, yt - 0.035));
    const xt = hw - (0.05 + 0.26 * clamp((yt - ybl) / 0.6, 0, 1));
    return { hw, yt, yf, yb, ybl, xt };
  };
  const ring = (z: number): P[] => {
    const f = frame(z);
    const xn = f.hw - (tw + 0.1);
    return mirrorClosed([
      [0, f.yf],
      [xn, f.yf],
      [xn, f.yb],
      [f.hw - 0.035, f.yb],
      [f.hw, Math.min(f.yb + 0.045, f.ybl - 0.01)],
      [f.hw, f.ybl],
      [f.hw - 0.025, Math.min(f.ybl + 0.03, f.yt - 0.002)],
      [f.xt, f.yt],
      [0, f.yt]
    ]);
  };
  const N = 16;
  const must: number[] = [zA, zBed, zBed - 0.002];
  for (const za of [zf, zr]) for (const d of [-0.66, -0.663, -0.3, 0.3, 0.66, 0.663]) must.push(za + d);
  const zs = samples(-L / 2, L / 2, 0.06, must);
  const group = new THREE.Group();
  group.name = 'car-cybertruck';
  const bodyG = new THREE.Group();
  group.add(bodyG);
  const keep = (i: number, k: number): boolean => !(zs[i + 1]! <= zBed + 1e-6 && k >= 7 && k < 9);
  mesh(loft(zs, ring, { closed: true, flat: true, capStart: true, capEnd: true, keep }), m.paint, bodyG);
  // 짙은 유리: 앞 유리 + 유리 지붕(하나로 이어진 비탈), 옆 창
  const wz = samples(-0.9, 1.05, 0.05, [zA]);
  mesh(loft(samples(-0.88, 1.12, 0.05, [zA]), (z) => ringSub(ring(z), 7.06, 8.94, 4), { flat: true, offset: 0.004 }), m.trim, bodyG);
  for (const side of [0, 1]) {
    const k0 = side ? N - 6.92 : 6.12;
    const k1 = side ? N - 6.12 : 6.92;
    mesh(loft(wz, (z) => ringSub(ring(z), k0, k1, 1), { flat: true, offset: 0.004 }), m.trim, bodyG);
  }
  // 회색 플라스틱 덮개(문턱·바퀴 아치 둘레)
  const clad = (z: number): number => {
    let k = 4.2;
    for (const za of [zf, zr]) k = Math.max(k, 4.2 + 0.45 * clamp(1 - Math.abs(z - za) / 0.9, 0, 1));
    return k;
  };
  const czs = samples(-2.82, 2.62, 0.04, must.filter((z) => z > -2.82 && z < 2.62));
  const cladMat = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.9, metalness: 0.05 });
  for (const side of [0, 1]) {
    mesh(loft(czs, (z) => (side ? ringSub(ring(z), N - clad(z), N - 3, 2) : ringSub(ring(z), 3, clad(z), 2)), { flat: true, offset: 0.012 }), cladMat, bodyG);
  }
  // 앞·뒤 가로 빛 띠
  const fb = new THREE.Mesh(new THREE.BoxGeometry(hwAt(2.8) * 2 - 0.1, 0.022, 0.05), m.head);
  fb.position.set(0, top(2.8) - 0.004, 2.8);
  fb.rotation.x = Math.atan2(1.79 - 1.03, L / 2 - zA);
  bodyG.add(fb);
  // 뒷면: 위 끝 가로 빛 띠(옆으로 살짝 감김) + 검은 틀, 뒷문 틈선, 아래 검은 범퍼·번호판·반사기
  const zBk = -L / 2;
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material): void => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    b.position.set(x, y, z);
    bodyG.add(b);
  };
  box(HW * 2 - 0.03, 0.072, 0.012, 0, 1.098, zBk - 0.004, m.trim);
  box(HW * 2 - 0.05, 0.044, 0.012, 0, 1.098, zBk - 0.009, m.tail);
  for (const sx of [-1, 1]) {
    box(0.012, 0.044, 0.16, sx * (HW + 0.004), 1.098, zBk + 0.08, m.tail);
    // 뒷문 옆 틈선(세로)
    box(0.009, 0.4, 0.006, sx * (HW - 0.05), 0.86, zBk - 0.004, m.trim);
    // 반사기
    box(0.16, 0.03, 0.008, sx * (HW - 0.22), 0.585, zBk - 0.124, m.refl);
  }
  // 뒷문 아래 틈선(가로)
  box(HW * 2 - 0.1, 0.009, 0.006, 0, 0.665, zBk - 0.004, m.trim);
  // 아래 범퍼(회색 플라스틱 덮개 색) + 번호판
  box(HW * 2 - 0.1, 0.17, 0.24, 0, 0.56, zBk, cladMat);
  box(0.46, 0.17, 0.008, 0, 0.6, zBk - 0.124, m.trim);
  box(0.42, 0.135, 0.008, 0, 0.6, zBk - 0.13, m.plate);
  // 짐칸 통(검은 바닥재)
  const tub = new THREE.Group();
  const bl = zBed - 0.02 - (-L / 2 + 0.06);
  const bz = (zBed - 0.02 + (-L / 2 + 0.06)) / 2;
  const bw = HW * 2 - 0.22;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(bw, bl), m.dark);
  fl.rotation.x = -Math.PI / 2;
  fl.position.set(0, 0.95, bz);
  tub.add(fl);
  for (const sx of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(bl, 0.32), m.dark);
    wall.rotation.y = (-sx * Math.PI) / 2;
    wall.position.set((sx * bw) / 2, 1.11, bz);
    tub.add(wall);
  }
  for (const [z, ry, h] of [
    [zBed - 0.02, Math.PI, 0.6],
    [-L / 2 + 0.06, 0, 0.2]
  ] as const) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(bw, h), m.dark);
    wall.rotation.y = ry;
    wall.position.set(0, 0.95 + h / 2, z);
    tub.add(wall);
  }
  bodyG.add(tub);
  // 짐칸 덮개: 비탈을 따라 놓인 조각들(열면 앞쪽 통 안으로 말려 들어감)
  const nS = 18;
  const z0 = zBed;
  const z1 = -L / 2 + 0.02;
  const slope = Math.atan2(top(z0) - top(z1), z0 - z1);
  const segL = Math.hypot(z0 - z1, top(z0) - top(z1)) / nS;
  const slat = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x1a1c20, metalness: 0.6, roughness: 0.42 }), nS);
  slat.name = 'tonneau';
  const tmp = new THREE.Object3D();
  const setSlats = (k: number): void => {
    const S = segL * nS;
    for (let i = 0; i < nS; i++) {
      const s0 = (i + 0.5) * segL - k * S;
      const z = z0 - s0 * Math.cos(slope);
      const y = top(z) - 0.005;
      const w = frame(z).xt * 2 - 0.01;
      tmp.position.set(0, y, z);
      tmp.rotation.set(slope, 0, 0);
      tmp.scale.set(s0 < 0 ? 0.0001 : w, 0.018, segL * 0.97);
      tmp.updateMatrix();
      slat.setMatrixAt(i, tmp.matrix);
    }
    slat.instanceMatrix.needsUpdate = true;
  };
  setSlats(0);
  group.add(slat);
  const can = new THREE.Mesh(new THREE.BoxGeometry(frame(zBed).xt * 2 - 0.04, 0.16, 0.22), m.dark);
  can.position.set(0, top(zBed) - 0.12, zBed - 0.1);
  bodyG.add(can);
  // 거울
  for (const sx of [-1, 1]) {
    const mr = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.16), m.paint);
    mr.position.set(sx * (HW + 0.12), 1.2, 0.85);
    bodyG.add(mr);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.05), m.trim);
    arm.position.set(sx * (HW + 0.05), 1.17, 0.88);
    bodyG.add(arm);
  }
  // 실내
  const interior = buildInterior(m, { floor: 0.48, belt: 1.13, cowl: 0.95, halfW: HW - 0.16, rows: 2, wheel: true, bigScreen: true, front: -0.1, back: -0.95 });
  interior.traverse((o) => {
    // 사이버트럭 운전대는 위가 납작한 요크형 — 고리를 납작하게
    if ((o as THREE.Mesh).geometry instanceof THREE.TorusGeometry) o.scale.set(1.2, 0.75, 1);
  });
  interior.visible = false;
  group.add(interior);
  // 바퀴
  const wheels: THREE.Object3D[] = [];
  const frontWheels: THREE.Object3D[] = [];
  const pivots: THREE.Object3D[] = [];
  [zf, zr].forEach((za, ai) => {
    for (const sx of [1, -1]) {
      const w = makeWheel(m, R, tw, 'hex', sx * (HW - tw / 2 - 0.04), za, sx < 0);
      group.add(w.pivot);
      wheels.push(w.spin);
      pivots.push(w.pivot);
      if (ai === 0) frontWheels.push(w.pivot);
    }
  });
  mergeByMaterial(bodyG);
  mergeByMaterial(interior);
  group.userData.keep = [...pivots, slat];
  group.userData.moving = [slat];
  const dims: CarDims = { L, W: HW * 2, H: 1.79, R, tw, zf, zr: [zr], wx: HW - tw / 2 - 0.04, floorY: 0.45, cowl: 0.95 };
  group.userData.mats = m;
  group.userData.clad = cladMat;
  return { group, wheels, frontWheels, body: [m.paint], length: L, dims, tonneau: setSlats, interior };
}

// ───────── 세미(트랙터) ─────────

function buildSemi(color?: number): CarModel {
  const m = makeMats(color ?? 0xeef0f2, 0x1b1c1f, false);
  const L = 6.5;
  const R = 0.52;
  const zf = 2.15;
  const zr = [-1.25, -2.55];
  const spec: SedanSpec = {
    L,
    HW: 1.25,
    R,
    tw: 0.3,
    arches: [zf],
    top: [[0.45, 3.86], [1.15, 3.9], [1.6, 3.78], [2.0, 3.3], [2.45, 2.55], [2.8, 1.9], [3.05, 1.5], [3.25, 1.1]],
    floor: [[0.45, 0.62], [2.95, 0.62], [3.15, 0.46], [3.25, 0.56]],
    g0: 0,
    g1: 0,
    noseZc: 2.55,
    noseN: 2.4,
    tailZc: -99,
    tailN: 3,
    roofHW: 1.0,
    shoulder: 0.34,
    crown: 0.05,
    capTail: true,
    zStart: 0.45,
    tumble: 0.14
  };
  const shp = sedanShape(spec);
  const group = new THREE.Group();
  group.name = 'car-semi';
  const bodyG = new THREE.Group();
  group.add(bodyG);
  const N = 30;
  mesh(loft(shp.zs, shp.lower, { closed: true, capStart: true }), m.paint, bodyG);
  const strips: Strip[] = [
    // 둘러싼 앞 유리와 옆 창(검은 유리)
    // 둘러싼 앞 유리: 위(지붕 끝)와 아래(코)에 차체 색 테를 남긴다
    { z0: 1.74, z1: 2.7, k0: (z) => lerp(10.2, 8.1, clamp((z - 1.74) / 0.9, 0, 1)), k1: (z) => N - lerp(10.2, 8.1, clamp((z - 1.74) / 0.9, 0, 1)), mat: 'trim', mode: 'across', off: 0.006 },
    // 옆 문 창(앞 유리 바로 뒤)
    { z0: 1.08, z1: 1.66, k0: 6.7, k1: 8.5, mat: 'trim', off: 0.006 },
    // 문 아래 발판 홈
    { z0: 0.98, z1: 1.62, k0: 4.2, k1: 4.45, mat: 'trim', off: 0.005 },
    { z0: 2.98, z1: 3.2, k0: 5.4, k1: 6.6, mat: 'head' },
    { z0: 3.12, z1: 3.17, k0: 7.2, k1: N - 7.2, mat: 'head', mode: 'across' },
    ...SEAMS([1.7, 0.98], 3.8, 8.9)
  ];
  for (const st of strips) strip(shp.lower, shp.zs, st, N).forEach((g) => mesh(g, m[st.mat], bodyG));
  // 앞 바퀴 아치 덮개
  {
    const Ra = R + 0.06;
    for (const sx of [-1, 1]) {
      const hw = spec.HW * shp.plan(zf);
      const xn = Math.max(hw * 0.45, hw - (spec.tw + 0.1));
      const liner = new THREE.Mesh(new THREE.CylinderGeometry(Ra - 0.008, Ra - 0.008, hw - xn, 28, 1, true, 0, Math.PI), m.dark);
      liner.rotation.z = Math.PI / 2;
      liner.position.set((sx * (xn + hw)) / 2, R, zf);
      bodyG.add(liner);
    }
  }
  // 차대: 세로 틀 2개, 배터리 상자, 옆 바람막이, 연결판(제5륜)
  const frameMat = m.dark;
  for (const sx of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 3.75), frameMat);
    rail.position.set(sx * 0.46, 0.98, -1.35);
    bodyG.add(rail);
    // 옆 바람막이(둥근 판) — 앞바퀴 뒤에서 뒤 차축 앞까지
    const sk = new THREE.Shape();
    sk.moveTo(-0.62, 0.36);
    sk.lineTo(1.5, 0.36);
    sk.quadraticCurveTo(1.62, 0.36, 1.62, 0.5);
    sk.lineTo(1.62, 1.2);
    sk.lineTo(-0.62, 1.2);
    sk.quadraticCurveTo(-0.7, 1.2, -0.7, 1.1);
    sk.lineTo(-0.7, 0.46);
    sk.quadraticCurveTo(-0.7, 0.36, -0.62, 0.36);
    const skg = new THREE.ExtrudeGeometry(sk, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 6 });
    skg.rotateY(-Math.PI / 2);
    const skirt = new THREE.Mesh(skg, m.paint);
    skirt.position.set(sx * 1.2 + (sx > 0 ? 0.035 : 0.015), 0, 0);
    bodyG.add(skirt);
    // 운전실 뒤 옆 날개(바람 틈 막이): 운전실 뒷모서리에서 뒤로 뻗는 둥근 판(위로 갈수록 좁아지는 옆면을 따라)
    const fin = new THREE.Shape();
    fin.moveTo(0, 0);
    fin.lineTo(0.62, 0.15);
    fin.quadraticCurveTo(0.7, 1.5, 0.55, 2.7);
    fin.lineTo(0, 2.85);
    fin.closePath();
    const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 10 });
    fg.rotateY(Math.PI / 2);
    const ext = new THREE.Mesh(fg, m.paint);
    ext.position.set(sx * 1.2 - 0.02, 0.98, 0.47);
    ext.rotation.z = sx * 0.06;
    bodyG.add(ext);
    // 발판(문 아래 두 칸)
    for (const [y, d] of [[0.5, 0.2], [0.82, 0.14]] as const) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.5), m.dark);
      step.position.set(sx * (1.25 - d * 0.2), y, 1.32);
      bodyG.add(step);
    }
    // 흙받기
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.6, 0.02), m.dark);
    flap.position.set(sx * 0.95, 0.6, -3.18);
    bodyG.add(flap);
    // 뒤 바퀴 위 반원 덮개
    for (const z of zr) {
      const fen = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.07, R + 0.07, 0.66, 24, 1, true, 0, Math.PI), m.dark);
      fen.rotation.z = Math.PI / 2;
      fen.position.set(sx * 0.93, R, z);
      bodyG.add(fen);
    }
  }
  const batt = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 2.2), m.trim);
  batt.position.set(0, 0.72, 0.35);
  bodyG.add(batt);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 1.0), m.trim);
  deck.position.set(0, 1.14, -0.3);
  bodyG.add(deck);
  const fifth = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.08, 32), new THREE.MeshStandardMaterial({ color: 0x2a2d31, metalness: 0.7, roughness: 0.4 }));
  fifth.position.set(0, 1.16, -1.9);
  bodyG.add(fifth);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.5), m.dark);
  slot.position.set(0, 1.205, -2.1);
  bodyG.add(slot);
  // 실내(가운데 운전석)
  const interior = new THREE.Group();
  const seat = new THREE.Mesh(seatGeo(0.6), m.seat);
  seat.position.set(0, 1.55, 1.35);
  interior.add(seat);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.022, 8, 36), m.trim);
  wheel.position.set(0, 2.25, 1.85);
  wheel.rotation.x = 0.5;
  interior.add(wheel);
  for (const sx of [-1, 1]) {
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.24), m.screen);
    scr.position.set(sx * 0.34, 2.3, 1.95);
    scr.rotation.set(-0.3, Math.PI + sx * 0.35, 0);
    interior.add(scr);
  }
  interior.visible = false;
  group.add(interior);
  // 바퀴(앞 1축 + 뒤 2축 이중 타이어)
  const wheels: THREE.Object3D[] = [];
  const frontWheels: THREE.Object3D[] = [];
  const pivots: THREE.Object3D[] = [];
  for (const sx of [1, -1]) {
    const w = makeWheel(m, R, 0.3, 'steel', sx * 1.04, zf, sx < 0);
    group.add(w.pivot);
    wheels.push(w.spin);
    frontWheels.push(w.pivot);
    pivots.push(w.pivot);
    for (const z of zr) {
      const r = makeWheel(m, R, 0.28, 'steel', sx * 1.08, z, sx < 0, 0.31);
      group.add(r.pivot);
      wheels.push(r.spin);
      pivots.push(r.pivot);
    }
  }
  // 이중 타이어는 도는 묶음(spin) 안에서 합친다 — pivot 으로 합치면 바퀴가 돌지 않는다
  for (const w of wheels) mergeByMaterial(w);
  mergeByMaterial(bodyG);
  group.userData.keep = pivots;
  group.userData.moving = [];
  const dims: CarDims = { L, W: 2.5, H: 3.9, R, tw: 0.3, zf, zr, wx: 1.04, floorY: 0.62, cowl: 2.0 };
  group.userData.mats = m;
  return { group, wheels, frontWheels, body: [m.paint], length: L, dims, interior };
}

/**
 * 그리기 호출 줄이기: 검은 부품(트림·안쪽 덮개·타이어·플라스틱)은 「검은 묶음」 하나, 등·화면은 「빛 묶음」 하나로
 * 바꾸고(꼭짓점 색으로 구분) 차체 전체를 재질별로 다시 합친다. 바퀴·문·덮개·실내는 따로 움직이므로 남긴다.
 */
function unify(car: CarModel): void {
  const g = car.group;
  const m = g.userData.mats as Mats;
  const table = new Map<THREE.Material, [THREE.Material, number, number, number]>([
    [m.trim, [m.black, 0.004, 0.0045, 0.005]],
    [m.dark, [m.black, 0.008, 0.0085, 0.009]],
    [m.tire, [m.black, 0.012, 0.012, 0.013]],
    [m.plate, [m.black, 0.5, 0.51, 0.53]],
    [m.refl, [m.black, 0.2, 0.008, 0.012]],
    [m.head, [m.lights, 1.4, 1.5, 1.6]],
    [m.tail, [m.lights, 1.2, 0.01, 0.03]],
    [m.screen, [m.lights, 0.25, 0.45, 0.85]]
  ]);
  const clad = g.userData.clad as THREE.Material | undefined;
  if (clad) table.set(clad, [m.black, 0.045, 0.047, 0.052]);
  g.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const e = table.get(mesh.material as THREE.Material);
    if (!e) return;
    const [mat, r, gg, b] = e;
    const n = mesh.geometry.getAttribute('position').count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([r, gg, b], i * 3);
    mesh.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
    mesh.material = mat;
  });
  for (const k of table.keys()) k.dispose();
  const keep = [...((g.userData.keep as THREE.Object3D[]) ?? []), car.interior];
  mergeByMaterial(g, keep);
  mergeByMaterial(car.interior);
  // 바퀴는 도는 묶음(spin) 안에서만 합친다(pivot 으로 합치면 spin 이 비어 바퀴가 돌지 않는다)
  for (const w of car.wheels) mergeByMaterial(w);
  delete g.userData.mats;
  delete g.userData.clad;
}

/** 차 한 대 */
export function buildCar(id: CarId, opts?: { color?: number }): CarModel {
  let car: CarModel;
  if (id === 'cybertruck') car = buildCybertruck();
  else if (id === 'semi') car = buildSemi(opts?.color);
  else car = buildSedan(id, sedanCfg(id), opts?.color);
  unify(car);
  car.group.traverse((o) => {
    const mm = o as THREE.Mesh;
    if (mm.isMesh && !(mm.material as THREE.Material).transparent) {
      mm.castShadow = true;
      mm.receiveShadow = true;
    }
  });
  return car;
}

/** 치수만(모델을 만들지 않고) */
export function carDims(id: CarId): CarDims {
  const c = buildCar(id);
  const d = c.dims;
  c.group.traverse((o) => {
    const mm = o as THREE.Mesh;
    if (mm.geometry) mm.geometry.dispose();
    const mat = mm.material;
    if (mat) (Array.isArray(mat) ? mat : [mat]).forEach((x) => x.dispose());
  });
  return d;
}

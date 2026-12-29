// 꼴 도우미 — 색칠한 기하(paint·join), 막대·원기둥, 그리고 한 번에 그리는 막대 무리(Rods)와 화살표 무리(Arrows).
// 함께 움직이는 덩어리는 꼭짓점 색(paint)으로 칠해 재질 하나(c.M.vc)로 합친다 — 덩어리 하나 = 그리기 호출 하나.
// 힘에 따라 색·굵기·자리가 바뀌는 부재는 Rods 하나(그리기 호출 1), 힘 화살표는 Arrows 하나(그리기 호출 2)로 그린다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FORCE_PULL, FORCE_PUSH } from '../../registry';

export type V2 = [number, number];
export type V3 = [number, number, number];
export const TAU = Math.PI * 2;

/** 모형 색. 붉은색과 푸른색은 힘(눌림·당김)에만 쓴다 — 짐·물·땅은 다른 색으로 */
export const COL = {
  steel: 0xb4bcc4,
  dark: 0x4c535b,
  idle: 0x98a1aa,
  concrete: 0xc9c6bd,
  stone: 0xa89f8f,
  stoneDark: 0x7d7568,
  rock: 0x8b8378,
  soil: 0xa98258,
  soilDark: 0x7d5c3c,
  clay: 0x6e5b4c,
  sand: 0xd8c08c,
  grass: 0x7fae72,
  water: 0x57b7b5,
  white: 0xeef1f4,
  wood: 0xb98650,
  woodDark: 0x7a5230,
  black: 0x2c2f33,
  green: 0x4fa860,
  gold: 0xf2c230,
  brick: 0xb77a5a,
  iron: 0x59605f,
  person: 0x3f8f6b,
  car: 0xe0a23a,
  train: 0x6f5bb5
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

export function join(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(list, false) ?? new THREE.BufferGeometry();
  for (const p of list) p.dispose();
  return g;
}

export const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
/** 축 = z 원기둥 */
export const cylZ = (r: number, len: number, x = 0, y = 0, z = 0, seg = 28): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2).translate(x, y, z);
/** 축 = x 원기둥 */
export const cylX = (r: number, len: number, x = 0, y = 0, z = 0, seg = 28): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2).translate(x, y, z);
/** 축 = y 원기둥 */
export const cylY = (r: number, len: number, x = 0, y = 0, z = 0, seg = 28): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).translate(x, y, z);
export const ball = (r: number, x = 0, y = 0, z = 0, seg = 18): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)).translate(x, y, z);

/** 평면(x, y) 꼴을 z 로 d 만큼 두껍게(가운데가 z) */
export function slab(pts: V2[], d: number, z = 0, holes: V2[][] = []): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, z - d / 2);
}

/** 원 둘레의 점들(구멍 내기용) */
export const ringPts = (r: number, x: number, y: number, n = 40): V2[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]);

/** 두 점을 잇는 둥근 막대 */
export function rodG(a: V3, b: V3, r: number, seg = 10): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const g = new THREE.CylinderGeometry(r, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return g;
}

// ───────── 힘의 색 ─────────

const UP = new THREE.Vector3(0, 1, 0);
const C_IDLE = new THREE.Color(COL.idle);
const C_PUSH = new THREE.Color(FORCE_PUSH);
const C_PULL = new THREE.Color(FORCE_PULL);
/** 밖에서 미는 힘(짐·물·무게)의 색 — 눌림·당김과 헷갈리지 않게 노랑 */
export const C_LOAD = new THREE.Color(0xf2b52a);
export { C_PUSH, C_PULL, C_IDLE };

/** 힘 f(− 눌림, + 당김, 크기 0~1)를 색으로. 힘이 없으면 회색 */
export function forceColor(f: number, out = new THREE.Color()): THREE.Color {
  const k = Math.min(1, Math.abs(f) * 1.6);
  return out.copy(C_IDLE).lerp(f < 0 ? C_PUSH : C_PULL, Math.abs(f) < 0.02 ? 0 : 0.5 + 0.5 * k);
}

// ───────── 막대 무리 ─────────

const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const va = new THREE.Vector3();
const vb = new THREE.Vector3();
const vd = new THREE.Vector3();
const vs = new THREE.Vector3();
const qq = new THREE.Quaternion();
const mm = new THREE.Matrix4();

/** 자리·굵기·색이 바뀌는 막대 n 개를 그리기 호출 하나로. 쓰지 않는 막대는 hide */
export class Rods {
  readonly mesh: THREE.InstancedMesh;
  /** at·span = 막대들이 놓이는 곳의 가운데와 반지름(화면 밖이면 그리지 않게) */
  constructor(readonly n: number, mat: THREE.Material, at: V3, span: number, seg = 8, square = false) {
    const g = square ? new THREE.BoxGeometry(1.7, 1, 1.7) : new THREE.CylinderGeometry(1, 1, 1, seg);
    this.mesh = new THREE.InstancedMesh(g, mat, n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) {
      this.mesh.setMatrixAt(i, HIDE);
      this.mesh.setColorAt(i, C_IDLE);
    }
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(...at), span);
  }
  /** rz = 앞뒤(z) 굵기가 다를 때(위아래로 얇고 앞뒤로 넓은 상판 같은 것) */
  set(i: number, a: V3, b: V3, r: number, color: THREE.Color, rz = r): void {
    va.set(...a);
    vb.set(...b);
    vd.copy(vb).sub(va);
    const len = vd.length();
    if (len < 1e-4 || r <= 0) return this.hide(i);
    qq.setFromUnitVectors(UP, vd.divideScalar(len));
    mm.compose(va.add(vb).multiplyScalar(0.5), qq, vs.set(r, len, rz));
    this.mesh.setMatrixAt(i, mm);
    this.mesh.setColorAt(i, color);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
  hide(i: number): void {
    this.mesh.setMatrixAt(i, HIDE);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  hideFrom(i: number): void {
    for (let k = i; k < this.n; k++) this.hide(k);
  }
}

// ───────── 화살표 무리 ─────────

/** 화살표 n 개(몸통 + 머리)를 그리기 호출 둘로. begin → add … → end 로 매번 새로 놓는다 */
export class Arrows {
  readonly group = new THREE.Group();
  private shaft: THREE.InstancedMesh;
  private head: THREE.InstancedMesh;
  private i = 0;
  constructor(readonly n: number, mat: THREE.Material, at: V3, span: number, private r = 0.014) {
    this.shaft = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8), mat, n);
    this.head = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 12), mat, n);
    this.group.name = 'br:arrow';
    for (const m of [this.shaft, this.head]) {
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.boundingSphere = new THREE.Sphere(new THREE.Vector3(...at), span);
      m.renderOrder = 2;
      this.group.add(m);
    }
    this.begin();
    this.end();
  }
  begin(): void {
    this.i = 0;
  }
  /** 화살표 하나(머리가 b 쪽). k = 굵기 곱 */
  add(a: V3, b: V3, color: THREE.Color, k = 1): void {
    if (this.i >= this.n) return;
    va.set(...a);
    vb.set(...b);
    vd.copy(vb).sub(va);
    const len = vd.length();
    if (len < 0.015) return;
    vd.divideScalar(len);
    const r = this.r * k;
    const hl = Math.min(r * 4.4, len * 0.6);
    qq.setFromUnitVectors(UP, vd);
    mm.compose(vs.copy(va).addScaledVector(vd, (len - hl) / 2), qq, new THREE.Vector3(r, len - hl, r));
    this.shaft.setMatrixAt(this.i, mm);
    mm.compose(vs.copy(va).addScaledVector(vd, len - hl / 2), qq, new THREE.Vector3(r * 2.5, hl, r * 2.5));
    this.head.setMatrixAt(this.i, mm);
    this.shaft.setColorAt(this.i, color);
    this.head.setColorAt(this.i, color);
    this.i++;
  }
  /**
   * 부재 하나가 받는 힘을 화살표 한 쌍으로: 눌림(f < 0) = 붉은 화살표 둘이 가운데로 마주 봄, 당김(f > 0) = 푸른 화살표 둘이 양 끝으로 벌어짐.
   * dz = 부재 앞으로 띄우는 거리
   */
  pair(a: V3, b: V3, f: number, dz = 0.05, k = 1): void {
    if (Math.abs(f) < 0.03) return;
    const L = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + dz];
    if (f < 0) {
      this.add(L(0.1), L(0.45), C_PUSH, k);
      this.add(L(0.9), L(0.55), C_PUSH, k);
    } else {
      this.add(L(0.46), L(0.1), C_PULL, k);
      this.add(L(0.54), L(0.9), C_PULL, k);
    }
  }
  end(): void {
    for (const m of [this.shaft, this.head]) {
      // 색 묶음은 늘 있어야 한다(없다가 생기면 셰이더를 다시 엮는다)
      if (!m.instanceColor) for (let k = 0; k < this.n; k++) m.setColorAt(k, C_IDLE);
      for (let k = this.i; k < this.n; k++) m.setMatrixAt(k, HIDE);
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor!.needsUpdate = true;
    }
    this.group.visible = this.i > 0;
  }
}

// ───────── 힘 길 구슬 ─────────

/** 짐의 무게가 땅까지 가는 길을 따라 흐르는 노란 구슬(그리기 호출 1) */
export class Beads {
  readonly mesh: THREE.InstancedMesh;
  constructor(readonly n: number, mat: THREE.Material, at: V3, span: number, private r = 0.017) {
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), mat, n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) {
      this.mesh.setMatrixAt(i, HIDE);
      this.mesh.setColorAt(i, C_LOAD);
    }
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(...at), span);
    this.mesh.renderOrder = 2;
  }
  /** 길마다 간격 gap 으로 구슬을 놓고 t 에 따라 흘린다. 길이 비면 모두 숨긴다 */
  set(paths: readonly V3[][], t: number, gap = 0.16, speed = 0.28): void {
    let i = 0;
    for (const p of paths) {
      const lens = p.slice(1).map((q, k) => Math.hypot(q[0] - p[k]![0], q[1] - p[k]![1], q[2] - p[k]![2]));
      const total = lens.reduce((a, b) => a + b, 0);
      for (let s = (t * speed) % gap; s < total && i < this.n; s += gap) {
        let k = 0;
        let d = s;
        while (k < lens.length - 1 && d > lens[k]!) d -= lens[k++]!;
        const u = Math.min(1, d / Math.max(1e-6, lens[k]!));
        const [a, b] = [p[k]!, p[k + 1]!];
        mm.makeScale(this.r, this.r, this.r).setPosition(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u);
        this.mesh.setMatrixAt(i++, mm);
      }
    }
    this.mesh.visible = i > 0;
    for (; i < this.n; i++) this.mesh.setMatrixAt(i, HIDE);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ───────── 짐 ─────────

/** 짐 셋(0 사람 · 1 자동차 · 2 기차). 바닥이 y = 0, 가운데가 x = 0. s = 크기 곱 */
export function loadG(kind: number, s = 1): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  const wheels = (xs: number[], r: number, w: number): void => {
    for (const x of xs) for (const z of [-w, w]) list.push(paint(cylZ(r, 0.02, x, r, z, 14), COL.black));
  };
  if (kind === 0) {
    for (const x of [-0.07, 0, 0.07]) list.push(paint(cylY(0.016, 0.07, x, 0.035, 0, 10), COL.person), paint(ball(0.015, x, 0.085, 0, 10), 0xe3b48c));
  } else if (kind === 1) {
    list.push(paint(box(0.2, 0.045, 0.09, 0, 0.045, 0), COL.car), paint(box(0.11, 0.04, 0.08, -0.01, 0.087, 0), COL.white));
    wheels([-0.06, 0.06], 0.02, 0.04);
  } else {
    for (const x of [-0.21, 0, 0.21]) {
      list.push(paint(box(0.195, 0.09, 0.1, x, 0.075, 0), x > 0.1 ? COL.gold : COL.train), paint(box(0.15, 0.03, 0.104, x, 0.09, 0), 0x2f3a4a));
      wheels([x - 0.06, x + 0.06], 0.02, 0.045);
    }
  }
  const g = join(list);
  return s === 1 ? g : g.scale(s, s, s);
}

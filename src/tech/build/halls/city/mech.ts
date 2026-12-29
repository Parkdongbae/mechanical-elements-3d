// 꼴 도우미 — 색칠한 기하(paint·join), 막대·원기둥, 그리고 한 번에 그리는 막대 무리(Rods)·화살표 무리(Arrows)·구슬 무리(Beads).
// 함께 움직이는 덩어리는 꼭짓점 색(paint)으로 칠해 재질 하나(c.M.vc)로 합친다 — 덩어리 하나 = 그리기 호출 하나.
// 자리·굵기·색이 바뀌는 막대(줄·부재)는 Rods 하나(그리기 호출 1), 화살표는 Arrows 하나(그리기 호출 2), 흐르는 것은 Beads 하나(그리기 호출 1).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FORCE_PULL, FORCE_PUSH } from '../../registry';

export type V2 = [number, number];
export type V3 = [number, number, number];
export const TAU = Math.PI * 2;

/** 모형 색. 붉은색과 푸른색은 힘(눌림·당김)에만 쓴다 */
export const COL = {
  wood: 0xb98650,
  woodLight: 0xd3a56c,
  woodDark: 0x7a5230,
  stone: 0xa89f8f,
  stoneLight: 0xc4bcab,
  stoneDark: 0x7d7568,
  soil: 0xa98258,
  soilDark: 0x7d5c3c,
  clay: 0xc9a273,
  plaster: 0xeee6d4,
  tile: 0x4b5054,
  tileLight: 0x6d747a,
  tileDark: 0x35393d,
  grass: 0x7fae72,
  water: 0x57b7b5,
  steel: 0xb4bcc4,
  iron: 0x59605f,
  dark: 0x3c4046,
  rope: 0xd9c08a,
  white: 0xf2efe6,
  gold: 0xf2c230,
  ember: 0xf08a2c,
  smoke: 0x9aa0a6,
  person: 0x3f8f6b,
  person2: 0x8a6fb0,
  skin: 0xe3b48c,
  brick: 0xb77a5a,
  /** 물: 끌어온 물 → 맑은 물, 하수는 갈색 쪽. 푸른색(당김)과 겹치지 않게 청록으로 */
  raw: 0x8f9a5e,
  clean: 0x39c2b4,
  sewage: 0x8a6a48,
  sand: 0xd9bd7e,
  gravel: 0x8d8a82,
  concrete: 0xc3c5c4,
  concreteDark: 0x8f9594,
  glass: 0xa9cfd2,
  roof: 0x6f6a86,
  rubber: 0x33363a,
  lead: 0x7f858c,
  foam: 0xf0cf7a,
  asphalt: 0x5a5f66,
  idle: 0x98a1aa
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
export const cylZ = (r: number, len: number, x = 0, y = 0, z = 0, seg = 20): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2).translate(x, y, z);
/** 축 = x 원기둥 */
export const cylX = (r: number, len: number, x = 0, y = 0, z = 0, seg = 20): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2).translate(x, y, z);
/** 축 = y 원기둥 */
export const cylY = (r: number, len: number, x = 0, y = 0, z = 0, seg = 20): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).translate(x, y, z);
export const ball = (r: number, x = 0, y = 0, z = 0, seg = 14): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)).translate(x, y, z);

/** 평면(x, y) 꼴을 z 로 d 만큼 두껍게(가운데가 z) */
export function slab(pts: V2[], d: number, z = 0, holes: V2[][] = []): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, z - d / 2);
}

const UP = new THREE.Vector3(0, 1, 0);

/** 두 점을 잇는 둥근 막대 */
export function rodG(a: V3, b: V3, r: number, seg = 10): THREE.BufferGeometry {
  const pa = new THREE.Vector3(...a);
  const d = new THREE.Vector3(...b).sub(pa);
  const g = new THREE.CylinderGeometry(r, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

/** 두 점을 잇는 각재(단면 w × h, w = 눕힌 쪽 너비). 두 점은 수직이 아니어야 한다 */
export function beamG(a: V3, b: V3, w: number, h: number): THREE.BufferGeometry {
  const pa = new THREE.Vector3(...a);
  const pb = new THREE.Vector3(...b);
  const len = pa.distanceTo(pb);
  const m = new THREE.Matrix4().lookAt(pa, pb, UP); // z 축 = 막대 방향
  return new THREE.BoxGeometry(w, h, len).applyMatrix4(m).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

/** 사람 하나(발바닥 y = 0, 키 h). 얼굴 없이 단순하게 */
export function personG(h: number, color: number, x = 0, z = 0): THREE.BufferGeometry[] {
  const k = h / 0.4;
  return [
    paint(new THREE.CapsuleGeometry(0.05 * k, 0.13 * k, 4, 10).translate(x, 0.2 * k, z), color),
    paint(ball(0.043 * k, x, 0.355 * k, z, 12), COL.skin),
    paint(cylY(0.019 * k, 0.12 * k, x - 0.024 * k, 0.06 * k, z, 8), COL.dark),
    paint(cylY(0.019 * k, 0.12 * k, x + 0.024 * k, 0.06 * k, z, 8), COL.dark)
  ];
}

/** 불꽃(바닥 y = 0) */
export const flameG = (s: number, x = 0, y = 0, z = 0): THREE.BufferGeometry[] => [
  paint(new THREE.ConeGeometry(0.045 * s, 0.13 * s, 10).translate(x, y + 0.065 * s, z), COL.ember),
  paint(new THREE.ConeGeometry(0.03 * s, 0.09 * s, 10).translate(x - 0.035 * s, y + 0.045 * s, z + 0.01 * s), 0xf6a93a),
  paint(new THREE.ConeGeometry(0.028 * s, 0.08 * s, 10).translate(x + 0.036 * s, y + 0.04 * s, z - 0.01 * s), 0xf6a93a),
  paint(new THREE.ConeGeometry(0.02 * s, 0.07 * s, 8).translate(x, y + 0.036 * s, z + 0.03 * s), 0xffe08a)
];

// ───────── 힘의 색 ─────────

export const C_IDLE = new THREE.Color(COL.idle);
export const C_PUSH = new THREE.Color(FORCE_PUSH);
export const C_PULL = new THREE.Color(FORCE_PULL);
/** 밖에서 미는 힘(지붕·돌의 무게)의 색 — 눌림·당김과 헷갈리지 않게 노랑 */
export const C_LOAD = new THREE.Color(0xf2b52a);
export const C_WOOD = new THREE.Color(COL.wood);
export const C_ROPE = new THREE.Color(COL.rope);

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
  private i = 0;
  /** at·span = 막대들이 놓이는 곳의 가운데와 반지름(화면 밖이면 그리지 않게) */
  constructor(readonly n: number, mat: THREE.Material, at: V3, span: number, seg = 8) {
    this.mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, seg), mat, n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) {
      this.mesh.setMatrixAt(i, HIDE);
      this.mesh.setColorAt(i, C_IDLE);
    }
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(...at), span);
  }
  set(i: number, a: V3, b: V3, r: number, color: THREE.Color): void {
    va.set(...a);
    vb.set(...b);
    vd.copy(vb).sub(va);
    const len = vd.length();
    if (len < 1e-4 || r <= 0) return this.hide(i);
    qq.setFromUnitVectors(UP, vd.divideScalar(len));
    mm.compose(va.add(vb).multiplyScalar(0.5), qq, vs.set(r, len, r));
    this.mesh.setMatrixAt(i, mm);
    this.mesh.setColorAt(i, color);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
  hide(i: number): void {
    this.mesh.setMatrixAt(i, HIDE);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  // 매번 처음부터 다시 놓을 때: begin → line … → end
  begin(): void {
    this.i = 0;
  }
  line(pts: readonly V3[], r: number, color: THREE.Color): void {
    for (let k = 0; k + 1 < pts.length && this.i < this.n; k++) this.set(this.i++, pts[k]!, pts[k + 1]!, r, color);
  }
  end(): void {
    for (let k = this.i; k < this.n; k++) this.hide(k);
    this.mesh.visible = this.i > 0;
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
    this.group.name = 'ct:arrow';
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
      this.add(L(0.08), L(0.46), C_PUSH, k);
      this.add(L(0.92), L(0.54), C_PUSH, k);
    } else {
      this.add(L(0.46), L(0.08), C_PULL, k);
      this.add(L(0.54), L(0.92), C_PULL, k);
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

// ───────── 흐르는 구슬 ─────────

/** 꺾은선 길의 길이 */
export const pathLen = (p: readonly V3[]): number => p.slice(1).reduce((s, q, k) => s + Math.hypot(q[0] - p[k]![0], q[1] - p[k]![1], q[2] - p[k]![2]), 0);
/** 꺾은선 길에서 처음부터 d 만큼 간 자리 */
export function pathAt(p: readonly V3[], d: number): V3 {
  for (let k = 0; k + 1 < p.length; k++) {
    const [a, b] = [p[k]!, p[k + 1]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (d <= l || k + 2 === p.length) {
      const u = Math.min(1, d / Math.max(1e-6, l));
      return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
    }
    d -= l;
  }
  return p[p.length - 1]!;
}

/** 구슬 무리(그리기 호출 1) — 무게가 가는 길(노랑), 불길과 연기, 데운 물, 빗물 */
export class Beads {
  readonly mesh: THREE.InstancedMesh;
  private i = 0;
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
  begin(): void {
    this.i = 0;
  }
  put(p: V3, color: THREE.Color, k = 1): void {
    if (this.i >= this.n) return;
    const r = this.r * k;
    mm.makeScale(r, r, r).setPosition(p[0], p[1], p[2]);
    this.mesh.setMatrixAt(this.i, mm);
    this.mesh.setColorAt(this.i++, color);
  }
  /** 길을 따라 간격 gap 으로 놓고 t 에 따라 흘린다 */
  flow(p: readonly V3[], t: number, gap = 0.13, speed = 0.26, color = C_LOAD, upto = Infinity): void {
    const total = Math.min(upto, pathLen(p));
    for (let s = (t * speed) % gap; s < total; s += gap) this.put(pathAt(p, s), color);
  }
  end(): void {
    this.mesh.visible = this.i > 0;
    for (let k = this.i; k < this.n; k++) this.mesh.setMatrixAt(k, HIDE);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}

/** 상자 무리(그리기 호출 1) — 물 채운 통, 바닥판, 쌓은 층, 방 모듈. begin → put … → end 로 매번 새로 놓는다 */
export class Boxes {
  readonly mesh: THREE.InstancedMesh;
  private i = 0;
  constructor(readonly n: number, mat: THREE.Material, at: V3, span: number) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) {
      this.mesh.setMatrixAt(i, HIDE);
      this.mesh.setColorAt(i, C_IDLE);
    }
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(...at), span);
  }
  begin(): void {
    this.i = 0;
  }
  /** 가운데 자리 · 크기 · 색 · z 축 기울기 */
  put(at: V3, size: V3, color: THREE.Color, tilt = 0): void {
    if (this.i >= this.n || size[1] < 1e-4) return;
    qq.setFromAxisAngle(vd.set(0, 0, 1), tilt);
    mm.compose(va.set(...at), qq, vs.set(...size));
    this.mesh.setMatrixAt(this.i, mm);
    this.mesh.setColorAt(this.i++, color);
  }
  end(): void {
    this.mesh.visible = this.i > 0;
    for (let k = this.i; k < this.n; k++) this.mesh.setMatrixAt(k, HIDE);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}

/** 꺾은선을 따라가는 관(모서리는 공으로 메운다) */
export const pipeG = (pts: readonly V3[], r: number, color: number): THREE.BufferGeometry[] => [
  ...pts.slice(1).map((q, i) => paint(rodG(pts[i]!, q, r, 12), color)),
  ...pts.slice(1, -1).map((q) => paint(ball(r, q[0], q[1], q[2], 12), color))
];

/** 창이 난 작은 집(바닥 y, 앞면이 +z) */
export function houseG(x: number, y: number, z: number, w: number, h: number, d: number, wall: number = COL.plaster, roof: number = COL.roof): THREE.BufferGeometry[] {
  const g = [paint(box(w, h, d, x, y + h / 2, z), wall)];
  g.push(paint(slab([[-w * 0.6, 0], [w * 0.6, 0], [0, h * 0.5]], d * 1.12).translate(x, y + h, z), roof));
  g.push(paint(box(w * 0.2, h * 0.5, 0.008, x - w * 0.2, y + h * 0.25, z + d / 2 + 0.003), COL.woodDark));
  g.push(paint(box(w * 0.26, h * 0.3, 0.008, x + w * 0.2, y + h * 0.55, z + d / 2 + 0.003), COL.glass));
  return g;
}

/** 상자·도형 하나를 자리만 바꿔 여럿(그리기 호출 1). 자리는 한 번 놓고 그대로 둔다 */
export function many(geo: THREE.BufferGeometry, mat: THREE.Material, at: readonly THREE.Matrix4[]): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(geo, mat, at.length);
  at.forEach((q, i) => m.setMatrixAt(i, q));
  m.computeBoundingSphere();
  return m;
}

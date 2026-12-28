// 꼴 도우미 — 색칠한 기하(paint·join), 돌·막대·판, 한 번에 그리는 덩어리 무리(Blocks)·화살표 무리(Arrows)·무게 길 구슬(Beads)·사람들(Crew).
// 함께 움직이는 덩어리는 꼭짓점 색(paint)으로 칠해 재질 하나(c.M.vc)로 합친다 — 덩어리 하나 = 그리기 호출 하나.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FORCE_PULL, FORCE_PUSH } from '../../registry';

export type V2 = [number, number];
export type V3 = [number, number, number];
export const TAU = Math.PI * 2;

/** 모형 색. 붉은색과 푸른색은 힘(눌림·당김)에만 쓴다 — 물은 청록, 흙은 갈색으로 */
export const COL = {
  stone: 0x8d8574,
  stoneLight: 0xa79d87,
  stoneDark: 0x696153,
  lime: 0xe9e2cf,
  soil: 0xa67c52,
  soilDark: 0x7b5837,
  soilLight: 0xc19a6b,
  grass: 0x86a867,
  sand: 0xdcc590,
  sandWet: 0xb0935c,
  wood: 0xb58a55,
  woodDark: 0x7b5636,
  straw: 0xd9b75a,
  strawDark: 0xb8933f,
  clay: 0xb0724a,
  clayDry: 0xcb9b6c,
  water: 0x4fb5ad,
  black: 0x2c2f33,
  white: 0xf0eee6,
  gold: 0xf2c230,
  green: 0x4fa860,
  skin: 0xe0b089,
  rope: 0xd8c39a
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
export const cylZ = (r: number, len: number, x = 0, y = 0, z = 0, seg = 18): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2).translate(x, y, z);
/** 축 = y 원기둥 */
export const cylY = (r: number, len: number, x = 0, y = 0, z = 0, seg = 20): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).translate(x, y, z);
export const ball = (r: number, x = 0, y = 0, z = 0, seg = 16): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)).translate(x, y, z);

/** 평면(x, y) 꼴을 z0 에서 z1 까지 두껍게 */
export function slab(pts: V2[], z0: number, z1: number): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, z0);
}

const UP = new THREE.Vector3(0, 1, 0);

/** 두 점을 잇는 둥근 막대 */
export function rodG(a: V3, b: V3, r: number, seg = 10): THREE.BufferGeometry {
  const p = new THREE.Vector3(...a);
  const d = new THREE.Vector3(...b).sub(p);
  const g = new THREE.CylinderGeometry(r, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

/** 여덟 꼭짓점 덩어리: 아랫면 넷(차례로)과 윗면 넷. 면마다 따로 선 법선 */
export function hexa(lo: [V3, V3, V3, V3], hi: [V3, V3, V3, V3]): THREE.BufferGeometry {
  const p: number[] = [];
  const mid = [...lo, ...hi].reduce((a, q) => a.add(new THREE.Vector3(...q)), new THREE.Vector3()).multiplyScalar(1 / 8);
  const quad = (a: V3, b: V3, c: V3, d: V3): void => {
    const [A, B, C] = [a, b, c].map((q) => new THREE.Vector3(...q)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    // 바깥을 보게 감는 방향을 맞춘다
    const n = B.clone().sub(A).cross(C.clone().sub(A));
    const out = A.clone().add(C).multiplyScalar(0.5).sub(mid);
    const list = n.dot(out) >= 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c];
    for (const q of list) p.push(...q);
  };
  quad(lo[0], lo[1], lo[2], lo[3]);
  quad(hi[0], hi[1], hi[2], hi[3]);
  for (let i = 0; i < 4; i++) quad(lo[i]!, lo[(i + 1) % 4]!, hi[(i + 1) % 4]!, hi[i]!);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

const hash = (s: number, x: number, y: number, z: number): number => {
  const v = Math.sin(s * 91.7 + Math.round(x * 977) * 12.9898 + Math.round(y * 977) * 78.233 + Math.round(z * 977) * 37.719) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
};

/** 울퉁불퉁한 자연 돌(가운데가 원점). flat: 아랫면을 평평하게 둔다(받침 위에 뜬 틈이 없게) */
export function rock(w: number, h: number, d: number, seed: number, amt = 0.1, flat = true): THREE.BufferGeometry {
  const src = new THREE.BoxGeometry(w, h, d, 5, 2, 3);
  const g = src.toNonIndexed();
  src.dispose();
  const p = g.attributes.position as THREE.BufferAttribute;
  const k = Math.min(w, h, d) * amt;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const [u, v, q] = [Math.abs(x) / (w / 2), Math.abs(y) / (h / 2), Math.abs(z) / (d / 2)];
    const edge = Number(u > 0.95) + Number(v > 0.95) + Number(q > 0.95);
    const s = edge > 2 ? 0.86 : edge > 1 ? 0.94 : 1;
    const low = flat && y < -h / 2 + 1e-6;
    p.setXYZ(i, x * s + hash(seed, x, y, z) * k, low ? y : y * (edge > 1 ? 0.92 : 1) + hash(seed + 3, x, y, z) * k, z * s + hash(seed + 7, x, y, z) * k);
  }
  g.computeVertexNormals();
  return g;
}

// ───────── 힘의 색 ─────────

export const C_IDLE = new THREE.Color(0x98a1aa);
export const C_PUSH = new THREE.Color(FORCE_PUSH);
export const C_PULL = new THREE.Color(FORCE_PULL);
/** 무게(짐)의 색 — 눌림·당김과 헷갈리지 않게 노랑 */
export const C_LOAD = new THREE.Color(0xf2b52a);

// ───────── 한 번에 그리는 무리 ─────────

const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const va = new THREE.Vector3();
const vb = new THREE.Vector3();
const vd = new THREE.Vector3();
const vs = new THREE.Vector3();
const qq = new THREE.Quaternion();
const ee = new THREE.Euler();
const mm = new THREE.Matrix4();

/** 같은 모양 여러 개를 그리기 호출 하나로. at·span = 놓이는 곳의 가운데와 반지름(화면 밖이면 그리지 않게) */
export class Blocks {
  readonly mesh: THREE.InstancedMesh;
  constructor(readonly n: number, geo: THREE.BufferGeometry, mat: THREE.Material, at: V3, span: number) {
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) {
      this.mesh.setMatrixAt(i, HIDE);
      this.mesh.setColorAt(i, C_IDLE);
    }
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(...at), span);
  }
  /** 자리·돌림(rad)·크기 */
  set(i: number, p: V3, s: V3 | number = 1, r: V3 = [0, 0, 0]): void {
    const q = typeof s === 'number' ? vs.set(s, s, s) : vs.set(...s);
    mm.compose(va.set(...p), qq.setFromEuler(ee.set(...r)), q);
    this.mesh.setMatrixAt(i, mm);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  /** 두 점을 잇는 막대로(모양은 길이 1·반지름 1 의 y 원기둥이어야 한다) */
  rod(i: number, a: V3, b: V3, r: number): void {
    va.set(...a);
    vb.set(...b);
    vd.copy(vb).sub(va);
    const len = vd.length();
    if (len < 1e-4) return this.hide(i);
    qq.setFromUnitVectors(UP, vd.divideScalar(len));
    mm.compose(va.add(vb).multiplyScalar(0.5), qq, vs.set(r, len, r));
    this.mesh.setMatrixAt(i, mm);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  color(i: number, c: THREE.Color): void {
    this.mesh.setColorAt(i, c);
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

export const unitRod = (seg = 10): THREE.BufferGeometry => new THREE.CylinderGeometry(1, 1, 1, seg);

/** 화살표 n 개(몸통 + 머리)를 그리기 호출 둘로. begin → add … → end 로 매번 새로 놓는다 */
export class Arrows {
  readonly group = new THREE.Group();
  private shaft: THREE.InstancedMesh;
  private head: THREE.InstancedMesh;
  private i = 0;
  constructor(readonly n: number, mat: THREE.Material, at: V3, span: number, private r = 0.014) {
    this.shaft = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8), mat, n);
    this.head = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 12), mat, n);
    this.group.name = 'st:arrow';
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
  /** 한 쌍: 눌림 = 붉은 화살표 둘이 마주 봄, 당김 = 푸른 화살표 둘이 벌어짐 */
  pair(a: V3, b: V3, push: boolean, k = 1): void {
    const L = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    if (push) {
      this.add(L(0), L(0.44), C_PUSH, k);
      this.add(L(1), L(0.56), C_PUSH, k);
    } else {
      this.add(L(0.46), L(0), C_PULL, k);
      this.add(L(0.54), L(1), C_PULL, k);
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

/** 무게가 땅까지 가는 길을 따라 흐르는 노란 구슬(그리기 호출 1) */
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
  set(paths: readonly V3[][], t: number, gap = 0.12, speed = 0.16): void {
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

// ───────── 사람들 ─────────

export interface Pose {
  /** 발 가운데(바닥) */
  at: V3;
  /** 보는 방향(+1 = +x, −1 = −x) */
  face: 1 | -1;
  /** 앞(보는 쪽)으로 숙임(rad, 음수 = 뒤로 버팀) */
  lean: number;
  /** 두 손이 잡는 곳 */
  hand: V3;
  /** 걸음(rad, 0 = 서 있음) */
  step: number;
}
const CLOTH = [0xc7a977, 0x8d9a63, 0xb98f8a, 0xd8cdb2, 0x9a8266, 0x7f8f7c].map((h) => new THREE.Color(h));
const SKIN = new THREE.Color(COL.skin);
const HAIR = new THREE.Color(0x3a2e26);
const LEGC = new THREE.Color(0xd9cfb8);

/** 같은 꼴의 사람 n 명(그리기 호출 3). h = 키(m) */
export class Crew {
  readonly group = new THREE.Group();
  private body: Blocks;
  private head: Blocks;
  private limb: Blocks;
  constructor(readonly n: number, mat: THREE.Material, at: V3, span: number, readonly h = 0.64) {
    this.body = new Blocks(n, new THREE.CylinderGeometry(0.62, 1, 1, 12), mat, at, span);
    this.head = new Blocks(n * 2, new THREE.SphereGeometry(1, 14, 10), mat, at, span);
    this.limb = new Blocks(n * 4, unitRod(8), mat, at, span);
    for (let i = 0; i < n; i++) {
      this.body.color(i, CLOTH[i % CLOTH.length]!);
      this.head.color(i * 2, SKIN);
      this.head.color(i * 2 + 1, HAIR);
      for (const k of [0, 1]) this.limb.color(i * 4 + k, CLOTH[i % CLOTH.length]!);
      for (const k of [2, 3]) this.limb.color(i * 4 + k, LEGC);
    }
    this.group.add(this.body.mesh, this.head.mesh, this.limb.mesh);
  }
  set(i: number, p: Pose): void {
    const h = this.h;
    const [x, y, z] = p.at;
    const hipY = y + h * 0.44;
    const s = Math.sin(p.lean) * p.face;
    const c = Math.cos(p.lean);
    const up = (d: number, f = 0): V3 => [x + s * d + c * f * p.face, hipY + c * d - Math.sin(p.lean) * f, z];
    this.body.set(i, up(h * 0.17), [h * 0.105, h * 0.38, h * 0.085], [0, 0, -s]);
    const hd = up(h * 0.46);
    this.head.set(i * 2, hd, h * 0.078);
    this.head.set(i * 2 + 1, [hd[0] - p.face * h * 0.014, hd[1] + h * 0.018, hd[2]], h * 0.077);
    const sh = up(h * 0.31);
    const max = h * 0.42;
    for (const k of [0, 1]) {
      const dz = (k ? 1 : -1) * h * 0.085;
      const a: V3 = [sh[0], sh[1], z + dz];
      const t = new THREE.Vector3(p.hand[0] - a[0], p.hand[1] - a[1], p.hand[2] - a[2]);
      const len = Math.max(1e-4, t.length());
      t.multiplyScalar(Math.min(max, len) / len);
      this.limb.rod(i * 4 + k, a, [a[0] + t.x, a[1] + t.y, a[2] + t.z], h * 0.028);
      const st = Math.sin(p.step + (k ? Math.PI : 0)) * (p.step ? h * 0.13 : 0);
      this.limb.rod(i * 4 + 2 + k, [x, hipY + h * 0.02, z + dz * 0.5], [x + st - s * h * 0.12, y + h * 0.02, z + dz * 0.6], h * 0.036);
    }
  }
  /** k 번째부터 숨긴다 */
  hideFrom(k: number): void {
    this.body.hideFrom(k);
    this.head.hideFrom(k * 2);
    this.limb.hideFrom(k * 4);
  }
}

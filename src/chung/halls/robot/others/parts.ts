// 「그 밖의 로봇」 구역 공용 부품: 색 칠한 조각 모으기(Bag), 둥근 상자·링크·스프링, 사람 인형, 이름표, 해제.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { textSprite } from '../../../../musk/kit/text';

export const COOL = 0x6fb4e8;
export const SPOT = 0xe4f2ff;
/** 로봇 외장 색(밝은 은백) · 관절 · 어두운 부품 · 포인트 */
export const C = {
  shell: 0xe9eef3,
  shell2: 0xc3ccd6,
  joint: 0x4b5562,
  dark: 0x232a33,
  accent: 0x2f8fe0,
  warn: 0xf2a33a,
  rubber: 0x15181c,
  box: 0xc99a62,
  box2: 0xb7854e,
  skin: 0xd9dee5,
  skin2: 0xaeb8c4
};

const Y = new THREE.Vector3(0, 1, 0);

function paint(g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const col = new THREE.Color(hex);
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = col.r;
    a[i * 3 + 1] = col.g;
    a[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

/** 색 칠한 조각 모으기 → 한 메시. 모든 좌표는 가운데 기준(y 도 가운데). */
export class Bag {
  private list: THREE.BufferGeometry[] = [];
  push(g: THREE.BufferGeometry, hex: number, m?: THREE.Matrix4): this {
    const c = g.index ? g.toNonIndexed() : g.clone();
    if (c.getAttribute('uv')) c.deleteAttribute('uv');
    if (!c.getAttribute('normal')) c.computeVertexNormals();
    if (m) c.applyMatrix4(m);
    paint(c, hex);
    this.list.push(c);
    g.dispose();
    return this;
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, hex: number, ry = 0): this {
    return this.push(new THREE.BoxGeometry(w, h, d), hex, tr(x, y, z, 0, ry, 0));
  }
  /** 둥근 모서리 상자 */
  rbox(w: number, h: number, d: number, r: number, x: number, y: number, z: number, hex: number, rx = 0, ry = 0, rz = 0): this {
    return this.push(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)), hex, tr(x, y, z, rx, ry, rz));
  }
  /** axis 방향으로 놓은 원기둥(가운데 기준) */
  cyl(r: number, len: number, axis: 'x' | 'y' | 'z', x: number, y: number, z: number, hex: number, seg = 18, r2 = r): this {
    const rot = axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0];
    return this.push(new THREE.CylinderGeometry(r2, r, len, seg), hex, tr(x, y, z, rot[0]!, rot[1]!, rot[2]!));
  }
  sphere(r: number, x: number, y: number, z: number, hex: number, sx = 1, sy = 1, sz = 1, seg = 14): this {
    return this.push(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 4)), hex, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz)));
  }
  torus(R: number, r: number, axis: 'x' | 'y' | 'z', x: number, y: number, z: number, hex: number, seg = 24): this {
    const rot = axis === 'x' ? [0, Math.PI / 2, 0] : axis === 'y' ? [Math.PI / 2, 0, 0] : [0, 0, 0];
    return this.push(new THREE.TorusGeometry(R, r, 8, seg), hex, tr(x, y, z, rot[0]!, rot[1]!, rot[2]!));
  }
  /** 두 점 사이 둥근 막대(링크) */
  link(a: [number, number, number], b: [number, number, number], r: number, hex: number, seg = 10): this {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const len = va.distanceTo(vb);
    if (len < 1e-4) return this;
    const q = new THREE.Quaternion().setFromUnitVectors(Y, vb.clone().sub(va).normalize());
    const m = new THREE.Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    return this.push(new THREE.CylinderGeometry(r, r, len, seg), hex, m);
  }
  /** 두 점 사이 캡슐(사람 인형 팔다리·굵은 링크). r2 로 끝 굵기를 달리한다 */
  capsule(a: [number, number, number], b: [number, number, number], r: number, hex: number, r2 = r): this {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const len = va.distanceTo(vb);
    if (len < 1e-4) return this;
    const q = new THREE.Quaternion().setFromUnitVectors(Y, vb.clone().sub(va).normalize());
    const mid = va.clone().add(vb).multiplyScalar(0.5);
    const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
    const cyl = new THREE.CylinderGeometry(r2, r, len, 12, 1, true);
    this.push(cyl, hex, m);
    this.sphere(r, a[0], a[1], a[2], hex, 1, 1, 1, 12);
    this.sphere(r2, b[0], b[1], b[2], hex, 1, 1, 1, 12);
    return this;
  }
  /** 곡선을 따라가는 관(호스·케이블) */
  tube(pts: THREE.Vector3[], r: number, hex: number, seg = 24): this {
    return this.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 8, false), hex);
  }
  /** 면의 방향(법선 y)에 따라 색을 달리 칠한 곡면: up = 위를 보는 면, side = 옆을 보는 면 */
  geoSplit(g: THREE.BufferGeometry, up: number, side: number, split = 0.5): this {
    const c = g.index ? g.toNonIndexed() : g.clone();
    if (c.getAttribute('uv')) c.deleteAttribute('uv');
    if (!c.getAttribute('normal')) c.computeVertexNormals();
    const n = c.getAttribute('normal');
    const col = new Float32Array(n.count * 3);
    const cu = new THREE.Color(up);
    const cs = new THREE.Color(side);
    for (let i = 0; i < n.count; i++) {
      const k = n.getY(i) > split ? cu : cs;
      col[i * 3] = k.r;
      col[i * 3 + 1] = k.g;
      col[i * 3 + 2] = k.b;
    }
    c.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.list.push(c);
    g.dispose();
    return this;
  }
  geo(g: THREE.BufferGeometry, hex: number, m?: THREE.Matrix4): this {
    return this.push(g, hex, m);
  }
  mesh(mat: THREE.Material, shadow = true): THREE.Mesh | null {
    if (!this.list.length) return null;
    const g = mergeGeometries(this.list, false);
    this.list.forEach((l) => l.dispose());
    this.list = [];
    if (!g) return null;
    const m = new THREE.Mesh(g, mat);
    m.castShadow = shadow;
    m.receiveShadow = true;
    return m;
  }
}

function tr(x: number, y: number, z: number, rx: number, ry: number, rz: number): THREE.Matrix4 {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
}

/** 정점 색 재질(로봇·인형 공용) */
export function vcMat(rough = 0.38, metal = 0.14): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal });
}

/** +y 방향 단위 길이 코일 스프링(길이는 scale.y 로, 위치·방향은 aim 으로) */
export function springGeometry(coilR: number, wire: number, turns: number): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const N = turns * 14;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const a = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * coilR, t, Math.sin(a) * coilR));
  }
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N * 2, wire, 6, false);
  return g;
}

/** 길이 방향이 +y 인 메시를 a→b 로 맞춘다 */
export function aim(m: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3): void {
  const d = b.clone().sub(a);
  const len = d.length();
  m.position.copy(a);
  m.quaternion.setFromUnitVectors(Y, d.normalize());
  m.scale.set(1, len, 1);
}

/** 이름표(체험 안에서만) */
export function tag(text: string, h = 0.1, color = '#e8f4ff'): THREE.Sprite {
  return textSprite(text, h, { size: 52, bg: 'rgba(10,22,36,0.94)', color, pad: 22, radius: 22, weight: 800 });
}

export function disposeTree(o: THREE.Object3D): void {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (mat) {
      (Array.isArray(mat) ? mat : [mat]).forEach((x) => {
        (x as THREE.SpriteMaterial).map?.dispose();
        x.dispose();
      });
    }
  });
}

/** 화살표(굵은 막대 + 뿔) 기본 조각: +y 방향, 길이 1, 뿔은 윗쪽 0.3 */
export function arrowGeos(r: number): { shaft: THREE.BufferGeometry; head: THREE.BufferGeometry } {
  const shaft = new THREE.CylinderGeometry(r, r, 1, 8);
  shaft.translate(0, 0.5, 0);
  const head = new THREE.ConeGeometry(r * 2.4, r * 6, 10);
  head.translate(0, r * 3, 0);
  return { shaft, head };
}

/**
 * 사람 인형(키 약 1.75 m, 정면 +z, 발바닥 y=0). 몸통·머리·다리(서 있는 자세)를 bag 에 넣는다.
 * 팔·움직이는 다리는 따로 limb* 로 만든다.
 */
export const HUMAN = {
  hipY: 0.92,
  kneeY: 0.5,
  ankleY: 0.08,
  shoulderY: 1.42,
  shoulderX: 0.2,
  hipX: 0.09,
  upperArm: 0.3,
  foreArm: 0.26,
  thigh: 0.42,
  shin: 0.42
};

export function humanTorso(b: Bag, withLegs = true): void {
  const H = HUMAN;
  // 골반·몸통·목·머리
  b.sphere(0.16, 0, H.hipY + 0.04, 0, C.skin2, 1.05, 0.7, 0.75, 16);
  b.capsule([0, H.hipY + 0.1, 0], [0, H.shoulderY - 0.08, 0], 0.15, C.skin, 0.17);
  b.sphere(0.215, 0, H.shoulderY - 0.02, 0, C.skin, 1, 0.34, 0.54, 18);
  b.capsule([0, H.shoulderY + 0.02, 0], [0, H.shoulderY + 0.14, 0.01], 0.05, C.skin2);
  b.sphere(0.105, 0, H.shoulderY + 0.24, 0.015, C.skin, 0.9, 1.1, 1, 18);
  b.sphere(0.04, 0, H.shoulderY + 0.22, 0.095, C.skin2, 0.7, 0.8, 0.8, 8);
  if (withLegs)
    for (const s of [-1, 1]) {
      b.capsule([s * H.hipX, H.hipY, 0], [s * H.hipX, H.kneeY, 0.01], 0.075, C.skin, 0.058);
      b.capsule([s * H.hipX, H.kneeY, 0.01], [s * H.hipX, H.ankleY + 0.04, 0], 0.056, C.skin, 0.042);
      footGeo(b, s * H.hipX, 0, 0);
    }
}

export function footGeo(b: Bag, x: number, y: number, z: number): void {
  b.rbox(0.095, 0.07, 0.25, 0.03, x, y + 0.045, z + 0.06, C.skin2);
}

/** 팔(어깨가 원점, 아래로 늘어짐). side=±1(오른쪽 +x). 위팔·아래팔·손 */
export function humanArm(b: Bag, side: number, bend = 0): void {
  const H = HUMAN;
  const ex = side * 0.012;
  const el: [number, number, number] = [ex, -H.upperArm, 0];
  b.sphere(0.052, 0, 0, 0, C.skin2, 1, 1, 1, 12);
  b.capsule([0, 0, 0], el, 0.05, C.skin, 0.043);
  // 아래팔(팔꿈치를 bend 만큼 앞으로)
  const fa: [number, number, number] = [ex, el[1] - Math.cos(bend) * H.foreArm, Math.sin(bend) * H.foreArm];
  b.capsule(el, fa, 0.043, C.skin, 0.034);
  b.sphere(0.04, fa[0], fa[1] - 0.04, fa[2], C.skin2, 0.85, 1.3, 0.55, 10);
}

/** 서 있는 사람 전체를 한 메시로(팔 내림) */
export function humanStanding(mat: THREE.Material): THREE.Mesh {
  const b = new Bag();
  humanTorso(b, true);
  for (const s of [-1, 1]) {
    const a = new Bag();
    void a;
    const H = HUMAN;
    const ex = s * 0.012;
    b.sphere(0.052, s * H.shoulderX, H.shoulderY, 0, C.skin2);
    b.capsule([s * H.shoulderX, H.shoulderY, 0], [s * H.shoulderX + ex, H.shoulderY - H.upperArm, 0], 0.05, C.skin, 0.043);
    b.capsule([s * H.shoulderX + ex, H.shoulderY - H.upperArm, 0], [s * H.shoulderX + ex, H.shoulderY - H.upperArm - H.foreArm, 0.02], 0.043, C.skin, 0.034);
    b.sphere(0.04, s * H.shoulderX + ex, H.shoulderY - H.upperArm - H.foreArm - 0.04, 0.025, C.skin2, 0.85, 1.3, 0.55, 10);
  }
  return b.mesh(mat)!;
}

import type { Experience, ExperienceCtx } from '../../../../musk/types';

/** 전시대 하나: 3D 물체(받침 없이 바닥 y=0), 체험, 매 프레임 갱신 */
export interface Display {
  object: THREE.Group;
  experience: Experience;
  update(dt: number, t: number): void;
  dispose(): void;
}

export const smooth01 = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

export interface Key {
  t: number;
  v: number[];
}

/** 키프레임 사이를 부드럽게 이어 값 배열을 돌려준다 */
export function sampleKeys(keys: Key[], t: number): number[] {
  if (t <= keys[0]!.t) return keys[0]!.v;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1]!;
    const b = keys[i]!;
    if (t <= b.t) {
      const k = smooth01((t - a.t) / (b.t - a.t));
      return a.v.map((x, j) => x + (b.v[j]! - x) * k);
    }
  }
  return keys[keys.length - 1]!.v;
}

/** 체험 카메라: 폰처럼 세로로 좁은 화면에서는 물러나서 장면이 잘리지 않게 한다 */
export function focusFit(x: ExperienceCtx, pos: [number, number, number], target: [number, number, number], dur = 1.0): void {
  const a = x.kit.camera.aspect;
  const k = a < 0.9 ? 1 + (0.9 - a) * 1.5 : 1;
  const c = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
  // 방 안(벽 0.6 m 안쪽)에 머물게 한다
  const p: [number, number, number] = [c(target[0] + (pos[0] - target[0]) * k, -19.3, 19.3), c(target[1] + (pos[1] - target[1]) * k, 0.8, 6.3), c(target[2] + (pos[2] - target[2]) * k, -12.4, 12.4)];
  x.focus({ pos: p, target }, dur);
}

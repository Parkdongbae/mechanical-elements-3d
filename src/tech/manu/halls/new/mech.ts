// 꼴 도우미 — 색칠한 기하(paint·join)와 막대·원기둥·납작한 꼴(돌과 불의 관 shape.ts 에서 옮겨 온 것), 빛줄기(Ray), 비치는 재질. 휴대 전화 거치대의 꼴은 stand.ts.
// 약속: 보는 사람 쪽 = +z. 함께 움직이는 덩어리는 꼭짓점 색(paint)으로 칠해 재질 하나(c.M.vc·metal)로 합친다 — 덩어리 하나 = 그리기 호출 하나.
// 색칠한 기하는 모두 색인이 없다(join 으로 바로 합칠 수 있다). 이미 색인이 없는 기하에는 toNonIndexed 를 부르지 않는다(경고가 뜬다).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V2 = [number, number];
export type V3 = [number, number, number];
export const TAU = Math.PI * 2;
export const RAD = Math.PI / 180;

/** 모형 색 */
export const COL = {
  steel: 0xaab2ba,
  steelDark: 0x59616a,
  dark: 0x2b2f36,
  bed: 0x33465a,
  brass: 0xc49a48,
  resin: 0x8a5fd2,
  resinSoft: 0xb79aea,
  melt: 0xf08a24,
  cool: 0xd2701c,
  support: 0xe9d9b8,
  carbon: 0x2d3136,
  carbonHi: 0x474d55,
  epoxy: 0xe2b256,
  wood: 0xb98a58,
  woodDark: 0x7a5636,
  paper: 0xf4f1ea,
  phone: 0x30343c,
  screen: 0x7cc4e8,
  green: 0x5a9a48,
  white: 0xe9ebee,
  blue: 0x3f7fd6,
  red: 0xd84a34,
  push: 0xd84a34,
  pull: 0x2f74d8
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
/** 색칠한 상자 */
export const pbox = (color: number, w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.BufferGeometry => paint(box(w, h, d, x, y, z), color);
/** 축 = z 원기둥 */
export const cylZ = (r: number, len: number, x = 0, y = 0, z = 0, seg = 28): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2).translate(x, y, z);
/** 축 = x 원기둥 */
export const cylX = (r: number, len: number, x = 0, y = 0, z = 0, seg = 28): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2).translate(x, y, z);
/** 축 = y 원기둥 */
export const cylY = (r: number, len: number, x = 0, y = 0, z = 0, seg = 28): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).translate(x, y, z);
export const ball = (r: number, x = 0, y = 0, z = 0, seg = 20): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)).translate(x, y, z);
/** 축 = y 돌림 꼴(반지름·높이 점들) */
export const lathe = (pts: V2[], seg = 32, from = 0, len = TAU): THREE.BufferGeometry => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg, from, len);

/** 두 점을 잇는 둥근 막대(r2 = 끝 굵기) */
export function rodG(a: V3, b: V3, r: number, seg = 10, r2 = r): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const g = new THREE.CylinderGeometry(r2, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return g;
}

/** 납작한 꼴(앞 = +z, 두께 t, 가운데 z = 0) */
export function plate(pts: V2[], t: number, holes: V2[][] = []): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -t / 2);
}

/** 앞(+z)을 보는 네모 문틀 꼴 기계 뼈대: 기둥 넷과 위아래 테(가운데 x = 0, 바닥 y = 0) */
export function frameG(w: number, h: number, d: number, t: number, color: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [pbox(COL.dark, w + t, 0.05, d + t, 0, 0.025, 0)];
  for (const x of [-1, 1]) for (const z of [-1, 1]) out.push(pbox(color, t, h, t, (x * w) / 2, h / 2, (z * d) / 2));
  for (const z of [-1, 1]) out.push(pbox(color, w - t, t, t, 0, h - t / 2, (z * d) / 2));
  for (const x of [-1, 1]) out.push(pbox(color, t, t, d - t, (x * w) / 2, h - t / 2, 0));
  return out;
}

const UP = new THREE.Vector3(0, 1, 0);
/** 두 점 사이에 놓이는 가는 빛줄기(스스로 빛나는 색) */
export class Ray {
  readonly mesh: THREE.Mesh;
  constructor(parent: THREE.Object3D, r: number, color: number) {
    this.mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    this.mesh.visible = false;
    parent.add(this.mesh);
  }
  set(a: V3, b: V3): void {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = d.length();
    this.mesh.visible = len > 1e-4;
    this.mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    this.mesh.quaternion.setFromUnitVectors(UP, d.divideScalar(len || 1));
    this.mesh.scale.set(1, len, 1);
  }
  hide(): void {
    this.mesh.visible = false;
  }
}

/** 비치는 재질(통·유리·액체) */
export function glassMat(color: number, opacity: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.15, metalness: 0, depthWrite: false });
}

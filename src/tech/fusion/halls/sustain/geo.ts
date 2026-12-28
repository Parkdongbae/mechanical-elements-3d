// 색칠한 기하 도우미 — 함께 움직이는 덩어리는 꼭짓점 색(paint)으로 칠하고 join 으로 합쳐 재질 하나(c.M.vc)로 그린다(덩어리 하나 = 그리기 호출 하나).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V2 = [number, number];
export type V3 = [number, number, number];
export const TAU = Math.PI * 2;

/** 모형 색 */
export const COL = {
  steel: 0xb4bcc4,
  dark: 0x4c535b,
  black: 0x2c2f33,
  white: 0xf2f3ee,
  cream: 0xf0e4c8,
  red: 0xd8583c,
  orange: 0xe8903c,
  gold: 0xf2c230,
  green: 0x4fa860,
  leaf: 0x5fa34a,
  olive: 0x7a9a2e,
  blue: 0x4a8fd0,
  navy: 0x2f4a78,
  teal: 0x2f9a8a,
  plum: 0xa8608f,
  denim: 0x4a6fa5,
  denimDark: 0x34527e,
  wood: 0xb98650,
  woodLight: 0xd9b483,
  woodDark: 0x7a5230,
  card: 0xc79a62,
  cardDark: 0xa87c48,
  soil: 0x6b4a32,
  bottle: 0x4fae8c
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

/** 색 없이 합치기(정적 묶음용 — 색인이 있는 것만 푼다) */
export function merged(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  return mergeGeometries(
    list.map((g) => (g.index ? g.toNonIndexed() : g)),
    false
  )!;
}

export const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
export const cylZ = (r: number, len: number, x = 0, y = 0, z = 0, seg = 28): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2).translate(x, y, z);
export const cylX = (r: number, len: number, x = 0, y = 0, z = 0, seg = 28): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2).translate(x, y, z);
export const cylY = (r: number, len: number, x = 0, y = 0, z = 0, seg = 28): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).translate(x, y, z);
export const ball = (r: number, x = 0, y = 0, z = 0, seg = 20): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)).translate(x, y, z);
/** 축 = y 돌림 꼴(반지름·높이 점들) */
export const lathe = (pts: V2[], seg = 32): THREE.BufferGeometry => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg);
/** 두께 t 인 납작 꼴(앞면 +z, 두께 가운데 z=0) */
export function plate(pts: V2[], t: number): THREE.BufferGeometry {
  return new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2);
}

/** 맞배지붕 꼴: 길이 w(x), 높이 h, 앞뒤 깊이 d. 처마 바닥이 y = 0 */
export const gable = (w: number, h: number, d: number): THREE.BufferGeometry => plate([[-d / 2, 0], [d / 2, 0], [0, h]], w).rotateY(Math.PI / 2);

/** 두 점을 잇는 둥근 막대 */
export function rodG(a: V3, b: V3, r: number, seg = 10): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const d = new THREE.Vector3(...b).sub(va);
  const g = new THREE.CylinderGeometry(r, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  return g.translate(a[0] + d.x / 2, a[1] + d.y / 2, a[2] + d.z / 2);
}

/** 여러 점을 부드럽게 잇는 관 */
export const tubeG = (pts: V3[], r: number, seg = 40, round = 10): THREE.BufferGeometry => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.3), seg, r, round, false);

/** 두 다리로 선 작은 사람(키 h)의 몸과 다리 둘(왼 −x, 오른 +x) — 다리를 따로 움직일 때 */
export function walkerG(h: number, shirt: number, pants = COL.navy, skin = 0xf0c49c): [THREE.BufferGeometry, THREE.BufferGeometry[]] {
  return [
    join([
      paint(new THREE.CapsuleGeometry(0.14 * h, 0.22 * h, 6, 16).translate(0, 0.58 * h, 0), shirt),
      paint(ball(0.125 * h, 0, 0.875 * h, 0, 18), skin),
      paint(new THREE.SphereGeometry(0.13 * h, 18, 10, 0, TAU, 0, 1.35).rotateX(-0.35).translate(0, 0.885 * h, -0.008 * h), 0x3a2a20)
    ]),
    [-1, 1].map((s) => paint(new THREE.CapsuleGeometry(0.065 * h, 0.34 * h, 4, 12).translate(s * 0.08 * h, 0.235 * h, 0), pants))
  ];
}
/** 바닥에 놓은 두 다리로 선 작은 사람(키 h) */
export function personG(h: number, shirt: number, pants = COL.navy, skin = 0xf0c49c): THREE.BufferGeometry {
  const [body, legs] = walkerG(h, shirt, pants, skin);
  return join([body, ...legs]);
}

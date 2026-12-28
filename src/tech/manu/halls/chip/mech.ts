// 꼴 도우미 — 색칠한 기하(paint·join), 상자·원기둥·막대. 함께 움직이는 덩어리는 꼭짓점 색으로 칠해 재질 하나(c.M.vc)로 합친다(덩어리 하나 = 그리기 호출 하나).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V2 = [number, number];
export type V3 = [number, number, number];
export const TAU = Math.PI * 2;
export const RAD = Math.PI / 180;

/** 모형 색 */
export const COL = {
  steel: 0xb4bcc4,
  dark: 0x4c535b,
  black: 0x2c2f33,
  white: 0xeef1f4,
  cream: 0xf0e4c8,
  red: 0xd8583c,
  orange: 0xe8843c,
  gold: 0xf2c230,
  brass: 0xd8aa52,
  copper: 0xc97b4a,
  green: 0x4fa860,
  teal: 0x2f9a8a,
  blue: 0x3c7fd6,
  navy: 0x2f3f78,
  violet: 0x7a6ae0,
  wood: 0xb98650,
  woodDark: 0x7a5230,
  /** 실리콘 · 게르마늄 · 산화막 · 감광액 · 알루미늄 */
  si: 0x6f7f96,
  ge: 0x8a8f98,
  oxide: 0x7fd0e8,
  resist: 0xe06a8a,
  alu: 0xd5dbe2,
  /** n형 · p형 */
  n: 0x4a8fe0,
  p: 0xe88a4a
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
/** 축 = y 원뿔대: 위 반지름 r1, 아래 반지름 r0 */
export const coneY = (r1: number, r0: number, len: number, x = 0, y = 0, z = 0, seg = 28): THREE.BufferGeometry => new THREE.CylinderGeometry(r1, r0, len, seg).translate(x, y, z);
export const ball = (r: number, x = 0, y = 0, z = 0, seg = 18): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)).translate(x, y, z);

/** 두 점을 잇는 둥근 막대 */
export function rodG(a: V3, b: V3, r: number, seg = 10): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const d = new THREE.Vector3(...b).sub(va);
  const g = new THREE.CylinderGeometry(r, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

/** 꺾인 길을 따라가는 전선(모서리마다 공을 끼워 이음새를 메운다) */
export function wireG(pts: readonly V3[], r: number, color: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i + 1 < pts.length; i++) out.push(paint(rodG(pts[i]!, pts[i + 1]!, r), color));
  for (let i = 1; i + 1 < pts.length; i++) out.push(paint(ball(r, ...pts[i]!, 10), color));
  return out;
}

/** 두 자리를 잇는 활 모양 금선(가운데가 h 만큼 솟는다) */
export function archG(a: V3, b: V3, h: number, r: number, color: number): THREE.BufferGeometry {
  const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3((a[0] + b[0]) / 2, Math.max(a[1], b[1]) + h * 2, (a[2] + b[2]) / 2), new THREE.Vector3(...b));
  return paint(new THREE.TubeGeometry(c, 14, r, 6), color);
}

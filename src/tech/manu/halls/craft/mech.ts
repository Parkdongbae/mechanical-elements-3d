// 꼴 도우미 — 색칠한 기하(paint·join), 막대·원기둥·돌림 꼴.
// 함께 움직이는 덩어리는 꼭짓점 색(paint)으로 칠해 재질 하나(c.M.vc)로 합친다 — 덩어리 하나 = 그리기 호출 하나.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V2 = [number, number];
export type V3 = [number, number, number];
export const TAU = Math.PI * 2;
export const RAD = Math.PI / 180;

/** 모형 색 */
export const COL = {
  brass: 0xd8aa52,
  bronze: 0x9a7040,
  copper: 0xc97b4a,
  steel: 0xb4bcc4,
  dark: 0x4c535b,
  red: 0xd8583c,
  blue: 0x4a86c8,
  navy: 0x2f3f78,
  green: 0x4fa860,
  cream: 0xf0e4c8,
  white: 0xeef1f4,
  wood: 0xb98650,
  woodDark: 0x7a5230,
  black: 0x2c2f33,
  teal: 0x2f9a8a,
  orange: 0xe8843c,
  gold: 0xf2c230,
  flame: 0xffb347,
  paper: 0xf2ead6,
  bamboo: 0xc9b063,
  /** 실·날실 두 무리·씨실 */
  yarn: 0xf4eedf,
  warpP: 0xe9b04a,
  warpQ: 0x5fae7c,
  weft: 0x4a7ac0,
  indigo: 0x35568c,
  /** 흙·청자·상감 */
  clay: 0xb0a08c,
  clayDark: 0x7d6b58,
  celadon: 0x8fb8a0,
  tan: 0xbb9550,
  soot: 0x5a4a3a,
  redClay: 0xb4583a,
  whiteClay: 0xf3efe4,
  /** 놋쇠 · 달군 놋쇠 */
  bangjja: 0xd2a64e,
  hot: 0xff7a34,
  water: 0x7fb4cc,
  stone: 0x8f918e,
  skin: 0xd9b48c,
  shaving: 0xf0d09a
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
export const ball = (r: number, x = 0, y = 0, z = 0, seg = 20): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)).translate(x, y, z);
/** 축 = y 돌림 꼴([반지름, 높이] 점들). from·len = 도는 각도 범위(반만 돌려 속이 보이게 할 때) */
export const lathe = (pts: V2[], seg = 32, from = 0, len = TAU): THREE.BufferGeometry => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg, from, len);

/**
 * 앞쪽 반을 잘라 낸 껍데기(축 = x, 뒤쪽 −z 반만 남음). out·inn = 바깥·안 윤곽 [x, 반지름] 점들(x 가 커지는 차례). 잘린 면은 cut 색으로 막는다
 */
export function halfShell(out: V2[], inn: V2[], color: number, cut: number): THREE.BufferGeometry[] {
  const ring = [...out, ...[...inn].reverse(), out[0]!];
  const g = new THREE.LatheGeometry(ring.map(([x, r]) => new THREE.Vector2(Math.max(1e-4, r), x)), 32, Math.PI / 2, Math.PI).rotateZ(-Math.PI / 2);
  const list = [paint(g, color)];
  for (const s of [1, -1]) {
    const sh = new THREE.Shape([...out, ...[...inn].reverse()].map(([x, r]) => new THREE.Vector2(x, s * r)));
    list.push(paint(new THREE.ShapeGeometry(sh), cut));
  }
  return list;
}

/** 끝이 트인 단면(점들)을 z 방향으로 두께 d 만큼 밀어낸 꼴(z = -d/2 ~ d/2) */
export function slabG(pts: V2[], d: number): THREE.BufferGeometry {
  return new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
}

/** 두 점을 잇는 둥근 막대 */
export function rodG(a: V3, b: V3, r: number, seg = 10): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const g = new THREE.CylinderGeometry(r, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return g;
}

/** 꺾인 길을 따라가는 둥근 관(모서리마다 공을 끼워 이음새를 메운다) */
export function pipeG(pts: V3[], r: number, color: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i + 1 < pts.length; i++) out.push(paint(rodG(pts[i]!, pts[i + 1]!, r, 14), color));
  for (let i = 1; i + 1 < pts.length; i++) out.push(paint(ball(r, ...pts[i]!, 14), color));
  return out;
}

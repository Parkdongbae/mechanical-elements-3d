// 둘째·셋째 구역 작업자 공통 도우미(b/ 와 c/ 가 함께 쓴다).
// 그리기 호출을 줄이려고, 무늬 없는 부품은 꼭짓점 색을 칠해 한 메시로 합친다(받침 위 고정 부품 1번, 함께 움직이는 묶음마다 1번).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type TagBag, plinthFor, tagSheet, el } from '../common';
import type { Slot } from '../zone';
import { noteEl, type NoteKey } from '../../../../shared/note';
import { world, frontView, type Frame } from '../a/base';

export const K = {
  steel: 0x969ca3,
  steelDark: 0x3a3e43,
  iron: 0x54595e,
  black: 0x1d1f21,
  chrome: 0xd5d9de,
  yellow: 0xe8b923,
  red: 0xc4492f,
  blue: 0x3a70ad,
  green: 0x368a56,
  wood: 0x9a6a3e,
  copper: 0xc87a45,
  brass: 0xc9a24a,
  white: 0xeeeae2,
  skin: 0xcfc6b4
};

/** 색을 칠한 조각(합치기용) */
export function paint(geo: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  g.deleteAttribute('uv');
  g.translate(x, y, z);
  const col = new THREE.Color(color);
  const n = g.attributes.position!.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

export const bx = (w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0, rz = 0): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rz) g.rotateZ(rz);
  return paint(g, color, x, y, z);
};

export const cy = (r: number, len: number, color: number, x = 0, y = 0, z = 0, axis: 'x' | 'y' | 'z' = 'y', seg = 14): THREE.BufferGeometry => {
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  if (axis === 'x') g.rotateZ(Math.PI / 2);
  else if (axis === 'z') g.rotateX(Math.PI / 2);
  return paint(g, color, x, y, z);
};

/** 두 점을 잇는 막대 조각 */
export function bar(a: [number, number, number], b: [number, number, number], r: number, color: number): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const g = new THREE.CylinderGeometry(r, r, va.distanceTo(vb), 8);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()));
  const m = va.add(vb).multiplyScalar(0.5);
  return paint(g, color, m.x, m.y, m.z);
}

/** 꼭짓점 색 재질(관 전체에 한 벌) */
export function vcMat(c: Ctx): THREE.MeshStandardMaterial {
  return c.P.get('ms:b:vc', () => new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.3, roughness: 0.55 }));
}

export function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(list, false)!;
  for (const x of list) x.dispose();
  return g;
}

/** 조각 목록 → 메시 하나 */
export function solid(c: Ctx, parent: THREE.Object3D, list: THREE.BufferGeometry[]): THREE.Mesh {
  const m = new THREE.Mesh(merge(list), vcMat(c));
  parent.add(m);
  return m;
}

/** 서 있는 조각 모음(재질 모음마다 하나) — 관 index 가 끝에 flushStill 로 관 전체를 한 메시로 합친다 */
const stillBag = new WeakMap<object, THREE.BufferGeometry[]>();

/** 움직이지도 숨지도 않는 조각들: 전시대마다 메시를 두지 않고 모아 둔다(st = stage 가 돌려준 틀, 조각은 모형 좌표) */
export function still(c: Ctx, st: Frame, list: THREE.BufferGeometry[]): void {
  st.g.updateMatrix();
  const bag = stillBag.get(c.P) ?? [];
  stillBag.set(c.P, bag);
  bag.push(merge(list).applyMatrix4(st.g.matrix));
}

/** 모은 조각을 한 메시로(그리기 호출 1) */
export function flushStill(c: Ctx): void {
  const bag = stillBag.get(c.P);
  if (!bag?.length) return;
  stillBag.delete(c.P);
  const m = solid(c, c.kit.root, bag);
  m.name = 'ms:still';
}

/** 늘 보이는 모형 이름표: 구역 이름표 판에 함께 모은다(그리기 호출이 늘지 않는다). 자리는 모형 좌표 */
export function tagsTo(tags: TagBag, st: Stage, yaw: number, list: [string, number, number, number][], color: number, h = 0.052): void {
  for (const [text, x, y, z] of list) tags.add(text, st.w([x, y, z]), { yaw, color, h });
}

/** 같은 꼴 여러 개(InstancedMesh, 그리기 호출 1) */
export function many(c: Ctx, parent: THREE.Object3D, list: THREE.BufferGeometry[], n: number, mat?: THREE.Material): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(merge(list), mat ?? vcMat(c), n);
  m.frustumCulled = false;
  parent.add(m);
  return m;
}

const dm = new THREE.Object3D();
export function put(m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, o: { rx?: number; ry?: number; rz?: number; s?: number; sx?: number; sy?: number; sz?: number } = {}): void {
  dm.position.set(x, y, z);
  dm.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0);
  const s = o.s ?? 1;
  dm.scale.set(o.sx ?? s, o.sy ?? s, o.sz ?? s);
  dm.updateMatrix();
  m.setMatrixAt(i, dm.matrix);
  m.instanceMatrix.needsUpdate = true;
}

/** 일꾼 모형(얼굴 없는 사람 꼴, 안전모·작업복). 발바닥이 y 0, 앞 +z. 키 0.5 */
export function workerParts(): THREE.BufferGeometry[] {
  return [
    bx(0.045, 0.17, 0.05, K.steelDark, -0.032, 0.085, 0),
    bx(0.045, 0.17, 0.05, K.steelDark, 0.032, 0.085, 0),
    bx(0.13, 0.17, 0.075, K.blue, 0, 0.255, 0),
    paint(new THREE.SphereGeometry(0.052, 12, 8), K.skin, 0, 0.4, 0),
    paint(new THREE.SphereGeometry(0.06, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), K.yellow, 0, 0.418, 0),
    bar([-0.078, 0.32, 0], [-0.07, 0.24, 0.09], 0.02, K.blue),
    bar([0.078, 0.32, 0], [0.07, 0.24, 0.09], 0.02, K.blue)
  ];
}

export interface Stage extends Frame {
  /** 모형 좌표 → 바깥 좌표 */
  w(p: [number, number, number]): [number, number, number];
  view(dist: number, h: number, ty: number, side?: number): { pos: [number, number, number]; target: [number, number, number] };
}

/** 받침 + 모형 묶음(받침 윗면 가운데, 앞 +z) + 제목 이름표 */
export function stage(c: Ctx, s: Slot, tags: TagBag, title: string, color: number, tagY: number, glow: THREE.Material): Stage {
  const top = plinthFor(c, s, glow);
  const g = new THREE.Group();
  g.position.set(s.pos[0], top, s.pos[1]);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const f: Frame = { top, fx: Math.sin(s.yaw), fz: Math.cos(s.yaw), g };
  tags.add(title, world(f, [0, tagY, -0.5]), { yaw: s.yaw, color });
  return {
    ...f,
    w: (p) => world(f, p),
    view: (dist, h, ty, side = 0) => frontView(f, dist, h, ty, side)
  };
}

/** 앞에서 내려다보는 시점(모형 좌표 cx·cy 를 겨냥). 조작 창을 비키는 일은 키트의 카메라가 한다 */
export function viewAt(st: Stage, cx: number, cy0: number, dist: number, h: number): { pos: [number, number, number]; target: [number, number, number] } {
  return { pos: st.w([cx, cy0 + h, dist]), target: st.w([cx, cy0, 0]) };
}

/** 모형 안 이름표 한 판(그리기 호출 1) — 탭에 따라 숨길 수 있다. pos 는 모형 좌표, 판은 앞(+z)을 본다 */
export function tagsIn(parent: THREE.Object3D, list: [string, number, number, number][], color: number, h = 0.052): THREE.Mesh {
  const m = tagSheet(
    list.map(([text, x, y, z]) => ({ text, pos: [x, y, z] as [number, number, number], color })),
    h
  );
  parent.add(m);
  return m;
}

/** 꼬리표 줄 */
export function notes(parent: HTMLElement, ...keys: NoteKey[]): void {
  const n = el('p', 'mk-exp-note');
  keys.forEach((k, i) => {
    if (i) n.append(' ');
    n.append(noteEl(k));
  });
  parent.appendChild(n);
}

/** 고르기 단추 줄(.ms-pick) — 고른 단추를 표시한다 */
export function picks(parent: HTMLElement, labels: string[], onPick: (i: number) => void): { el: HTMLElement; bs: HTMLButtonElement[]; set(i: number): void } {
  const d = el('div', 'ms-pick');
  const bs = labels.map((l, i) => {
    const b = el('button', '', l);
    b.type = 'button';
    b.addEventListener('click', () => onPick(i));
    d.appendChild(b);
    return b;
  });
  parent.appendChild(d);
  return {
    el: d,
    bs,
    set: (i) => bs.forEach((b, k) => b.classList.toggle('sel', k === i))
  };
}

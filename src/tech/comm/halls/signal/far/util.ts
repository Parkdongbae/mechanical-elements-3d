// 신호와 글의 관 구역 C·D 가 함께 쓰는 작은 도우미(far/ 작업자 몫 — 주인 파일 common.ts 는 건드리지 않는다).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Ctx, View } from '../common';

export interface Part {
  stations: number;
  update(dt: number, t: number): void;
  dispose?(): void;
}

/** 전시대 위(받침 윗면)에 서는 묶음 둘 — st(정적, 합쳐짐)·dyn(움직임, kit.root). 같은 자리·돌림 */
export function stand(c: Ctx, x: number, y: number, z: number, yaw: number): { st: THREE.Group; dyn: THREE.Group } {
  const st = new THREE.Group();
  const dyn = new THREE.Group();
  for (const g of [st, dyn]) {
    g.position.set(x, y, z);
    g.rotation.y = yaw;
  }
  c.statics.add(st);
  c.kit.root.add(dyn);
  return { st, dyn };
}

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, parent?: THREE.Object3D): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent?.add(m);
  return m;
}
export function box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent?: THREE.Object3D): THREE.Mesh {
  return mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
}
export function cyl(rt: number, rb: number, h: number, mat: THREE.Material, x: number, y: number, z: number, parent?: THREE.Object3D, seg = 16): THREE.Mesh {
  return mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, parent);
}

export interface Piece {
  geo: THREE.BufferGeometry;
  p?: [number, number, number];
  r?: [number, number, number];
}
/** 여러 조각을 한 지오메트리로 */
export function mergePieces(list: Piece[]): THREE.BufferGeometry {
  const gs = list.map((it) => {
    const g = it.geo.index ? it.geo.toNonIndexed() : it.geo;
    if (it.r) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...it.r)));
    if (it.p) g.translate(...it.p);
    return g;
  });
  const out = mergeGeometries(gs, false);
  gs.forEach((g) => g.dispose());
  return out ?? new THREE.BufferGeometry();
}

/** 사람 모양(얼굴 없음, 키 h m, 원점 = 발) 한 지오메트리 */
export function personGeo(h = 1.65): THREE.BufferGeometry {
  const s = h / 1.7;
  return mergePieces([
    { geo: new THREE.SphereGeometry(0.11 * s, 12, 10), p: [0, 1.58 * s, 0] },
    { geo: new THREE.CapsuleGeometry(0.17 * s, 0.42 * s, 4, 10), p: [0, 1.13 * s, 0] },
    { geo: new THREE.CapsuleGeometry(0.075 * s, 0.7 * s, 4, 8), p: [-0.09 * s, 0.42 * s, 0] },
    { geo: new THREE.CapsuleGeometry(0.075 * s, 0.7 * s, 4, 8), p: [0.09 * s, 0.42 * s, 0] }
  ]);
}

/** 전시물 안 자리(x, y, z)를 세계 좌표로(받침 윗면 [px, py, pz], 돌림 yaw) */
export function loc(px: number, py: number, pz: number, yaw: number, x: number, y: number, z: number): [number, number, number] {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [px + x * c + z * s, py + y, pz - x * s + z * c];
}

/** 체험 시점: 모형 앞 d m, 높이 dy. 가로 화면에서는 오른쪽 창에 가리지 않게 모형을 왼쪽으로 비킨다 */
export function panelView(px: number, py: number, pz: number, yaw: number, d: number, dy: number, shift = 0.2, ty = 0): View {
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  const s = asp >= 1.3 ? shift * d : 0;
  return { pos: loc(px, py, pz, yaw, s, dy, d), target: loc(px, py, pz, yaw, s, ty, 0) };
}

/** 사진 액자를 받침 옆 기둥에 세운다(표에 사진이 없으면 아무것도 만들지 않음) — 가로 offset 은 전시물 기준 */
export function easelAt(c: Ctx, hang: (pos: [number, number, number], yaw: number) => THREE.Group | null, px: number, pz: number, yaw: number, lateral: number, back = 0.2): void {
  const pos = loc(px, 0, pz, yaw, lateral, 1.55, back);
  const fr = hang(pos, yaw);
  if (!fr) return;
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.0, 0.05), c.M.wood);
  const p2 = loc(px, 0, pz, yaw, lateral, 0.5, back - 0.04);
  post.position.set(...p2);
  c.statics.add(post);
}

import type { ExpPanel } from '../../../../../musk/kit/ui';
/** 한 줄에 놓는 단추들 */
export function btnRow(p: ExpPanel, items: { label: string; onClick: () => void; primary?: boolean }[]): HTMLButtonElement[] {
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:6px 0;';
  p.body.appendChild(row);
  return items.map((it) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = it.primary ? 'mk-btn mk-btn-primary' : 'mk-btn';
    b.textContent = it.label;
    b.style.flex = '1 1 auto';
    b.addEventListener('click', it.onClick);
    row.appendChild(b);
    return b;
  });
}

import { Exp, panelPhotos, type ExpSpec } from '../common';
import type { ExperienceCtx } from '../../../../../musk/types';
/** 사진 칸까지 붙이는 체험(창 맨 아래에 전시대 사진을 붙인다) */
export class PExp extends Exp {
  constructor(spec: ExpSpec, private photoId: string) {
    super(spec);
  }
  enter(x: ExperienceCtx): void {
    super.enter(x);
    panelPhotos(x.panel, this.photoId);
  }
}

import { statusLine } from '../common';
/** 상태 글: 바뀔 때마다 창을 위로 끌어올려 보이게 한다(창이 길어 아래로 내려가 있어도 결과를 읽을 수 있게) */
export function statusTop(p: ExpPanel): ReturnType<typeof statusLine> {
  const s = statusLine(p);
  s.el.style.flexShrink = '0';
  const set = s.set.bind(s);
  s.set = (t, k) => {
    set(t, k);
    s.el.scrollIntoView({ block: 'nearest' });
  };
  return s;
}

// 전화관 구역 B 나머지·구역 C 가 함께 쓰는 작은 도우미(b2/ 작업자 몫 — 주인 파일 common.ts 는 건드리지 않는다).
// 한 전시대 = 받침 + 정적 모형(c.statics, 주인이 재질별로 합침) + 움직이는 모형(kit.root) + 체험(Exp).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExperienceCtx } from '../../../../../musk/types';
import { photoFigure, photosFor } from '../../../../shared/photo';
import { COMM_PHOTOS } from '../../../photos';
import type { Board, Ctx, View } from '../common';

export interface Part {
  stations: number;
  update(dt: number, t: number): void;
  /** 체험 중에만 쓰는 DOM·장치를 버린다(있으면) */
  dispose?(): void;
}

/** 전시대 위(받침 윗면)에 서는 묶음 두 개 — st(정적, 합쳐짐)·dyn(움직임, kit.root). 둘 다 같은 자리·돌림 */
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

/** 여러 조각을 한 지오메트리로(움직이는 묶음의 그리기 호출을 줄인다) */
export function mergePieces(list: Piece[]): THREE.BufferGeometry {
  const gs = list.map((it) => {
    const g = it.geo;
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

/** 전시대 창에 사진 칸(표에 있을 때만) */
export function addPhoto(x: ExperienceCtx, id: string): void {
  const p = photosFor(COMM_PHOTOS, id)[0];
  const f = photoFigure('comm', p);
  if (f) x.panel.body.appendChild(f);
}

/** 전시물 안 자리(x, y, z)를 세계 좌표로(받침 윗면 [px, py, pz], 돌림 yaw) */
export function loc(px: number, py: number, pz: number, yaw: number, x: number, y: number, z: number): [number, number, number] {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [px + x * c + z * s, py + y, pz - x * s + z * c];
}

/** 체험 시점: 모형 앞 d m, 높이 dy. 가로 화면에서는 오른쪽 창에 가리지 않게 모형을 왼쪽으로 shift·d 만큼 비킨다 */
export function panelView(px: number, py: number, pz: number, yaw: number, d: number, dy: number, shift = 0.2): View {
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  const s = asp >= 1.3 ? -shift * d : 0;
  return { pos: loc(px, py, pz, yaw, s, dy, d), target: loc(px, py, pz, yaw, s, 0, 0) };
}

/** 구역의 정적 이름표 판(TagBag.flush 가 붙인 이름의 메시)을 켜고 끈다 — 떼어 보기 중에는 이름표가 부품을 따라가는 것만 보이게 */
export function tagGate(c: Ctx, name: string): (show: boolean) => void {
  return (show) => {
    const m = c.kit.root.getObjectByName(name);
    if (m) m.visible = show;
  };
}

/** 투명한 배경이 있는 그림판(구멍·글자만 그린 판)으로 바꾼다 */
export function clearBoard(b: Board): void {
  const m = b.mesh.material as THREE.MeshStandardMaterial;
  m.transparent = true;
  m.alphaTest = 0.04;
  m.depthWrite = false;
}

// 셀과 세대 구역 작은 도우미(cell/ 작업자 몫 — 주인 파일 common.ts 는 건드리지 않는다).
import * as THREE from 'three';
import { type Ctx, type View, localToWorld } from '../common';
import { photosFor, photoFrame } from '../../../../shared/photo';
import { COMM_PHOTOS } from '../../../photos';

/** 구역의 한 전시대(받침 위 정적 묶음 st + 움직이는 묶음 dyn) */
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

/** 체험 시점: 받침 가운데 [px, pz], 윗면 높이 py, 앞면 방향 yaw. 거리 d, 높이 dy. 가로 화면은 오른쪽 창을 피해 모형을 왼쪽으로 shift·d 만큼 비킨다 */
export function standView(px: number, py: number, pz: number, yaw: number, d: number, dy: number, shift = 0.2, ty = 0, side = 0): View {
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  const s = asp >= 1.3 ? shift * d * 0.5 : 0;
  return { pos: localToWorld(px, pz, yaw, s + side, py + dy, d), target: localToWorld(px, pz, yaw, s, py + ty, 0) };
}

/** 받침 뒤 세운 판에 사진을 거는 도우미(표에 없으면 null). which = 그 전시대의 몇 번째 사진 */
export function photoAt(c: Ctx, station: string, which: number, parent: THREE.Object3D, x: number, y: number, z: number, width: number): THREE.Group | null {
  const p = photosFor(COMM_PHOTOS, station)[which];
  const fr = photoFrame('comm', p, { width, bright: c.bright });
  if (!fr) return null;
  fr.position.set(x, y, z);
  parent.add(fr);
  return fr;
}

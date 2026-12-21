// 부품 구역 전시 공통 도우미(주인): 브라운관 유리 꼴(깔때기), 유리·구리 재질, 막대·화살표.

import * as THREE from 'three';
import { type Ctx, rod } from '../common';
import { mergeStatic } from '../../../../musk/kit/merge';

/** 투명 유리(브라운관·렌즈 틀 등) */
export function glassMat(c: Ctx, name = 'pt:glass', opacity = 0.32, tint = 0xbfe0ee): THREE.MeshStandardMaterial {
  return c.P.get(name, () => new THREE.MeshStandardMaterial({ color: tint, transparent: true, opacity, roughness: 0.08, metalness: 0.15, depthWrite: false, side: THREE.DoubleSide }));
}

/** 속이 빈 네모 깔때기(앞 z = 0 이 큰 쪽, 뒤 z = −len 이 작은 쪽). 앞쪽 반 너비 (fw, fh), 뒤쪽 반 너비 (bw, bh) */
export function funnelGeo(fw: number, fh: number, bw: number, bh: number, len: number): THREE.BufferGeometry {
  const f: [number, number][] = [
    [-fw, -fh],
    [fw, -fh],
    [fw, fh],
    [-fw, fh]
  ];
  const b: [number, number][] = [
    [-bw, -bh],
    [bw, -bh],
    [bw, bh],
    [-bw, bh]
  ];
  const pos: number[] = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const a = [f[i]![0], f[i]![1], 0];
    const bb = [f[j]![0], f[j]![1], 0];
    const cc = [b[j]![0], b[j]![1], -len];
    const dd = [b[i]![0], b[i]![1], -len];
    pos.push(...a, ...bb, ...cc, ...a, ...cc, ...dd);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export interface CrtMats {
  glass: THREE.Material;
  glassThick: THREE.Material;
  metal: THREE.Material;
  face: THREE.Material;
}

/**
 * 브라운관 유리 한 개(앞면 +z, 뒤쪽 −z). 반 너비 hw × 반 높이 hh 의 앞 유리판, 깔때기, 목.
 * 앞 유리판 두께 th, 깔때기 길이 len. 원점 = 앞 유리판 바깥 면 가운데.
 */
export function crtBulb(m: CrtMats, hw: number, hh: number, th: number, len: number): { group: THREE.Group; face: THREE.Mesh } {
  const g = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, hh * 2, th), m.glassThick);
  plate.position.z = -th / 2;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 - 0.04, hh * 2 - 0.04), m.face);
  face.position.z = -th - 0.002;
  face.rotation.y = Math.PI;
  const fun = new THREE.Mesh(funnelGeo(hw * 0.98, hh * 0.98, 0.05, 0.05, len), m.glass);
  fun.position.z = -th;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.2, 14, 1, true), m.glass);
  neck.rotation.x = Math.PI / 2;
  neck.position.z = -th - len - 0.1;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.06, 12), m.metal);
  base.rotation.x = Math.PI / 2;
  base.position.z = -th - len - 0.23;
  g.add(plate, fun, neck, base);
  return { group: g, face };
}

/** 가는 줄(두 점 사이) — 움직이면 setWire 로 다시 맞춘다 */
export function wire(c: Ctx): THREE.Mesh {
  return new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 5), c.M.frame);
}
export function setWire(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void {
  const d = b.clone().sub(a);
  const len = Math.max(1e-4, d.length());
  m.position.copy(a).addScaledVector(d, 0.5);
  m.scale.set(1, len, 1);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
}

/** 화살표(굵은 막대 + 머리). 원점에서 +y 방향으로 길이 len. 힘·방향 표시용 */
export function arrowMesh(len: number, r: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const head = Math.min(len * 0.4, r * 5);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len - head, 8), mat);
  shaft.position.y = (len - head) / 2;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(r * 2.2, head, 10), mat);
  tip.position.y = len - head / 2;
  g.add(shaft, tip);
  return g;
}

/** 한 묶음(그룹)의 메시를 재질별로 합친다(그룹의 변환은 그대로) */
export function bake(g: THREE.Group): THREE.Group {
  mergeStatic(g);
  return g;
}

export { rod };

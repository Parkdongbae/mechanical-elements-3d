// 첫째 구역 공통 도우미(주인, 기계와 공장의 관 a/base.ts 를 본뜸): 전시대 틀(받침 + 모형 묶음 + 이름표 + 조명), 시점, 막대·원기둥, 전로 통 꼴.
// 모형 묶음 g 는 받침 윗면 가운데가 원점이고 앞면이 +z(slot.yaw 로 돌린다). 받침 윗면 높이는 plinthFor 가 돌려준 값(f.top)을 쓴다.

import * as THREE from 'three';
import { type Ctx, type TagBag, plinthFor, light, A_COLOR } from '../common';
import type { Slot } from '../zone';

export interface Frame {
  /** 받침 윗면 높이(plinthFor 가 돌려준 값) */
  top: number;
  /** 앞(통로) 방향 */
  fx: number;
  fz: number;
  /** 모형 묶음(받침 윗면 가운데, 앞 +z) */
  g: THREE.Group;
}

/** 받침 + 모형 묶음 + 제목·기둥 이름표(모형 위 tagY) + 전시 조명 */
export function frame(c: Ctx, s: Slot, tags: TagBag, title: string, part: string | undefined, tagY = 1.3): Frame {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowA);
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  tags.add(title, [x + fx * 0.02, top + tagY, z + fz * 0.02], { yaw: s.yaw, color: A_COLOR });
  if (part) tags.add(part, [x + fx * 0.02, top + tagY - 0.13, z + fz * 0.02], { yaw: s.yaw, color: A_COLOR });
  light(c, [x + fx * 2.2, 5.0, z + fz * 2.2], [x, top + 0.45, z], { intensity: 170, angle: 0.42, shadow: true });
  return { top, fx, fz, g };
}

/** 모형 좌표 → 바깥 좌표(카메라 시점용) */
export function world(f: Frame, p: [number, number, number]): [number, number, number] {
  const v = new THREE.Vector3(...p).applyMatrix4(new THREE.Matrix4().makeRotationY(f.g.rotation.y)).add(f.g.position);
  return [v.x, v.y, v.z];
}

/** 앞에서 비스듬히 내려다보는 시점 */
export function frontView(f: Frame, dist: number, h: number, ty: number, side = 0): { pos: [number, number, number]; target: [number, number, number] } {
  return { pos: world(f, [side, h, dist]), target: world(f, [0, ty, 0]) };
}

/** 막대(가운데 [x,y,z], 크기 [w,h,d]) */
export function box(mat: THREE.Material, size: [number, number, number], pos: [number, number, number]): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  m.position.set(...pos);
  return m;
}

/** 원기둥(축 방향 'x'|'y'|'z') */
export function cyl(mat: THREE.Material, r: number, len: number, pos: [number, number, number], axis: 'x' | 'y' | 'z' = 'y', seg = 16): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(r, r, len, seg);
  if (axis === 'x') geo.rotateZ(Math.PI / 2);
  else if (axis === 'z') geo.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  return m;
}

/**
 * 서양배 모양 전로 통의 옆모습(반지름, 높이) — LatheGeometry 로 돌린다. 바닥 y 0, 입구 y h. 두께 wall.
 * open = true 면 바깥·안쪽 면을 이어 입구 테를 둘러 속이 빈 통이 된다(단면 보기용으로 thetaLength 를 줄여 쓴다).
 */
export function converterProfile(r: number, h: number, wall: number): THREE.Vector2[] {
  const out: [number, number][] = [
    [0, 0],
    [r * 0.72, 0],
    [r * 0.95, h * 0.12],
    [r, h * 0.35],
    [r * 0.97, h * 0.55],
    [r * 0.72, h * 0.8],
    [r * 0.42, h * 0.96],
    [r * 0.4, h],
    [r * 0.4 - wall, h],
    [r * 0.42 - wall, h * 0.95],
    [r * 0.72 - wall, h * 0.78],
    [r * 0.97 - wall, h * 0.55],
    [r - wall, h * 0.35],
    [r * 0.95 - wall, h * 0.14],
    [r * 0.72 - wall, wall],
    [0, wall]
  ];
  return out.map(([a, b]) => new THREE.Vector2(a, b));
}

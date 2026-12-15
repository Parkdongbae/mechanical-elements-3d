// 꾸밈(집계 안 됨): 「네 발 로봇 다리 한 짝 분해 모형」 탁자 — 옆 벌림 모터, 앞뒤 모터, 넓적다리, 무릎 모터, 정강이·발바닥을 떼어 나란히 놓았다.
// 걷는 로봇의 다리 하나에 전동 관절이 세 개 들어 있음을 보인다(그림은 quad.ts 의 다리와 같은 모양).

import * as THREE from 'three';
import type { Ctx } from '../common';
import { boxPlinth, tagSheet, ROBOT_INK } from '../common';
import { limbShell } from './rig';
import { TEXT } from '../data';

export function buildLegParts(c: Ctx, x: number, z: number, yaw: number): void {
  const T = TEXT.spot.parts;
  const top = 0.86;
  boxPlinth(c, x, z, 1.05, 0.38, top, true);
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = yaw;
  const dark = c.P.get('lp:dark', () => new THREE.MeshStandardMaterial({ color: 0x24282e, metalness: 0.6, roughness: 0.4 }));
  const cap = c.P.get('lp:cap', () => new THREE.MeshStandardMaterial({ color: 0x9aa4b0, metalness: 0.85, roughness: 0.3 }));
  const shell = c.P.get('lp:shell', () => new THREE.MeshPhysicalMaterial({ color: 0xf0be2c, roughness: 0.38, clearcoat: 0.6 }));
  const rod = c.P.get('lp:rod', () => new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.5 }));
  const copper = c.P.get('lp:copper', () => new THREE.MeshStandardMaterial({ color: 0xc8743a, metalness: 0.8, roughness: 0.3 }));
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number], r: [number, number, number] = [0, 0, 0]): void => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(...p);
    mesh.rotation.set(...r);
    mesh.castShadow = true;
    g.add(mesh);
  };
  // ① 옆 벌림 모터(축 = x)
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.13, 24), dark, [-0.95, 0.065, 0], [0, 0, Math.PI / 2]);
  add(new THREE.CylinderGeometry(0.045, 0.045, 0.135, 24), cap, [-0.95, 0.065, 0], [0, 0, Math.PI / 2]);
  // ② 앞뒤 모터(축 = z) — 뚜껑을 열어 코일이 보이게
  add(new THREE.CylinderGeometry(0.072, 0.072, 0.075, 24), dark, [-0.55, 0.075, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    add(new THREE.BoxGeometry(0.022, 0.012, 0.03), copper, [-0.55 + Math.cos(a) * 0.045, 0.151, Math.sin(a) * 0.045], [0, -a, 0]);
  }
  // ③ 넓적다리 외장(눕혀 놓음)
  add(limbShell(0.3, 0.062, 0.04, 0.62, 18), shell, [-0.2, 0.05, 0], [0, 0, Math.PI / 2]);
  // ④ 무릎 모터
  add(new THREE.CylinderGeometry(0.042, 0.042, 0.07, 20), dark, [0.25, 0.045, 0], [Math.PI / 2, 0, 0]);
  add(new THREE.CylinderGeometry(0.028, 0.028, 0.074, 20), cap, [0.25, 0.045, 0], [Math.PI / 2, 0, 0]);
  // ⑤ 정강이 + 발바닥
  add(new THREE.CylinderGeometry(0.021, 0.021, 0.32, 12), rod, [0.68, 0.025, 0], [0, 0, Math.PI / 2]);
  add(new THREE.SphereGeometry(0.036, 14, 10), rod, [0.86, 0.036, 0]);
  c.statics.add(g);
  const tags = tagSheet(
    [
      { text: T.a, pos: [-0.95, 0.03, 0.3], pitch: 1.1, color: ROBOT_INK },
      { text: T.b, pos: [-0.55, 0.03, 0.3], pitch: 1.1, color: ROBOT_INK },
      { text: T.c, pos: [-0.2, 0.03, 0.3], pitch: 1.1, color: ROBOT_INK },
      { text: T.d, pos: [0.25, 0.03, 0.3], pitch: 1.1, color: ROBOT_INK },
      { text: T.e, pos: [0.72, 0.03, 0.3], pitch: 1.1, color: ROBOT_INK },
      { text: T.title, pos: [0, 0.1, -0.33], color: ROBOT_INK }
    ],
    0.045
  );
  tags.position.set(x, top, z);
  tags.rotation.y = yaw;
  c.kit.root.add(tags);
}

// 보링 컴퍼니 관 공통 소품: 긴 받침, 사람 인형, 터널 입구 고리 등.

import * as THREE from 'three';
import { darkMetal, emissive, gloss, matte } from '../../kit/mats';
import { ORANGE } from './consts';

/** 긴 네모 받침(윗면 y = h). 모서리에 주황 빛 줄 */
export function longPlinth(w: number, d: number, h: number, color = ORANGE): THREE.Group {
  const g = new THREE.Group();
  // 몸통 윗면은 윗판(두께 5 cm) 밑면에서 끝낸다 — 윗판 윗면과 같은 높이에 면이 둘 생겨 줄무늬로 깜박이지 않게
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.15, d), darkMetal({ color: 0x1d2128, rough: 0.3 }));
  body.position.y = 0.1 + (h - 0.15) / 2;
  g.add(body);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, 0.1, d - 0.14), darkMetal({ color: 0x0f1115 }));
  foot.position.y = 0.05;
  g.add(foot);
  const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.05, d + 0.04), new THREE.MeshPhysicalMaterial({ color: 0x0e1116, metalness: 0.45, roughness: 0.14, clearcoat: 1 }));
  top.position.y = h - 0.025;
  g.add(top);
  const glow = emissive(color, 4);
  for (const [sw, sd, x, z] of [
    [w - 0.1, 0.025, 0, d / 2 - 0.02],
    [w - 0.1, 0.025, 0, -d / 2 + 0.02],
    [0.025, d - 0.1, w / 2 - 0.02, 0],
    [0.025, d - 0.1, -w / 2 + 0.02, 0]
  ] as const) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.025, sd), glow);
    s.position.set(x, 0.17, z);
    g.add(s);
  }
  return g;
}

/** 크기를 가늠하게 하는 사람 인형(키 h m, 학생 1.66 m). 발이 y = 0 */
export function person(h = 1.66, color = 0xe9edf2): THREE.Group {
  const g = new THREE.Group();
  const skin = gloss(0xf0c9a8, 0.5);
  const cloth = matte(color, 0.7);
  const dark = matte(0x2d3340, 0.8);
  const k = h / 1.66;
  const legs = new THREE.Mesh(new THREE.CapsuleGeometry(0.1 * k, 0.62 * k, 4, 10), dark);
  legs.position.y = 0.46 * k;
  g.add(legs);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.17 * k, 0.5 * k, 4, 12), cloth);
  torso.position.y = 1.07 * k;
  g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115 * k, 20, 14), skin);
  head.position.y = 1.56 * k;
  g.add(head);
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.05 * k, 0.5 * k, 4, 8), cloth);
    arm.position.set(sx * 0.23 * k, 1.05 * k, 0);
    arm.rotation.z = sx * 0.08;
    g.add(arm);
  }
  return g;
}

// steel-quiz 철과 콘크리트의 관 퀴즈 — 둥근 받침 위 작은 철근 콘크리트 보(속 철근이 천천히 빛남) + 이름표. [E] 로 6문제 창을 연다(정답 자리 ② ④ ① ③ ② ①).
// 주인이 지어 둔 것(작업자 d/ 는 꾸밈을 바꿔도 되지만 퀴즈 등록 꼴은 그대로 둔다).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, roundPlinth, light, D_COLOR } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';

export function buildQuiz(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, true, M.glowD);
  // 작은 보: 받침 둘 위에 콘크리트 보(반투명) — 아랫면 가까이 철근 두 줄
  for (const sx of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.18), M.concreteDark);
    b.position.set(X + sx * 0.36, H + 0.06, Z);
    c.statics.add(b);
  }
  const shell = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.16, 0.16), new THREE.MeshStandardMaterial({ color: 0xc8c6c0, roughness: 0.9, transparent: true, opacity: 0.45, depthWrite: false }));
  shell.position.set(X, H + 0.2, Z);
  c.kit.root.add(shell);
  const barMat = new THREE.MeshStandardMaterial({ color: 0x7a5a44, emissive: D_COLOR, emissiveIntensity: 0.2, roughness: 0.5, metalness: 0.5 });
  for (const dz of [-0.04, 0.04]) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.8, 8), barMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(X, H + 0.15, Z + dz);
    c.kit.root.add(bar);
  }
  tags.add(QUIZ.tag, [X, H + 0.72, Z], { color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.3, verb: QUIZ.verb, quiz: QUIZ.items });
  light(c, [X, 5.0, Z + 1.6], [X, 1.1, Z], { intensity: 140, angle: 0.4 });
  return {
    update(_dt, t) {
      barMat.emissiveIntensity = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.6));
    }
  };
}

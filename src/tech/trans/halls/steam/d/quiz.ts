// steam-quiz 증기와 철도의 관 퀴즈 — 둥근 받침 위 역무원 손등(초록 유리 등불이 천천히 깜박임) + 이름표. [E] 로 6문제 창을 연다(문제·정답 자리는 data.ts 그대로).
// 주인이 먼저 지어 둔 것(작업자 d/ 는 꾸밈을 바꿔도 되지만 퀴즈 등록 꼴은 그대로 둔다).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, roundPlinth, light, D_COLOR, GAS } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';

export function buildQuiz(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, true, M.glowD);
  // 손등: 둥근 몸통 + 손잡이 고리 + 굴뚝 뚜껑 + 유리 창(움직이는 불빛)
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.26, 18), M.ironDark);
  body.position.set(X, H + 0.13, Z);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.1, 18), M.ironDark);
  cap.position.set(X, H + 0.31, Z);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 6, 18), M.iron);
  ring.position.set(X, H + 0.42, Z);
  c.statics.add(body, cap, ring);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x2f8f55, emissive: 0x4fe08a, emissiveIntensity: 1.5, roughness: 0.2 });
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.065, 18), glassMat);
  lens.position.set(X, H + 0.14, Z + 0.121);
  c.kit.root.add(lens);
  tags.add(QUIZ.tag, [X, H + 0.75, Z], { color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.3, verb: QUIZ.verb, quiz: QUIZ.items });
  light(c, [X, 5.4, Z + 1.6], [X, 1.1, Z], { intensity: 140, angle: 0.4, lens: 'warm', color: GAS });
  return {
    update(_dt, t) {
      glassMat.emissiveIntensity = 1.2 + 0.8 * Math.max(0, Math.sin(t * 1.6));
    }
  };
}

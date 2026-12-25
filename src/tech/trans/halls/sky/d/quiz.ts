// sky-quiz 하늘의 관 퀴즈 — 둥근 받침 위 작은 바람 자루(천천히 흔들림)와 날개 단면 + 이름표. [E] 로 6문제 창을 연다(문제·정답 자리는 data.ts 그대로).
// 주인이 먼저 지어 둔 것(작업자 d/ 는 꾸밈을 바꿔도 되지만 퀴즈 등록 꼴은 그대로 둔다).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, roundPlinth, light, D_COLOR } from '../common';
import { QUIZ } from '../data';
import { mergeStatic } from '../../../../../musk/kit/merge';
import type { Slot } from '../zone';

export function buildQuiz(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, true, M.glowD);
  // 바람 자루: 기둥 + 고리 + 줄무늬 자루(움직임)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.7, 8), M.white);
  pole.position.set(X - 0.22, H + 0.35, Z);
  // 날개 단면(위가 볼록한 납작한 판)
  const shape = new THREE.Shape();
  shape.moveTo(-0.22, 0);
  shape.bezierCurveTo(-0.16, 0.07, 0.05, 0.06, 0.22, 0);
  shape.bezierCurveTo(0.05, 0.01, -0.16, -0.02, -0.22, 0);
  const wing = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: false }), M.alu);
  wing.position.set(X + 0.18, H + 0.32, Z - 0.09);
  wing.rotation.z = 0.12;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6), M.steelDark);
  stem.position.set(X + 0.18, H + 0.15, Z);
  c.statics.add(pole, wing, stem);
  const sock = new THREE.Group();
  sock.position.set(X - 0.22, H + 0.66, Z);
  const orange = new THREE.MeshStandardMaterial({ color: 0xf06a1c, roughness: 0.7, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const r0 = 0.06 - i * 0.009;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(r0 - 0.009, r0, 0.08, 12, 1, true), i % 2 ? M.white : orange);
    seg.rotation.z = Math.PI / 2;
    seg.position.x = 0.05 + i * 0.08;
    sock.add(seg);
  }
  mergeStatic(sock); // 함께 흔들리는 줄무늬 넷 → 색마다 하나
  c.kit.root.add(sock);
  tags.add(QUIZ.tag, [X, H + 1.05, Z], { color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.3, bubbleY: 2.3, verb: QUIZ.verb, quiz: QUIZ.items });
  light(c, [X, 5.4, Z + 1.6], [X, 1.1, Z], { intensity: 140, angle: 0.4 });
  return {
    update(_dt, t) {
      sock.rotation.y = Math.sin(t * 0.7) * 0.5;
      sock.rotation.z = -0.15 + Math.sin(t * 1.3) * 0.08;
    }
  };
}

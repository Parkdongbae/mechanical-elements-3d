// change-quiz 기술과 사회의 관 퀴즈(주인) — 둥근 받침 위 맞물린 톱니바퀴 둘(서로 반대로 돎)과 작은 사슬 고리 셋 + 이름표. [E] 로 6문제 창을 연다(data.ts 그대로).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, roundPlinth, light, gear, D_COLOR } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';

export function buildQuiz(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, true, M.glowD);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.52, 0.06), M.woodDark);
  post.position.set(X, H + 0.26, Z - 0.12);
  c.statics.add(post);
  // 사슬 고리 셋(정적)
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 18), M.brass);
    ring.position.set(X - 0.12 + i * 0.12, H + 0.06, Z + 0.22);
    ring.rotation.set(Math.PI / 2, 0, i % 2 ? Math.PI / 2 : 0);
    if (i % 2) ring.rotation.set(0, 0, 0);
    c.statics.add(ring);
  }
  // 맞물린 톱니(큰 14잇, 작은 10잇): 가운데 사이 = r1 + r2 − 이 높이, 서로 반대로 돈다
  const r1 = 0.17;
  const r2 = 0.12;
  const g1 = gear(r1, 14, 0.04, M.brass);
  const g2 = gear(r2, 10, 0.04, M.steel);
  const dist = r1 + r2 - r1 * 0.16 * 0.9;
  g1.position.set(X - dist / 2, H + 0.33, Z - 0.07);
  g2.position.set(X + dist / 2, H + 0.33, Z - 0.07);
  g2.rotation.z = Math.PI / 10;
  c.kit.root.add(g1, g2);
  tags.add(QUIZ.tag, [X, H + 0.8, Z], { color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.2, verb: QUIZ.verb, quiz: QUIZ.items });
  light(c, [X, 5.0, Z + 1.6], [X, 1.1, Z], { intensity: 140, angle: 0.4 });
  return {
    update(dt) {
      g1.rotation.z += dt * 0.6;
      g2.rotation.z -= dt * 0.6 * (14 / 10);
    }
  };
}

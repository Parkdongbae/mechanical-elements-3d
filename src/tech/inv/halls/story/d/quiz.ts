// story-quiz 발명 이야기의 관 퀴즈 — 둥근 받침 위 펼친 책 한 권과 붙였다 떼는 쪽지 셋(천천히 팔랑임) + 이름표. [E] 로 6문제 창을 연다(문제·정답 자리는 data.ts 그대로).
// 주인이 먼저 지어 둔 것(작업자 d/ 는 꾸밈을 바꿔도 되지만 퀴즈 등록 꼴은 그대로 둔다).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, roundPlinth, light, rigid, D_COLOR } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';

export function buildQuiz(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, true, M.glowD);
  // 펼친 책(두 쪽 + 등) — 정적
  for (const sx of [-1, 1]) {
    const pg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.46), M.paper);
    pg.position.set(X + sx * 0.19, H + 0.05, Z);
    pg.rotation.z = -sx * 0.1;
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.015, 0.48), M.paperDark);
    cover.position.set(X + sx * 0.19, H + 0.025, Z);
    cover.rotation.z = -sx * 0.1;
    c.statics.add(pg, cover);
  }
  // 붙였다 떼는 쪽지 셋(한 묶음으로 팔랑임)
  const notes = new THREE.Group();
  notes.position.set(X, H + 0.09, Z);
  for (const [dx, dz, ry] of [
    [-0.2, -0.05, 0.2],
    [0.18, 0.08, -0.15],
    [0.02, -0.14, 0.05]
  ] as const) {
    const n = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.004, 0.12), M.note);
    n.position.set(dx, 0, dz);
    n.rotation.y = ry;
    notes.add(n);
  }
  rigid([notes]);
  c.kit.root.add(notes);
  tags.add(QUIZ.tag, [X, H + 0.62, Z], { color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.3, verb: QUIZ.verb, quiz: QUIZ.items });
  light(c, [X, 4.8, Z + 1.6], [X, 1.1, Z], { intensity: 130, angle: 0.4 });
  return {
    update(_dt, t) {
      notes.position.y = H + 0.09 + Math.sin(t * 1.3) * 0.012;
      notes.rotation.y = Math.sin(t * 0.5) * 0.08;
    }
  };
}

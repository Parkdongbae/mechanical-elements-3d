// grow-quiz 기르고 발효하는 관 퀴즈 — 둥근 받침 위에서 천천히 도는 커다란 완두 꼬투리 + 이름표. [E] 로 6문제 창을 연다(정답 자리 ② ③ ① ④ ② ①).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, roundPlinth, D_COLOR } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';
import { addPaint, cylG, paint } from '../kit';
import { leafG, podG } from '../plants';
import { paintAll, paintG } from '../kit';

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, true, c.M.glowD);
  addPaint(s, H, paint(0x6a4526, cylG(0.14, 0.05, 'y', 0, 0.025, 0, 24), cylG(0.016, 0.14, 'y', 0, 0.12, 0, 12)));
  const lf = [0, 1, 2].map((i) => {
    const g = leafG(0.16, 0.1, 0.5, -0.3, 0.2, 0.5);
    g.rotateY((i * Math.PI * 2) / 3);
    g.translate(0, 0.56, 0);
    return paintG(g, 0x6da144);
  });
  const pod = podG(0.4, true);
  pod.translate(0, 0.56, 0);
  const m = new THREE.Mesh(paintAll([pod, ...lf]), c.M.vc);
  m.position.set(X, H + 0.05, Z);
  c.kit.root.add(m);
  tags.add(QUIZ.title, [X, H + 0.86, Z], { yaw: s.yaw, color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + Math.cos(s.yaw) * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 2.2, verb: QUIZ.verb, quiz: QUIZ.items });
  return {
    update(dt) {
      m.rotation.y += Math.min(dt, 0.1) * 0.7;
    }
  };
}

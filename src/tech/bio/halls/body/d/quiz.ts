// body-quiz 몸속을 보고 돕는 관 퀴즈 — 둥근 받침 위에서 천천히 도는 커다란 두 귀 청진기 꼴 + 이름표. [E] 로 6문제 창을 연다(정답 자리 ④ ① ③ ② ③ ②).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, roundPlinth, D_COLOR } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';
import { type Pt, addPaint, cylG, mesh, paint, sphG, tubeG } from '../kit';

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, true, c.M.glowD);
  addPaint(s, H, paint(0x5a6b7c, cylG(0.17, 0.05, 'y', 0, 0.025, 0, 28), cylG(0.016, 0.74, 'y', 0, 0.4, -0.02, 12)));
  const g = new THREE.Group();
  g.position.set(X, H + 0.08, Z);
  c.kit.root.add(g);
  const arm = (k: number): Pt[] => [[0, 0.36, 0], [k * 0.12, 0.44, 0], [k * 0.17, 0.58, 0], [k * 0.11, 0.7, 0]];
  const m = mesh(
    g,
    c.M.vc,
    paint(0x35404c, tubeG([[0, 0.36, 0], [0.01, 0.28, 0.02], [0.14, 0.2, 0.04], [0.2, 0.1, 0.04], [0.1, 0.06, 0.06], [0.02, 0.13, 0.08]], 0.017, 60), sphG(0.024, -0.11, 0.7, 0), sphG(0.024, 0.11, 0.7, 0)),
    paint(0xaab5be, tubeG(arm(-1), 0.012, 30), tubeG(arm(1), 0.012, 30)),
    paint(0x9068c8, cylG(0.085, 0.03, 'z', 0, 0.16, 0.1, 36)),
    paint(0xe4eaef, cylG(0.07, 0.012, 'z', 0, 0.16, 0.12, 36))
  );
  m.castShadow = true;
  tags.add(QUIZ.title, [X, H + 1.0, Z], { yaw: s.yaw, color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + Math.cos(s.yaw) * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 2.2, verb: QUIZ.verb, quiz: QUIZ.items });
  return {
    update(dt) {
      g.rotation.y += Math.min(dt, 0.1) * 0.7;
    }
  };
}

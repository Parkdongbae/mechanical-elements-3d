// germ-quiz 작은 생명과 감염병의 관 퀴즈 — 둥근 받침 위에서 천천히 도는 커다란 돋보기와 알갱이 + 이름표. [E] 로 6문제 창을 연다(정답 자리 ① ② ③ ④ ① ③).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, roundPlinth, D_COLOR, GERM, USEFUL } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';
import { addPaint, cylG, mesh, paint, sphG } from '../kit';

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, true, c.M.glowD);
  addPaint(s, H, paint(0x5f3a20, cylG(0.15, 0.05, 'y', 0, 0.025, 0, 24), cylG(0.016, 0.12, 'y', 0, 0.1, 0, 12)));
  const g = new THREE.Group();
  g.position.set(X, H + 0.15, Z);
  c.kit.root.add(g);
  const m = mesh(
    g,
    c.M.vc,
    paint(0xc99a3c, new THREE.TorusGeometry(0.21, 0.026, 12, 48).translate(0, 0.42, 0), cylG(0.02, 0.05, 'y', 0, 0.175, 0, 12)),
    paint(0x5f3a20, cylG(0.032, 0.16, 'y', 0, 0.08, 0, 16)),
    paint(GERM, sphG(0.05, -0.06, 0.46, 0), sphG(0.04, 0.06, 0.37, 0)),
    paint(USEFUL, sphG(0.038, 0.07, 0.49, 0), sphG(0.03, -0.05, 0.36, 0))
  );
  m.castShadow = true;
  const glass = new THREE.Mesh(cylG(0.2, 0.012, 'z', 0, 0.42, 0, 40), c.M.glass);
  g.add(glass);
  tags.add(QUIZ.title, [X, H + 0.96, Z], { yaw: s.yaw, color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + Math.cos(s.yaw) * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 2.2, verb: QUIZ.verb, quiz: QUIZ.items });
  return {
    update(dt) {
      g.rotation.y += Math.min(dt, 0.1) * 0.7;
    }
  };
}

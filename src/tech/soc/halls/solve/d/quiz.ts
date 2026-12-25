// solve-quiz 문제 해결의 관 퀴즈(주인이 지어 둠) — 둥근 받침 위 작은 두 책상과 그 사이의 세모 짜임 종이 다리(천천히 도는 받침판) + 이름표. [E] 로 6문제 창을 연다(data.ts 그대로).
// 작업자 d/ 는 꾸밈을 바꿔도 되지만 퀴즈 등록 꼴은 그대로 둔다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, plinthFor, light, rod, rigid, D_COLOR } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';

export function buildQuiz(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [X, Z] = s.pos;
  const H = plinthFor(c, s, M.glowD);
  // 도는 받침판 위 작은 장면(한 묶음으로 합침)
  const turn = new THREE.Group();
  turn.position.set(X, H, Z);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.03, 32), M.woodLight);
  disc.position.y = 0.015;
  turn.add(disc);
  for (const sx of [-1, 1]) {
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.26), M.wood);
    top.position.set(sx * 0.24, 0.2, 0);
    turn.add(top);
    for (const [lx, lz] of [
      [-0.09, -0.1],
      [0.09, -0.1],
      [-0.09, 0.1],
      [0.09, 0.1]
    ] as const) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.19, 0.015), M.steelDark);
      leg.position.set(sx * 0.24 + lx, 0.1, lz);
      turn.add(leg);
    }
  }
  // 세모 짜임 종이 다리(종이 판 + 옆 세모 둘)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.006, 0.1), M.paper);
  deck.position.set(0, 0.214, 0);
  turn.add(deck);
  for (const dz of [-0.05, 0.05]) {
    const pts: [number, number, number][] = [];
    for (let i = 0; i <= 4; i++) pts.push([-0.16 + i * 0.08, 0.217, dz]);
    for (let i = 0; i < 4; i++) {
      turn.add(rod(pts[i]!, pts[i + 1]!, 0.004, M.paperB, 5));
      const apex: [number, number, number] = [-0.12 + i * 0.08, 0.27, dz];
      turn.add(rod(pts[i]!, apex, 0.004, M.paperB, 5), rod(apex, pts[i + 1]!, 0.004, M.paperB, 5));
      if (i < 3) turn.add(rod(apex, [-0.04 + i * 0.08, 0.27, dz], 0.004, M.paperB, 5));
    }
  }
  // 작은 추 셋
  for (let i = 0; i < 3; i++) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 12), M.steel);
    w.position.set(0, 0.29 + i * 0.021, 0);
    turn.add(w);
  }
  rigid([turn]);
  c.kit.root.add(turn);
  tags.add(QUIZ.tag, [X, H + 0.62, Z], { yaw: s.yaw, color: D_COLOR });
  const fz = Math.cos(s.yaw);
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + fz * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.2, verb: QUIZ.verb, quiz: QUIZ.items });
  light(c, [X, 4.6, Z - fz * 1.6], [X, H + 0.2, Z], { intensity: 120, angle: 0.4 });
  return {
    update(dt) {
      turn.rotation.y += dt * 0.35;
    }
  };
}

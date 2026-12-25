// mass-quiz 대량 생산의 관 퀴즈 — 둥근 받침 위 천천히 도는 돌림판과 장난감 차 한 대, 그 곁 작은 강철 판 더미 + 이름표. [E] 로 6문제 창을 연다(문제·정답 자리는 data.ts 그대로).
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
  // 강철 판 더미(정적)
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.018, 0.22), M.steel);
    p.position.set(X + 0.36, H + 0.012 + i * 0.022, Z - 0.22);
    p.rotation.y = i * 0.07;
    c.statics.add(p);
  }
  // 돌림판 + 장난감 차(함께 돈다 — 한 메시로 합친다)
  const spin = new THREE.Group();
  spin.position.set(X - 0.08, H, Z + 0.05);
  const disk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 32), M.ironDark);
  disk.position.y = 0.015;
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.15), M.steelDark);
  chassis.position.y = 0.075;
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.14), M.plasticRed);
  body.position.set(-0.02, 0.13, 0);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.13), M.plasticRed);
  hood.position.set(0.12, 0.115, 0);
  spin.add(disk, chassis, body, hood);
  for (const dx of [-0.11, 0.11])
    for (const dz of [-0.085, 0.085]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 14), M.rubber);
      w.rotation.x = Math.PI / 2;
      w.position.set(dx, 0.065, dz);
      spin.add(w);
    }
  c.kit.root.add(spin);
  rigid([spin]);
  tags.add(QUIZ.tag, [X, H + 0.72, Z], { color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.3, verb: QUIZ.verb, quiz: QUIZ.items });
  light(c, [X, 5.2, Z + 1.6], [X, 1.1, Z], { intensity: 140, angle: 0.4 });
  return {
    update(dt) {
      spin.rotation.y += dt * 0.5;
    }
  };
}

// machine-quiz 기계와 공장의 관 퀴즈 — 둥근 받침 위 작은 톱니바퀴 둘(서로 맞물려 돎)과 실패 하나 + 이름표. [E] 로 6문제 창을 연다(문제·정답 자리는 data.ts 그대로).
// 주인이 먼저 지어 둔 것(작업자 d/ 는 꾸밈을 바꿔도 되지만 퀴즈 등록 꼴은 그대로 둔다).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, roundPlinth, light, D_COLOR } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';

function gear(r: number, teeth: number, w: number, mat: THREE.Material): THREE.Mesh {
  const sh = new THREE.Shape();
  const n = teeth * 2;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = i % 2 ? r : r * 0.84;
    const a0 = a - Math.PI / n / 2;
    const a1 = a + Math.PI / n / 2;
    if (i === 0) sh.moveTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
    else sh.lineTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
    sh.lineTo(Math.cos(a1) * rr, Math.sin(a1) * rr);
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, r * 0.18, 0, Math.PI * 2, true);
  sh.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false, curveSegments: 4 });
  geo.translate(0, 0, -w / 2);
  return new THREE.Mesh(geo, mat);
}

export function buildQuiz(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, true, M.glowD);
  // 톱니바퀴 받침 기둥 + 실패
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 0.06), M.woodDark);
  post.position.set(X, H + 0.25, Z - 0.12);
  const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 14), M.yarn);
  bob.position.set(X + 0.42, H + 0.1, Z + 0.15);
  c.statics.add(post, bob);
  const g1 = gear(0.17, 14, 0.04, M.brass);
  g1.position.set(X - 0.13, H + 0.33, Z - 0.06);
  const g2 = gear(0.12, 10, 0.04, M.steel);
  g2.position.set(X + 0.15, H + 0.33, Z - 0.06);
  c.kit.root.add(g1, g2);
  tags.add(QUIZ.tag, [X, H + 0.78, Z], { color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.3, verb: QUIZ.verb, quiz: QUIZ.items });
  light(c, [X, 5.2, Z + 1.6], [X, 1.1, Z], { intensity: 140, angle: 0.4 });
  return {
    update(dt) {
      g1.rotation.z += dt * 0.6;
      g2.rotation.z -= dt * 0.6 * (14 / 10);
    }
  };
}

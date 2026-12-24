// telegraph-quiz 전신관 퀴즈 — 받침 위에서 딸깍거리는 음향기 모양 소품(황동 지렛대가 오르내림) + 이름표. [E] 로 6문제 창을 연다(문제·정답 자리는 data.ts 그대로).

import * as THREE from 'three';
import { type Ctx, type TagBag, roundPlinth, light, D_COLOR, WARM } from '../common';
import { QUIZ } from '../data';
import type { Part } from '../a/volta';

const X = 28.6;
const Z = 8.6;
const H = 0.95;

export function buildQuiz(c: Ctx, tags: TagBag): Part {
  const M = c.M;
  roundPlinth(c, X, Z, 0.75, H, true, M.glowD);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.26), M.woodDark);
  base.position.set(X, H + 0.03, Z);
  c.statics.add(base);
  for (const dx of [-0.12, 0.12]) {
    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 16), M.coil);
    coil.position.set(X + dx, H + 0.11, Z);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.015, 16), M.brass);
    cap.position.set(X + dx, H + 0.17, Z);
    c.statics.add(coil, cap);
  }
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.05), M.brassDark);
  post.position.set(X + 0.26, H + 0.16, Z);
  c.statics.add(post);
  const lever = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.04), M.brass);
  bar.position.x = -0.25;
  const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.05), M.iron);
  bolt.position.set(-0.3, -0.02, 0);
  lever.add(bar, bolt);
  lever.position.set(X + 0.26, H + 0.24, Z);
  c.kit.root.add(lever);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.018, 8, 56), M.glowD);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(X, H + 0.45, Z);
  c.statics.add(ring);
  tags.add(QUIZ.tag, [X, H + 0.9, Z], { color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.5, verb: QUIZ.verb, quiz: QUIZ.items });
  light(c, [X, 5.4, Z - 1.6], [X, 1.2, Z], { intensity: 150, angle: 0.4, lens: 'warm', color: WARM });
  return {
    update(_dt, t) {
      // 딸깍: 1.6초마다 한 번 눌렸다 올라온다
      const ph = (t % 1.6) / 1.6;
      lever.rotation.z = ph < 0.08 ? (-ph / 0.08) * 0.07 : ph < 0.18 ? -0.07 + ((ph - 0.08) / 0.1) * 0.07 : 0;
    }
  };
}

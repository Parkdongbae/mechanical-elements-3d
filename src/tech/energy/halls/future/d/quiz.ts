// future-quiz 새 에너지와 저장 퀴즈 — 둥근 받침 위에서 물방울(모아 둔 물)과 번개(전기)를 천천히 돌리는 고리 + 이름표. [E] 로 6문제 창(정답 자리 ④ ② ① ③ ② ④).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, roundPlinth, D_COLOR } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';
import { cylG, mergeGeos } from '../kit';

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, true, c.M.glowD);
  c.statics.add(new THREE.Mesh(mergeGeos([cylG(0.15, 0.05, 'y', X, H + 0.025, Z, 26), cylG(0.018, 0.2, 'y', X, H + 0.14, Z, 14)]), c.M.steelDark));
  // 물방울(돌린 꼴)과 번개
  const prof = [[0, 0.17], [0.03, 0.1], [0.075, 0.0], [0.085, -0.055], [0.06, -0.11], [0, -0.13]].map(([a, b]) => new THREE.Vector2(a!, b!));
  const drop = new THREE.LatheGeometry(new THREE.SplineCurve(prof.reverse()).getPoints(24).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), 26);
  drop.translate(-0.14, 0, 0);
  const sh = new THREE.Shape();
  for (const [i, [x, y]] of ([[0.02, 0.17], [-0.07, -0.02], [-0.005, -0.02], [-0.03, -0.16], [0.075, 0.04], [0.01, 0.04], [0.06, 0.17]] as const).entries()) i ? sh.lineTo(x, y) : sh.moveTo(x, y);
  sh.closePath();
  const bolt = new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelEnabled: false });
  bolt.translate(0.14, 0, -0.0175);
  const g = new THREE.Group();
  g.position.set(X, H + 0.52, Z);
  g.add(new THREE.Mesh(drop, c.M.drop), new THREE.Mesh(bolt, c.M.elec));
  c.kit.root.add(g);
  c.statics.add(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.014, 10, 48).translate(X, H + 0.52, Z), c.M.steel));
  tags.add(QUIZ.title, [X, H + 1.12, Z], { color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 2.45, verb: QUIZ.verb, quiz: QUIZ.items });
  return {
    update(dt) {
      g.rotation.y += Math.min(dt, 0.1) * 0.7;
    }
  };
}

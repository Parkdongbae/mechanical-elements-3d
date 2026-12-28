// gene-quiz 유전자와 생명 윤리의 관 퀴즈 — 둥근 받침 위에서 천천히 도는 이중 나선(오른쪽 감김, 짝은 PAIR) + 이름표. [E] 로 6문제 창을 연다(정답 자리 ③ ① ② ④ ① ④).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, roundPlinth, E_COLOR, STRAND, STRAND2 } from '../common';
import { QUIZ } from '../data';
import { PAIR, colOf, helixPoint } from '../dna';
import type { Slot } from '../zone';
import { type Pt, addPaint, cylG, mesh, paint, rodG, tubeG } from '../kit';

const SEQ = 'GATCCATGCAGTTC';

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, true, c.M.glowE);
  addPaint(s, H, paint(0x6a5a86, cylG(0.24, 0.05, 'y', 0, 0.025, 0, 32)));
  const g = new THREE.Group();
  g.position.set(X, H + 0.07, Z);
  c.kit.root.add(g);
  const n = SEQ.length;
  const at = (i: number, k: 0 | 1): Pt => helixPoint(i, n, k, 1, 0.19, 0.055);
  const all = Array.from({ length: n }, (_, i) => i);
  const m = mesh(
    g,
    c.M.vc,
    paint(STRAND, tubeG(all.map((i) => at(i, 0)), 0.022, 80)),
    paint(STRAND2, tubeG(all.map((i) => at(i, 1)), 0.022, 80)),
    ...all.flatMap((i) => {
      const [a, b] = [at(i, 0), at(i, 1)];
      const mid: Pt = [(a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2];
      return [paint(colOf(SEQ[i]!), rodG(a, mid, 0.016, 8)), paint(colOf(PAIR[SEQ[i]!]!), rodG(mid, b, 0.016, 8))];
    })
  );
  m.castShadow = true;
  tags.add(QUIZ.title, [X, H + 1.0, Z], { yaw: s.yaw, color: E_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + Math.cos(s.yaw) * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 2.2, verb: QUIZ.verb, quiz: QUIZ.items });
  return {
    update(dt) {
      g.rotation.y += Math.min(dt, 0.1) * 0.7;
    }
  };
}

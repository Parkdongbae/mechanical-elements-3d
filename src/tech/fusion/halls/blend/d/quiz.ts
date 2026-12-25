// blend-quiz 합쳐서 새로워지는 기술 퀴즈 — 둥근 받침 위에서 천천히 도는 다섯 색 꼬인 띠 + 이름표. [E] 로 6문제 창을 연다(정답 자리 ② ① ③ ④ ③ ①).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, BAND, roundPlinth, D_COLOR } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';
import { BAND_ORDER } from '../bands';
import { mergeGeos, pBall, pCyl, strandG } from '../kit';

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, true, c.M.glowD);
  c.statics.add(new THREE.Mesh(mergeGeos([pCyl(0x7a553a, 0.24, 0.05, 'y', X, H + 0.025, Z, 32), pCyl(0x7a553a, 0.022, 0.8, 'y', X, H + 0.44, Z, 14), pBall(0x7a553a, 0.05, X, H + 0.86, Z)]), c.M.paint));
  // 아래에서는 벌어져 있다가 위로 가며 한 가닥으로
  const g = strandG({
    axis: [[0, 0.06, 0], [0, 0.3, 0], [0, 0.55, 0], [0, 0.82, 0]],
    colors: BAND_ORDER.map((k) => BAND[k].color),
    starts: BAND_ORDER.map((_, i) => [Math.cos((i / 5) * Math.PI * 2) * 0.22, 0.06, -Math.sin((i / 5) * Math.PI * 2) * 0.22]),
    dir0: [0, 0, 1],
    R: 0.06,
    w: 0.085,
    w0: 0.1,
    turns: 1.6,
    join: 0.4,
    seg: 90
  });
  const rope = new THREE.Mesh(g, c.M.ribbon);
  rope.position.set(X, H, Z);
  c.kit.root.add(rope);
  tags.add(QUIZ.title, [X, H + 1.12, Z], { color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 2.45, verb: QUIZ.verb, quiz: QUIZ.items });
  return {
    update(dt) {
      rope.rotation.y += Math.min(dt, 0.1) * 0.7;
    }
  };
}

// bench-quiz 퀴즈 — 둥근 받침 위에 건전지 둘과 전구 하나를 이은 회로(두 가닥으로 한 바퀴 이어져 늘 켜져 있다). [E] 로 6문제 창(정답 자리 ③ ④ ① ② ④ ②). 전시대 수에는 넣지 않는다(extra).

import * as THREE from 'three';
import { type Ctx, type Part, cylG, light, D_COLOR } from '../common';
import { QUIZ } from '../data';
import { QUIZ_POS } from '../zone';
import { Rig } from '../rig';

export function buildQuiz(c: Ctx): Part {
  const [x, z] = QUIZ_POS;
  const M = c.M;
  const put = (g: THREE.BufferGeometry, m: THREE.Material): void => {
    c.statics.add(new THREE.Mesh(g.translate(x, 0, z), m));
  };
  put(cylG(0.58, 0.6, 0.06, 0, 0, 0, 40), M.foot);
  put(cylG(0.5, 0.5, 0.82, 0, 0.06, 0, 40), M.plinth);
  put(cylG(0.52, 0.52, 0.03, 0, 0.87, 0, 40), M.plinthTop);
  put(new THREE.TorusGeometry(0.505, 0.012, 6, 48).rotateX(Math.PI / 2).translate(0, 0.84, 0), M.glowD);
  put(cylG(0.48, 0.48, 0.02, 0, 0.9, 0, 40), M.pcb);
  c.kit.collider.addCircle(x, z, 0.7);
  // 회로: 전구(뒤) ← 건전지 둘(앞). 전류는 건전지의 +(오른쪽)에서 나와 전구를 지나 − 로 돌아온다
  const K = 1.14;
  const g = new THREE.Group();
  g.position.set(x, 0.9, z);
  g.scale.setScalar(K);
  c.kit.root.add(g);
  g.updateMatrixWorld(true);
  const rig = new Rig(c, { dyn: g, put: (q, m) => put(q.scale(K, K, K).translate(0, 0.9, 0), m) }, { pool: c.beads, frame: g.matrixWorld, cap: 40, iRef: 0.15 });
  const Y = 0.07;
  const F = 0.18;
  const B = -0.12;
  rig.cells('bat', 2, 0, F);
  rig.bulb('lamp', 0, B, 10);
  rig.setWires([
    { a: 'bat.b', b: 'lamp.b', path: [[0.33, Y, F], [0.33, Y, B], [0.12, Y, B]] },
    { a: 'lamp.a', b: 'bat.a', path: [[-0.12, Y, B], [-0.33, Y, B], [-0.33, Y, F]] }
  ]);
  c.titles.add(QUIZ.tag, [x, 1.62, z], { color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [x, z + 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 2.1, verb: QUIZ.verb, quiz: QUIZ.items, extra: true });
  light(c, [x, 5.0, z + 2.6], [x, 1.1, z], { intensity: 80, angle: 0.36 });
  return {
    update(dt) {
      rig.update(dt);
    }
  };
}

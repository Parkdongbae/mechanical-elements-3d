// semi-quiz 퀴즈 — 둥근 받침 위 큰 발광 다이오드(파란빛, 천천히 밝아졌다 어두워짐). [E] 로 6문제 창(정답 자리 ② ① ③ ④ ③ ②). 전시대 수에는 넣지 않는다(extra).

import * as THREE from 'three';
import { type Ctx, type Part, cylG, light, D_COLOR } from '../common';
import { QUIZ } from '../data';
import { QUIZ_POS } from '../zone';
import { Led } from '../gear';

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
  put(cylG(0.4, 0.4, 0.02, 0, 0.9, 0, 32), M.pcb);
  c.kit.collider.addCircle(x, z, 0.7);
  const led = new Led(c, c.kit.root, x, z, { k: 1.9, color: 0x2f7dff });
  led.g.position.y = 0.92;
  c.titles.add(QUIZ.tag, [x, 1.72, z], { color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [x, z + 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 2.1, verb: QUIZ.verb, quiz: QUIZ.items, extra: true });
  light(c, [x, 5.0, z + 2.6], [x, 1.1, z], { intensity: 80, angle: 0.36 });
  return {
    update(_dt, t) {
      led.set(0.4 + 0.3 * Math.sin(t * 1.5));
    }
  };
}

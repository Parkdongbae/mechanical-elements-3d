// spark-quiz 퀴즈 — 둥근 받침 위 전구(천천히 밝아졌다 어두워짐). [E] 로 6문제 창(정답 자리 ② ④ ③ ① ② ③). 전시대 수에는 넣지 않는다(extra).

import * as THREE from 'three';
import { type Ctx, type Part, cylG, light, D_COLOR } from '../common';
import { QUIZ } from '../data';
import { QUIZ_POS } from '../zone';
import { emissive } from '../../../../../musk/kit/mats';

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
  put(cylG(0.13, 0.15, 0.05, 0, 0.9, 0, 28), M.woodDark);
  put(cylG(0.075, 0.075, 0.12, 0, 0.95, 0, 24), M.brass);
  put(new THREE.SphereGeometry(0.17, 28, 20).translate(0, 1.2, 0), M.glass);
  c.kit.collider.addCircle(x, z, 0.7);
  const fm = emissive(0xffb347, 2, 0x33271a);
  const fil = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.009, 8, 24, Math.PI).translate(x, 1.17, z), fm);
  c.kit.root.add(fil);
  c.titles.add(QUIZ.tag, [x, 1.56, z], { color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [x, z + 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 2.1, verb: QUIZ.verb, quiz: QUIZ.items, extra: true });
  light(c, [x, 5.0, z + 2.6], [x, 1.1, z], { intensity: 80, angle: 0.36 });
  return {
    update(_dt, t) {
      fm.emissiveIntensity = 2.5 + 2.2 * Math.sin(t * 1.5);
    }
  };
}

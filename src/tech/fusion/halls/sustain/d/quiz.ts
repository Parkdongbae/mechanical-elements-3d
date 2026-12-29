// sustain-quiz 퀴즈 — 받침 위에서 세 화살표가 이어진 고리가 천천히 돈다. [E] 로 여섯 문제 창을 연다.

import * as THREE from 'three';
import { D_COLOR, type Part } from '../common';
import { QUIZ } from '../data';
import { COL, TAU, cylY, join, paint } from '../geo';
import { type Frame, TITLES } from '../kit';
import { bagG } from '../things';

export function buildQuiz(f: Frame): Part {
  const R = 0.36;
  const ring = f.solid(
    join(
      [COL.blue, COL.orange, COL.green].flatMap((c, i) => {
        const a0 = (i * TAU) / 3;
        const arc = TAU / 3 - 0.42;
        return [paint(new THREE.TorusGeometry(R, 0.042, 16, 40, arc).rotateZ(a0), c), paint(new THREE.ConeGeometry(0.09, 0.17, 26).translate(0, 0.05, 0).translate(R, 0, 0).rotateZ(a0 + arc), c)];
      })
    ),
    0,
    0.56,
    0
  );
  f.S(cylY(0.2, 0.05, 0, 0.025, 0, 40), f.c.M.woodDark);
  // 고리 뒤에 선 작은 받침 위의 새활용 가방
  f.S(cylY(0.014, 0.36, 0, 0.23, -0.14, 14), f.c.M.steel);
  f.S(cylY(0.13, 0.02, 0, 0.41, -0.14, 32), f.c.M.woodLight);
  f.solid(bagG(), 0, 0.42, -0.14);
  const s = f.slot;
  TITLES.add(QUIZ.tag, f.W(0, -0.22, s.half[1] + 0.03), { yaw: s.yaw, color: D_COLOR });
  f.c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [s.pos[0] + Math.sin(s.yaw) * 0.9, s.pos[1] + Math.cos(s.yaw) * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.2, verb: QUIZ.verb, quiz: QUIZ.items });
  return {
    update(dt) {
      // 화살표가 가리키는 쪽(반시계 방향)으로 돈다
      ring.rotation.z = (ring.rotation.z + Math.min(dt, 0.05) * 0.5) % TAU;
    }
  };
}

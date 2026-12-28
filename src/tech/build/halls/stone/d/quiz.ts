// stone-quiz 퀴즈 — 받침 위 작은 고인돌과 무게의 길. [E] 로 여섯 문제 창을 연다.

import * as THREE from 'three';
import { D_COLOR, type Part } from '../common';
import { QUIZ } from '../data';
import { DEV, TITLES, type Frame } from '../kit';
import { Beads, COL, box, cylY, join, paint, rock, type V3 } from '../mech';

export function buildQuiz(f: Frame): Part {
  const { c } = f;
  const base = 0.05;
  const leg = 0.3;
  f.still(
    join([
      paint(cylY(0.64, base - 0.02, 0, (base - 0.02) / 2, 0, 40), COL.soil),
      paint(cylY(0.62, 0.02, 0, base - 0.01, 0, 40), COL.grass),
      ...[-0.17, 0.15].map((z, i) => paint(rock(0.62, leg + 0.02, 0.09, 7 + i, 0.09).translate(0, base - 0.02 + (leg + 0.02) / 2, z), COL.stoneLight)),
      paint(rock(1.0, 0.13, 0.62, 13, 0.1).translate(0, base + leg + 0.065, 0), COL.stoneDark),
      paint(box(0.12, 0.02, 0.1, 0.42, base + 0.01, 0.34), COL.stone)
    ])
  );
  const beads = new Beads(26, c.M.sign, [0, 0.3, 0.2], 0.8, 0.014);
  f.g.add(beads.mesh);
  const s = f.slot;
  TITLES.add(QUIZ.tag, f.W(0, -0.22, s.half[1] + 0.03), { yaw: s.yaw, color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [s.pos[0] + Math.sin(s.yaw) * 0.95, s.pos[1] + Math.cos(s.yaw) * 0.95], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.0, verb: QUIZ.verb, quiz: QUIZ.items });
  DEV.report[QUIZ.id] = () => ({ 정답: QUIZ.items.map((q) => q.answer) });
  const y = base + leg + 0.07;
  const paths: V3[][] = [-0.22, 0.22].map((x) => [[x * 0.3, y, 0.335], [x, y, 0.335], [x, base + leg - 0.03, 0.22], [x, base, 0.22]]);
  const place = (t: number): void => beads.set(paths, t, 0.085, 0.1);
  place(0);
  return {
    update(_dt, t) {
      if (c.kit.camera.position.distanceTo(f.g.position) < 11) place(t);
    }
  };
}

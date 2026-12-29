// wood-quiz 퀴즈 — 받침 위 작은 한옥(움직이지 않는다). [E] 로 여섯 문제 창을 연다.

import * as THREE from 'three';
import { D_COLOR, type Part } from '../common';
import { QUIZ } from '../data';
import { DEV, TITLES, type Frame } from '../kit';
import { COL, box, cylX, cylY, join, paint, slab } from '../mech';

export function buildQuiz(f: Frame): Part {
  const { c } = f;
  const g: THREE.BufferGeometry[] = [paint(box(1.4, 0.03, 1.1, 0, 0.015, 0), COL.grass), paint(box(1.06, 0.06, 0.66, 0, 0.06, 0), COL.stoneLight)];
  for (const x of [-0.42, -0.14, 0.14, 0.42]) for (const z of [-0.22, 0.22]) g.push(paint(cylY(0.03, 0.016, x, 0.098, z, 12), COL.stone), paint(cylY(0.018, 0.28, x, 0.246, z, 12), COL.wood));
  // 벽(가운데 칸은 마루로 열어 둔다)
  for (const s of [-1, 1]) g.push(paint(box(0.244, 0.26, 0.012, s * 0.28, 0.236, 0.2), COL.plaster), paint(box(0.012, 0.26, 0.404, s * 0.42, 0.236, 0), COL.plaster));
  g.push(paint(box(0.804, 0.26, 0.012, 0, 0.236, -0.2), COL.plaster), paint(box(0.244, 0.02, 0.4, 0, 0.116, 0), COL.woodLight));
  for (const z of [-0.22, 0.22]) g.push(paint(cylX(0.017, 0.98, 0, 0.403, z, 12), COL.woodDark));
  // 맞배 꼴 지붕(옆면은 세모)
  const roof = slab([[-0.42, 0.37], [0, 0.6], [0.42, 0.37], [0.42, 0.4], [0, 0.645], [-0.42, 0.4]], 1.12).rotateY(Math.PI / 2);
  g.push(paint(roof, COL.tile), paint(cylX(0.026, 1.14, 0, 0.655, 0, 12), COL.tileDark));
  for (const s of [-1, 1]) g.push(paint(slab([[-0.22, 0.4], [0.22, 0.4], [0, 0.58]], 0.012).rotateY(Math.PI / 2).translate(s * 0.44, 0, 0), COL.plaster));
  f.still(join(g));
  const s = f.slot;
  TITLES.add(QUIZ.tag, f.W(0, -0.22, s.half[1] + 0.03), { yaw: s.yaw, color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [s.pos[0] + Math.sin(s.yaw) * 0.9, s.pos[1] + Math.cos(s.yaw) * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.0, verb: QUIZ.verb, quiz: QUIZ.items });
  DEV.report[QUIZ.id] = () => ({ 정답: QUIZ.items.map((q) => q.answer) });
  return {};
}

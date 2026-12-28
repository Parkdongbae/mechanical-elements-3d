// city-quiz 퀴즈 — 받침 위 작은 도시(움직이지 않는다). [E] 로 여섯 문제 창을 연다.

import * as THREE from 'three';
import { D_COLOR, type Part } from '../common';
import { QUIZ } from '../data';
import { DEV, TITLES, type Frame } from '../kit';
import { COL, box, cylX, cylY, houseG, join, paint } from '../mech';

export function buildQuiz(f: Frame): Part {
  const { c } = f;
  const g: THREE.BufferGeometry[] = [paint(box(1.4, 0.05, 1.1, 0, 0.025, 0), COL.grass), paint(box(1.4, 0.006, 0.2, 0, 0.053, 0.3), COL.asphalt)];
  // 면진 받침 위의 건물(가운데), 높은 건물, 집, 물탱크
  g.push(paint(box(0.46, 0.02, 0.4, 0, 0.06, -0.12), COL.concreteDark));
  for (const x of [-0.16, 0, 0.16]) for (const z of [-0.25, 0.01]) g.push(paint(cylY(0.035, 0.05, x, 0.095, z, 14), COL.rubber), paint(cylY(0.038, 0.008, x, 0.095, z, 14), COL.steel));
  g.push(paint(box(0.44, 0.42, 0.36, 0, 0.33, -0.12), COL.plaster));
  const windows = (x: number, z: number, n: number, y0: number, w: number, rows: number): void => {
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) g.push(paint(box(w * 0.6, 0.06, 0.006, x + (i - (n - 1) / 2) * w, y0 + r * 0.12, z), COL.glass));
  };
  windows(0, 0.062, 3, 0.22, 0.13, 3);
  g.push(paint(box(0.26, 0.72, 0.28, -0.48, 0.41, -0.2), 0xb7aed0));
  windows(-0.48, -0.058, 2, 0.16, 0.11, 6);
  g.push(...houseG(0.42, 0.05, 0.02, 0.24, 0.2, 0.24));
  g.push(paint(cylY(0.1, 0.12, 0.5, 0.5, -0.36, 20), COL.concrete), ...[-0.06, 0.06].flatMap((x) => [-0.06, 0.06].map((z) => paint(cylY(0.01, 0.4, 0.5 + x, 0.25, -0.36 + z, 8), COL.iron))));
  g.push(paint(cylX(0.03, 0.3, 0.45, 0.08, 0.46, 14), COL.clean), paint(cylX(0.03, 0.3, -0.45, 0.08, 0.46, 14), COL.sewage));
  f.still(join(g));
  const s = f.slot;
  TITLES.add(QUIZ.tag, f.W(0, -0.22, s.half[1] + 0.03), { yaw: s.yaw, color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [s.pos[0] + Math.sin(s.yaw) * 0.9, s.pos[1] + Math.cos(s.yaw) * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.0, verb: QUIZ.verb, quiz: QUIZ.items });
  DEV.report[QUIZ.id] = () => ({ 정답: QUIZ.items.map((q) => q.answer) });
  return {};
}

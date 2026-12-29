// craft-quiz 퀴즈 — 천천히 도는 나무 판 위에 이 관의 물건들(청자 병 · 실꾸리 · 놋그릇 · 주먹장 토막 · 두루마리 종이). [E] 로 여섯 문제 창을 연다.

import * as THREE from 'three';
import { D_COLOR, type Part } from '../common';
import { QUIZ } from '../data';
import { DEV, type Frame, TITLES } from '../kit';
import { COL, box, cylX, cylY, join, paint, slabG, type V2 } from '../mech';
import { bowlG, curve, potG } from '../props';

export function buildQuiz(f: Frame): Part {
  const { c } = f;
  f.still([paint(cylY(0.2, 0.06, 0, 0.03, 0, 36), COL.woodDark), paint(cylY(0.06, 0.1, 0, 0.1, 0, 20), COL.woodDark)]);
  const vase: V2[] = [[0.07, 0], [0.075, 0.02], [0.07, 0.035], [0.09, 0.1], [0.13, 0.21], [0.145, 0.3], [0.135, 0.36], [0.09, 0.41], [0.048, 0.44], [0.05, 0.46], [0.062, 0.475]];
  const at = (g: THREE.BufferGeometry, a: number, r = 0.35, y = 0.18): THREE.BufferGeometry => g.rotateY(-a).translate(Math.cos(a) * r, y, Math.sin(a) * r);
  const dove: V2[] = [[0, -0.06], [0.14, -0.06], [0.14, 0.06], [0, 0.06], [0, 0.025], [-0.07, 0.045], [-0.07, -0.045], [0, -0.025]];
  const g = f.solid(
    join([
      paint(cylY(0.52, 0.03, 0, 0.165, 0, 56), COL.wood),
      paint(potG(curve(vase), 0.016, 44), COL.celadon).translate(0, 0.18, 0),
      at(paint(bowlG(0.11), COL.bangjja), 0.3),
      at(join([paint(cylX(0.055, 0.12, 0, 0.055, 0, 28), COL.weft), ...[-1, 1].map((s) => paint(cylX(0.075, 0.015, s * 0.067, 0.055, 0, 28), COL.woodDark))]), 1.6, 0.35, 0.2),
      at(join([paint(slabG(dove, 0.08).rotateX(Math.PI / 2).translate(0, 0.04, 0), COL.orange), paint(box(0.001, 0.001, 0.001), COL.wood)]), 2.9, 0.33),
      at(join([0, 1, 2].map((i) => paint(cylX(0.026, 0.26, 0, 0.026 + (i === 2 ? 0.045 : 0), i === 2 ? 0 : (i - 0.5) * 0.054, 20), COL.paper))), 4.6, 0.33)
    ])
  );
  const s = f.slot;
  TITLES.add(QUIZ.tag, f.W(0, -0.22, s.half[1] + 0.03), { yaw: s.yaw, color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [s.pos[0] + Math.sin(s.yaw) * 0.9, s.pos[1] + Math.cos(s.yaw) * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.2, verb: QUIZ.verb, quiz: QUIZ.items });
  DEV.report[QUIZ.id] = () => ({ 정답: QUIZ.items.map((q) => q.answer) });
  return {
    update(dt) {
      if (c.kit.camera.position.distanceTo(f.g.position) > 15) return;
      g.rotation.y += Math.min(dt, 0.05) * 0.35;
    }
  };
}

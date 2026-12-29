// ai-quiz 퀴즈 — 천천히 도는 판 위에 이 관의 물건들(컵 · 접시 · 규칙 문 · 세 층 마디 · 저울). [E] 로 여섯 문제 창을 연다.

import * as THREE from 'three';
import { D_COLOR, type Part } from '../common';
import { QUIZ } from '../data';
import { DEV, type Frame, TITLES } from '../kit';
import { COL, ball, box, coneY, cylY, join, paint, rodG, type V3 } from '../mech';

export function buildQuiz(f: Frame): Part {
  const { c } = f;
  f.still([paint(cylY(0.2, 0.06, 0, 0.03, 0, 36), COL.navy), paint(cylY(0.06, 0.1, 0, 0.1, 0, 20), COL.dark)]);
  const at = (g: THREE.BufferGeometry, a: number, r = 0.35, y = 0.18): THREE.BufferGeometry => g.rotateY(-a).translate(Math.cos(a) * r, y, Math.sin(a) * r);
  // 가운데: 세 층 마디와 이음줄
  const col = (x: number, n: number): V3[] => Array.from({ length: n }, (_, i) => [x, 0.26 + (i - (n - 1) / 2) * 0.13, 0]);
  const layers = [col(-0.16, 3), col(0, 4), col(0.16, 2)];
  const net = [
    ...layers.flatMap((l, i) => l.map((p) => paint(ball(0.032, ...p, 16), [COL.gold, COL.violet, COL.rose][i]!))),
    ...[0, 1].flatMap((i) => layers[i]!.flatMap((a) => layers[i + 1]!.map((b) => paint(rodG(a, b, 0.004, 6), COL.steel))))
  ];
  const cup = [paint(coneY(0.055, 0.045, 0.14, 0, 0.07, 0, 28), COL.cup), paint(cylY(0.047, 0.004, 0, 0.14, 0, 28), 0x1d4f70)];
  const plate = [paint(coneY(0.12, 0.06, 0.03, 0, 0.02, 0, 36), COL.plate), paint(cylY(0.095, 0.004, 0, 0.035, 0, 36), 0xf8d8b4)];
  const gate = [...[-0.07, 0.07].map((z) => paint(box(0.025, 0.16, 0.025, 0, 0.08, z), COL.violet)), paint(box(0.03, 0.03, 0.18, 0, 0.17, 0), COL.gold)];
  const scale = [paint(cylY(0.05, 0.015, 0, 0.007, 0, 24), COL.navy), paint(cylY(0.008, 0.18, 0, 0.09, 0, 10), COL.brass), paint(box(0.012, 0.012, 0.2, 0, 0.18, 0), COL.brass), ...[-0.095, 0.095].map((z) => paint(coneY(0.035, 0.025, 0.012, 0, 0.1, z, 20), COL.brass)), ...[-0.095, 0.095].map((z) => paint(cylY(0.002, 0.08, 0, 0.14, z, 6), COL.steel))];
  const g = f.solid([
    paint(cylY(0.52, 0.03, 0, 0.165, 0, 56), COL.white),
    join(net).translate(0, 0.2, 0),
    at(join(cup), 0.2),
    at(join(plate), 1.7),
    at(join(gate), 3.1),
    at(join(scale), 4.6)
  ]);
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

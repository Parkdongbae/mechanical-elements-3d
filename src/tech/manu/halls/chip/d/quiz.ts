// chip-quiz 퀴즈 — 천천히 도는 판 위에 이 관의 물건들(웨이퍼 · 칩 · 작은 로봇 팔 · 구멍 뚫린 테이프 · 짐 상자). [E] 로 여섯 문제 창을 연다.

import * as THREE from 'three';
import { D_COLOR, type Part } from '../common';
import { QUIZ } from '../data';
import { DEV, type Frame, TITLES } from '../kit';
import { COL, ball, box, cylX, cylY, cylZ, join, paint, rodG } from '../mech';

export function buildQuiz(f: Frame): Part {
  const { c } = f;
  f.still([paint(cylY(0.2, 0.06, 0, 0.03, 0, 36), COL.navy), paint(cylY(0.06, 0.1, 0, 0.1, 0, 20), COL.dark)]);
  const at = (g: THREE.BufferGeometry, a: number, r = 0.35, y = 0.18): THREE.BufferGeometry => g.rotateY(-a).translate(Math.cos(a) * r, y, Math.sin(a) * r);
  // 세운 웨이퍼: 원판 + 앞뒤 칩 무늬 + 받침
  const wafer: THREE.BufferGeometry[] = [paint(cylZ(0.2, 0.012, 0, 0.24, 0, 56), COL.steel), paint(box(0.2, 0.05, 0.08, 0, 0.025, 0), COL.dark)];
  for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) if (Math.hypot(x, y) < 3.4) wafer.push(paint(box(0.044, 0.044, 0.016, x * 0.05, 0.24 + y * 0.05, 0), (x + y) % 2 ? COL.blue : COL.violet));
  const chip = [paint(box(0.18, 0.04, 0.18, 0, 0.04, 0), COL.black), ...[-1, 1].flatMap((s) => [0, 1, 2, 3].map((i) => paint(box(0.05, 0.012, 0.02, s * 0.105, 0.03, -0.06 + i * 0.04), COL.alu)))];
  const arm = [
    paint(cylY(0.06, 0.04, 0, 0.02, 0, 24), COL.dark),
    paint(rodG([0, 0.04, 0], [-0.04, 0.17, 0], 0.022, 14), COL.orange),
    paint(rodG([-0.04, 0.17, 0], [0.09, 0.22, 0], 0.017, 14), COL.orange),
    paint(rodG([0.09, 0.22, 0], [0.11, 0.14, 0], 0.012, 12), COL.steel),
    ...([[0, 0.045], [-0.04, 0.17], [0.09, 0.22]] as const).map(([x, y]) => paint(ball(0.028, x, y, 0, 16), COL.dark)),
    paint(box(0.05, 0.012, 0.03, 0.11, 0.135, 0), COL.dark)
  ];
  const tape = [paint(cylX(0.075, 0.05, 0, 0.075, 0, 36), COL.gold), paint(cylX(0.03, 0.054, 0, 0.075, 0, 24), COL.dark)];
  const cargo = [paint(box(0.13, 0.13, 0.13, 0, 0.065, 0), COL.red), paint(box(0.132, 0.132, 0.026, 0, 0.065, 0), COL.cream)];
  const g = f.solid([
    paint(cylY(0.52, 0.03, 0, 0.165, 0, 56), COL.white),
    join(wafer).translate(0, 0.18, 0),
    at(join(chip), 0.3),
    at(join(arm), 1.8),
    at(join(tape), 3.2),
    at(join(cargo), 4.7)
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

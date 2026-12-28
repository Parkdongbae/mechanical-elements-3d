// fire-quiz 퀴즈 — 받침 위에 이 관에서 본 네 가지(돌도끼 · 토기 · 청동 도끼 · 쇠 괭이)의 작은 모형. [E] 로 여섯 문제 창을 연다.

import * as THREE from 'three';
import { D_COLOR, type Part } from '../common';
import { QUIZ } from '../data';
import { DEV, TITLES, type Frame } from '../kit';
import { COL, POINTED, box, comb, cylY, join, lathe, paint, plate, pot, rock, rodG, type V2 } from '../shape';

export function buildQuiz(f: Frame): Part {
  const stand = (x: number): THREE.BufferGeometry => paint(cylY(0.14, 0.03, x, 0.015, 0, 32), COL.wood);
  const head: V2[] = [[-0.07, 0], [-0.045, 0.16], [0.045, 0.16], [0.07, 0]];
  const hoe: V2[] = [[-0.075, 0], [-0.035, 0.11], [-0.035, 0.16], [0.035, 0.16], [0.035, 0.11], [0.075, 0]];
  const peg = (x: number): THREE.BufferGeometry => paint(box(0.09, 0.03, 0.06, x, 0.045, 0), COL.woodDark);
  f.still(join([
    ...[-0.72, -0.24, 0.24, 0.72].map(stand),
    paint(rock(0.075, 0.1, 0.045, 14, 0.09, 1).translate(-0.72, 0.12, 0), COL.stone),
    paint(lathe([[0.001, 0.03], [0.09, 0.03], [0.07, 0.06], [0.04, 0.07]], 22).translate(-0.24, 0, 0), COL.sand),
    pot(POINTED, 0.24, 0xb98058, { seg: 26, inner: 0x7d563c }).translate(-0.24, 0.045, 0),
    ...comb(POINTED, 0.24, 0x6b4630, 0.5, 0.9, 4).map((g) => g.translate(-0.24, 0.045, 0)),
    peg(0.24),
    paint(plate(head, 0.022).translate(0.24, 0.05, 0), COL.bronze),
    peg(0.72),
    paint(plate(hoe, 0.016).translate(0.72, 0.05, 0), COL.iron),
    paint(rodG([0.72, 0.2, 0], [0.72, 0.36, -0.06], 0.016, 12), COL.wood)
  ]), 0, 0, -0.05);
  const s = f.slot;
  TITLES.add(QUIZ.tag, f.W(0, -0.22, s.half[1] + 0.03), { yaw: s.yaw, color: D_COLOR });
  f.c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [s.pos[0] + Math.sin(s.yaw) * 0.9, s.pos[1] + Math.cos(s.yaw) * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.2, verb: QUIZ.verb, quiz: QUIZ.items });
  DEV.report[QUIZ.id] = () => ({ 문제: QUIZ.items.length });
  return {};
}

// new-quiz 퀴즈 — 받침 위에 이 관에서 본 네 가지(쌓은 격자 · 휴대 전화 거치대 · 짠 섬유 판 · 삼각형 표시)의 작은 모형. [E] 로 여섯 문제 창을 연다.

import * as THREE from 'three';
import { D_COLOR, type Part } from '../common';
import { QUIZ } from '../data';
import { DEV, TITLES, type Frame } from '../kit';
import { COL, cylY, join, paint, pbox, plate, type V2 } from '../mech';
import { latticeLayers } from '../print';
import { polyList, standPolys } from '../stand';

export function buildQuiz(f: Frame): Part {
  const X4 = [-0.6, -0.2, 0.2, 0.6];
  const tri = (r: number): V2[] => [0, 1, 2].map((k): V2 => [Math.cos(Math.PI / 2 + (k * 2 * Math.PI) / 3) * r, Math.sin(Math.PI / 2 + (k * 2 * Math.PI) / 3) * r]);
  const weave: THREE.BufferGeometry[] = [pbox(COL.carbon, 0.2, 0.2, 0.014, X4[2]!, 0.14, 0)];
  for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) if ((i + k) % 2) weave.push(pbox(COL.carbonHi, 0.03, 0.03, 0.004, X4[2]! - 0.0833 + i * 0.0333, 0.0567 + k * 0.0333, 0.008));
  f.still(join([
    ...X4.map((x) => paint(cylY(0.15, 0.03, x, 0.015, 0, 32), COL.wood)),
    ...latticeLayers(0.17, 6, COL.resin).flat().map((g) => g.translate(X4[0]!, 0.03, 0)),
    ...polyList(standPolys(60, 6)).map((p) => paint(plate(p, 70).scale(0.0022, 0.0022, 0.0022).rotateY(-0.5).translate(X4[1]! + 0.01, 0.03, 0), COL.melt)),
    ...weave,
    pbox(COL.woodDark, 0.22, 0.02, 0.05, X4[2]!, 0.04, 0),
    paint(plate(tri(0.12), 0.016, [tri(0.08)]).translate(X4[3]!, 0.09, 0), 0x3a6fb8)
  ]), 0, 0, 0);
  const s = f.slot;
  TITLES.add(QUIZ.tag, f.W(0, -0.22, s.half[1] + 0.03), { yaw: s.yaw, color: D_COLOR });
  f.c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [s.pos[0] + Math.sin(s.yaw) * 0.9, s.pos[1] + Math.cos(s.yaw) * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.1, verb: QUIZ.verb, quiz: QUIZ.items });
  DEV.report[QUIZ.id] = () => ({ 문제: QUIZ.items.length });
  return {};
}

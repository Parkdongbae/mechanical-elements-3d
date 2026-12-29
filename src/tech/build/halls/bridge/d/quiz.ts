// bridge-quiz 퀴즈 — 받침 위 작은 현수교를 자동차가 오간다. [E] 로 여섯 문제 창을 연다.

import * as THREE from 'three';
import { D_COLOR, type Part } from '../common';
import { QUIZ } from '../data';
import { SUSP } from '../force';
import { DEV, TITLES, type Frame } from '../kit';
import { COL, box, cylY, join, paint } from '../mech';
import { Span } from '../spans';
import { Loads } from '../a/beam';

const L = 0.72;
const Y = 0.2;

export function buildQuiz(f: Frame): Part {
  const { c } = f;
  f.still(join([paint(cylY(0.68, 0.02, 0, 0.01, 0, 48), COL.water), ...[-1, 1].map((s) => paint(box(0.14, 0.17, 0.3, s * 0.585, 0.1, 0), COL.concrete))]));
  const span = new Span(c.M, f.g, [0, 0.25, 0], 0.8);
  const car = new Loads(c.M.vc, f.g, 0.55);
  const s = f.slot;
  TITLES.add(QUIZ.tag, f.W(0, -0.22, s.half[1] + 0.03), { yaw: s.yaw, color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [s.pos[0] + Math.sin(s.yaw) * 0.9, s.pos[1] + Math.cos(s.yaw) * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.0, verb: QUIZ.verb, quiz: QUIZ.items });
  DEV.report[QUIZ.id] = () => ({ 정답: QUIZ.items.map((q) => q.answer) });
  const place = (t: number): void => {
    const lx = 0.4 * L * Math.sin(t * 0.4);
    const top = span.draw({ shape: SUSP, L, y: Y, ground: 0.02, d: 0.15, w: 0.6, lx, k: 0.5, side: 0.24, pairs: false }, t);
    car.set(1, lx, top(lx), 0);
  };
  place(0);
  return {
    update(_dt, t) {
      if (c.kit.camera.position.distanceTo(f.g.position) < 12) place(t);
    }
  };
}

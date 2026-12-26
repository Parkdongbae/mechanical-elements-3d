// ctrl-quiz 퀴즈 — 받침 위에 작은 쇠공 조속기가 짐이 바뀔 때마다 스스로 빠르기를 고친다. [E] 로 여섯 문제 창을 연다.

import * as THREE from 'three';
import { D_COLOR, type Part } from '../common';
import { QUIZ } from '../data';
import { type Frame, TITLES, DEV } from '../kit';
import { GovModel, GovSim } from '../a/gov';

export function buildQuiz(f: Frame): Part {
  const m = new GovModel(f.c);
  m.group.scale.setScalar(0.78);
  m.group.position.x = 0.18;
  f.g.add(m.group);
  const sim = new GovSim();
  const s = f.slot;
  TITLES.add(QUIZ.tag, f.W(0, -0.22, s.half[1] + 0.03), { yaw: s.yaw, color: D_COLOR });
  f.c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [s.pos[0] + Math.sin(s.yaw) * 0.9, s.pos[1] + Math.cos(s.yaw) * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.2, verb: QUIZ.verb, quiz: QUIZ.items });
  DEV.report[QUIZ.id] = () => m.report();
  let t = 0;
  return {
    update(dt0) {
      if (f.c.kit.camera.position.distanceTo(f.g.position) > 15) return;
      const dt = Math.min(dt0, 0.05);
      t += dt;
      const n = [1, 0, 1, 2][Math.floor(t / 6) % 4]!;
      if (n !== sim.load) m.setLoad((sim.load = n));
      sim.step(dt);
      m.pose(sim.b);
      m.turn(dt, sim.w);
    }
  };
}

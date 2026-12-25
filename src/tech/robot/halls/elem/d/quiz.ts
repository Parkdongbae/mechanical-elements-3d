// elem-quiz 퀴즈 — 받침 위에 맞물려 도는 톱니바퀴 한 쌍(이 12 · 24) + 이름표. [E] 로 여섯 문제 창을 연다.

import * as THREE from 'three';
import { D_COLOR } from '../common';
import { QUIZ } from '../data';
import { type Frame, TITLES, DEV } from '../kit';
import { COL, box, cylZ, gearG, join, meshAngle, meshErr, paint, type V2 } from '../mech';

export function buildQuiz(f: Frame): { update(dt: number, t: number): void } {
  const M = f.c.M;
  const mod = 0.024;
  const c1: V2 = [-0.24, 0.42];
  const c2: V2 = [c1[0] + (36 * mod) / 2, 0.42];
  f.S(box(1.1, 0.04, 0.4, 0, 0.02, 0), M.woodDark);
  f.S(box(0.9, 0.12, 0.04, 0, 0.42, -0.09), M.wood);
  for (const s of [-1, 1]) f.S(box(0.06, 0.44, 0.04, s * 0.42, 0.26, -0.09), M.woodDark);
  const mk = (n: number, color: number): THREE.Mesh => f.solid(join([gearG(n, mod, 0.05, { color, mark: COL.red }), paint(cylZ(0.018, 0.2, 0, 0, -0.03, 18), COL.dark)]));
  const a = mk(12, COL.steel);
  const b = mk(24, COL.brass);
  a.position.set(c1[0], c1[1], 0);
  b.position.set(c2[0], c2[1], 0);
  const s = f.slot;
  TITLES.add(QUIZ.tag, f.W(0, -0.22, s.half[1] + 0.03), { yaw: s.yaw, color: D_COLOR });
  f.c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [s.pos[0] + Math.sin(s.yaw) * 0.9, s.pos[1] + Math.cos(s.yaw) * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.2, verb: QUIZ.verb, quiz: QUIZ.items });
  DEV.report[QUIZ.id] = () => ({ a: [a.rotation.z, b.rotation.z], teeth: [12, 24], err: meshErr(c1, 12, a.rotation.z, c2, 24, b.rotation.z) });
  return {
    update(_dt, t) {
      a.rotation.z = -t * 0.8;
      b.rotation.z = meshAngle(c1, 12, a.rotation.z, c2, 24);
    }
  };
}

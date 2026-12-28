// now-quiz 퀴즈 — 받침 위 둥근 레일을 도는 작은 열차. [E] 로 여섯 문제 창을 연다.

import * as THREE from 'three';
import { D_COLOR, type Part } from '../common';
import { QUIZ } from '../data';
import { type Frame, TITLES, DEV } from '../kit';
import { COL, box, coneY, cylY, join, paint, TAU } from '../mech';
import { containerG } from '../props';

const R = 0.42;
const Y = 0.06;

export function buildQuiz(f: Frame): Part {
  const { c } = f;
  const g: THREE.BufferGeometry[] = [paint(cylY(0.58, 0.03, 0, 0.015, 0, 56), 0x7fae86), paint(coneY(0.02, 0.13, 0.2, 0, 0.13, 0, 24), COL.green), paint(cylY(0.02, 0.05, 0, 0.05, 0, 12), COL.woodDark)];
  for (const r of [R - 0.03, R + 0.03]) g.push(paint(new THREE.TorusGeometry(r, 0.006, 8, 80).rotateX(Math.PI / 2).translate(0, 0.05, 0), COL.steel));
  for (let i = 0; i < 36; i++) g.push(paint(box(0.1, 0.012, 0.024, R, 0.037, 0).rotateY((i * TAU) / 36), COL.woodDark));
  f.solid(join(g));
  // 칸 넷: 전동차 하나와 컨테이너 짐칸 셋
  const cars = [0, 1, 2, 3].map((i) => {
    const list: THREE.BufferGeometry[] = [paint(box(0.15, 0.018, 0.07, 0, 0.026, 0), COL.dark), ...[-0.045, 0.045].flatMap((x) => [-0.03, 0.03].map((z) => paint(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 14).rotateX(Math.PI / 2).translate(x, 0.012, z), COL.steel)))];
    if (i === 0) list.push(paint(box(0.14, 0.07, 0.075, 0, 0.07, 0), COL.white), paint(box(0.142, 0.014, 0.077, 0, 0.05, 0), COL.teal), paint(box(0.012, 0.03, 0.06, 0.071, 0.08, 0), 0x35506a), ...[-0.04, 0, 0.04].map((x) => paint(box(0.026, 0.024, 0.077, x, 0.083, 0), 0x35506a)));
    else list.push(...containerG(0.13, 0.06, 0.066, [COL.orange, COL.gold, COL.blue][i - 1]!, [COL.orange, COL.gold, COL.blue][i - 1]!).map((q) => q.translate(0, 0.036, 0)));
    const m = new THREE.Mesh(join(list), c.M.vc);
    f.g.add(m);
    return m;
  });
  const s = f.slot;
  TITLES.add(QUIZ.tag, f.W(0, -0.22, s.half[1] + 0.03), { yaw: s.yaw, color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [s.pos[0] + Math.sin(s.yaw) * 0.9, s.pos[1] + Math.cos(s.yaw) * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.0, verb: QUIZ.verb, quiz: QUIZ.items });
  let a = 0;
  DEV.report[QUIZ.id] = () => ({ a, 정답: QUIZ.items.map((q) => q.answer) });
  const place = (): void =>
    cars.forEach((m, i) => {
      // 위에서 보아 시계 반대 방향으로 돌고, 앞(+x)은 나아가는 쪽
      const b = a - i * 0.4;
      m.position.set(Math.cos(b) * R, Y, -Math.sin(b) * R);
      m.rotation.y = b + Math.PI / 2;
    });
  place();
  return {
    update(dt) {
      if (c.kit.camera.position.distanceTo(f.g.position) > 15) return;
      a = (a + (Math.min(dt, 0.05) * TAU) / 14) % TAU;
      place();
    }
  };
}

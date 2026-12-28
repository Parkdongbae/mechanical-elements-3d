// space-quiz 퀴즈 — 받침 위에 작은 지구와 그 둘레를 도는 로켓. [E] 로 여섯 문제 창을 연다.

import * as THREE from 'three';
import { D_COLOR, type Part } from '../common';
import { QUIZ } from '../data';
import { type Frame, TITLES, DEV } from '../kit';
import { COL, box, cylY, join, paint, TAU } from '../mech';
import { bell, globe } from '../props';

const R = 0.24;
const Y = 0.52;
const O = 0.4;

export function buildQuiz(f: Frame): Part {
  const { c } = f;
  f.solid(join([paint(cylY(0.17, 0.03, 0, 0.015, 0, 36), COL.dark), paint(cylY(0.022, Y - R + 0.02, 0, (Y - R + 0.02) / 2, 0, 16), COL.steel)]));
  const e = globe(c, R, 44);
  e.position.set(0, Y, 0);
  e.rotation.y = 0.6;
  f.g.add(e);
  const tilt = new THREE.Group();
  tilt.position.set(0, Y, 0);
  tilt.rotation.set(0.35, 0, 0.3);
  f.g.add(tilt);
  tilt.add(new THREE.Mesh(paint(new THREE.TorusGeometry(O, 0.004, 8, 90).rotateX(Math.PI / 2), COL.gold), c.M.vc));
  const ship = new THREE.Mesh(
    join([paint(cylY(0.024, 0.11, 0, 0, 0, 20), COL.white), paint(new THREE.ConeGeometry(0.024, 0.055, 20).translate(0, 0.0825, 0), COL.red), paint(bell(0.018, 0.024).translate(0, -0.055, 0), COL.dark), ...[0, 1, 2].map((i) => paint(box(0.026, 0.04, 0.005, 0.034, -0.035, 0).rotateY((i * TAU) / 3), COL.red))].map((g) => g.rotateX(Math.PI / 2))),
    c.M.vc
  );
  tilt.add(ship);
  const s = f.slot;
  TITLES.add(QUIZ.tag, f.W(0, -0.22, s.half[1] + 0.03), { yaw: s.yaw, color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [s.pos[0] + Math.sin(s.yaw) * 0.9, s.pos[1] + Math.cos(s.yaw) * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.2, verb: QUIZ.verb, quiz: QUIZ.items });
  let a = 0;
  DEV.report[QUIZ.id] = () => ({ a, 정답: QUIZ.items.map((q) => q.answer) });
  const place = (): void => {
    // 동쪽으로(위에서 보면 시계 반대) 돌고, 머리는 나아가는 쪽
    ship.position.set(Math.sin(a) * O, 0, Math.cos(a) * O);
    ship.rotation.y = a + Math.PI / 2;
  };
  place();
  return {
    update(dt) {
      if (c.kit.camera.position.distanceTo(f.g.position) > 15) return;
      a = (a + (Math.min(dt, 0.05) * TAU) / 9) % TAU;
      place();
    }
  };
}

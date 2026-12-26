// bot-quiz 퀴즈 — 받침 위에 작은 로봇 팔이 공을 두 접시 사이로 옮긴다. [E] 로 여섯 문제 창을 연다.

import * as THREE from 'three';
import { D_COLOR, type Part, lerp, smooth } from '../common';
import { QUIZ } from '../data';
import { type Frame, TITLES, DEV } from '../kit';
import { COL, cylY, join, paint, type V3 } from '../mech';
import { Arm3D } from '../arm';

const BZ = -0.22;
const DISH = 0.3;

export function buildQuiz(f: Frame): Part {
  const arm = new Arm3D(f.c, { H: 0.3, L1: 0.25, L2: 0.23, LT: 0.13, u: 0.8, tool: 'grip', shadow: true });
  arm.group.position.z = BZ;
  f.g.add(arm.group);
  const at = (k: number): [number, number] => [k * DISH, 0.2];
  f.solid(join([-1, 1].flatMap((k) => [paint(cylY(0.075, 0.03, at(k)[0], 0.015, BZ + at(k)[1], 32), k < 0 ? COL.blue : COL.green), paint(cylY(0.055, 0.004, at(k)[0], 0.032, BZ + at(k)[1], 32), COL.cream)])));
  const ball = f.solid(paint(new THREE.SphereGeometry(0.03, 24, 16), COL.red));
  const s = f.slot;
  TITLES.add(QUIZ.tag, f.W(0, -0.22, s.half[1] + 0.03), { yaw: s.yaw, color: D_COLOR });
  f.c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [s.pos[0] + Math.sin(s.yaw) * 0.9, s.pos[1] + Math.cos(s.yaw) * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.2, verb: QUIZ.verb, quiz: QUIZ.items });
  DEV.report[QUIZ.id] = () => arm.report();
  const polar = (k: number, y: number): V3 => {
    const [x, z] = at(k);
    return [Math.atan2(z, x), Math.hypot(x, z), y];
  };
  let t = 0;
  const place = (): void => {
    // 6초에 한 번 옮긴다: 내려가 잡고 · 들고 · 돌고 · 내려놓고 · 비켜난다
    const n = Math.floor(t / 6);
    const p = (t / 6) % 1;
    const a = n % 2 ? -1 : 1;
    const LOW = 0.066;
    const y = LOW + 0.16 * (1 - smooth(0.02, 0.14, p) + smooth(0.22, 0.34, p) - smooth(0.66, 0.78, p) + smooth(0.86, 0.98, p));
    const k = smooth(0.34, 0.66, p);
    const [w0, r] = polar(a, 0);
    const [w1] = polar(-a, 0);
    const w = lerp(w0, w1, k);
    const hold = p > 0.2 && p < 0.82;
    arm.pose(...arm.reach(r * Math.cos(w), y, r * Math.sin(w)));
    arm.grip(p < 0.14 ? 1 : p < 0.2 ? 1 - (p - 0.14) / 0.06 : p < 0.8 ? 0 : Math.min(1, (p - 0.8) / 0.06), 0.0385);
    const [bw, by] = hold ? [w, y] : p <= 0.2 ? [w0, LOW] : [w1, LOW];
    ball.position.set(r * Math.cos(bw), by, BZ + r * Math.sin(bw));
  };
  place();
  return {
    update(dt) {
      if (f.c.kit.camera.position.distanceTo(f.g.position) > 15) return;
      t += Math.min(dt, 0.05);
      place();
    }
  };
}

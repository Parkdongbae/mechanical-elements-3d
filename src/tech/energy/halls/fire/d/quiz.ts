// fire-quiz 불에서 전기까지 퀴즈 — 둥근 받침 위 큰 전구(빛나는 줄이 천천히 밝아졌다 어두워짐) + 이름표. [E] 로 6문제 창을 연다(정답 자리 ② ④ ① ③ ④ ①).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, roundPlinth, D_COLOR } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';
import { LampSet, cylG, mergeGeos, rodG } from '../kit';

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, true, c.M.glowD);
  c.statics.add(new THREE.Mesh(mergeGeos([cylG(0.16, 0.06, 'y', X, H + 0.03, Z, 24), cylG(0.1, 0.16, 'y', X, H + 0.13, Z, 24), cylG(0.12, 0.03, 'y', X, H + 0.22, Z, 24)]), c.M.brass));
  const prof = [
    [0.1, 0],
    [0.11, 0.06],
    [0.2, 0.2],
    [0.24, 0.34],
    [0.2, 0.49],
    [0.1, 0.57],
    [0, 0.59]
  ].map(([a, b]) => new THREE.Vector2(a!, b!));
  const globe = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), c.M.glass);
  globe.position.set(X, H + 0.23, Z);
  globe.renderOrder = 4;
  const fil = new LampSet([[X, H + 0.52, Z]], mergeGeos([rodG([-0.07, -0.28, 0], [-0.07, 0.02, 0], 0.007), rodG([0.07, -0.28, 0], [0.07, 0.02, 0], 0.007), new THREE.TorusGeometry(0.07, 0.013, 8, 24, Math.PI).translate(0, 0.02, 0)]), 0x8a6a2a, 0xfff0b8);
  c.kit.root.add(globe, fil.mesh);
  tags.add(QUIZ.title, [X, H + 1.0, Z], { color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 2.45, verb: QUIZ.verb, quiz: QUIZ.items });
  return {
    update(_dt, t) {
      fil.set(0, Math.round((0.5 + 0.5 * Math.sin(t * 1.6)) * 30) / 30);
    }
  };
}

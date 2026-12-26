// smart-quiz 똑똑해진 공장·건물·농장 퀴즈 — 둥근 받침 위에서 도는 네 칸 고리(재기 → 견주기 → 움직이기 → 다시 재기)와 가운데 새싹. [E] 로 6문제 창을 연다(정답 자리 ② ④ ④ ① ③ ①).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, A_COLOR, B_COLOR, C_COLOR, D_COLOR, SIGNAL, paint as dye, roundPlinth } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';
import { mergeGeos, pCyl } from '../kit';
import { leafyG } from '../models';

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, c.M.glowD);
  c.statics.add(new THREE.Mesh(mergeGeos([pCyl(0xf4f8f8, 0.2, 0.16, 'y', X, H + 0.08, Z, 32, 0.15), pCyl(0x6b4a34, 0.18, 0.01, 'y', X, H + 0.162, Z, 32), ...leafyG(X, H + 0.16, Z, 0.34, 3)]), c.M.paint));
  // 네 토막 고리 + 토막 끝의 화살촉
  const R = 0.42;
  const g: THREE.BufferGeometry[] = [];
  [A_COLOR, B_COLOR, C_COLOR, A_COLOR].forEach((hex, i) => {
    const a0 = (i * Math.PI) / 2;
    const arc = new THREE.TorusGeometry(R, 0.032, 10, 20, Math.PI / 2 - 0.42);
    arc.rotateZ(a0);
    g.push(dye(arc, hex));
    const a1 = a0 + Math.PI / 2 - 0.42;
    const tip = new THREE.ConeGeometry(0.075, 0.15, 18);
    tip.translate(0, 0.075, 0);
    tip.rotateZ(a1 + 0.12);
    tip.translate(Math.cos(a1) * R, Math.sin(a1) * R, 0);
    g.push(dye(tip, SIGNAL));
  });
  const ring = new THREE.Mesh(mergeGeos(g), c.M.paint);
  ring.position.set(X, H + 0.56, Z);
  c.kit.root.add(ring);
  tags.add(QUIZ.title, [X, H + 1.2, Z], { color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 2.45, verb: QUIZ.verb, quiz: QUIZ.items });
  return {
    update(dt) {
      ring.rotation.z += Math.min(dt, 0.1) * 0.5;
    }
  };
}

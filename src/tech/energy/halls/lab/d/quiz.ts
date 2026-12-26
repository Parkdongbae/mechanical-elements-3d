// lab-quiz 에너지 문제 해결 퀴즈 — 둥근 받침 위에서 해와 달(낮과 밤)을 천천히 돌리는 고리 + 이름표. [E] 로 6문제 창(정답 자리 ② ③ ④ ① ③ ②).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, roundPlinth, D_COLOR } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';
import { cylG, mergeGeos } from '../kit';

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, true, c.M.glowD);
  c.statics.add(new THREE.Mesh(mergeGeos([cylG(0.15, 0.05, 'y', X, H + 0.025, Z, 26), cylG(0.018, 0.2, 'y', X, H + 0.14, Z, 14)]), c.M.steelDark));
  // 해(공과 빛살)와 초승달
  const sun: THREE.BufferGeometry[] = [new THREE.SphereGeometry(0.075, 28, 20)];
  for (let i = 0; i < 10; i++) {
    const r = new THREE.ConeGeometry(0.018, 0.06, 10);
    r.translate(0, 0.118, 0);
    r.rotateZ((i / 10) * Math.PI * 2);
    sun.push(r);
  }
  const sh = new THREE.Shape();
  sh.absarc(0, 0, 0.12, Math.PI * 0.3, Math.PI * 1.7, false);
  sh.absarc(0.065, 0, 0.1, Math.PI * 1.6, Math.PI * 0.4, true);
  const moon = new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelEnabled: false, curveSegments: 26 });
  const g = new THREE.Group();
  g.position.set(X, H + 0.52, Z);
  g.add(new THREE.Mesh(mergeGeos(sun).translate(-0.145, 0, 0), c.M.elec), new THREE.Mesh(moon.translate(0.15, 0, -0.0175), c.P.get('lw:moon', () => new THREE.MeshStandardMaterial({ color: 0xcfd4ff, emissive: 0x8f96e8, emissiveIntensity: c.bright ? 0.4 : 0.8, roughness: 0.5 }))));
  c.kit.root.add(g);
  c.statics.add(new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.014, 10, 56).translate(X, H + 0.52, Z), c.M.steel));
  tags.add(QUIZ.title, [X, H + 1.12, Z], { color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 2.45, verb: QUIZ.verb, quiz: QUIZ.items });
  return {
    update(dt) {
      g.rotation.y += Math.min(dt, 0.1) * 0.7;
    }
  };
}

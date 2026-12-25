// meaning-quiz 기술이란 관 퀴즈(주인) — 둥근 받침 위 작은 저울(천천히 흔들림)과 과학·기술 카드 두 장 + 이름표. [E] 로 6문제 창을 연다
// (문제·정답 자리는 data.ts 그대로). 작업자는 꾸밈을 바꿔도 되지만 퀴즈 등록 꼴은 그대로 둔다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, plinthFor, light, rigid, C_COLOR } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';

export function buildQuiz(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [X, Z] = s.pos;
  const H = plinthFor(c, s, M.glowC);
  // 저울 기둥(정적) + 흔들리는 저울대(한 메시)
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.5, 10), M.brass);
  post.position.set(X, H + 0.25, Z);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 16), M.woodDark);
  foot.position.set(X, H + 0.02, Z);
  c.statics.add(post, foot);
  const beam = new THREE.Group();
  beam.position.set(X, H + 0.5, Z);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.025, 0.03), M.brass);
  beam.add(bar);
  for (const [sx, mat] of [
    [-1, M.sci],
    [1, M.tech]
  ] as const) {
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 4), M.black);
    str.position.set(sx * 0.32, -0.08, 0);
    const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.025, 16), M.brass);
    pan.position.set(sx * 0.32, -0.17, 0);
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.08), mat);
    card.position.set(sx * 0.32, -0.15, 0);
    beam.add(str, pan, card);
  }
  rigid([beam]);
  c.kit.root.add(beam);
  tags.add(QUIZ.tag, [X, H + 0.95, Z], { color: C_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + 0.95], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.2, verb: QUIZ.verb, quiz: QUIZ.items });
  light(c, [X, 5.0, Z + 1.6], [X, 1.1, Z], { intensity: 130, angle: 0.4 });
  return {
    update(_dt, t) {
      beam.rotation.z = Math.sin(t * 0.8) * 0.12;
    }
  };
}

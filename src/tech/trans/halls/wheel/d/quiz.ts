// wheel-quiz 바퀴와 돛의 관 퀴즈 — 둥근 받침 위 작은 나침반(바늘이 천천히 흔들리며 북쪽을 가리킴)과 작은 살바퀴 + 이름표.
// [E] 로 6문제 창을 연다(문제·정답 자리는 data.ts 그대로). 주인이 먼저 지어 둔 것(작업자 d/ 는 꾸밈을 바꿔도 되지만 퀴즈 등록 꼴은 그대로 둔다).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, roundPlinth, light, rigid, D_COLOR } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';

export function buildQuiz(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, true, M.glowD);
  // 나침반 그릇(정적): 나무 그릇 + 놋쇠 테 + 눈금판
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.08, 24), M.woodDark);
  bowl.position.set(X - 0.18, H + 0.04, Z);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 6, 32), M.brass);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(X - 0.18, H + 0.08, Z);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.18, 24), M.paper);
  face.rotation.x = -Math.PI / 2;
  face.position.set(X - 0.18, H + 0.081, Z);
  c.statics.add(bowl, rim, face);
  // 바늘(움직임): 붉은 끝이 북쪽(−z)
  const needle = new THREE.Group();
  const nN = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.15, 6), M.red);
  nN.rotation.x = -Math.PI / 2;
  nN.position.z = -0.075;
  const nS = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.15, 6), M.ironDark);
  nS.rotation.x = Math.PI / 2;
  nS.position.z = 0.075;
  needle.add(nN, nS);
  needle.position.set(X - 0.18, H + 0.095, Z);
  c.kit.root.add(needle);
  rigid([needle]);
  // 작은 살바퀴(정적, 세워 둠)
  const wheel = new THREE.Group();
  const rimW = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 6, 24), M.woodDark);
  wheel.add(rimW);
  for (let k = 0; k < 4; k++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.34, 0.014), M.wood);
    sp.rotation.z = (k * Math.PI) / 4;
    wheel.add(sp);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 10), M.wood);
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);
  wheel.position.set(X + 0.24, H + 0.2, Z);
  wheel.rotation.y = s.yaw;
  c.statics.add(wheel);
  tags.add(QUIZ.tag, [X, H + 0.62, Z], { yaw: s.yaw, color: D_COLOR });
  const fz = Math.cos(s.yaw);
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + fz * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.3, verb: QUIZ.verb, quiz: QUIZ.items });
  light(c, [X, 5.4, Z + fz * 1.6], [X, 1.1, Z], { intensity: 140, angle: 0.4 });
  return {
    update(_dt, t) {
      needle.rotation.y = Math.sin(t * 0.9) * 0.18 * Math.exp(-((t % 9) / 4));
    }
  };
}

// arch-quiz 아치와 돔의 관 퀴즈 — 둥근 받침 위 작은 돌 아치(이맛돌이 천천히 빛남) + 이름표. [E] 로 6문제 창을 연다(문제·정답 자리는 data.ts 그대로: ③ ① ④ ② ③ ①).
// 주인이 먼저 지어 둔 것(작업자 d/ 는 꾸밈을 바꿔도 되지만 퀴즈 등록 꼴은 그대로 둔다).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, roundPlinth, light, wedgeGeo, D_COLOR } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';

export function buildQuiz(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, true, M.glowD);
  // 작은 돌 아치: 쐐기 꼴 돌 일곱(가운데 이맛돌은 따로 — 빛남) + 받침 둘
  const R = 0.26;
  const n = 7;
  const step = Math.PI / n;
  for (let i = 0; i < n; i++) {
    if (i === 3) continue;
    const m = new THREE.Mesh(wedgeGeo(R, R + 0.1, i * step, (i + 1) * step, 0.16, 0.02), M.stone);
    m.position.set(X, H + 0.1, Z);
    c.statics.add(m);
  }
  for (const sx of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.2), M.stoneDark);
    b.position.set(X + sx * (R + 0.05), H + 0.05, Z);
    c.statics.add(b);
  }
  const keyMat = new THREE.MeshStandardMaterial({ color: 0xf0dcb8, emissive: D_COLOR, emissiveIntensity: 0.2, roughness: 0.6 });
  const key = new THREE.Mesh(wedgeGeo(R, R + 0.1, 3 * step, 4 * step, 0.16, 0.02), keyMat);
  key.position.set(X, H + 0.1, Z);
  c.kit.root.add(key);
  tags.add(QUIZ.tag, [X, H + 0.72, Z], { color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.3, verb: QUIZ.verb, quiz: QUIZ.items });
  light(c, [X, 5.0, Z + 1.6], [X, 1.1, Z], { intensity: 140, angle: 0.4 });
  return {
    update(_dt, t) {
      keyMat.emissiveIntensity = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.6));
    }
  };
}

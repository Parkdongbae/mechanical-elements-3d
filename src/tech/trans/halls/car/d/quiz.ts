// car-quiz 자동차의 관 퀴즈 — 둥근 받침 위 작은 신호등(빨강·노랑·초록이 차례로 켜짐)과 운전대 + 이름표. [E] 로 6문제 창을 연다(문제·정답 자리는 data.ts 그대로).
// 주인이 먼저 지어 둔 것(작업자 d/ 는 꾸밈을 바꿔도 되지만 퀴즈 등록 꼴은 그대로 둔다).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, roundPlinth, light, D_COLOR } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';

export function buildQuiz(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, true, M.glowD);
  // 신호등: 기둥 + 몸통 + 등 셋(움직이는 불빛)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 10), M.steelDark);
  pole.position.set(X - 0.22, H + 0.25, Z);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 0.12), M.steelDark);
  body.position.set(X - 0.22, H + 0.66, Z);
  // 운전대: 바퀴 테 + 살 + 기둥
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 8, 28), M.rubber);
  wheel.position.set(X + 0.2, H + 0.42, Z + 0.05);
  wheel.rotation.x = -0.5;
  const hub = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.03), M.steel);
  hub.position.copy(wheel.position);
  hub.rotation.x = -0.5;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 8), M.steelDark);
  col.position.set(X + 0.2, H + 0.2, Z - 0.02);
  col.rotation.x = 0.35;
  c.statics.add(pole, body, wheel, hub, col);
  const cols = [0xff3b2a, 0xffc21a, 0x2fd36a];
  const mats = cols.map((cc) => new THREE.MeshStandardMaterial({ color: 0x222222, emissive: cc, emissiveIntensity: 0.2, roughness: 0.3 }));
  mats.forEach((m, i) => {
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.04, 16), m);
    lamp.position.set(X - 0.22, H + 0.78 - i * 0.12, Z + 0.061);
    c.kit.root.add(lamp);
  });
  tags.add(QUIZ.tag, [X, H + 1.05, Z], { color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.3, verb: QUIZ.verb, quiz: QUIZ.items });
  light(c, [X, 5.4, Z + 1.6], [X, 1.1, Z], { intensity: 140, angle: 0.4 });
  return {
    update(_dt, t) {
      const k = Math.floor(t / 1.4) % 3;
      mats.forEach((m, i) => (m.emissiveIntensity = i === 2 - k ? 2.2 : 0.15));
    }
  };
}

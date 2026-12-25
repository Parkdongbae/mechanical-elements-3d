// standard-quiz 표준과 적정 기술의 관 퀴즈(주인) — 둥근 받침 위 작은 볼트·너트(천천히 돌며 맞물림)와 접힌 종이 한 장 + 이름표. [E] 로 6문제 창을 연다
// (문제·정답 자리는 data.ts 그대로 — ② ④ ① ③ ② ③).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, roundPlinth, light, D_COLOR, standPos } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';

export function buildQuiz(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, true, M.glowD);
  // 볼트(머리 + 나사산 원기둥) — 너트가 오르내리며 돈다
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 6), M.steel);
  head.position.y = 0.025;
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.36, 16), M.steel);
  shank.position.y = 0.23;
  const sh = shank.clone();
  sh.position.set(X - 0.16, H + 0.23, Z);
  c.statics.add(sh);
  const hd = head.clone();
  hd.position.set(X - 0.16, H + 0.025, Z);
  c.statics.add(hd);
  const nutGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.05, 6);
  const nut = new THREE.Mesh(nutGeo, M.brass);
  nut.position.set(X - 0.16, H + 0.25, Z);
  c.kit.root.add(nut);
  // 반으로 접힌 종이(두 장 — 앞장이 열렸다 닫힘)
  const pw = 0.21;
  const ph = 0.297;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), M.paper);
  back.rotation.set(-Math.PI / 2, 0, 0);
  back.position.set(X + 0.2, H + 0.004, Z);
  c.statics.add(back);
  const leafG = new THREE.PlaneGeometry(pw, ph / 2);
  leafG.translate(0, ph / 4, 0);
  const leaf = new THREE.Mesh(leafG, new THREE.MeshStandardMaterial({ color: 0xf6f3ea, roughness: 0.85, side: THREE.DoubleSide }));
  leaf.position.set(X + 0.2, H + 0.006, Z);
  c.kit.root.add(leaf);
  tags.add(QUIZ.tag, [X, H + 0.78, Z], { yaw: s.yaw, color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: standPos(s, 0.9), object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.2, verb: QUIZ.verb, quiz: QUIZ.items });
  light(c, [X, 5.2, Z - 1.6], [X, 1.1, Z], { intensity: 130, angle: 0.4 });
  let t0 = 0;
  return {
    update(dt) {
      t0 += dt;
      const k = 0.5 + 0.5 * Math.sin(t0 * 0.8);
      nut.position.y = H + 0.12 + k * 0.24;
      nut.rotation.y = k * Math.PI * 6;
      leaf.rotation.x = -Math.PI / 2 + (0.5 + 0.5 * Math.sin(t0 * 0.6)) * Math.PI * 0.95;
    }
  };
}

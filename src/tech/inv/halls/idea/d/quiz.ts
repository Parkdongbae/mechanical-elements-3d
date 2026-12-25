// idea-quiz 발명 기법의 관 퀴즈 — 둥근 받침 위 알전구 하나(천천히 밝아졌다 어두워짐)와 물음표 카드 + 이름표. [E] 로 6문제 창을 연다(문제·정답 자리는 data.ts 그대로).
// 주인이 먼저 지어 둔 것(작업자 d/ 는 꾸밈을 바꿔도 되지만 퀴즈 등록 꼴은 그대로 둔다).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, roundPlinth, light, canvasTex, D_COLOR } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';
import { FONT } from '../../../../../musk/kit/text';

export function buildQuiz(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, true, M.glowD);
  // 전구 받침(소켓) + 유리 알 + 필라멘트
  const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.16, 16), M.brass);
  sock.position.set(X, H + 0.08, Z);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), M.glass);
  glass.scale.set(1, 1.15, 1);
  glass.position.set(X, H + 0.33, Z);
  c.statics.add(sock, glass);
  const glowM = new THREE.MeshStandardMaterial({ color: 0x332a18, emissive: 0xffc860, emissiveIntensity: 1.5 });
  const fil = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 6, 16, Math.PI), glowM);
  fil.position.set(X, H + 0.3, Z);
  c.kit.root.add(fil);
  // 물음표 카드(받침 앞쪽에 비스듬히)
  const tex = canvasTex(256, 256, (g) => {
    g.fillStyle = '#fffaf0';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#4a78c8';
    g.fillRect(0, 0, 256, 26);
    g.font = `900 170px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('?', 128, 146);
  });
  const card = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
  card.position.set(X + 0.36, H + 0.13, Z + 0.3);
  card.rotation.set(-0.5, 0.3, 0);
  c.kit.root.add(card);
  tags.add(QUIZ.tag, [X, H + 0.78, Z], { color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.3, verb: QUIZ.verb, quiz: QUIZ.items });
  light(c, [X, 4.4, Z + 1.6], [X, 1.1, Z], { intensity: 140, angle: 0.4 });
  return {
    update(_dt, t) {
      glowM.emissiveIntensity = 1.2 + 1.0 * (0.5 + 0.5 * Math.sin(t * 1.6));
    }
  };
}

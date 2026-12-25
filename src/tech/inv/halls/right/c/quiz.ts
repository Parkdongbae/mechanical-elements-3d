// right-quiz 지식재산의 관 퀴즈 — 둥근 받침 위 서류철 받침대와 천천히 도는 도장 + 이름표. [E] 로 6문제 창을 연다(문제·정답 자리는 data.ts 그대로).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, roundPlinth, light, box, cyl, rigid, C_COLOR } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [X, Z] = s.pos;
  const H = 0.8;
  roundPlinth(c, X, Z, 0.7, H, true, c.M.glowC);
  // 서류철 셋(비스듬히 선 받침대)
  const stand = box(M.woodDark, [0.6, 0.04, 0.3], [X, H + 0.02, Z]);
  c.statics.add(stand);
  ([M.folderBlue, M.folderRed, M.folderGreen] as THREE.Material[]).forEach((m, i) => {
    const f = box(m, [0.16, 0.24, 0.02], [X - 0.18 + i * 0.18, H + 0.16, Z - 0.04]);
    f.rotation.x = -0.25;
    c.statics.add(f);
  });
  // 도장(손잡이 + 몸 + 붉은 인면) — 천천히 돈다
  const stamp = new THREE.Group();
  stamp.position.set(X, H + 0.42, Z + 0.08);
  stamp.add(cyl(M.woodLight, 0.025, 0.12, [0, 0.08, 0], 'y', 12), cyl(M.woodDark, 0.045, 0.06, [0, -0.01, 0], 'y', 16), cyl(M.red, 0.046, 0.01, [0, -0.045, 0], 'y', 16));
  c.kit.root.add(stamp);
  rigid([stamp]);
  tags.add(QUIZ.tag, [X, H + 0.8, Z], { yaw: s.yaw, color: C_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X + Math.sin(s.yaw) * 0.95, Z + Math.cos(s.yaw) * 0.95], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.2, verb: QUIZ.verb, quiz: QUIZ.items, desc: [QUIZ.desc] });
  light(c, [X, 4.9, Z - 1.6], [X, 1.0, Z], { intensity: 130, angle: 0.4 });
  return {
    update(dt, t) {
      stamp.rotation.y += dt * 0.5;
      stamp.position.y = H + 0.42 + Math.sin(t * 1.4) * 0.02;
    }
  };
}

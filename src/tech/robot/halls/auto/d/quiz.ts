// auto-quiz 퀴즈 — 받침 위에 천천히 도는 캠 셋과 오르내리는 깃발 셋 + 이름표. [E] 로 여섯 문제 창을 연다.

import * as THREE from 'three';
import { D_COLOR, type Part } from '../common';
import { Cam, eggR, followerG, heartR, snailR } from '../cam';
import { QUIZ } from '../data';
import { type Frame, TITLES, DEV } from '../kit';
import { COL, box, cylZ, join, paint, ringG } from '../mech';

export function buildQuiz(f: Frame): Part {
  const M = f.c.M;
  const AY = 0.2;
  const TOP = 0.44;
  const RHO = 0.012;
  const X = [-0.34, 0, 0.34];
  f.S(box(1.2, 0.03, 0.36, 0, 0.015, 0), M.woodDark);
  f.S(box(1.16, 0.024, 0.2, 0, TOP, 0), M.wood);
  for (const s of [-1, 1]) f.S(box(0.03, TOP - 0.03, 0.2, s * 0.56, 0.03 + (TOP - 0.03) / 2, 0), M.wood);
  f.S(box(1.09, TOP - 0.04, 0.016, 0, 0.03 + (TOP - 0.04) / 2, -0.09), M.woodLight);
  const cams = [new Cam(eggR(0.06, 0.05), RHO), new Cam(heartR(0.055, 0.055), RHO), new Cam(snailR(0.055, 0.055), RHO, true)];
  const colors = [COL.brass, COL.teal, COL.rose];
  const disks = cams.map((c, i) => f.solid(join([c.geo(0.03, colors[i]!), paint(cylZ(0.009, 0.12, 0, 0, -0.03, 14), COL.steel)]), X[i]!, AY, 0));
  const rods = cams.map((_, i) => f.solid(join([followerG(RHO, 0.36, 0.007), paint(box(0.13, 0.08, 0.004, 0.066, 0.31, 0), colors[i]!)]), X[i]!, 0, 0));
  X.forEach((x) => f.S(ringG(0.0078, 0.018, 0.034).rotateX(Math.PI / 2), M.brass, x, TOP + 0.004, 0));
  const s = f.slot;
  TITLES.add(QUIZ.tag, f.W(0, -0.22, s.half[1] + 0.03), { yaw: s.yaw, color: D_COLOR });
  f.c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [s.pos[0] + Math.sin(s.yaw) * 0.9, s.pos[1] + Math.cos(s.yaw) * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.2, verb: QUIZ.verb, quiz: QUIZ.items });
  DEV.report[QUIZ.id] = () => ({ 캠각도: disks.map((d) => d.rotation.z), 종동절: rods.map((r) => r.position.y), err: Math.max(...cams.map((c, i) => Math.abs(c.gap(disks[i]!.rotation.z, 0, rods[i]!.position.y - AY)))) });
  return {
    update(_dt, t) {
      cams.forEach((c, i) => {
        // 달팽이 캠은 걸리지 않는 방향(시계 방향이면 테가 커지며 올라감)으로만 돈다
        const th = -t * 0.8 + i;
        disks[i]!.rotation.z = th;
        rods[i]!.position.y = AY + c.at(th);
      });
    }
  };
}

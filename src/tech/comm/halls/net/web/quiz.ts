// net-quiz 컴퓨터·인터넷관 퀴즈: 퀴즈 칠판과 문제 푸는 단말기. 여섯 문제는 data.ts(TEXT.quiz — 정답 자리 ② ④ ① ③ ② ④).

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, WEB_COLOR, creamBack, inkCss, light, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { T } from './text';
import { type Part, box, cyl, loc, mesh, stand } from '../bits/util';
import { FONT } from '../../../../../musk/kit/text';

const SLOT = SLOTS['net-quiz']!;

export function buildQuiz(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const PH = 0.85;
  woodPlinth(c, px, pz, 0.85, 0.45, PH, SLOT.yaw);
  const { st, dyn } = stand(c, px, PH, pz, SLOT.yaw);
  const M = c.M;

  // 칠판(받침 위에 세움)
  box(1.65, 1.15, 0.05, M.frame, 0, 0.78, -0.2, st);
  box(1.73, 0.05, 0.08, M.brass, 0, 1.38, -0.2, st);
  box(1.73, 0.05, 0.08, M.brass, 0, 0.2, -0.2, st);
  const board = new Board(800, 500, 1.5, 0.94, (g, w, h) => {
    creamBack(g, w, h, c.bright);
    g.fillStyle = inkCss(c.bright);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 66px ${FONT}`;
    g.fillText(T.quiz.board, w / 2, h * 0.33, w - 40);
    g.fillStyle = '#2f8a5d';
    g.font = `800 64px ${FONT}`;
    g.fillText(T.quiz.sub, w / 2, h * 0.58);
    g.fillStyle = inkCss(c.bright);
    g.font = `700 36px ${FONT}`;
    g.fillText(T.quiz.hint, w / 2, h * 0.82);
  });
  board.mesh.position.set(0, 0.79, -0.17);
  dyn.add(board.mesh);

  // 푸는 단말기: 기울어진 몸통 + 화면 + 단추 줄
  box(0.5, 0.08, 0.3, M.cabinet, 0, 0.04, 0.12, st);
  const scr = box(0.42, 0.2, 0.03, M.ink, 0, 0.19, 0.0, st);
  scr.rotation.x = -0.25;
  const glow = mesh(new THREE.PlaneGeometry(0.36, 0.14), M.glowWeb, 0, 0.19, 0.018, dyn);
  glow.rotation.x = -0.25;
  for (let i = 0; i < 4; i++) cyl(0.025, 0.025, 0.02, M.brass, -0.15 + i * 0.1, 0.09, 0.2, st, 10);

  const yaw = SLOT.yaw;
  tags.add(TEXT.quizTitle, loc(px, PH, pz, yaw, 0, 1.62, -0.12), { yaw, color: WEB_COLOR });
  light(c, [px, 3.9, pz + Math.cos(yaw) * 1.5], [px, PH + 0.6, pz], { intensity: 120, angle: 0.45, lens: 'cool', color: 0xf0f4ff });

  c.kit.station({ id: TEXT.quizId, title: TEXT.quizTitle, pos: [px, pz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.3, verb: '퀴즈 풀기', quiz: TEXT.quiz });
  return { stations: 1, update() {} };
}

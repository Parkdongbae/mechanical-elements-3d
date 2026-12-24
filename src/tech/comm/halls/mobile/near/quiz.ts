// mobile-quiz 이동 통신·위성관 퀴즈: 퀴즈 칠판과 문제 푸는 단말기. 여섯 문제는 data.ts(TEXT.quiz.items — 정답 자리 2·0·3·1·0·2).
import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, D_COLOR, boxPlinth, light, localToWorld } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { FONT } from '../../../../../musk/kit/text';
import { T } from './text';
import { box, cyl, mesh, stand } from '../cell/util';

const Q = TEXT.quiz;
const SLOT = SLOTS['mobile-quiz']!;

export function buildQuiz(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  const PH = 0.85;
  boxPlinth(c, px, pz, 0.85, 0.45, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;
  const plastic = c.P.get('mo:plasticQ', () => new THREE.MeshStandardMaterial({ color: 0xe4e8ec, roughness: 0.35, metalness: 0.05 }));

  box(1.65, 1.15, 0.05, M.frame, 0, 0.78, -0.2, st);
  box(1.73, 0.05, 0.08, M.brass, 0, 1.38, -0.2, st);
  box(1.73, 0.05, 0.08, M.brass, 0, 0.2, -0.2, st);
  const board = new Board(800, 500, 1.5, 0.94, (g, w, h) => {
    g.fillStyle = c.bright ? '#f6ecd6' : '#201912';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9a24a';
    g.lineWidth = 8;
    g.strokeRect(4, 4, w - 8, h - 8);
    const ink = c.bright ? '#2a1d12' : '#f6ecd6';
    g.fillStyle = ink;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 66px ${FONT}`;
    g.fillText(T.quiz.board, w / 2, h * 0.33);
    g.fillStyle = '#c0732a';
    g.font = `800 64px ${FONT}`;
    g.fillText(T.quiz.sub, w / 2, h * 0.58);
    g.fillStyle = ink;
    g.font = `700 34px ${FONT}`;
    g.fillText(T.quiz.hint, w / 2, h * 0.82);
  });
  board.mesh.position.set(0, 0.79, -0.17);
  dyn.add(board.mesh);

  box(0.5, 0.08, 0.3, plastic, 0, 0.04, 0.12, st);
  const scr = box(0.42, 0.2, 0.03, M.ink, 0, 0.19, 0.0, st);
  scr.rotation.x = -0.25;
  const glow = mesh(new THREE.PlaneGeometry(0.36, 0.14), M.glowD, 0, 0.19, 0.018, dyn);
  glow.rotation.x = -0.25;
  for (let i = 0; i < 4; i++) cyl(0.025, 0.025, 0.02, M.brass, -0.15 + i * 0.1, 0.09, 0.2, st, 10);

  tags.add(T.quiz.tag, localToWorld(px, pz, yaw, 0, PH + 1.62, -0.12), { yaw, color: D_COLOR });
  light(c, [px, 3.9, pz + Math.cos(yaw) * 1.5], [px, PH + 0.6, pz], { intensity: 120, angle: 0.45, lens: 'cool', color: 0xf0f4ff });
  c.kit.station({ id: Q.id, title: Q.title, pos: [px, pz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.3, verb: Q.verb, quiz: Q.items });
  return { stations: 1, update() {} };
}

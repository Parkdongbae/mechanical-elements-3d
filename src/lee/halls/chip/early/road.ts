// chip-road-1983 1983년, 반도체로: 서쪽 벽의 긴 연표 판(시간 막대를 끌면 사건 카드가 차례로 켜짐) + 바닥 선로와 움직이는 표지.
// 벽 패널 4 「반도체로 가는 길」은 연표 판 북쪽 옆.

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, boxPlinth, light, lerp, ease, EARLY_COLOR, CHIP_COLOR } from '../common';
import { TEXT } from '../data';
import { ROOM_W, ROOM_H } from '../zone';
import { Exp, addStation } from '../exp';
import { FONT, css, roundRect, wrapText } from '../../../../musk/kit/text';
import type { Part } from './index';

const S = TEXT.early.road1983;
const WX = -ROOM_W / 2; // 서쪽 벽
const Z0 = -2.4;
const Z1 = 4.6;

export function buildRoad(c: Ctx, _tags: TagBag): Part {
  const k = c.kit;
  let year = 1974;
  let shown = 1974;
  const ev = S.events;
  // 연표 판(서쪽 벽, 동쪽을 본다): 위에 해 눈금, 아래에 사건 카드 다섯
  const bw = Z1 - Z0;
  const board = new Board(2048, 640, bw, (bw * 640) / 2048, (g, w, h) => {
    g.fillStyle = '#0e1219';
    roundRect(g, 0, 0, w, h, 24);
    g.fill();
    g.fillStyle = css(EARLY_COLOR);
    g.fillRect(0, 0, w, 10);
    const yx = (y: number): number => 90 + ((y - 1974) / (1984 - 1974)) * (w - 180);
    // 눈금
    g.strokeStyle = '#4a5260';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(yx(1974), 120);
    g.lineTo(yx(1984), 120);
    g.stroke();
    g.font = `800 34px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    for (let y = 1974; y <= 1984; y++) {
      g.fillStyle = y <= shown ? '#ffffff' : '#6b7380';
      g.fillText(String(y), yx(y), 100);
      g.fillRect(yx(y) - 2, 112, 4, 16);
    }
    // 지나온 길
    g.strokeStyle = css(EARLY_COLOR);
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(yx(1974), 120);
    g.lineTo(yx(Math.min(1984, shown)), 120);
    g.stroke();
    g.fillStyle = css(CHIP_COLOR);
    g.beginPath();
    g.arc(yx(Math.min(1984, shown)), 120, 16, 0, Math.PI * 2);
    g.fill();
    // 카드
    const cw = (w - 60) / ev.length;
    ev.forEach((e, i) => {
      const on = shown >= e.y - 0.05; // 손잡이를 끝까지 끌면 마지막 사건(1983.2)까지 켜지게(ease 는 끝값에 조금 못 미친다)
      const x = 30 + i * cw;
      g.fillStyle = on ? '#1d2532' : '#141820';
      roundRect(g, x + 8, 170, cw - 16, h - 200, 18);
      g.fill();
      g.strokeStyle = on ? css(EARLY_COLOR) : '#2a303a';
      g.lineWidth = 5;
      roundRect(g, x + 8, 170, cw - 16, h - 200, 18);
      g.stroke();
      // 해 눈금과 잇는 선
      g.strokeStyle = on ? css(EARLY_COLOR) : '#2a303a';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(yx(Math.floor(e.y)), 128);
      g.lineTo(x + cw / 2, 170);
      g.stroke();
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillStyle = on ? css(EARLY_COLOR) : '#59616d';
      g.font = `900 40px ${FONT}`;
      g.fillText(e.d, x + 30, 196);
      g.fillStyle = on ? '#ffffff' : '#59616d';
      g.font = `700 34px ${FONT}`;
      wrapText(g, e.t, cw - 64).forEach((ln, j) => g.fillText(ln, x + 30, 260 + j * 46));
    });
  });
  board.mesh.rotation.y = Math.PI / 2;
  board.mesh.position.set(WX + 0.07, 2.0, (Z0 + Z1) / 2);
  k.root.add(board.mesh);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, (bw * 640) / 2048 + 0.1, bw + 0.1), c.M.frame);
  back.position.set(WX + 0.045, 2.0, (Z0 + Z1) / 2);
  c.statics.add(back);

  // 바닥 선로(연표 아래) + 움직이는 표지(지금 본 해)
  boxPlinth(c, WX + 0.9, (Z0 + Z1) / 2, 0.35, bw / 2, 0.55, true, c.M.glowEarly);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, bw - 0.4), c.M.glowEarly);
  rail.position.set(WX + 0.9, 0.57, (Z0 + Z1) / 2);
  c.statics.add(rail);
  const marker = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 20), c.M.glow);
  k.root.add(marker);
  const zOf = (y: number): number => lerp(Z1 - 0.4, Z0 + 0.4, (y - 1974) / (1984 - 1974));

  // 벽 패널 4
  k.panel({ title: S.wall.title, body: S.wall.body, kicker: S.wall.kicker, color: EARLY_COLOR, pos: [WX + 0.08, -5.6], rotY: Math.PI / 2, width: 3.2, y: 2.0, ratio: 0.62 });

  light(c, [WX + 3.6, ROOM_H - 0.4, (Z0 + Z1) / 2], [WX + 0.2, 1.9, (Z0 + Z1) / 2], { intensity: 200, angle: 0.62, lens: 'warm', color: 0xffe2c0 });

  const place = (dt: number): void => {
    shown = ease(shown, year, dt, 5);
    marker.position.set(WX + 0.9, 0.74, zOf(Math.min(1984, shown)));
  };
  let last = -1;
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    note: S.note,
    view: { pos: [WX + 8.0, 2.3, (Z0 + Z1) / 2 + 0.9], target: [WX + 0.3, 1.8, (Z0 + Z1) / 2 + 0.3] }, // 띠 전체(1974~1984)가 패널 왼쪽에 들어오게 뒤로
    build(_x, p) {
      year = 1974;
      p.slider({ label: S.slider, min: 1974, max: 1983.2, step: 0.1, value: 1974, format: (v) => `${Math.floor(v)}년`, ends: ['1974', '1983'], onInput: (v) => (year = v) });
    },
    update(dt) {
      place(dt);
      const r = Math.round(shown * 20);
      if (r !== last) {
        last = r;
        board.redraw();
      }
    },
    exit() {
      year = 1983.2;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [WX + 2.2, (Z0 + Z1) / 2], exp, reach: 3.0, bubbleY: 2.3 });
  // 처음 모습: 사건이 모두 보이게(걸어 다니며 읽을 수 있게)
  year = 1983.2;
  shown = 1983.2;
  board.redraw();
  place(0);
  return {
    stations: 1,
    update(dt) {
      if (Math.abs(shown - year) > 0.01) {
        place(dt);
        board.redraw();
      }
    }
  };
}

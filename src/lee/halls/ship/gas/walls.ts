// 가스 구역 벽: 북쪽 벽 패널 셋(600분의 1 · 화물창 벽 단면 · 두 겹 막 비교), 남쪽 벽 패널 둘(끓어 나온 가스의 길 · 바다 위 가스 공장 흐름),
// 동쪽 벽(x = 27) 바다 그림 /lee/bg/sea.jpg(2048×1024, 2:1 — 늘이지 않는다) + 아래 오른쪽 구석 설명 글(GAS.seaNote).
// 북쪽 벽 기둥 빛줄(x = 3, 9, 15)과 겹치지 않게 패널 가운데를 그 사이(0.9 · 6 · 12)에 둔다.

import * as THREE from 'three';
import type { Ctx } from '../common';
import { canvasTex, scrubbedTexture, SHIP_COLOR, SHIP_COLOR2 } from '../common';
import { FONT } from '../../../../musk/kit/text';
import { GAS } from '../data';
import { WALL_E, WALL_N, WALL_S } from './util';

type G = CanvasRenderingContext2D;

function font(g: G, px: number, w = 800): void {
  g.font = `${w} ${px}px ${FONT}`;
}
function rr(g: G, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}
function arrow(g: G, x0: number, y0: number, x1: number, y1: number, col: string, lw = 8): void {
  const a = Math.atan2(y1 - y0, x1 - x0);
  g.strokeStyle = col;
  g.fillStyle = col;
  g.lineWidth = lw;
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1 - Math.cos(a) * lw * 2, y1 - Math.sin(a) * lw * 2);
  g.stroke();
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x1 - Math.cos(a - 0.45) * lw * 3.4, y1 - Math.sin(a - 0.45) * lw * 3.4);
  g.lineTo(x1 - Math.cos(a + 0.45) * lw * 3.4, y1 - Math.sin(a + 0.45) * lw * 3.4);
  g.closePath();
  g.fill();
}
function label(g: G, s: string, x: number, y: number, px: number, col: string, align: CanvasTextAlign = 'center', w = 800): void {
  font(g, px, w);
  g.fillStyle = col;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(s, x, y);
}
/** 넓이에 맞게 글자 크기를 줄인다 */
function fitLabel(g: G, s: string, x: number, y: number, px: number, maxW: number, col: string, align: CanvasTextAlign = 'center'): void {
  let p = px;
  font(g, p);
  while (p > 14 && g.measureText(s).width > maxW) {
    p -= 2;
    font(g, p);
  }
  label(g, s, x, y, p, col, align);
}

/** ① 600분의 1: 작은 칸 600개 → 칸 1개 */
function drawWhy(g: G, x: number, y: number, w: number, h: number): void {
  const T = GAS.walls.why;
  const cols = 30;
  const rows = 20;
  const bw = w * 0.42;
  const cs = Math.min(bw / cols, (h - 90) / rows);
  const gx = x + 10;
  const gy = y + 60;
  label(g, T.big, gx + (cols * cs) / 2, y + 26, 34, '#ffffff');
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      g.fillStyle = (r + c) % 2 ? '#9fd0f5' : '#7cbcec';
      g.fillRect(gx + c * cs + 1, gy + r * cs + 1, cs - 2, cs - 2);
    }
  const ax0 = gx + cols * cs + 30;
  const ax1 = x + w - 190;
  arrow(g, ax0, gy + (rows * cs) / 2, ax1, gy + (rows * cs) / 2, '#5fb2ff', 10);
  fitLabel(g, T.arrow, (ax0 + ax1) / 2, gy + (rows * cs) / 2 - 44, 30, ax1 - ax0, '#cfe6ff');
  const sx = x + w - 150;
  g.fillStyle = '#2b78c0';
  g.fillRect(sx, gy + (rows * cs) / 2 - cs / 2, cs, cs);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 2;
  g.strokeRect(sx - 0.5, gy + (rows * cs) / 2 - cs / 2 - 0.5, cs + 1, cs + 1);
  fitLabel(g, T.small, sx + cs / 2, gy + (rows * cs) / 2 + 50, 28, 260, '#ffffff');
}

/** ② 화물창 벽 단면: 액체 → 1차 막 → 단열 → 2차 막 → 단열 → 선체 */
function drawTank(g: G, x: number, y: number, w: number, h: number): void {
  const T = GAS.walls.tank;
  const ws = [0.17, 0.1, 0.22, 0.08, 0.22, 0.1];
  const cols = ['#2b78c0', '#d4dbe2', '#e6cf7c', '#9aa5b0', '#e6cf7c', '#8b95a1'];
  const top = y + 8;
  const bh = h * 0.56;
  let cx = x;
  ws.forEach((f, i) => {
    const ww = w * f;
    g.fillStyle = cols[i]!;
    if (i === 1) {
      // 주름진 막
      g.fillRect(cx, top, ww * 0.4, bh);
      g.beginPath();
      g.moveTo(cx + ww * 0.4, top);
      for (let k = 0; k <= 10; k++) {
        const yy = top + (k / 10) * bh;
        g.lineTo(cx + ww * (k % 2 ? 0.95 : 0.4), yy);
      }
      g.lineTo(cx + ww * 0.4, top + bh);
      g.closePath();
      g.fill();
    } else g.fillRect(cx, top, ww, bh);
    const lx = cx + ww / 2;
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(lx, top + bh + 6);
    g.lineTo(lx, top + bh + 26 + (i % 2) * 54);
    g.stroke();
    const name = T.layers[i]!;
    const parts = name.split(' (');
    fitLabel(g, parts[0]!, lx, top + bh + 46 + (i % 2) * 54, 30, Math.max(ww * 1.8, 150), '#ffffff');
    if (parts[1]) fitLabel(g, '(' + parts[1], lx, top + bh + 80 + (i % 2) * 54, 22, Math.max(ww * 2.2, 200), '#cfd6de');
    cx += ww;
  });
  arrow(g, x + w * 0.3, top + bh * 0.5, x + w * 0.16, top + bh * 0.5, '#ff8a3a', 0.1);
}

/** ③ 두 겹 막 비교 */
function drawTwofold(g: G, x: number, y: number, w: number, h: number): void {
  const T = GAS.walls.twofold;
  const U = GAS.ui.twofold;
  const half = w / 2 - 14;
  [0, 1].forEach((side) => {
    const ox = x + side * (half + 28);
    rr(g, ox, y, half, h - 6, 18);
    g.fillStyle = 'rgba(255,255,255,0.06)';
    g.fill();
    fitLabel(g, side ? T.rightTitle : T.leftTitle, ox + half / 2, y + 34, 34, half - 20, side ? '#a8d8ff' : '#ffd08a');
    fitLabel(g, side ? T.rightSub : T.leftSub, ox + half / 2, y + 74, 22, half - 24, '#cfd6de');
    const names = side ? U.tagsB : U.tagsA;
    const cols = side ? ['#b8c6d4', '#d9b98a', '#b8c6d4', '#d9b98a', '#8b95a1'] : ['#d4dbe2', '#e6cf7c', '#9aa5b0', '#e6cf7c', '#8b95a1'];
    const rowH = (h - 120) / 5;
    names.forEach((n, i) => {
      const yy = y + 100 + i * rowH;
      g.fillStyle = cols[i]!;
      g.fillRect(ox + 16, yy, 40, rowH - 8);
      fitLabel(g, n, ox + 70, yy + rowH / 2 - 4, 26, half - 90, '#ffffff', 'left');
    });
  });
}

/** ④ 끓어 나온 가스의 길 */
function drawBoil(g: G, x: number, y: number, w: number, _h: number): void {
  const T = GAS.walls.boil;
  const n = T.names.length;
  const bw = (w - (n - 1) * 34) / n;
  const by = y + 20;
  const bh = 86;
  const cols = ['#ff8a3a', '#7cc8ff', '#dfe8f0', '#cfd6de', '#9aa5b0', '#d9b23a'];
  const cx: number[] = [];
  T.names.forEach((s, i) => {
    const bx = x + i * (bw + 34);
    cx.push(bx + bw / 2);
    rr(g, bx, by, bw, bh, 14);
    g.fillStyle = cols[i]!;
    g.fill();
    fitLabel(g, s, bx + bw / 2, by + bh / 2, 26, bw - 14, '#1a222c');
    if (i < n - 1) arrow(g, bx + bw + 4, by + bh / 2, bx + bw + 30, by + bh / 2, '#ffffff', 5);
  });
  // 갈림길: 「가스가 모여요」(2) 아래로 → 다시 식혀 → 「액체가 끓어요」(1) 로 돌아간다
  const ry = by + bh + 70;
  const rw = bw * 2.2;
  const rx = (cx[1]! + cx[2]!) / 2 - rw / 2;
  rr(g, rx, ry, rw, 72, 14);
  g.fillStyle = '#3a8aff';
  g.fill();
  fitLabel(g, T.branch, rx + rw / 2, ry + 36, 26, rw - 16, '#ffffff');
  arrow(g, cx[2]!, by + bh + 4, cx[2]!, ry - 4, '#cfe8ff', 5);
  arrow(g, rx + 10, ry + 36, cx[1]! - 30, ry + 36, '#3a8aff', 5);
  arrow(g, cx[1]! - 30, ry + 36, cx[1]!, by + bh + 6, '#3a8aff', 5);
}

/** ⑤ 바다 위 가스 공장 흐름 */
function drawFlow(g: G, x: number, y: number, w: number, h: number): void {
  const T = GAS.walls.flow;
  const n = T.names.length;
  const bw = (w - (n - 1) * 36) / n;
  const by = y + Math.max(10, (h - 100) / 2 - 20);
  const cols = ['#e0a040', '#cfd6de', '#7cc8ff', '#5fa8e8', '#26344c'];
  T.names.forEach((s, i) => {
    const bx = x + i * (bw + 36);
    rr(g, bx, by, bw, 100, 14);
    g.fillStyle = cols[i]!;
    g.fill();
    fitLabel(g, s, bx + bw / 2, by + 50, 26, bw - 14, i === 4 ? '#ffffff' : '#1a222c');
    if (i < n - 1) arrow(g, bx + bw + 4, by + 50, bx + bw + 32, by + 50, i < 2 ? '#ffffff' : '#5fb2ff', 5);
  });
}

export function buildWalls(c: Ctx): void {
  const kit = c.kit;
  const W = GAS.walls;
  // 북쪽 벽(판은 +z 를 본다)
  kit.panel({ title: W.why.title, kicker: W.why.kicker, body: W.why.note, color: SHIP_COLOR, pos: [0.9, WALL_N], rotY: 0, width: 3.4, ratio: 0.72, y: 4.4, drawAt: 'bottom', draw: drawWhy });
  kit.panel({ title: W.tank.title, kicker: W.tank.kicker, body: W.tank.note, color: SHIP_COLOR2, pos: [6.0, WALL_N], rotY: 0, width: 4.6, ratio: 0.66, y: 4.4, drawAt: 'bottom', draw: drawTank });
  kit.panel({ title: W.twofold.title, kicker: W.twofold.kicker, body: W.twofold.note, color: SHIP_COLOR, pos: [12.0, WALL_N], rotY: 0, width: 4.6, ratio: 0.66, y: 4.4, drawAt: 'bottom', draw: drawTwofold });
  // 남쪽 벽(판은 −z 를 본다)
  kit.panel({ title: W.boil.title, kicker: W.boil.kicker, body: W.boil.note, color: SHIP_COLOR2, pos: [6.2, WALL_S], rotY: Math.PI, width: 4.6, ratio: 0.6, y: 3.4, drawAt: 'bottom', draw: drawBoil });
  kit.panel({ title: W.flow.title, kicker: W.flow.kicker, body: W.flow.note, color: SHIP_COLOR, pos: [12.4, WALL_S], rotY: Math.PI, width: 4.6, ratio: 0.5, y: 3.4, drawAt: 'bottom', draw: drawFlow });
  backdrop(c);
}

/** 동쪽 벽 바다 그림(2:1, 늘이지 않는다) + 아래 오른쪽 구석 설명 */
function backdrop(c: Ctx): void {
  const w = 18;
  const h = w / 2;
  const cz = -1.0;
  const y0 = 1.3;
  const mat = new THREE.MeshBasicMaterial({ color: c.bright ? 0x9fb8c8 : 0x2f3c48, fog: false });
  // 그림 속 배 이름·마크처럼 보이는 영문 흉내 글자는 흐리게 지운다(한글만·로고 금지)
  scrubbedTexture(
    '/lee/bg/sea.jpg',
    [
      [306, 492, 372, 522],
      [800, 448, 880, 484],
      [1038, 488, 1102, 518],
      [1810, 500, 1866, 527]
    ],
    (tex) => {
      mat.map = tex;
      mat.color.setScalar(c.bright ? 1.0 : 0.78);
      mat.needsUpdate = true;
    }
  );
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.rotation.y = -Math.PI / 2;
  m.position.set(WALL_E - 0.04, y0 + h / 2, cz);
  m.userData.noAO = true;
  c.kit.root.add(m);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, h + 0.16, w + 0.16), c.M.frame);
  back.position.set(WALL_E - 0.005, y0 + h / 2, cz);
  c.statics.add(back);
  const cap = canvasTex(1024, 96, (g) => {
    g.fillStyle = 'rgba(12,15,20,0.88)';
    rr(g, 0, 0, 1024, 96, 18);
    g.fill();
    g.fillStyle = '#e8e4da';
    g.font = `700 36px ${FONT}`;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillText(GAS.seaNote, 512, 50);
  });
  const capM = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 0.375), new THREE.MeshBasicMaterial({ map: cap, transparent: true, fog: false }));
  capM.rotation.y = -Math.PI / 2;
  // 아래 오른쪽 구석(서쪽에서 보면 오른쪽 = +z)
  capM.position.set(WALL_E - 0.07, y0 + 0.33, cz + w / 2 - 2.25);
  capM.renderOrder = 2;
  c.kit.root.add(capM);
}

// tall/ 구역의 선 패널 넷(⑤ 흔들림 줄이는 추 · ⑥ 크레인 키 키우기 순서 · ⑦ 사장교의 힘 · ⑧ 클린룸 공기 단면) — 글은 TALL.walls, 도해는 캔버스.

import { type Ctx, type DrawFn, standPanel, arrowG, ACCENT, BUILD_COLOR, COOL } from '../common';
import { TALL } from '../data';
import { FONT } from '../../../../musk/kit/text';

const Wd = TALL.walls;

function label(g: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, col = '#ffffff', align: CanvasTextAlign = 'center'): void {
  g.font = `800 ${px}px ${FONT}`;
  g.fillStyle = col;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(s, x, y);
}

/** ⑤ 건물이 오른쪽으로 기울면 추는 왼쪽으로 */
const drawDamper: DrawFn = (g, x, y, w, h) => {
  const L = Wd.damper.labels;
  const cx = x + w * 0.5;
  const base = y + h * 0.92;
  const top = y + h * 0.16;
  const lean = w * 0.06;
  // 건물(오른쪽으로 기운 꼴)
  g.fillStyle = '#5b7a96';
  g.beginPath();
  g.moveTo(cx - w * 0.1, base);
  g.lineTo(cx + w * 0.1, base);
  g.lineTo(cx + w * 0.1 + lean, top);
  g.lineTo(cx - w * 0.1 + lean, top);
  g.closePath();
  g.fill();
  // 추(위쪽 칸 안에서 왼쪽으로)
  const hy = top + h * 0.1;
  const bx = cx + lean * 0.8 - w * 0.06;
  const by = top + h * 0.3;
  g.strokeStyle = '#e8edf2';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(cx + lean * 0.85, hy);
  g.lineTo(bx, by);
  g.stroke();
  g.fillStyle = '#d9a63a';
  g.beginPath();
  g.arc(bx, by, h * 0.06, 0, Math.PI * 2);
  g.fill();
  arrowG(g, cx + w * 0.16, top + h * 0.05, cx + w * 0.34, top + h * 0.05, '#58b4ff', 6, 16);
  arrowG(g, bx - h * 0.08, by, bx - w * 0.22, by, '#' + ACCENT.toString(16), 6, 16);
  label(g, L[0]!, x + w * 0.5, y + h * 0.06, Math.round(h * 0.07));
  label(g, L[1]!, x + w * 0.5, base - h * 0.04, Math.round(h * 0.055), '#c9d2dc');
};

/** ⑥ 크레인 키 키우기 다섯 단계 */
const drawCrane: DrawFn = (g, x, y, w, h) => {
  const L = Wd.crane.labels;
  const n = L.length;
  const cw = w / n;
  for (let i = 0; i < n; i++) {
    const cx = x + cw * (i + 0.5);
    const base = y + h * 0.78;
    const sec = h * 0.09;
    // 마스트 네 마디
    g.strokeStyle = '#f2bf2a';
    g.lineWidth = 3;
    const nSec = i >= 3 ? 5 : 4;
    for (let k = 0; k < nSec; k++) {
      const yy = base - (k + 1) * sec;
      const isNew = (i === 2 && k === 4) || (i >= 3 && k === 4);
      g.strokeStyle = isNew ? '#ffd65a' : '#f2bf2a';
      g.strokeRect(cx - cw * 0.08, yy, cw * 0.16, sec);
    }
    const lifted = i === 1 || i === 2 ? sec : 0;
    const topY = base - nSec * sec - lifted;
    // 윗부분(팔)
    g.fillStyle = '#f2bf2a';
    g.fillRect(cx - cw * 0.38, topY - sec * 0.3, cw * 0.6, sec * 0.25);
    g.fillRect(cx - cw * 0.04, topY - sec * 0.9, cw * 0.08, sec * 0.6);
    // 올림틀
    if (i >= 0 && i <= 3) {
      g.strokeStyle = '#d8432f';
      g.lineWidth = 4;
      g.strokeRect(cx - cw * 0.12, topY + sec * 0.05, cw * 0.24, sec * 1.6);
    }
    // 새 마디(옆에서 들어옴)
    if (i === 2) {
      g.strokeStyle = '#ffd65a';
      g.lineWidth = 3;
      arrowG(g, cx + cw * 0.42, base - 4.5 * sec, cx + cw * 0.14, base - 4.5 * sec, '#ffd65a', 4, 10);
    }
    if (i === 1) arrowG(g, cx + cw * 0.3, topY + sec * 0.4, cx + cw * 0.3, topY - sec * 0.4, '#ffffff', 4, 10);
    if (i === 3) arrowG(g, cx + cw * 0.3, topY - sec * 0.6, cx + cw * 0.3, topY + sec * 0.2, '#ffffff', 4, 10);
    // 건물에 묶기
    if (i === 4) {
      g.fillStyle = '#9ca3ab';
      g.fillRect(cx - cw * 0.46, base - sec * 4.2, cw * 0.22, sec * 4.2);
      g.strokeStyle = '#d8432f';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(cx - cw * 0.24, base - sec * 3.6);
      g.lineTo(cx - cw * 0.08, base - sec * 3.6);
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.15)';
    g.fillRect(cx - cw * 0.45, base, cw * 0.9, 3);
    label(g, `${i + 1}`, cx, y + h * 0.08, Math.round(h * 0.08), '#' + ACCENT.toString(16));
    // 이름(두 줄까지)
    const words = L[i]!.split(' ');
    const half = Math.ceil(words.length / 2);
    const l1 = words.slice(0, half).join(' ');
    const l2 = words.slice(half).join(' ');
    label(g, l1, cx, y + h * 0.86, Math.round(h * 0.052));
    if (l2) label(g, l2, cx, y + h * 0.94, Math.round(h * 0.052));
    if (i < n - 1) arrowG(g, x + cw * (i + 1) - cw * 0.06, y + h * 0.08, x + cw * (i + 1) + cw * 0.06, y + h * 0.08, 'rgba(255,255,255,0.6)', 3, 8);
  }
};

/** ⑦ 케이블 힘 = 위로 당기는 힘 + 옆으로 당기는 힘 */
const drawStayed: DrawFn = (g, x, y, w, h) => {
  const L = Wd.stayed.labels;
  const deckY = y + h * 0.78;
  const px = x + w * 0.2;
  const topY = y + h * 0.12;
  // 주탑 · 바닥판 · 케이블
  g.fillStyle = '#8e949b';
  g.fillRect(px - 8, topY, 16, deckY - topY + h * 0.12);
  g.fillRect(x + w * 0.05, deckY, w * 0.9, 10);
  const ax = x + w * 0.72;
  g.strokeStyle = '#' + ACCENT.toString(16);
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(px, topY + 6);
  g.lineTo(ax, deckY);
  g.stroke();
  g.strokeStyle = 'rgba(220,226,232,0.5)';
  g.lineWidth = 2;
  for (const k of [0.32, 0.45, 0.58]) {
    g.beginPath();
    g.moveTo(px, topY + 6 + (1 - k) * 30);
    g.lineTo(px + (ax - px) * k, deckY);
    g.stroke();
  }
  // 힘 나눔(앵커에서)
  const dx = px - ax;
  const dy = topY - deckY;
  const len = Math.hypot(dx, dy);
  const Tl = h * 0.5;
  const ux = dx / len;
  const uy = dy / len;
  arrowG(g, ax, deckY, ax + ux * Tl, deckY + uy * Tl, '#' + ACCENT.toString(16), 6, 16);
  arrowG(g, ax, deckY, ax, deckY + uy * Tl, '#4fd66a', 6, 16);
  arrowG(g, ax, deckY + 22, ax + ux * Tl, deckY + 22, '#58b4ff', 6, 16);
  g.setLineDash([6, 6]);
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(ax, deckY + uy * Tl);
  g.lineTo(ax + ux * Tl, deckY + uy * Tl);
  g.lineTo(ax + ux * Tl, deckY);
  g.stroke();
  g.setLineDash([]);
  const px2 = Math.round(h * 0.06);
  label(g, L[0]!, px + 26, topY + 10, px2, '#c9d2dc', 'left');
  label(g, L[1]!, (px + ax) / 2 + 30, (topY + deckY) / 2 - 10, px2, '#' + ACCENT.toString(16), 'left');
  label(g, L[2]!, x + w * 0.12, deckY + 30, px2, '#c9d2dc', 'left');
  label(g, L[3]!, ax + 14, deckY + uy * Tl * 0.6, px2, '#4fd66a', 'left');
  label(g, L[4]!, ax + ux * Tl * 0.5, deckY + 52, px2, '#58b4ff');
};

/** ⑧ 클린룸 공기 단면 */
const drawFab: DrawFn = (g, x, y, w, h) => {
  const L = Wd.fab.labels;
  const x0 = x + w * 0.06;
  const x1 = x + w * 0.94;
  const ceil = y + h * 0.2;
  const floor = y + h * 0.66;
  const slabY = y + h * 0.82;
  g.fillStyle = '#dff2ff';
  g.fillRect(x0, ceil - 10, x1 - x0, 10);
  g.fillStyle = '#9ca3ab';
  g.fillRect(x0, floor, x1 - x0, 6);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = '#2a2f36';
    g.fillRect(x0 + 8 + i * ((x1 - x0 - 16) / 26), floor + 1, 4, 4);
  }
  g.fillStyle = '#7a8189';
  g.fillRect(x0, slabY, x1 - x0, h * 0.08);
  // 정밀 장치
  const tx = x + w * 0.32;
  g.fillStyle = '#e9edf1';
  g.fillRect(tx - 40, floor - 60, 80, 60);
  g.fillStyle = '#6b737c';
  g.fillRect(tx - 10, floor, 20, slabY - floor);
  // 아래로 흐르는 공기
  for (let i = 0; i < 7; i++) {
    const ax = x0 + 40 + i * ((x1 - x0 - 80) / 6);
    const blocked = Math.abs(ax - tx) < 44;
    arrowG(g, ax, ceil + 8, ax, blocked ? floor - 70 : floor - 10, '#58b4ff', 4, 12);
  }
  // 바닥 밑으로 빠짐
  arrowG(g, x + w * 0.55, floor + 14, x + w * 0.86, floor + 14, '#58b4ff', 4, 12);
  arrowG(g, x + w * 0.45, floor + 14, x + w * 0.14, floor + 14, '#58b4ff', 4, 12);
  // 먼지
  g.fillStyle = '#ffb050';
  for (const [u, v] of [
    [0.6, 0.45],
    [0.7, 0.6],
    [0.78, 0.38],
    [0.5, 0.56]
  ] as const) {
    g.beginPath();
    g.arc(x + w * u, y + h * v, 5, 0, Math.PI * 2);
    g.fill();
  }
  const px = Math.round(h * 0.06);
  label(g, L[0]!, x + w * 0.5, y + h * 0.1, px, '#dff2ff');
  label(g, L[1]!, x + w * 0.72, floor + 36, px, '#9fd8ff');
  label(g, L[2]!, x + w * 0.84, y + h * 0.48, px, '#ffb050');
  label(g, L[3]!, tx, floor - 80, px, '#ffffff');
  label(g, L[4]!, x + w * 0.5, slabY + h * 0.04, px, '#ffffff');
};

export function buildWalls(c: Ctx): void {
  const P = (k: keyof typeof Wd, draw: DrawFn, color: number, px: number, pz: number, rotY: number, ratio = 0.78): void => {
    const s = Wd[k];
    standPanel(c, { title: s.title, kicker: s.kicker, body: s.body, color, draw, ratio }, px, pz, rotY, 3.0, 1.95);
  };
  P('damper', drawDamper, ACCENT, -0.8, 6.2, Math.PI / 4);
  P('crane', drawCrane, ACCENT, 12.5, 6.3, -Math.PI / 4);
  P('stayed', drawStayed, BUILD_COLOR, 12.5, -9.8, -0.9);
  P('fab', drawFab, COOL, 23.3, 6.9, -Math.PI / 2);
}

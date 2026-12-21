// 건설관 주인 구역 선 패널 넷(도해는 코드로): ① 키 재기(build-heights 곁) ② 코어 평면(build-core 곁) ③ 콘크리트 압력(build-concrete 곁) ④ 바람과 꼴(build-wind 곁).
// 글은 data.ts MINE.walls. 도해 글자는 textBaseline 을 지정한다.

import { FONT } from '../../../../musk/kit/text';
import { type Ctx, type DrawFn, arrowG, standPanel, BUILD_COLOR, ACCENT, WIND_COL } from '../common';
import { MINE } from '../data';
import { HEIGHTS_POS } from './heights';
import { CORE_POS } from './core';
import { CONCRETE_POS } from './concrete';
import { WIND_POS } from './wind';
import { TOWER_H, PERSON_H } from './towers';

const W = '#ffffff';

/** 글을 너비에 맞춰 여러 줄로(한글은 띄어쓰기 단위) — 다 쓴 아래 y 를 돌려준다 */
function wrap(g: CanvasRenderingContext2D, s: string, x: number, y: number, maxW: number, px: number, color: string, align: CanvasTextAlign = 'left', lh = 1.28): number {
  g.font = `800 ${px}px ${FONT}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  let line = '';
  let yy = y;
  for (const w of s.split(' ')) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > maxW && line) {
      g.fillText(line, x, yy);
      yy += px * lh;
      line = w;
    } else line = t;
  }
  if (line) {
    g.fillText(line, x, yy);
    yy += px * lh;
  }
  return yy;
}

const drawHeights: DrawFn = (g, x, y, w, h) => {
  const L = MINE.walls.heights.labels;
  const base = y + h * 0.84;
  const top = y + h * 0.08;
  const hMax = TOWER_H.burj;
  const k = (base - top) / hMax;
  // 눈금선(건물 위 끝에서 오른쪽으로)과 건물 윤곽(막대)
  const items: [number, number, string, string][] = [
    [PERSON_H, 0.1, L[0]!, '#e8eef5'],
    [TOWER_H.petronas, 0.3, L[1]!, '#7fc4ff'],
    [TOWER_H.taipei, 0.5, L[2]!, '#9be3b4'],
    [TOWER_H.burj, 0.72, L[3]!, '#ffb36b']
  ];
  g.strokeStyle = 'rgba(200,215,230,0.5)';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(x, base);
  g.lineTo(x + w, base);
  g.stroke();
  for (const [hh, fx, label, col] of items) {
    const bx = x + w * fx;
    const bh = hh * k;
    const bw = hh === PERSON_H ? 10 : w * 0.1;
    g.fillStyle = col;
    g.fillRect(bx - bw / 2, base - Math.max(bh, 6), bw, Math.max(bh, 6));
    g.setLineDash([10, 8]);
    g.strokeStyle = col;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(bx, base - bh);
    g.lineTo(x + w * 0.92, base - bh);
    g.stroke();
    g.setLineDash([]);
    g.font = `900 ${Math.round(h * 0.07)}px ${FONT}`;
    g.fillStyle = W;
    g.textBaseline = 'bottom';
    g.textAlign = hh === TOWER_H.burj ? 'right' : 'center';
    g.fillText(label, hh === TOWER_H.burj ? x + w * 0.99 : bx, base - bh - 6);
  }
  g.textBaseline = 'alphabetic';
};

const drawCore: DrawFn = (g, x, y, w, h) => {
  const L = MINE.walls.core.labels;
  const cx = x + w * 0.4;
  const cy = y + h * 0.5;
  const s = Math.min(w * 0.42, h * 0.72);
  // 바닥판
  g.fillStyle = 'rgba(160,172,186,0.28)';
  g.fillRect(cx - s / 2, cy - s / 2, s, s);
  g.strokeStyle = '#c9d3e2';
  g.lineWidth = 5;
  g.strokeRect(cx - s / 2, cy - s / 2, s, s);
  // 기둥(모서리 + 변 가운데)
  g.fillStyle = '#f0892a';
  for (const [px, py] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0]
  ] as const) {
    g.beginPath();
    g.arc(cx + (px * s) / 2.1, cy + (py * s) / 2.1, s * 0.038, 0, Math.PI * 2);
    g.fill();
  }
  // 코어: 속이 빈 통(두꺼운 벽)
  const cs = s * 0.38;
  g.fillStyle = '#7d8793';
  g.fillRect(cx - cs / 2, cy - cs / 2, cs, cs);
  g.fillStyle = '#10161d';
  g.fillRect(cx - cs * 0.3, cy - cs * 0.3, cs * 0.6, cs * 0.6);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 3;
  g.strokeRect(cx - cs / 2, cy - cs / 2, cs, cs);
  // 이름표 선
  const px = Math.round(h * 0.062);
  const lab = (text: string, tx: number, ty: number, fx: number, fy: number, col: string): void => {
    g.strokeStyle = col;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(fx, fy);
    g.lineTo(tx - 8, ty);
    g.stroke();
    wrap(g, text, tx, ty + px * 0.3, w * 0.3, px, col);
  };
  lab(L[0]!, x + w * 0.66, y + h * 0.3, cx + cs / 2 - 6, cy - cs / 4, '#ffffff');
  lab(L[1]!, x + w * 0.66, y + h * 0.62, cx + s / 2.1 - 4, cy + s / 2.1 - 10, '#f0892a');
  lab(L[2]!, x + w * 0.66, y + h * 0.88, cx + s / 2 - 2, cy + s / 3.2, '#c9d3e2');
};

const drawConcrete: DrawFn = (g, x, y, w, h) => {
  const L = MINE.walls.concrete.labels;
  const px = Math.round(h * 0.06);
  const pipeX = x + w * 0.34;
  const top = y + h * 0.06;
  const bot = y + h * 0.78;
  // 관
  g.fillStyle = '#8c939a';
  g.fillRect(pipeX - 12, top, 24, bot - top);
  g.strokeStyle = '#c9d3e2';
  g.lineWidth = 4;
  g.strokeRect(pipeX - 12, top, 24, bot - top);
  // 펌프
  g.fillStyle = '#f0892a';
  g.fillRect(x + w * 0.04, bot - 6, w * 0.26, h * 0.12);
  g.beginPath();
  g.moveTo(x + w * 0.3, bot + h * 0.03);
  g.lineTo(pipeX, bot + h * 0.03);
  g.lineTo(pipeX, bot - 6);
  g.strokeStyle = '#c9d3e2';
  g.lineWidth = 12;
  g.stroke();
  // 압력 화살표: 위로 갈수록 짧고 아래로 갈수록 길다
  for (let i = 0; i < 5; i++) {
    const yy = top + (bot - top) * (0.12 + i * 0.19);
    const len = 20 + i * 24;
    arrowG(g, pipeX + 14, yy, pipeX + 14 + len, yy, '#58b4ff', 6, 16);
    arrowG(g, pipeX - 14, yy, pipeX - 14 - len, yy, '#58b4ff', 6, 16);
  }
  g.textBaseline = 'alphabetic';
  wrap(g, L[0]!, x + w * 0.04, bot + h * 0.2, w * 0.3, px, '#ffb36b');
  wrap(g, L[1]!, pipeX + 70, top + h * 0.1, w * 0.2, px, W);
  wrap(g, L[2]!, x + w * 0.62, y + h * 0.4, w * 0.37, px, '#8fd0ff');
};

const drawWind: DrawFn = (g, x, y, w, h) => {
  const L = MINE.walls.wind.labels;
  const px = Math.round(h * 0.062);
  const half = w / 2;
  const cy = y + h * 0.38;
  // 왼쪽: 네모 + 규칙적인 소용돌이
  const draw = (cx: number, shape: 0 | 1, regular: boolean): void => {
    g.fillStyle = '#9fb1c4';
    g.strokeStyle = '#f0892a';
    g.lineWidth = 4;
    g.beginPath();
    if (shape === 0) g.rect(cx - 30, cy - 30, 60, 60);
    else {
      for (let k = 0; k < 3; k++) {
        const a = (-k * Math.PI * 2) / 3 + Math.PI;
        const ex = Math.cos(a) * 54;
        const ey = Math.sin(a) * 54;
        const nx = -Math.sin(a) * 13;
        const ny = Math.cos(a) * 13;
        g.moveTo(cx + nx, cy + ny);
        g.lineTo(cx + ex + nx, cy + ey + ny);
        g.lineTo(cx + ex - nx, cy + ey - ny);
        g.lineTo(cx - nx, cy - ny);
        g.closePath();
      }
    }
    g.fill();
    g.stroke();
    arrowG(g, cx - 120, cy, cx - 50, cy, '#58b4ff', 6, 16);
    for (let i = 0; i < 4; i++) {
      const up = i % 2 ? 1 : -1;
      const vx = cx + 60 + i * (regular ? 58 : 44) + (regular ? 0 : (i * 7) % 13);
      const vy = cy + up * (regular ? 38 : 20 + ((i * 17) % 14));
      const r = (regular ? 18 : 10) + i * (regular ? 4 : 2);
      g.strokeStyle = up < 0 ? '#58b4ff' : '#ff9a4a';
      g.globalAlpha = regular ? 0.95 : 0.55;
      g.lineWidth = 5;
      g.beginPath();
      g.arc(vx, vy, r, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
  };
  draw(x + half * 0.5, 0, true);
  draw(x + half * 1.5 - 10, 1, false);
  g.fillStyle = 'rgba(200,215,230,0.4)';
  g.fillRect(x + half - 2, y + h * 0.05, 4, h * 0.6);
  wrap(g, L[0]!, x + half * 0.5, y + h * 0.7, half * 0.9, px, '#ff9a4a', 'center');
  wrap(g, L[1]!, x + half * 1.5, y + h * 0.7, half * 0.9, px, '#8fd0ff', 'center');
};

export function buildWalls(c: Ctx): void {
  const W4 = MINE.walls;
  // ① 키 재기: 받침 서쪽 끝 바깥, 동쪽을 봄
  standPanel(c, { ...W4.heights, color: BUILD_COLOR, draw: drawHeights, ratio: 0.8 }, -15.7, HEIGHTS_POS[1] + 0.6, Math.PI / 2, 3.0, 1.95);
  // ② 코어 평면: 뼈대 둘 서쪽, 동쪽을 봄
  standPanel(c, { ...W4.core, color: BUILD_COLOR, draw: drawCore, ratio: 0.8 }, CORE_POS[0] - 3.2, CORE_POS[1], Math.PI / 2, 2.8, 1.95);
  // ③ 콘크리트 압력: 관 동쪽, 서쪽을 봄
  standPanel(c, { ...W4.concrete, color: ACCENT, draw: drawConcrete, ratio: 0.82 }, CONCRETE_POS[0] + 3.1, CONCRETE_POS[1], -Math.PI / 2, 3.0, 1.95);
  // ④ 바람과 꼴: 받침 서쪽, 동쪽을 봄
  standPanel(c, { ...W4.wind, color: WIND_COL, draw: drawWind, ratio: 0.72 }, WIND_POS[0] - 3.3, WIND_POS[1], Math.PI / 2, 3.2, 1.9);
}

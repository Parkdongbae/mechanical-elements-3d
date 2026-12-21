// 지금 구역 벽 패널 다섯 장(도해는 코드로, 글자 기준선은 직접 지정): 짧은 파장은 덜 퍼져요 · V낸드 · 쌓는 까닭 · 평택캠퍼스 · 디램과 낸드.
// 패널은 주인이 마지막에 합친다(mergeKitPanels).

import type { HallKit } from '../../../../musk/kit/hallkit';
import { roundRect } from '../../../../musk/kit/text';
import { NOW_COLOR } from '../common';
import { TEXT } from '../data';
import { WALL_E, WALL_S, txt, arrow, wordPanel } from './util';

type G = CanvasRenderingContext2D;
const P = TEXT.now.panels;

// ── 짧은 파장은 덜 퍼져요: 좁은 틈을 지난 물결과 벽에 닿은 무늬 ──
function drawSpread(g: G, x: number, y: number, w: number, h: number): void {
  const E = TEXT.now.euv.panel;
  const half = w / 2;
  const sub = (ox: number, lam: number, spread: number, label: string, col: string, blurW: number): void => {
    const top = y + 6;
    const bot = y + h - 70;
    const cy = (top + bot) / 2;
    const bx = ox + half * 0.3;
    // 들어오는 물결(세로선)
    g.strokeStyle = col;
    g.lineWidth = 3;
    for (let k = ox + 8; k < bx - 10; k += lam) {
      g.beginPath();
      g.moveTo(k, top + 14);
      g.lineTo(k, bot - 14);
      g.stroke();
    }
    // 가림판과 좁은 틈
    g.fillStyle = '#9aa9bb';
    g.fillRect(bx - 6, top, 12, cy - top - 12);
    g.fillRect(bx - 6, cy + 12, 12, bot - cy - 12);
    // 틈 뒤로 퍼지는 물결(반원)
    g.save();
    g.beginPath();
    g.rect(bx + 6, top, half * 0.5, bot - top);
    g.clip();
    g.strokeStyle = col;
    g.lineWidth = 3;
    for (let r = lam; r < half * 0.55; r += lam) {
      g.beginPath();
      g.arc(bx, cy, r, -spread, spread);
      g.stroke();
    }
    g.restore();
    // 퍼지는 범위
    g.strokeStyle = 'rgba(255,255,255,0.45)';
    g.lineWidth = 2;
    g.setLineDash([8, 7]);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(bx, cy);
      g.lineTo(bx + Math.cos(spread) * half * 0.5, cy + s * Math.sin(spread) * half * 0.5);
      g.stroke();
    }
    g.setLineDash([]);
    // 벽에 닿은 무늬(밝기)
    const sx = bx + half * 0.58;
    g.fillStyle = '#16293f';
    g.fillRect(sx, top, 16, bot - top);
    const grad = g.createLinearGradient(0, top, 0, bot);
    const c0 = 'rgba(255,255,255,0)';
    g.save();
    for (let yy = top; yy < bot; yy += 2) {
      const d = (yy - cy) / blurW;
      const a = Math.exp(-d * d);
      g.fillStyle = `rgba(255,255,255,${a * 0.95})`;
      g.fillRect(sx, yy, 16, 2);
    }
    g.restore();
    void grad;
    void c0;
    txt(g, label, ox + half / 2, y + h - 36, 30, col, 'center', 800);
  };
  sub(x, 34, 1.0, E.long, '#ffb38a', 80);
  sub(x + half, 13, 0.38, E.short, '#8fd8ff', 20);
  txt(g, `${E.blur}`, x + half * 0.5 + 6, y + h - 6, 22, '#ffb38a', 'center', 600);
  txt(g, `${E.sharp}`, x + half * 1.5 + 6, y + h - 6, 22, '#8fd8ff', 'center', 600);
}

// ── V낸드: 층을 쌓은 뒤 위에서 아래로 구멍을 뚫는다 ──
function drawVnand(g: G, x: number, y: number, w: number, h: number): void {
  const V = P.vnand;
  const layers = 9;
  const lh = (h - 100) / layers;
  const sx = x + w * 0.12;
  const sw = w * 0.5;
  for (let i = 0; i < layers; i++) {
    const ly = y + 60 + i * lh;
    g.fillStyle = i % 2 === 0 ? '#5e7b9e' : '#a9bdd4';
    g.fillRect(sx, ly, sw, lh - 3);
  }
  // 구멍 세 개(위 → 아래), 구멍 속 칸(점)
  for (const k of [0.2, 0.5, 0.8]) {
    const hx = sx + sw * k;
    g.fillStyle = '#0b1626';
    g.fillRect(hx - 13, y + 52, 26, layers * lh + 8);
    for (let i = 0; i < layers; i++) {
      g.fillStyle = '#ffd36b';
      g.fillRect(hx - 8, y + 60 + i * lh + lh * 0.25, 16, lh * 0.4);
    }
    arrow(g, hx, y + 8, hx, y + 48, '#8fd8ff', 6);
  }
  txt(g, V.hole, sx + sw / 2, y + 22, 24, '#cfe6fb', 'center', 700);
  // 가리킴 글
  const lx = sx + sw + 24;
  g.strokeStyle = 'rgba(255,255,255,0.6)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(sx + sw - 6, y + 60 + lh * 2.5);
  g.lineTo(lx, y + 60 + lh * 2.5);
  g.stroke();
  txt(g, V.layers, lx + 6, y + 60 + lh * 2.5 + 8, 28, '#cfe6fb', 'left', 700);
  g.beginPath();
  g.moveTo(sx + sw * 0.5 + 8, y + 60 + lh * 5.7);
  g.lineTo(lx, y + 60 + lh * 6.8);
  g.stroke();
  txt(g, V.cell, lx + 6, y + 60 + lh * 6.8 + 8, 28, '#ffd36b', 'left', 700);
  txt(g, V.simple, x + w / 2, y + h - 2, 22, '#9fb6cc', 'center', 600);
}

// ── 쌓는 까닭: 옆으로 놓으면 넓은 자리·긴 길, 쌓으면 좁은 자리·짧은 길 ──
function drawWhy(g: G, x: number, y: number, w: number, h: number): void {
  const H = TEXT.now.hbm.panel;
  const half = w / 2;
  const chip = Math.min(112, half / 4.3);
  const base = y + h * 0.62;
  const draw = (ox: number, stacked: boolean): void => {
    const procW = chip * 1.3;
    // 계산 칩
    g.fillStyle = '#4c5a70';
    roundRect(g, ox + 6, base - procW, procW, procW, 6);
    g.fill();
    // 판
    g.fillStyle = '#23705f';
    g.fillRect(ox, base, half - 14, 12);
    if (!stacked) {
      for (let i = 0; i < 4; i++) {
        g.fillStyle = i % 2 ? '#a9bdd4' : '#7f97b6';
        g.fillRect(ox + procW + 24 + i * (chip + 6), base - chip * 0.55, chip, chip * 0.55);
      }
      arrow(g, ox + procW + 24 + 3.5 * (chip + 6), base - chip * 0.72, ox + procW + 10, base - chip * 0.72, '#ff9a4a', 6);
      g.setLineDash([8, 6]);
      g.strokeStyle = '#8fd8ff';
      g.lineWidth = 3;
      g.strokeRect(ox + procW + 20, base - chip * 0.9, 4 * (chip + 6) + 2, chip * 0.9 + 6);
      g.setLineDash([]);
    } else {
      for (let i = 0; i < 4; i++) {
        g.fillStyle = i % 2 ? '#a9bdd4' : '#7f97b6';
        g.fillRect(ox + procW + 24, base - (i + 1) * chip * 0.4, chip, chip * 0.4 - 3);
      }
      arrow(g, ox + procW + 24 + chip / 2, base - 4 * chip * 0.4 - 14, ox + procW + 24 + chip / 2, base - 8, '#ff9a4a', 6);
      g.setLineDash([8, 6]);
      g.strokeStyle = '#8fd8ff';
      g.lineWidth = 3;
      g.strokeRect(ox + procW + 20, base - 4 * chip * 0.4 - 6, chip + 8, 4 * chip * 0.4 + 10);
      g.setLineDash([]);
    }
  };
  draw(x, false);
  draw(x + half, true);
  txt(g, H.flat, x + half / 2, y + 26, 30, '#ffb38a', 'center', 900);
  txt(g, H.stacked, x + half * 1.5, y + 26, 30, '#8fd8ff', 'center', 900);
  txt(g, H.wide, x + half / 2 + 20, base + 48, 24, '#cfe6fb', 'center', 700);
  txt(g, H.narrow, x + half * 1.5 + 20, base + 48, 24, '#cfe6fb', 'center', 700);
  txt(g, H.longPath, x + half / 2 + 20, y + 62, 24, '#ffb38a', 'center', 700);
  txt(g, H.shortPath, x + half * 1.5 + 20, y + 62, 24, '#8fd8ff', 'center', 700);
  txt(g, H.simple, x + w / 2, y + h - 2, 22, '#9fb6cc', 'center', 600);
}

// ── 평택캠퍼스 ──
function drawPt(g: G, x: number, y: number, w: number, h: number): void {
  const Pt = P.pyeongtaek;
  const rows: [string, string][] = [
    [Pt.site, '#8fd8ff'],
    [Pt.lines, '#8fd8ff'],
    [Pt.len, '#8fd8ff']
  ];
  const rh = 66;
  rows.forEach(([t, col], i) => {
    g.fillStyle = 'rgba(143,216,255,0.14)';
    roundRect(g, x, y + i * (rh + 10), w, rh, 14);
    g.fill();
    g.fillStyle = col;
    g.fillRect(x, y + i * (rh + 10), 8, rh);
    txt(g, t, x + 28, y + i * (rh + 10) + rh * 0.66, 32, '#ffffff', 'left', 800);
  });
  const y2 = y + 3 * (rh + 10) + 8;
  // 4라인: 절반 채움
  g.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(g, x, y2, w, rh, 14);
  g.fill();
  g.fillStyle = '#7dffb0';
  roundRect(g, x, y2, w * 0.5, rh, 14);
  g.fill();
  txt(g, Pt.p4, x + 20, y2 + rh * 0.66, 28, '#0b1626', 'left', 900);
  // 5라인: 공사 중(줄무늬)
  const y3 = y2 + rh + 10;
  g.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(g, x, y3, w, rh, 14);
  g.fill();
  g.save();
  roundRect(g, x, y3, w, rh, 14);
  g.clip();
  g.fillStyle = '#ffd36b';
  for (let k = -rh; k < w; k += 40) {
    g.beginPath();
    g.moveTo(x + k, y3 + rh);
    g.lineTo(x + k + 20, y3 + rh);
    g.lineTo(x + k + 20 + rh, y3);
    g.lineTo(x + k + rh, y3);
    g.closePath();
    g.fill();
  }
  g.restore();
  g.fillStyle = 'rgba(11,22,38,0.85)';
  roundRect(g, x + 14, y3 + 12, w * 0.5, rh - 24, 10);
  g.fill();
  txt(g, Pt.p5, x + 26, y3 + rh * 0.66, 28, '#ffffff', 'left', 900);
  txt(g, Pt.paper, x + w / 2, y + h - 2, 22, '#9fb6cc', 'center', 600);
}

// ── 디램과 낸드 ──
function drawDN(g: G, x: number, y: number, w: number, h: number): void {
  const D = P.dramNand;
  const half = w / 2;
  const panel = (ox: number, title: string, rows: [string, boolean, string][], col: string): void => {
    txt(g, title, ox + half / 2, y + 28, 34, col, 'center', 900);
    rows.forEach(([label, filled, mark], i) => {
      const ry = y + 52 + i * 112;
      // 전원 켜짐/꺼짐 표시와 비트 칸
      for (let k = 0; k < 6; k++) {
        const bx = ox + 22 + k * 52;
        g.fillStyle = filled ? col : 'rgba(255,255,255,0.12)';
        roundRect(g, bx, ry, 42, 42, 8);
        g.fill();
        if (!filled) {
          g.strokeStyle = 'rgba(255,255,255,0.35)';
          g.lineWidth = 2;
          g.setLineDash([5, 5]);
          roundRect(g, bx, ry, 42, 42, 8);
          g.stroke();
          g.setLineDash([]);
        }
      }
      txt(g, label, ox + 22, ry + 76, 24, '#ffffff', 'left', 700);
      if (mark) txt(g, mark, ox + 22, ry + 102, 22, '#ffd36b', 'left', 700);
    });
  };
  panel(x, D.dram, [
    [D.dramOn, true, ''],
    [D.dramOff, false, D.refill]
  ], '#7fd1ff');
  panel(x + half, D.nand, [
    [D.dramOn, true, ''],
    [D.nandOff, true, '']
  ], '#8ff0d8');
  g.strokeStyle = 'rgba(255,255,255,0.25)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x + half, y + 8);
  g.lineTo(x + half, y + h - 30);
  g.stroke();
  txt(g, D.simple, x + w / 2, y + h - 2, 22, '#9fb6cc', 'center', 600);
}

export function buildPanels(kit: HallKit): number {
  const k = kit.panel.bind(kit);
  const E = TEXT.now.euv.panel;
  const Hb = TEXT.now.hbm.panel;
  const V = P.vnand;
  const Pt = P.pyeongtaek;
  const D = P.dramNand;
  const east = -Math.PI / 2;
  k(wordPanel({ title: E.title, body: E.body, kicker: E.kicker, color: NOW_COLOR, pos: [WALL_E, -8.0], rotY: east, width: 3.6, ratio: 0.9, y: 3.7, draw: drawSpread, drawAt: 'bottom' }, 380));
  k(wordPanel({ title: V.title, body: V.body, kicker: V.kicker, color: NOW_COLOR, pos: [WALL_E, -3.2], rotY: east, width: 3.6, ratio: 0.9, y: 3.7, draw: drawVnand, drawAt: 'bottom' }, 420));
  k(wordPanel({ title: Hb.title, body: Hb.body, kicker: Hb.kicker, color: NOW_COLOR, pos: [WALL_E, 1.6], rotY: east, width: 3.6, ratio: 0.9, y: 3.7, draw: drawWhy, drawAt: 'bottom' }, 360));
  k(wordPanel({ title: Pt.title, body: Pt.body, kicker: Pt.kicker, color: NOW_COLOR, pos: [WALL_E, 12.2], rotY: east, width: 3.8, ratio: 1.0, y: 3.8, draw: drawPt, drawAt: 'bottom' }, 460));
  k(wordPanel({ title: D.title, body: D.body, kicker: D.kicker, color: NOW_COLOR, pos: [24.6, WALL_S], rotY: Math.PI, width: 3.6, ratio: 0.8, y: 4.5, draw: drawDN, drawAt: 'bottom' }, 400));
  return 5;
}

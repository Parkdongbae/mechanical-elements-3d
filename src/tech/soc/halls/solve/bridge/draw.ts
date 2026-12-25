// ★ 종이 다리 시험실 뒤 게시판 그림 — 단계마다 다른 그림을 캔버스(1280×560)에 그린다. 다리 도면은 scene.ts 의 꼴 선(deckLines·frameLines)을 그대로 투영한다.

import { BRIDGE, STEPS6 } from '../data';
import { SV_COLOR, C_COLOR, OK_GREEN } from '../common';
import { css, FONT, roundRect } from '../../../../../musk/kit/text';
import { fitText } from '../a/svkit';
import { deckLines, foldHeight, frameLines, CM } from './scene';
import type { Cfg } from './sim';

type G = CanvasRenderingContext2D;
type P3 = [number, number, number];
export type Grid = 'iso' | 'obl';
const B = BRIDGE.board;
const W = 1280;
const H = 560;
const INK = '#2a2433';

export function base(g: G, step: number): void {
  g.fillStyle = '#fbf8f0';
  g.fillRect(0, 0, W, H);
  g.fillStyle = css(step === 0 || step === 1 ? 0xe39a33 : step === 2 ? 0x3f95d6 : C_COLOR);
  g.fillRect(0, 0, W, 64);
  g.fillStyle = '#fff';
  g.font = `900 38px ${FONT}`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(`${step + 1}  ${STEPS6[step]}`, 28, 34);
}

const card = (g: G, x: number, y: number, w: number, h: number, fill: string, line = 'rgba(60,40,90,.35)'): void => {
  g.fillStyle = fill;
  roundRect(g, x, y, w, h, 14);
  g.fill();
  g.strokeStyle = line;
  g.lineWidth = 3;
  g.stroke();
};
const text = (g: G, s: string, x: number, y: number, px: number, color = INK, align: CanvasTextAlign = 'left'): void => {
  g.font = `800 ${px}px ${FONT}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(s, x, y);
};

export function drawSix(g: G, filled: boolean[]): void {
  base(g, 0);
  BRIDGE.s1.q6.forEach((q, i) => {
    const x = 28 + (i % 3) * 412;
    const y = 88 + Math.floor(i / 3) * 232;
    card(g, x, y, 396, 214, filled[i] ? '#ece2f7' : '#fff');
    text(g, q.q, x + 20, y + 36, 34, css(SV_COLOR));
    if (filled[i]) {
      g.fillStyle = INK;
      fitText(g, q.a, x + 198, y + 130, 356, 130, 36, 3);
    }
  });
}

export function drawBaskets(g: G, put: (null | 't' | 's')[]): void {
  base(g, 1);
  (['s', 't'] as const).forEach((k, j) => {
    const x = 28 + j * 620;
    card(g, x, 88, 604, 448, '#fff');
    text(g, k === 's' ? BRIDGE.s2.sit : BRIDGE.s2.tech, x + 24, 124, 36, css(SV_COLOR));
    BRIDGE.s2.cards
      .map((c, i) => ({ c, i }))
      .filter(({ i }) => put[i] === k)
      .forEach(({ c }, n) => {
        card(g, x + 20, 158 + n * 124, 564, 112, '#fff3d6');
        g.fillStyle = INK;
        fitText(g, c.t, x + 302, 214 + n * 124, 536, 100, 30, 3);
      });
  });
}

// ── 투영 ──
const isoP = ([x, y, z]: P3): [number, number] => [(x - z) * 0.866, (x + z) * 0.5 - y];
const oblP = ([x, y, z]: P3): [number, number] => [x - z * 0.354, -y + z * 0.354];

interface Shot {
  p(v: P3): [number, number];
  k: number;
}
/** 다리를 (cx, cy) 가운데, 폭 w·높이 h 안에 맞춘 투영 */
function fit(cfg: Cfg, grid: Grid, cx: number, cy: number, w: number, h: number): Shot {
  const f = grid === 'iso' ? isoP : oblP;
  let x0 = 1e9;
  let x1 = -1e9;
  let y0 = 1e9;
  let y1 = -1e9;
  for (const [a, b] of [...deckLines(cfg), ...frameLines(cfg)])
    for (const v of [a, b]) {
      const [x, y] = f(v);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  const k = Math.min(w / (x1 - x0), h / Math.max(0.05, y1 - y0));
  return {
    k,
    p: (v) => {
      const [x, y] = f(v);
      return [cx + (x - (x0 + x1) / 2) * k, cy + (y - (y0 + y1) / 2) * k];
    }
  };
}

function lines(g: G, s: Shot, list: [P3, P3][], color: string, w: number, shaky = 0): void {
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  list.forEach(([a, b], i) => {
    const [ax, ay] = s.p(a);
    const [bx, by] = s.p(b);
    const q = (n: number): number => (shaky ? Math.sin(i * 7.3 + n * 2.7) * shaky : 0);
    g.moveTo(ax + q(1), ay + q(2));
    g.quadraticCurveTo((ax + bx) / 2 + q(3) * 1.6, (ay + by) / 2 + q(4) * 1.6, bx + q(5), by + q(6));
  });
  g.stroke();
}

export function mini(g: G, cfg: Cfg, cx: number, cy: number, w: number, h: number): void {
  const s = fit(cfg, 'obl', cx, cy, w, h);
  lines(g, s, deckLines(cfg), '#7a6a56', 2);
  lines(g, s, frameLines(cfg), css(C_COLOR), 3);
}

export function drawIdeas(g: G, up: boolean[], sums: (number | null)[], pick: number): void {
  base(g, 2);
  text(g, B.ideas, W - 28, 34, 28, '#fff', 'right');
  BRIDGE.forms.forEach((f, i) => {
    const x = 28 + (i % 3) * 412;
    const y = 88 + Math.floor(i / 3) * 232;
    card(g, x, y, 396, 214, !up[i] ? '#eeebe4' : pick === i ? '#d6f3dd' : '#fff', pick === i ? css(OK_GREEN) : undefined);
    if (!up[i]) return;
    text(g, f.name, x + 198, y + 32, 30, INK, 'center');
    mini(g, { form: f.id as Cfg['form'], fold: false, tri: false }, x + 198, y + 112, 300, 96);
    if (sums[i] !== null) text(g, `${B.sum} ${sums[i]}`, x + 198, y + 188, 32, css(SV_COLOR), 'center');
  });
}

/** 다리 높이(cm) — 종이 두께뿐이면 0 */
export function heightCm(c: Cfg): number {
  if (c.form === 'box' || c.form === 'truss' || c.tri) return 5;
  if (c.form === 'arch') return 7;
  return Math.round(foldHeight(c) / CM);
}

export function drawPlan(g: G, cfg: Cfg | null, o: { sketch: boolean; plan: boolean; grid: Grid; size: [boolean, boolean, boolean] }): void {
  base(g, 3);
  if (!cfg) return;
  // 스케치(왼쪽)
  card(g, 24, 84, 420, 456, '#fff');
  text(g, B.sketch, 44, 116, 30, css(SV_COLOR));
  if (o.sketch) {
    const s = fit(cfg, 'obl', 234, 310, 350, 250);
    lines(g, s, deckLines(cfg), '#6b6470', 3, 3);
    lines(g, s, frameLines(cfg), '#6b6470', 3.5, 3);
  }
  // 구상도(오른쪽)
  card(g, 460, 84, 796, 456, '#fff');
  g.save();
  roundRect(g, 460, 84, 796, 456, 14);
  g.clip();
  g.strokeStyle = 'rgba(63,149,214,.22)';
  g.lineWidth = 1.5;
  g.beginPath();
  const step = 40;
  if (o.grid === 'iso') {
    for (let x = 460; x <= 1256; x += step * 0.866) {
      g.moveTo(x, 84);
      g.lineTo(x, 540);
    }
    for (let y = -500; y < 1100; y += step) {
      g.moveTo(460, y);
      g.lineTo(1256, y + 796 * 0.577);
      g.moveTo(460, y);
      g.lineTo(1256, y - 796 * 0.577);
    }
  } else {
    for (let x = 460; x <= 1256; x += step) {
      g.moveTo(x, 84);
      g.lineTo(x, 540);
    }
    for (let y = 100; y <= 540; y += step) {
      g.moveTo(460, y);
      g.lineTo(1256, y);
    }
    for (let x = 460; x <= 1720; x += step * 2) {
      g.moveTo(x, 84);
      g.lineTo(x - 456, 540);
    }
  }
  g.stroke();
  g.restore();
  text(g, `${B.plan} · ${o.grid === 'iso' ? BRIDGE.s4.gridIso : BRIDGE.s4.gridObl}`, 482, 116, 30, css(SV_COLOR));
  if (!o.plan) return;
  // 사투상은 왼쪽 「높이」 글이 스케치 칸으로 넘지 않게 조금 작게, 오른쪽으로
  const s = o.grid === 'iso' ? fit(cfg, 'iso', 858, 322, 590, 300) : fit(cfg, 'obl', 874, 322, 530, 300);
  lines(g, s, deckLines(cfg), INK, 3);
  lines(g, s, frameLines(cfg), css(C_COLOR), 4);
  const dim = (a: P3, b: P3, off: [number, number], label: string): void => {
    const [ax, ay] = s.p(a);
    const [bx, by] = s.p(b);
    g.strokeStyle = '#c23a2e';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(ax, ay);
    g.lineTo(ax + off[0] * 1.15, ay + off[1] * 1.15);
    g.moveTo(bx, by);
    g.lineTo(bx + off[0] * 1.15, by + off[1] * 1.15);
    g.moveTo(ax + off[0], ay + off[1]);
    g.lineTo(bx + off[0], by + off[1]);
    g.stroke();
    const mx = (ax + bx) / 2 + off[0] * 1.2;
    const my = (ay + by) / 2 + off[1] * 1.2;
    g.font = `900 27px ${FONT}`;
    const w = g.measureText(label).width + 14;
    g.fillStyle = '#fff';
    g.fillRect(mx - w / 2, my - 18, w, 36);
    text(g, label, mx, my + 1, 27, '#b02a20', 'center');
  };
  const X = 0.76;
  const Z = 0.2;
  const hc = heightCm(cfg);
  const arch = cfg.form === 'arch' && !cfg.tri;
  if (o.size[0]) dim([-X, 0, Z], [X, 0, Z], o.grid === 'iso' ? [-26, 44] : [0, arch ? 118 : 46], `${BRIDGE.s4.sizeL} 38 cm`);
  if (o.size[1]) dim([X, 0, Z], [X, 0, -Z], o.grid === 'iso' ? [40, 24] : [58, 14], `${BRIDGE.s4.sizeW} 10 cm`);
  if (o.size[2]) {
    if (!hc) text(g, `${BRIDGE.s4.sizeH}: ${B.paperThin}`, 858, 512, 27, '#b02a20', 'center');
    else if (arch) dim([-0.6, -0.28, Z], [-0.6, 0, Z], [-62, 0], `${BRIDGE.s4.sizeH} ${hc} cm`);
    else dim([-X, 0, Z], [-X, hc * CM, Z], [-56, -10], `${BRIDGE.s4.sizeH} ${hc} cm`);
  }
}

export function drawMake(g: G, cfg: Cfg | null, grid: Grid, steps: { t: string; on: boolean }[]): void {
  base(g, 4);
  card(g, 24, 84, 760, 456, '#fff');
  if (cfg) {
    const s = fit(cfg, grid, 404, 316, 620, 340);
    lines(g, s, deckLines(cfg), INK, 3);
    lines(g, s, frameLines(cfg), css(C_COLOR), 4);
  }
  steps.forEach((k, i) => {
    const y = 84 + i * (456 / steps.length);
    card(g, 804, y, 452, 456 / steps.length - 12, k.on ? '#d6f3dd' : '#fff');
    text(g, `${i + 1}  ${k.t}`, 830, y + (456 / steps.length - 12) / 2, 34);
  });
}

export interface Trial {
  key: string;
  name: string;
  /** 추 0, 1, 2 … 개일 때 처짐 */
  pts: number[];
}

const TCOL = ['#e0702a', '#2f7fe0', '#2f9a58', '#8a58c0', '#c23a6e'];

/** 시험 그래프: 가로 추(g), 세로 처짐(cm, 아래로) */
export function drawChart(g: G, trials: Trial[]): void {
  base(g, 5);
  const X0 = 110;
  const X1 = 860;
  const Y0 = 126;
  const Y1 = 486;
  const px = (n: number): number => X0 + (n / 10) * (X1 - X0);
  const py = (s: number): number => Y0 + (Math.min(s, 4.5) / 4.5) * (Y1 - Y0);
  g.fillStyle = '#fff';
  g.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
  g.fillStyle = 'rgba(224,68,58,.12)';
  g.fillRect(X0, py(2), X1 - X0, Y1 - py(2));
  g.strokeStyle = 'rgba(60,50,80,.18)';
  g.lineWidth = 2;
  g.beginPath();
  for (let n = 0; n <= 10; n++) {
    g.moveTo(px(n), Y0);
    g.lineTo(px(n), Y1);
  }
  for (let s = 0; s <= 4; s++) {
    g.moveTo(X0, py(s));
    g.lineTo(X1, py(s));
  }
  g.stroke();
  for (let n = 0; n <= 10; n += 2) text(g, String(n * 100), px(n), Y1 + 24, 24, INK, 'center');
  for (let s = 0; s <= 4; s++) text(g, String(s), X0 - 16, py(s), 26, INK, 'right');
  text(g, B.load, X1, Y1 + 54, 26, INK, 'right');
  text(g, B.sag, 24, 86, 26);
  g.strokeStyle = '#d3271c';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(X0, py(2));
  g.lineTo(X1, py(2));
  g.stroke();
  text(g, B.limit, X1 - 12, py(2) + 24, 26, '#b02a20', 'right');
  g.setLineDash([12, 9]);
  g.strokeStyle = '#2f9a58';
  g.beginPath();
  g.moveTo(px(5), Y0);
  g.lineTo(px(5), Y1);
  g.stroke();
  g.setLineDash([]);
  text(g, B.goal, px(5) + 10, Y1 - 20, 26, '#1f7a40');
  const shown = trials.slice(-5);
  const first = trials.length - shown.length;
  shown.forEach((t, i) => {
    const col = TCOL[(first + i) % TCOL.length]!;
    g.strokeStyle = col;
    g.lineWidth = i === shown.length - 1 ? 7 : 4;
    g.beginPath();
    t.pts.forEach((s, n) => (n ? g.lineTo(px(n), py(s)) : g.moveTo(px(n), py(s))));
    g.stroke();
    g.fillStyle = col;
    t.pts.forEach((s, n) => {
      g.beginPath();
      g.arc(px(n), py(s), 7, 0, Math.PI * 2);
      g.fill();
    });
    const y = 90 + i * 90;
    card(g, 890, y, 366, 80, '#fff', col);
    text(g, `${B.trial} ${first + i + 1}`, 908, y + 22, 24, col);
    g.fillStyle = INK;
    fitText(g, t.name, 1073, y + 54, 340, 36, 26, 1);
  });
}

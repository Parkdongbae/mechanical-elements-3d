// 벽 패널 「세포에서 약까지」(동쪽 벽, 글은 BIO.wall 그대로)와 바닥 구획 한 장(흐름 길의 단계 번호와 이어지는 점선).

import { LIFE_COLOR, canvasTex, floorDecal, type Ctx } from '../common';
import { BIO } from '../data';
import { WALL_DECOR_FRONT } from '../../../../musk/kit/room';
import { FONT } from '../../../../musk/kit/text';
import { P_FILL, P_HARV, P_PUR, P_R, P_S2 } from './flow';
import { arrow, rrect } from './util';

export function buildWalls(c: Ctx): void {
  const W = BIO.wall;
  const draw = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void => {
    g.save();
    g.textBaseline = 'alphabetic';
    g.textAlign = 'center';
    const n = W.cells.length;
    const gap = w * 0.06;
    const cw = (w - gap * (n - 1)) / n;
    const ch = h * 0.62;
    const cy = y + h * 0.1;
    const cols = ['#5fcf7a', '#d9b26a', '#4aa8ff', '#f4f1ea'];
    for (let i = 0; i < n; i++) {
      const cx = x + i * (cw + gap);
      g.fillStyle = 'rgba(20,28,38,0.92)';
      rrect(g, cx, cy, cw, ch, 18);
      g.fill();
      g.strokeStyle = cols[i]!;
      g.lineWidth = 6;
      rrect(g, cx, cy, cw, ch, 18);
      g.stroke();
      // 그림: 세포(초록 원) · 거르개(선) · 붙잡는 기둥 · 병
      const mx = cx + cw / 2;
      const my = cy + ch * 0.42;
      const r = Math.min(cw, ch) * 0.22;
      g.fillStyle = cols[i]!;
      g.strokeStyle = cols[i]!;
      if (i === 0) {
        for (const [dx, dy] of [[-0.5, -0.2], [0.45, -0.35], [0, 0.4], [-0.35, 0.55], [0.6, 0.35]] as const) {
          g.beginPath();
          g.arc(mx + dx * r * 1.4, my + dy * r * 1.2, r * 0.42, 0, Math.PI * 2);
          g.fill();
        }
      } else if (i === 1) {
        g.lineWidth = 5;
        for (let k = -2; k <= 2; k++) {
          g.beginPath();
          g.moveTo(mx - r * 1.2, my + k * r * 0.35);
          g.lineTo(mx + r * 1.2, my + k * r * 0.35);
          g.stroke();
        }
      } else if (i === 2) {
        g.fillRect(mx - r * 0.55, my - r * 1.1, r * 1.1, r * 2.2);
        g.fillStyle = 'rgba(20,28,38,0.92)';
        for (let k = 0; k < 4; k++) g.fillRect(mx - r * 0.45, my - r * 0.9 + k * r * 0.5, r * 0.9, r * 0.18);
      } else {
        g.fillRect(mx - r * 0.45, my - r * 0.4, r * 0.9, r * 1.4);
        g.fillStyle = '#3f8fe8';
        g.fillRect(mx - r * 0.5, my - r * 0.7, r * 1.0, r * 0.32);
      }
      g.fillStyle = '#ffffff';
      g.font = `800 ${Math.round(h * 0.11)}px ${FONT}`;
      g.fillText(W.cells[i]!, mx, cy + ch - h * 0.06);
      if (i < n - 1) arrow(g, cx + cw + gap * 0.12, cy + ch / 2, cx + cw + gap * 0.88, cy + ch / 2, '#d9b26a', Math.max(5, h * 0.025));
    }
    g.restore();
  };
  c.kit.panel({
    title: W.title,
    kicker: BIO.common.kicker,
    body: W.line,
    color: LIFE_COLOR,
    pos: [22 - WALL_DECOR_FRONT - 0.035, 3.4],
    rotY: -Math.PI / 2,
    width: 4.0,
    ratio: 0.82,
    drawAt: 'bottom',
    draw,
    y: 2.7
  });
}

/** 바닥 구획: 흐름 길(점선)과 단계 번호 원 여덟 개 */
export function buildFloor(c: Ctx): void {
  const X0 = 7.5;
  const X1 = 21.5;
  const Z0 = -12.6;
  const Z1 = 0.9;
  const ppm = 64;
  const W = X1 - X0;
  const D = Z1 - Z0;
  const bright = c.bright;
  const pts: [number, number][] = [
    [P_R[0] - 1.0, P_R[1] + 2.0],
    [P_HARV[0] - 0.6, P_HARV[1] + 1.3],
    ...P_PUR.map(([x, z]): [number, number] => [x - 1.35, z]),
    [P_FILL[0] - 0.2, P_FILL[1] + 0.95]
  ];
  const S = BIO.flowUi.stages;
  const tex = canvasTex(Math.round(W * ppm), Math.round(D * ppm), (g) => {
    const px = (x: number): number => (x - X0) * ppm;
    const pz = (z: number): number => (z - Z0) * ppm;
    g.strokeStyle = bright ? 'rgba(160,120,50,0.85)' : 'rgba(217,178,106,0.8)';
    g.lineWidth = 8;
    g.setLineDash([26, 18]);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(px(P_S2[0] + 0.8), pz(P_S2[1] + 1.6));
    for (const [x, z] of pts) g.lineTo(px(x), pz(z));
    g.stroke();
    g.setLineDash([]);
    pts.forEach(([x, z], i) => {
      g.fillStyle = bright ? '#2a3442' : '#16202b';
      g.beginPath();
      g.arc(px(x), pz(z), 26, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = i === 0 ? '#5fcf7a' : i === pts.length - 1 ? '#f4f1ea' : i === 1 ? '#d9b26a' : '#4aa8ff';
      g.lineWidth = 6;
      g.stroke();
      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `800 26px ${FONT}`;
      g.fillText(`${i + 1}`, px(x), pz(z) + 2);
      // 이름은 배양·세포 걸러 내기·완성만(정제 1~5 는 기계 위 이름표가 있다)
      if (i >= 2 && i <= 6) return;
      g.fillStyle = bright ? '#2a3442' : '#e9eef3';
      g.font = `800 24px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(S[i]!, px(x), pz(z) + 52);
    });
  });
  floorDecal(c, (X0 + X1) / 2, (Z0 + Z1) / 2, W, D, tex);
}

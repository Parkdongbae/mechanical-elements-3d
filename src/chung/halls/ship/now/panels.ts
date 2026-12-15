// 동쪽 벽 전시 패널 2장: 조선소 도크 수 비교(S07·S12), 바다를 건넌 자율운항(S22). 도해는 코드로(글자 기준선은 직접 지정).

import type { HallKit } from '../../../../musk/kit/hallkit';
import { FONT, roundRect } from '../../../../musk/kit/text';
import { COOL } from './common';
import { NOW } from './data';

const WALL_X = 32.94;

function drawDocks(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const P = NOW.panels.yard;
  const rows: [string, number, string][] = [
    [P.then, 2, '#ffb070'],
    [P.now, 10, '#7fd3ff']
  ];
  g.textBaseline = 'alphabetic';
  rows.forEach(([label, n, color], r) => {
    const ry = y + r * (h / 2);
    g.fillStyle = '#c9d3e2';
    g.font = `700 34px ${FONT}`;
    g.textAlign = 'left';
    g.fillText(label, x, ry + 40);
    const cell = Math.min(70, (w - 20) / 10);
    for (let i = 0; i < n; i++) {
      g.fillStyle = color;
      roundRect(g, x + i * (cell + 8), ry + 56, cell, 58, 8);
      g.fill();
    }
    g.fillStyle = '#ffffff';
    g.font = `900 40px ${FONT}`;
    g.textAlign = 'right';
    g.fillText(P.count(n), x + w, ry + 40);
  });
  g.textAlign = 'left';
}

function drawVoyage(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const P = NOW.panels.auto;
  g.textBaseline = 'alphabetic';
  const bh = 64;
  const by = y + h * 0.28;
  g.fillStyle = '#34465c';
  roundRect(g, x, by, w, bh, 14);
  g.fill();
  g.fillStyle = '#35f0ff';
  roundRect(g, x, by, w / 2, bh, 14);
  g.fill();
  g.font = `800 34px ${FONT}`;
  g.fillStyle = '#c9d3e2';
  g.textAlign = 'left';
  g.fillText(P.all, x, by - 16);
  g.textAlign = 'right';
  g.fillText(P.days, x + w, by - 16);
  g.textAlign = 'left';
  g.fillStyle = '#35f0ff';
  g.fillText(`${P.auto} ${P.half}`, x, by + bh + 46);
  g.fillStyle = '#9fb0c4';
  g.textAlign = 'right';
  g.fillText(`${P.human}`, x + w, by + bh + 46);
  g.textAlign = 'left';
}

export function buildNowPanels(kit: HallKit): number {
  const P = NOW.panels;
  kit.panel({ title: P.yard.title, body: P.yard.body, kicker: P.yard.kicker, color: COOL, pos: [WALL_X, -10.4], rotY: -Math.PI / 2, width: 3.4, ratio: 0.72, y: 2.5, draw: drawDocks, drawAt: 'bottom' });
  kit.panel({ title: P.auto.title, body: P.auto.body, kicker: P.auto.kicker, color: COOL, pos: [WALL_X, 11.6], rotY: -Math.PI / 2, width: 3.4, ratio: 0.72, y: 2.5, draw: drawVoyage, drawAt: 'bottom' });
  return 2;
}

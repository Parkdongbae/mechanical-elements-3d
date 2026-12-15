// 동쪽 벽 전시 패널 3장: 평평한 바닥 배터리(E-GMP 원리), 전기를 저장할까·만들까(전기차 ↔ 수소전기차), 흐르는 공장·모이는 공장.
// 도해는 코드로(글자 기준선은 직접 지정). 값 표에 없는 숫자는 쓰지 않는다.

import type { HallKit } from '../../../../musk/kit/hallkit';
import { FONT, roundRect } from '../../../../musk/kit/text';
import { COOL, WALL_X } from './common';
import { NOW } from './data';

function arrow(g: CanvasRenderingContext2D, x0: number, y: number, x1: number, color: string): void {
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(x0, y);
  g.lineTo(x1 - 10, y);
  g.stroke();
  g.beginPath();
  g.moveTo(x1, y);
  g.lineTo(x1 - 18, y - 11);
  g.lineTo(x1 - 18, y + 11);
  g.closePath();
  g.fill();
}

function drawEnergy(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const P = NOW.panels.energy;
  g.textBaseline = 'alphabetic';
  const rowH = h / 2;
  const gap = 46;
  const bw = (w - gap * 3) / 4;
  const colors = ['#2c7be5', '#2aa6a0'];
  P.rows.forEach((row, r) => {
    const ry = y + r * rowH;
    g.fillStyle = '#c9d3e2';
    g.font = `800 28px ${FONT}`;
    g.textAlign = 'left';
    g.fillText(row.name, x, ry + 26);
    row.steps.forEach((st, i) => {
      const bx = x + i * (bw + gap);
      const by = ry + 40;
      const bh = rowH - 62;
      const key = i === 1;
      g.fillStyle = key ? colors[r]! : '#34465c';
      roundRect(g, bx, by, bw, bh, 12);
      g.fill();
      const [name, hint] = st.split('(');
      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      g.font = `800 24px ${FONT}`;
      g.fillText(name!, bx + bw / 2, by + bh / 2 + (hint ? -2 : 8));
      if (hint) {
        g.font = `600 21px ${FONT}`;
        g.fillStyle = '#eaf4ff';
        g.fillText(`(${hint}`, bx + bw / 2, by + bh / 2 + 26);
      }
      if (i < 3) arrow(g, bx + bw + 6, by + bh / 2, bx + bw + gap - 6, '#9fb0c4');
    });
  });
  // 수소전기차 줄 끝: 물
  g.textAlign = 'left';
  g.fillStyle = '#7fd3ff';
  g.font = `800 24px ${FONT}`;
  g.fillText(`↳ ${P.out}`, x + (bw + gap), y + rowH + rowH - 4);
  g.textAlign = 'left';
}

function drawFactory(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const P = NOW.panels.factory;
  g.textBaseline = 'alphabetic';
  const half = h / 2;
  // 위: 컨베이어(한 줄로 흐름)
  g.fillStyle = '#c9d3e2';
  g.font = `800 28px ${FONT}`;
  g.textAlign = 'left';
  g.fillText(P.conveyor, x, y + 26);
  g.fillStyle = '#34465c';
  roundRect(g, x, y + 56, w, 26, 8);
  g.fill();
  for (let i = 0; i < 5; i++) {
    const bx = x + 40 + i * ((w - 140) / 4);
    g.fillStyle = '#ffb070';
    roundRect(g, bx, y + 34, 78, 28, 8);
    g.fill();
    g.fillStyle = '#4a5563';
    g.fillRect(bx + 6, y + 82, 66, 6);
  }
  arrow(g, x + 20, y + 104, x + w - 20, '#9fb0c4');
  // 아래: 셀(작은 칸 네 개 + 운반차 길)
  const by = y + half + 6;
  g.fillStyle = '#c9d3e2';
  g.font = `800 28px ${FONT}`;
  g.fillText(P.cell, x, by + 26);
  const cw = (w - 3 * 22) / 4;
  for (let i = 0; i < 4; i++) {
    const cx = x + i * (cw + 22);
    g.strokeStyle = '#7fd3ff';
    g.lineWidth = 5;
    roundRect(g, cx, by + 44, cw, half - 120, 10);
    g.stroke();
    g.fillStyle = '#ffa24d';
    g.beginPath();
    g.arc(cx + cw / 2, by + 44 + (half - 120) / 2, 14, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#34465c';
  roundRect(g, x, by + half - 62, w, 22, 8);
  g.fill();
  g.fillStyle = '#35f0ff';
  roundRect(g, x + w * 0.32, by + half - 66, 70, 30, 8);
  g.fill();
  g.textAlign = 'left';
}

function drawGmp(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const P = NOW.panels.gmp;
  g.textBaseline = 'alphabetic';
  const baseY = y + h - 70;
  // 바퀴 둘
  g.fillStyle = '#15171a';
  for (const wx of [x + w * 0.22, x + w * 0.78]) {
    g.beginPath();
    g.arc(wx, baseY, 40, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#b9bfc8';
    g.beginPath();
    g.arc(wx, baseY, 20, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#15171a';
  }
  // 차 옆모습(윗몸통은 비어 있는 실내 공간)
  g.strokeStyle = '#9fb0c4';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(x + w * 0.08, baseY - 14);
  g.lineTo(x + w * 0.1, baseY - 80);
  g.lineTo(x + w * 0.3, baseY - 98);
  g.lineTo(x + w * 0.42, baseY - 150);
  g.lineTo(x + w * 0.74, baseY - 150);
  g.lineTo(x + w * 0.92, baseY - 92);
  g.lineTo(x + w * 0.94, baseY - 14);
  g.stroke();
  // 바닥 배터리(납작한 판)
  g.fillStyle = '#2c7be5';
  roundRect(g, x + w * 0.2, baseY - 22, w * 0.6, 18, 6);
  g.fill();
  g.fillStyle = '#ffffff';
  g.font = `800 24px ${FONT}`;
  g.textAlign = 'center';
  g.fillText(P.batt, x + w / 2, baseY + 2);
  // 실내 공간·무게 중심 표시
  g.fillStyle = '#c9d3e2';
  g.font = `700 24px ${FONT}`;
  g.fillText(P.body2, x + w * 0.58, baseY - 108);
  g.fillStyle = '#ffe36a';
  g.beginPath();
  g.arc(x + w / 2, baseY - 28, 11, 0, Math.PI * 2);
  g.fill();
  g.textAlign = 'left';
  g.fillStyle = '#ffe36a';
  g.fillText(P.low, x + w * 0.04, y + 28);
  g.textAlign = 'left';
}

/** 패널 3장(z 는 전시대와 같은 줄에서 동쪽 벽에 건다) */
export function buildNowPanels(kit: HallKit, zs: { gmp: number; fc: number; factory: number }): number {
  const P = NOW.panels;
  const base = { color: COOL, pos: [WALL_X, 0] as [number, number], rotY: -Math.PI / 2, width: 3.4, ratio: 0.72, y: 2.5, drawAt: 'bottom' as const };
  kit.panel({ ...base, pos: [WALL_X, zs.gmp], title: P.gmp.title, body: P.gmp.body, kicker: P.gmp.kicker, draw: drawGmp });
  kit.panel({ ...base, pos: [WALL_X, zs.fc], title: P.energy.title, body: P.energy.body, kicker: P.energy.kicker, draw: drawEnergy });
  kit.panel({ ...base, pos: [WALL_X, zs.factory], title: P.factory.title, body: P.factory.body, kicker: P.factory.kicker, draw: drawFactory });
  return 3;
}

// 벽 패널 하나(`parts-wall-cell`): 북쪽 벽 「이온과 전자의 길」 — 전지 단면(양극·분리막과 전해질·음극)과 파랑(이온, 전해질)·주황(전자, 바깥 회로) 화살표.
// 글은 CELL.wall 그대로. 충전할 때의 방향을 그리고, 방전은 거꾸로라고 한 줄로 밝힌다(CELL.flowUi.wallReverse).

import { PARTS_COLOR, type Ctx } from '../common';
import { CELL } from '../data';
import { WALL_DECOR_FRONT } from '../../../../musk/kit/room';
import { FONT } from '../../../../musk/kit/text';

function arrowTo(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, w: number): void {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const hl = w * 3;
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1 - Math.cos(a) * hl * 0.5, y1 - Math.sin(a) * hl * 0.5);
  g.stroke();
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x1 - Math.cos(a - 0.45) * hl, y1 - Math.sin(a - 0.45) * hl);
  g.lineTo(x1 - Math.cos(a + 0.45) * hl, y1 - Math.sin(a + 0.45) * hl);
  g.closePath();
  g.fill();
}

export function buildWalls(c: Ctx): void {
  const W = CELL.wall;
  const U = CELL.flowUi;
  const draw = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void => {
    g.save();
    g.textBaseline = 'alphabetic';
    g.textAlign = 'center';
    const bw = w * 0.2;
    const sw = w * 0.4;
    const gx = x + (w - (bw * 2 + sw)) / 2;
    const by = y + h * 0.3;
    const bh = h * 0.5;
    // 양극 · 전해질(분리막) · 음극
    g.fillStyle = '#b8486a';
    g.fillRect(gx, by, bw, bh);
    g.fillStyle = 'rgba(77,179,238,0.4)';
    g.fillRect(gx + bw, by, sw, bh);
    g.fillStyle = '#4c5663';
    g.fillRect(gx + bw + sw, by, bw, bh);
    g.fillStyle = '#f0e6c8';
    g.fillRect(gx + bw + sw / 2 - 5, by, 10, bh);
    g.fillStyle = '#ffffff';
    g.font = `800 ${Math.round(h * 0.06)}px ${FONT}`;
    g.fillText(U.tags.cathode, gx + bw / 2, by + bh / 2 + 8);
    g.fillText(U.tags.anode, gx + bw + sw + bw / 2, by + bh / 2 + 8);
    g.font = `700 ${Math.round(h * 0.045)}px ${FONT}`;
    g.fillText(U.tags.electrolyte, gx + bw + sw * 0.25, by + bh + h * 0.065);
    g.fillText(U.tags.separator, gx + bw + sw * 0.75, by + bh + h * 0.065);
    // 이온의 길(파랑): 전해질 안
    arrowTo(g, gx + bw * 0.55, by + bh * 0.72, gx + bw + sw + bw * 0.45, by + bh * 0.72, '#4aa8ff', Math.max(6, h * 0.025));
    // 전자의 길(주황): 바깥 회로
    const top = y + h * 0.1;
    g.strokeStyle = '#ff9a3c';
    g.lineWidth = Math.max(6, h * 0.025);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(gx + bw / 2, by);
    g.lineTo(gx + bw / 2, top);
    g.lineTo(gx + bw + sw * 0.3, top);
    g.stroke();
    g.beginPath();
    g.moveTo(gx + bw + sw * 0.7, top);
    g.lineTo(gx + bw + sw + bw / 2, top);
    g.lineTo(gx + bw + sw + bw / 2, by - 6);
    g.stroke();
    arrowTo(g, gx + bw + sw + bw / 2, top + 2, gx + bw + sw + bw / 2, by - 4, '#ff9a3c', Math.max(6, h * 0.025));
    // 기기(충전기·전구 자리)
    g.fillStyle = '#8e969f';
    g.fillRect(gx + bw + sw * 0.3, top - h * 0.045, sw * 0.4, h * 0.09);
    g.fillStyle = '#10141a';
    g.font = `800 ${Math.round(h * 0.045)}px ${FONT}`;
    g.fillText(`${U.tags.charger}·${U.tags.bulb}`, gx + bw + sw / 2, top + h * 0.016);
    // 이름 글
    g.fillStyle = '#4aa8ff';
    g.font = `800 ${Math.round(h * 0.05)}px ${FONT}`;
    g.fillText(W.ionLabel, x + w / 2, y + h * 0.92);
    g.fillStyle = '#ff9a3c';
    g.fillText(W.electronLabel, x + w / 2, y + h * 0.99);
    g.restore();
  };
  c.kit.panel({
    title: W.title,
    kicker: W.kicker,
    body: `${W.body} ${U.wallReverse}`,
    color: PARTS_COLOR,
    pos: [10.6, -14 + WALL_DECOR_FRONT + 0.035],
    rotY: 0,
    width: 4.2,
    ratio: 0.95,
    drawAt: 'bottom',
    draw,
    y: 2.6
  });
}

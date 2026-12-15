// 유조선 공법 구역 벽 패널 도해(코드로 그림). 글자 기준선은 함수마다 직접 지정한다.

import { FONT } from '../../../../musk/kit/text';
import { PANELS as P } from './data';

type G = CanvasRenderingContext2D;

const SEA = '#1f6f8f';
const INNER = '#2a5566';
const DIKE = '#8f8778';
const FILL = '#a8916a';
const SHIP = '#5a3a2c';
const FLOW = '#ffd23a';

function arrow(g: G, x0: number, y0: number, x1: number, y1: number, w: number, color: string): void {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const len = Math.hypot(x1 - x0, y1 - y0);
  g.save();
  g.translate(x0, y0);
  g.rotate(a);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, -w / 2);
  g.lineTo(len - w * 1.6, -w / 2);
  g.lineTo(len - w * 1.6, -w * 1.3);
  g.lineTo(len, 0);
  g.lineTo(len - w * 1.6, w * 1.3);
  g.lineTo(len - w * 1.6, w / 2);
  g.lineTo(0, w / 2);
  g.closePath();
  g.fill();
  g.restore();
}

/** 평면도의 배(뱃머리가 오른쪽) */
function shipPlan(g: G, cx: number, cy: number, L: number, B: number, ang = 0): void {
  g.save();
  g.translate(cx, cy);
  g.rotate(ang);
  g.fillStyle = SHIP;
  g.beginPath();
  g.moveTo(-L / 2, -B / 2 * 0.86);
  g.lineTo(L * 0.24, -B / 2);
  g.quadraticCurveTo(L / 2, -B / 2, L / 2, 0);
  g.quadraticCurveTo(L / 2, B / 2, L * 0.24, B / 2);
  g.lineTo(-L / 2, B / 2 * 0.86);
  g.closePath();
  g.fill();
  g.fillStyle = '#d8d0bf';
  g.fillRect(-L / 2 + L * 0.03, -B * 0.32, L * 0.1, B * 0.64);
  g.restore();
}

/** 공법 세 단계(평면도 셋). 위 = 바다, 아래 = 안쪽 */
export function drawSteps(g: G, x: number, y: number, w: number, h: number): void {
  const gap = 18;
  const cw = (w - gap * 2) / 3;
  const ch = h - 44;
  const labels = [P.steps.s1, P.steps.s2, P.steps.s3];
  for (let i = 0; i < 3; i++) {
    const x0 = x + i * (cw + gap);
    const y0 = y;
    g.save();
    g.beginPath();
    g.rect(x0, y0, cw, ch);
    g.clip();
    // 바다(위)·안쪽(아래)
    g.fillStyle = SEA;
    g.fillRect(x0, y0, cw, ch);
    g.fillStyle = INNER;
    g.fillRect(x0, y0 + ch * 0.55, cw, ch * 0.45);
    // 방조제 두 팔
    const dy = y0 + ch * 0.55;
    const gl = x0 + cw * 0.3;
    const gr = x0 + cw * 0.7;
    g.fillStyle = DIKE;
    g.fillRect(x0, dy - 9, gl - x0, 18);
    g.fillRect(gr, dy - 9, x0 + cw - gr, 18);
    g.beginPath();
    g.arc(gl, dy, 9, -Math.PI / 2, Math.PI / 2);
    g.arc(gr, dy, 9, Math.PI / 2, Math.PI * 1.5);
    g.fill();
    if (i === 0) {
      // 배를 끌어오고, 틈의 물살은 빠르다
      shipPlan(g, x0 + cw * 0.38, y0 + ch * 0.2, cw * 0.56, 22, -0.08);
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x0 + cw * 0.66, y0 + ch * 0.19);
      g.lineTo(x0 + cw * 0.8, y0 + ch * 0.15);
      g.stroke();
      g.fillStyle = '#e04a3a';
      g.beginPath();
      g.ellipse(x0 + cw * 0.85, y0 + ch * 0.14, 12, 6, -0.2, 0, Math.PI * 2);
      g.fill();
      for (const k of [0.38, 0.5, 0.62]) arrow(g, x0 + cw * k, dy - 34, x0 + cw * k, dy + 46, 9, FLOW);
    } else if (i === 1) {
      // 틈 앞에 나란히 앉힌 배 + 배 속 물, 물살은 약하다
      shipPlan(g, x0 + cw * 0.5, dy - 22, cw * 0.62, 24);
      g.fillStyle = 'rgba(90,180,240,0.9)';
      g.fillRect(x0 + cw * 0.36, dy - 28, cw * 0.32, 12);
      for (const k of [0.42, 0.58]) arrow(g, x0 + cw * k, dy + 4, x0 + cw * k, dy + 20, 5, FLOW);
    } else {
      // 메운 둑(배 뒤), 배는 물을 빼 끌어냄
      g.fillStyle = FILL;
      g.fillRect(gl - 4, dy - 4, gr - gl + 8, 22);
      shipPlan(g, x0 + cw * 0.42, y0 + ch * 0.17, cw * 0.56, 22, -0.18);
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x0 + cw * 0.69, y0 + ch * 0.12);
      g.lineTo(x0 + cw * 0.84, y0 + ch * 0.07);
      g.stroke();
      g.fillStyle = '#e04a3a';
      g.beginPath();
      g.ellipse(x0 + cw * 0.89, y0 + ch * 0.06, 12, 6, -0.3, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    // 글
    g.fillStyle = '#ffffff';
    g.font = `800 26px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText(labels[i]!, x0 + cw / 2, y0 + ch + 8);
    g.font = `700 18px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fillText(P.steps.sea, x0 + 8, y0 + 6);
    g.textBaseline = 'bottom';
    g.fillText(P.steps.inner, x0 + 8, y0 + ch - 6);
  }
}

/** 돌 버티기: 느린 물(쌓임) ↔ 빠른 물(쓸려 감) 단면 두 칸 */
export function drawStone(g: G, x: number, y: number, w: number, h: number): void {
  const ch = (h - 64) / 2;
  const rows: [string, number][] = [
    [P.stone.slow, 0.35],
    [P.stone.fast, 1]
  ];
  rows.forEach(([label, k], i) => {
    const y0 = y + i * (ch + 30);
    g.fillStyle = SEA;
    g.fillRect(x, y0, w, ch);
    g.fillStyle = '#6b5f47';
    g.fillRect(x, y0 + ch - 22, w, 22);
    // 물살 줄
    g.strokeStyle = 'rgba(255,255,255,0.45)';
    g.lineWidth = 2;
    for (let j = 0; j < 4; j++) {
      const yy = y0 + 22 + j * (ch - 60) / 3;
      g.beginPath();
      g.moveTo(x + 10, yy);
      g.lineTo(x + 10 + (w - 20) * (0.35 + 0.65 * k), yy);
      g.stroke();
    }
    // 돌
    const sx = x + w * (i === 0 ? 0.55 : 0.68);
    const sy = y0 + ch - 22 - 26;
    g.fillStyle = '#9a948a';
    g.beginPath();
    g.ellipse(sx, sy, 34, 26, 0.1, 0, Math.PI * 2);
    g.fill();
    // 물이 미는 힘(가로)과 돌의 무게(아래)
    arrow(g, sx - 34 - 70 * k - 20, sy, sx - 36, sy, 10, FLOW);
    arrow(g, sx, sy + 4, sx, sy + 40, 8, '#ff7a6a');
    if (i === 1) {
      g.strokeStyle = 'rgba(255,255,255,0.7)';
      g.setLineDash([6, 6]);
      g.beginPath();
      g.ellipse(sx + 70, sy - 6, 34, 26, 0.4, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      arrow(g, sx + 38, sy - 4, sx + 66, sy - 6, 5, 'rgba(255,255,255,0.8)');
    }
    g.fillStyle = '#ffffff';
    g.font = `800 22px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(label, x + 8, y0 + 6);
  });
  g.font = `700 18px ${FONT}`;
  g.textBaseline = 'top';
  g.textAlign = 'left';
  g.fillStyle = FLOW;
  g.fillText(`■ ${P.stone.push}`, x, y + h - 22);
  g.fillStyle = '#ff7a6a';
  g.fillText(`■ ${P.stone.hold}`, x + w * 0.52, y + h - 22);
}

/** 결과 표(값 표 B16~B19) + 공사 기간 막대 */
export function drawResult(g: G, x: number, y: number, w: number, h: number): void {
  const rows = P.result.rows;
  const rh = Math.min(46, (h - 80) / rows.length);
  g.textBaseline = 'middle';
  rows.forEach(([a, b], i) => {
    const yy = y + i * rh + rh / 2;
    g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
    g.fillRect(x, yy - rh / 2, w, rh - 4);
    g.fillStyle = '#c9d3e2';
    g.font = `700 24px ${FONT}`;
    g.textAlign = 'left';
    g.fillText(a, x + 14, yy - 2);
    g.fillStyle = '#ffd23a';
    g.font = `900 26px ${FONT}`;
    g.textAlign = 'right';
    g.fillText(b, x + w - 14, yy - 2);
  });
  // 공사 기간 막대(계획 → 실제)
  const by = y + rows.length * rh + 12;
  const lw = 170;
  const bw = w - lw - 10;
  const max = Math.max(...P.result.bars.map((b) => b[1]));
  g.font = `700 18px ${FONT}`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  P.result.bars.forEach(([label, v], i) => {
    const yy = by + i * 22;
    g.fillStyle = i ? '#ffd23a' : 'rgba(255,255,255,0.3)';
    g.fillRect(x + lw, yy, bw * (v / max), 15);
    g.fillStyle = '#c9d3e2';
    g.fillText(label, x + 4, yy + 8);
  });
  g.font = `600 16px ${FONT}`;
  g.textBaseline = 'top';
  g.fillStyle = '#9fb0c6';
  // 출처 글은 패널 폭에 맞춰 줄을 나눈다
  let line = '';
  let ly = by + 50;
  for (const word of P.result.src.split(' ')) {
    const t = line ? `${line} ${word}` : word;
    if (g.measureText(t).width > w && line) {
      g.fillText(line, x, ly);
      ly += 20;
      line = word;
    } else line = t;
  }
  if (line) g.fillText(line, x, ly);
}

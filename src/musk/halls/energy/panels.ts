// 벽 패널 도해(코드로 그림): 햇빛 → 전지판 → 배터리 → 집, 배터리 그릇, 설치량 카드, 전기·계산·열·냉각 고리.
// 글자는 data.ts 에서 받아 그린다.
import { FONT, roundRect } from '../../kit/text';

type G = CanvasRenderingContext2D;
const Y = '#f5d63d';
const GR = '#3fcf6a';
const CY = '#5fd7ff';
const OR = '#ff9a3a';

function arrow(g: G, x1: number, y: number, x2: number, col = '#c9d3e2'): void {
  g.strokeStyle = col;
  g.fillStyle = col;
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x1, y);
  g.lineTo(x2 - 10, y);
  g.stroke();
  g.beginPath();
  g.moveTo(x2, y);
  g.lineTo(x2 - 16, y - 10);
  g.lineTo(x2 - 16, y + 10);
  g.closePath();
  g.fill();
}

function label(g: G, text: string, x: number, y: number, col = '#e6edf8', size = 28): void {
  g.font = `700 ${size}px ${FONT}`;
  g.fillStyle = col;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  g.fillText(text, x, y);
}

function sun(g: G, cx: number, cy: number, r: number): void {
  g.fillStyle = Y;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = Y;
  g.lineWidth = 5;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * (r + 8), cy + Math.sin(a) * (r + 8));
    g.lineTo(cx + Math.cos(a) * (r + 20), cy + Math.sin(a) * (r + 20));
    g.stroke();
  }
}

function panelIcon(g: G, cx: number, cy: number, s: number): void {
  g.save();
  g.translate(cx, cy);
  g.transform(1, 0, -0.35, 1, 0, 0);
  g.fillStyle = '#1b3a86';
  g.fillRect(-s * 0.6, -s * 0.4, s * 1.2, s * 0.8);
  g.strokeStyle = '#9fb4de';
  g.lineWidth = 3;
  g.strokeRect(-s * 0.6, -s * 0.4, s * 1.2, s * 0.8);
  for (let i = 1; i < 4; i++) {
    g.beginPath();
    g.moveTo(-s * 0.6 + (s * 1.2 * i) / 4, -s * 0.4);
    g.lineTo(-s * 0.6 + (s * 1.2 * i) / 4, s * 0.4);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(-s * 0.6, 0);
  g.lineTo(s * 0.6, 0);
  g.stroke();
  g.restore();
}

function battery(g: G, cx: number, cy: number, w: number, h: number, fill: number, col = GR): void {
  g.strokeStyle = '#e6edf8';
  g.lineWidth = 5;
  roundRect(g, cx - w / 2, cy - h / 2, w, h, 10);
  g.stroke();
  g.fillStyle = '#e6edf8';
  g.fillRect(cx - w * 0.18, cy - h / 2 - 9, w * 0.36, 9);
  const ih = (h - 16) * fill;
  g.fillStyle = col;
  roundRect(g, cx - w / 2 + 8, cy + h / 2 - 8 - ih, w - 16, Math.max(0, ih), 6);
  g.fill();
}

function house(g: G, cx: number, cy: number, s: number): void {
  g.fillStyle = '#e8e2d6';
  g.fillRect(cx - s * 0.45, cy - s * 0.1, s * 0.9, s * 0.55);
  g.fillStyle = '#8a4b3a';
  g.beginPath();
  g.moveTo(cx - s * 0.58, cy - s * 0.08);
  g.lineTo(cx, cy - s * 0.55);
  g.lineTo(cx + s * 0.58, cy - s * 0.08);
  g.closePath();
  g.fill();
  g.fillStyle = Y;
  g.fillRect(cx - s * 0.3, cy + s * 0.02, s * 0.2, s * 0.2);
  g.fillRect(cx + s * 0.1, cy + s * 0.02, s * 0.2, s * 0.2);
}

export function drawFlow(labels: string[]) {
  return (g: G, x: number, y: number, w: number, h: number): void => {
    const cy = y + h * 0.42;
    const xs = [0.1, 0.37, 0.64, 0.9].map((k) => x + w * k);
    sun(g, xs[0]!, cy, 34);
    panelIcon(g, xs[1]!, cy, 100);
    battery(g, xs[2]!, cy, 74, 104, 0.8);
    house(g, xs[3]!, cy, 110);
    for (let i = 0; i < 3; i++) arrow(g, xs[i]! + 62, cy, xs[i + 1]! - 62, i === 1 ? GR : Y);
    labels.forEach((l, i) => label(g, l, xs[i]!, cy + 78));
  };
}

export function drawBucket(labels: string[]) {
  return (g: G, x: number, y: number, w: number, h: number): void => {
    const cy = y + h * 0.4;
    const x1 = x + w * 0.27;
    const x2 = x + w * 0.73;
    battery(g, x1, cy, 90, 120, 0.9);
    battery(g, x2, cy, 90, 120, 0.12, OR);
    // 채움 화살표(낮) / 꺼냄 화살표(밤)
    g.strokeStyle = Y;
    g.fillStyle = Y;
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(x1 - 90, cy - 40);
    g.lineTo(x1 - 90, cy + 10);
    g.stroke();
    g.beginPath();
    g.moveTo(x1 - 90, cy + 28);
    g.lineTo(x1 - 102, cy + 8);
    g.lineTo(x1 - 78, cy + 8);
    g.closePath();
    g.fill();
    g.strokeStyle = GR;
    g.fillStyle = GR;
    g.beginPath();
    g.moveTo(x2 + 90, cy + 30);
    g.lineTo(x2 + 90, cy - 20);
    g.stroke();
    g.beginPath();
    g.moveTo(x2 + 90, cy - 38);
    g.lineTo(x2 + 78, cy - 18);
    g.lineTo(x2 + 102, cy - 18);
    g.closePath();
    g.fill();
    label(g, labels[0]!, x1, cy + 86);
    label(g, labels[1]!, x2, cy + 86);
  };
}

export function drawCards(cards: [string, string][]) {
  return (g: G, x: number, y: number, w: number, h: number): void => {
    const cw = (w - 40) / 2;
    cards.forEach(([a, b], i) => {
      const cx = x + i * (cw + 40);
      g.fillStyle = 'rgba(255,255,255,0.06)';
      roundRect(g, cx, y, cw, Math.min(h, 190), 22);
      g.fill();
      g.strokeStyle = i === 0 ? GR : Y;
      g.lineWidth = 3;
      roundRect(g, cx, y, cw, Math.min(h, 190), 22);
      g.stroke();
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.font = `700 28px ${FONT}`;
      g.fillStyle = '#c9d3e2';
      g.fillText(a, cx + cw / 2, y + 22);
      g.font = `900 62px ${FONT}`;
      g.fillStyle = i === 0 ? GR : Y;
      g.fillText(b, cx + cw / 2, y + 78);
    });
  };
}

/** 전기 → 계산(칩) → 열 → 냉각(팬)의 고리 */
export function drawLoop(labels: string[]) {
  return (g: G, x: number, y: number, w: number, h: number): void => {
    const cy = y + h * 0.4;
    const xs = [0.1, 0.37, 0.64, 0.9].map((k) => x + w * k);
    // 전기(번개)
    g.fillStyle = Y;
    g.beginPath();
    g.moveTo(xs[0]! + 10, cy - 48);
    g.lineTo(xs[0]! - 26, cy + 6);
    g.lineTo(xs[0]! - 2, cy + 6);
    g.lineTo(xs[0]! - 14, cy + 50);
    g.lineTo(xs[0]! + 28, cy - 10);
    g.lineTo(xs[0]! + 4, cy - 10);
    g.closePath();
    g.fill();
    // 칩
    g.fillStyle = '#26303d';
    g.strokeStyle = CY;
    g.lineWidth = 4;
    g.fillRect(xs[1]! - 34, cy - 34, 68, 68);
    g.strokeRect(xs[1]! - 34, cy - 34, 68, 68);
    for (let i = 0; i < 4; i++) {
      for (const [dx, dy, ex, ey] of [
        [-22 + i * 15, -34, -22 + i * 15, -48],
        [-22 + i * 15, 34, -22 + i * 15, 48],
        [-34, -22 + i * 15, -48, -22 + i * 15],
        [34, -22 + i * 15, 48, -22 + i * 15]
      ] as const) {
        g.beginPath();
        g.moveTo(xs[1]! + dx, cy + dy);
        g.lineTo(xs[1]! + ex, cy + ey);
        g.stroke();
      }
    }
    // 열(물결)
    g.strokeStyle = OR;
    g.lineWidth = 6;
    for (let k = -1; k <= 1; k++) {
      g.beginPath();
      for (let t = -40; t <= 40; t += 4) {
        const px = xs[2]! + k * 26 + Math.sin(t / 9) * 7;
        const py = cy + t;
        t === -40 ? g.moveTo(px, py) : g.lineTo(px, py);
      }
      g.stroke();
    }
    // 냉각(팬)
    g.strokeStyle = CY;
    g.fillStyle = CY;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(xs[3]!, cy, 44, 0, Math.PI * 2);
    g.stroke();
    for (let b = 0; b < 4; b++) {
      g.save();
      g.translate(xs[3]!, cy);
      g.rotate((b / 4) * Math.PI * 2);
      g.beginPath();
      g.ellipse(0, -22, 10, 22, 0.3, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    for (let i = 0; i < 3; i++) arrow(g, xs[i]! + 62, cy, xs[i + 1]! - 62, i === 1 ? OR : Y);
    labels.forEach((l, i) => label(g, l, xs[i]!, cy + 78));
  };
}

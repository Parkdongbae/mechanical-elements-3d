// 벽 전시 패널의 도해(코드로 그린 그림). 글은 data.ts 에서 받는다.

import { TEXT } from './data';

type Draw = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void;
const P = TEXT.panels;
const FONT = `'Pretendard Variable', Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif`;

function label(g: CanvasRenderingContext2D, t: string, x: number, y: number, color = '#e6f2ff', size = 28, align: CanvasTextAlign = 'left'): void {
  g.font = `800 ${size}px ${FONT}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(t, x, y);
}

function arrow(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, w = 5): void {
  const a = Math.atan2(y1 - y0, x1 - x0);
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1 - Math.cos(a) * 10, y1 - Math.sin(a) * 10);
  g.stroke();
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x1 - Math.cos(a - 0.45) * 22, y1 - Math.sin(a - 0.45) * 22);
  g.lineTo(x1 - Math.cos(a + 0.45) * 22, y1 - Math.sin(a + 0.45) * 22);
  g.closePath();
  g.fill();
}

function arc(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, a0: number, a1: number, color: string): void {
  g.strokeStyle = color;
  g.lineWidth = 6;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(cx, cy, r, a0, a1);
  g.stroke();
  const a = a1;
  const ex = cx + Math.cos(a) * r;
  const ey = cy + Math.sin(a) * r;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(ex, ey);
  g.lineTo(ex + Math.cos(a - 1.9) * 20, ey + Math.sin(a - 1.9) * 20);
  g.lineTo(ex + Math.cos(a + 1.2) * 20, ey + Math.sin(a + 1.2) * 20);
  g.closePath();
  g.fill();
}

/** 팔 하나의 자유도: 어깨 3, 팔꿈치 1, 손목 2(이 전시 모형 기준) */
export const drawDof: Draw = (g, x, y, w, h) => {
  const cx = x + w * 0.38;
  const sy = y + h * 0.22;
  const ex = cx + w * 0.02;
  const ey = sy + h * 0.32;
  const wx = ex + w * 0.28;
  const wy = ey + h * 0.2;
  g.strokeStyle = '#cfd8e6';
  g.lineWidth = 18;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(cx, sy);
  g.lineTo(ex, ey);
  g.lineTo(wx, wy);
  g.stroke();
  const joint = (px: number, py: number, c: string): void => {
    g.fillStyle = '#0b0e13';
    g.strokeStyle = c;
    g.lineWidth = 5;
    g.beginPath();
    g.arc(px, py, 20, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  };
  arc(g, cx, sy, 52, Math.PI * 1.1, Math.PI * 1.9, '#ff7a59');
  arc(g, cx, sy, 72, -0.1, Math.PI * 0.5, '#ffc34a');
  arc(g, cx, sy, 92, Math.PI * 0.55, Math.PI * 0.95, '#7dffb0');
  arc(g, ex, ey, 56, -Math.PI * 0.45, Math.PI * 0.2, '#6fd8ff');
  arc(g, wx, wy, 46, -Math.PI * 0.2, Math.PI * 0.5, '#ff7a59');
  arc(g, wx, wy, 66, Math.PI * 0.7, Math.PI * 1.3, '#ffc34a');
  joint(cx, sy, '#ff7a59');
  joint(ex, ey, '#6fd8ff');
  joint(wx, wy, '#ffc34a');
  const L = P.dofLabels;
  label(g, L[0]!, cx - 110, sy - 40, '#ff7a59', 30, 'right');
  label(g, L[1]!, ex - 40, ey + 56, '#6fd8ff', 30, 'right');
  label(g, L[2]!, wx + 36, wy + 50, '#ffc34a', 30, 'left');
};

/** 카메라 → 신경망 → 판단 → 움직임 */
export const drawBrain: Draw = (g, x, y, w, h) => {
  const L = P.brainLabels;
  const colx = [x + w * 0.1, x + w * 0.4, x + w * 0.7, x + w * 0.92];
  // 카메라
  g.fillStyle = '#16202b';
  g.strokeStyle = '#6fd8ff';
  g.lineWidth = 5;
  g.beginPath();
  g.roundRect(colx[0]! - 34, y + h * 0.3, 68, 52, 10);
  g.fill();
  g.stroke();
  g.beginPath();
  g.arc(colx[0]!, y + h * 0.3 + 26, 14, 0, Math.PI * 2);
  g.stroke();
  label(g, L[0]!, colx[0]!, y + h * 0.3 + 90, '#6fd8ff', 26, 'center');
  // 신경망 마디
  const layers = [3, 4, 3];
  const px = [x + w * 0.3, x + w * 0.45, x + w * 0.6];
  const pts: [number, number][][] = layers.map((n, i) => Array.from({ length: n }, (_, k) => [px[i]!, y + h * 0.5 + (k - (n - 1) / 2) * 62] as [number, number]));
  g.strokeStyle = 'rgba(111,216,255,0.35)';
  g.lineWidth = 2;
  for (let i = 0; i < 2; i++) for (const a of pts[i]!) for (const b of pts[i + 1]!) {
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.stroke();
  }
  for (const layer of pts) for (const p of layer) {
    g.fillStyle = '#0b1a26';
    g.strokeStyle = '#6fd8ff';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(p[0], p[1], 16, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  label(g, L[1]!, px[1]!, y + h * 0.5 + 150, '#6fd8ff', 26, 'center');
  arrow(g, colx[0]! + 42, y + h * 0.3 + 26, px[0]! - 28, y + h * 0.5, '#9fb8cc', 4);
  // 판단·움직임
  g.fillStyle = '#16202b';
  g.strokeStyle = '#ffc34a';
  g.beginPath();
  g.roundRect(colx[2]! + 24, y + h * 0.5 - 34, 80, 68, 12);
  g.fill();
  g.stroke();
  label(g, L[2]!, colx[2]! + 64, y + h * 0.5, '#ffc34a', 24, 'center');
  arrow(g, px[2]! + 28, y + h * 0.5, colx[2]! + 20, y + h * 0.5, '#9fb8cc', 4);
  arrow(g, colx[2]! + 64, y + h * 0.5 + 40, colx[2]! + 64, y + h * 0.5 + 96, '#7dffb0', 5);
  label(g, L[3]!, colx[2]! + 64, y + h * 0.5 + 122, '#7dffb0', 24, 'center');
};

/** 모터 → 기어 → 나사 → 관절 */
export const drawGear: Draw = (g, x, y, w, h) => {
  const L = P.gearLabels;
  const cx = x + w * 0.5;
  const rows = [y + h * 0.14, y + h * 0.36, y + h * 0.6, y + h * 0.84];
  const cols = ['#ff7a59', '#ffc34a', '#6fd8ff', '#7dffb0'];
  // 모터(원)
  g.strokeStyle = cols[0]!;
  g.lineWidth = 6;
  g.beginPath();
  g.arc(cx - 80, rows[0]!, 34, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.fillStyle = i % 2 ? '#3f6fe0' : '#d94242';
    g.fillRect(cx - 80 + Math.cos(a) * 18 - 5, rows[0]! + Math.sin(a) * 18 - 5, 10, 10);
  }
  // 기어 두 개
  const gear = (gx: number, gy: number, r: number, n: number, c: string): void => {
    g.fillStyle = c;
    g.beginPath();
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const p = Math.PI / n;
      g.lineTo(gx + Math.cos(a - p * 0.55) * (r - 7), gy + Math.sin(a - p * 0.55) * (r - 7));
      g.lineTo(gx + Math.cos(a - p * 0.3) * (r + 6), gy + Math.sin(a - p * 0.3) * (r + 6));
      g.lineTo(gx + Math.cos(a + p * 0.3) * (r + 6), gy + Math.sin(a + p * 0.3) * (r + 6));
      g.lineTo(gx + Math.cos(a + p * 0.55) * (r - 7), gy + Math.sin(a + p * 0.55) * (r - 7));
    }
    g.closePath();
    g.fill();
    g.fillStyle = '#0b0e13';
    g.beginPath();
    g.arc(gx, gy, r * 0.28, 0, Math.PI * 2);
    g.fill();
  };
  gear(cx - 50, rows[1]!, 24, 12, cols[1]!);
  gear(cx + 10, rows[1]!, 46, 36, '#d9a23b');
  // 나사
  g.strokeStyle = '#cfd8e6';
  g.lineWidth = 12;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(cx - 100, rows[2]!);
  g.lineTo(cx + 100, rows[2]!);
  g.stroke();
  g.strokeStyle = cols[2]!;
  g.lineWidth = 4;
  for (let k = 0; k < 9; k++) {
    g.beginPath();
    g.moveTo(cx - 90 + k * 22, rows[2]! - 12);
    g.lineTo(cx - 72 + k * 22, rows[2]! + 12);
    g.stroke();
  }
  g.fillStyle = '#d9a23b';
  g.fillRect(cx + 10, rows[2]! - 22, 36, 44);
  // 관절
  g.strokeStyle = '#cfd8e6';
  g.lineWidth = 14;
  g.beginPath();
  g.moveTo(cx - 70, rows[3]! + 10);
  g.lineTo(cx - 10, rows[3]! + 10);
  g.lineTo(cx + 70, rows[3]! - 34);
  g.stroke();
  g.fillStyle = '#0b0e13';
  g.strokeStyle = cols[3]!;
  g.lineWidth = 5;
  g.beginPath();
  g.arc(cx - 10, rows[3]! + 10, 14, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  for (let i = 0; i < 4; i++) label(g, L[i]!, x + w - 2, rows[i]!, cols[i]!, 26, 'right');
  for (let i = 0; i < 3; i++) arrow(g, x + 20, rows[i]! + 24, x + 20, rows[i + 1]! - 26, '#9fb8cc', 4);
};

/** 무게중심과 발바닥 범위(안정·넘어짐) */
export const drawBalance: Draw = (g, x, y, w, h) => {
  const L = P.balanceLabels;
  const fig = (cx: number, lean: number, ok: boolean): void => {
    const gy = y + h * 0.78;
    g.fillStyle = ok ? 'rgba(95,230,176,0.5)' : 'rgba(255,106,90,0.4)';
    g.fillRect(cx - 52, gy, 104, 14);
    g.strokeStyle = '#cfd8e6';
    g.lineWidth = 14;
    g.lineCap = 'round';
    const top = [cx + lean, gy - 220];
    const hip = [cx + lean * 0.6, gy - 110];
    g.beginPath();
    g.moveTo(cx - 20, gy);
    g.lineTo(hip[0]! - 10, hip[1]!);
    g.moveTo(cx + 20, gy);
    g.lineTo(hip[0]! + 10, hip[1]!);
    g.moveTo(hip[0]!, hip[1]!);
    g.lineTo(top[0]!, top[1]! + 20);
    g.stroke();
    g.fillStyle = '#cfd8e6';
    g.beginPath();
    g.arc(top[0]!, top[1]!, 22, 0, Math.PI * 2);
    g.fill();
    // 무게중심 점과 바닥까지 선
    g.strokeStyle = '#ffd23f';
    g.lineWidth = 3;
    g.setLineDash([7, 6]);
    g.beginPath();
    g.moveTo(hip[0]!, hip[1]!);
    g.lineTo(hip[0]!, gy + 7);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#ffd23f';
    g.beginPath();
    g.arc(hip[0]!, hip[1]!, 11, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(hip[0]!, gy + 7, 9, 0, Math.PI * 2);
    g.fill();
  };
  fig(x + w * 0.26, 0, true);
  fig(x + w * 0.74, 110, false);
  label(g, L[2]!, x + w * 0.26, y + h * 0.05, '#5fe6b0', 30, 'center');
  label(g, L[3]!, x + w * 0.74, y + h * 0.05, '#ff6a5a', 30, 'center');
  label(g, L[0]!, x + w * 0.26 + 26, y + h * 0.5, '#ffd23f', 26, 'left');
  label(g, L[1]!, x + w * 0.26, y + h * 0.9, '#5fe6b0', 26, 'center');
};

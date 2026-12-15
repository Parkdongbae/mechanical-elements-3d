// 벽 패널에 코드로 그리는 도해(정확해야 하는 그림이라 AI 그림이 아니라 코드로 그린다).

import { TEXT } from './data';

type Draw = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void;

const OR = '#f08a24';
const OR2 = '#ffd08a';

function arrow(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, col: string, wd = 6): void {
  g.strokeStyle = col;
  g.fillStyle = col;
  g.lineWidth = wd;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
  const a = Math.atan2(y1 - y0, x1 - x0);
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x1 - Math.cos(a - 0.45) * 22, y1 - Math.sin(a - 0.45) * 22);
  g.lineTo(x1 - Math.cos(a + 0.45) * 22, y1 - Math.sin(a + 0.45) * 22);
  g.closePath();
  g.fill();
}

function human(g: CanvasRenderingContext2D, cx: number, base: number, h: number, col: string): void {
  g.fillStyle = col;
  const k = h / 166;
  g.beginPath();
  g.arc(cx, base - 150 * k, 11 * k, 0, Math.PI * 2);
  g.fill();
  g.fillRect(cx - 14 * k, base - 136 * k, 28 * k, 62 * k);
  g.fillRect(cx - 14 * k, base - 76 * k, 11 * k, 76 * k);
  g.fillRect(cx + 3 * k, base - 76 * k, 11 * k, 76 * k);
}

/** 프루프록: 터널 단면(지름 약 3.6 m) + 사람 키 비교 */
export const drawProof: Draw = (g, x, y, w, h) => {
  const cx = x + w / 2;
  const R = Math.min(w, h) * 0.38;
  const cy = y + h * 0.46;
  g.fillStyle = 'rgba(255,255,255,0.06)';
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = OR;
  g.lineWidth = 12;
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = 'rgba(240,138,36,0.35)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(cx, cy, R - 18, 0, Math.PI * 2);
  g.stroke();
  // 사람(1.66 m)을 지름 3.6 m 에 맞춰
  const pxPerM = (R * 2) / 3.6;
  human(g, cx - R * 0.35, cy + R * 0.62, 1.66 * pxPerM, '#e9edf2');
  // 지름 화살표
  arrow(g, cx - R, cy - R - 26, cx + R, cy - R - 26, OR2, 4);
  arrow(g, cx + R, cy - R - 26, cx - R, cy - R - 26, OR2, 4);
  g.fillStyle = '#ffffff';
  g.font = '800 34px sans-serif';
  g.textAlign = 'center';
  g.fillText(TEXT.panels.proof.dia, cx, y + h - 18);
  g.textAlign = 'left';
};

/** 지름 ↔ 넓이: 반지름 r 인 원과 2r 인 원 */
export const drawRule: Draw = (g, x, y, w, h) => {
  const r1 = h * 0.16;
  const r2 = r1 * 2;
  const cy = y + h * 0.5;
  const c1 = x + w * 0.2;
  const c2 = x + w * 0.62;
  g.fillStyle = 'rgba(255,208,138,0.35)';
  g.beginPath();
  g.arc(c1, cy, r1, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = OR2;
  g.lineWidth = 5;
  g.stroke();
  g.fillStyle = 'rgba(240,138,36,0.28)';
  g.beginPath();
  g.arc(c2, cy, r2, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = OR;
  g.stroke();
  // 큰 원 안에 작은 원 네 개 들어가는 칸
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 2;
  g.setLineDash([6, 6]);
  for (const [dx, dy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ] as const) {
    g.beginPath();
    g.arc(c2 + dx * r1, cy + dy * r1, r1, 0, Math.PI * 2);
    g.stroke();
  }
  g.setLineDash([]);
  g.fillStyle = '#ffffff';
  g.font = '800 30px sans-serif';
  g.textAlign = 'center';
  const P = TEXT.panels.rule;
  g.fillText(P.d2, c1, cy + r2 + 54);
  g.fillText(P.a2, c1, cy + r2 + 92);
  g.fillText(P.d1, c2, cy + r2 + 54);
  g.fillText(P.a1, c2, cy + r2 + 92);
  g.textAlign = 'left';
};

/** 터널 파는 순서 네 단계 */
export const drawSteps: Draw = (g, x, y, w, h) => {
  const names = TEXT.panels.steps.names;
  const cell = w / 4;
  for (let i = 0; i < 4; i++) {
    const cx = x + cell * (i + 0.5);
    const cy = y + h * 0.42;
    const R = Math.min(cell * 0.32, h * 0.28);
    g.fillStyle = 'rgba(255,255,255,0.06)';
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = i === 0 ? OR : OR2;
    g.lineWidth = 6;
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = '#ffffff';
    g.fillStyle = '#ffffff';
    g.lineWidth = 6;
    g.lineCap = 'round';
    if (i === 0) {
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3 + 0.3;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(a) * R * 0.85, cy + Math.sin(a) * R * 0.85);
        g.stroke();
      }
    } else if (i === 1) {
      g.beginPath();
      g.moveTo(cx - R * 0.7, cy + R * 0.45);
      g.lineTo(cx + R * 0.6, cy - R * 0.45);
      g.stroke();
      for (const t of [0.2, 0.5, 0.8]) {
        g.beginPath();
        g.arc(cx - R * 0.6 + t * R * 1.2, cy + R * 0.28 - t * R * 0.72, 7, 0, Math.PI * 2);
        g.fill();
      }
    } else if (i === 2) {
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.arc(cx, cy, R * 0.6, -Math.PI / 2 + k * ((Math.PI * 2) / 3) + 0.12, -Math.PI / 2 + (k + 1) * ((Math.PI * 2) / 3) - 0.12);
        g.stroke();
      }
    } else {
      arrow(g, cx - R * 0.55, cy, cx + R * 0.6, cy, '#ffffff', 8);
    }
    g.fillStyle = '#ffffff';
    g.font = '800 34px sans-serif';
    g.textAlign = 'center';
    g.fillText(`${i + 1}. ${names[i]}`, cx, y + h * 0.9);
    if (i < 3) arrow(g, cx + R + 8, cy, cx + cell - R - 14, cy, OR, 5);
  }
  g.textAlign = 'left';
};

/** 베이거스 루프: 운영 구간 약 6 km 와 지은 터널 16 km 넘음(막대 길이 비) */
export const drawVegas: Draw = (g, x, y, w, h) => {
  // 패널 글 그리기가 textBaseline 'top' 을 남겨 두므로 줄 자리를 여기서 직접 정한다(이름표 → 막대 → 값이 겹치지 않게).
  const bars = TEXT.panels.vegas.bars;
  const slot = h / bars.length;
  const fs = Math.round(Math.max(22, Math.min(30, slot * 0.24)));
  const bh = Math.round(Math.max(30, Math.min(52, slot * 0.36)));
  g.textBaseline = 'top';
  bars.forEach((b, i) => {
    const top = y + i * slot + Math.max(0, (slot - (fs + 12 + bh)) * 0.35);
    g.font = `800 ${fs}px sans-serif`;
    g.fillStyle = '#ffffff';
    g.textAlign = 'left';
    g.fillText(b.label, x, top);
    const by = top + fs + 12;
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(x, by, w, bh);
    g.fillStyle = i === 0 ? OR : OR2;
    g.fillRect(x, by, w * b.k, bh);
    g.textBaseline = 'middle';
    const tw = g.measureText(b.value).width;
    if (x + w * b.k + 16 + tw <= x + w) {
      // 막대 오른쪽 빈칸에 흰 글
      g.fillStyle = '#ffffff';
      g.fillText(b.value, x + w * b.k + 16, by + bh / 2);
    } else {
      // 막대 안 오른쪽 끝에 짙은 글
      g.fillStyle = '#10141c';
      g.textAlign = 'right';
      g.fillText(b.value, x + w * b.k - 16, by + bh / 2);
      g.textAlign = 'left';
    }
    g.textBaseline = 'top';
  });
};

/** 하이퍼루프: 관 안 탑승체와 공기 알갱이가 거의 없는 그림 */
export const drawHyper: Draw = (g, x, y, w, h) => {
  const cy = y + h * 0.38;
  const th = h * 0.2;
  g.strokeStyle = '#9fc4ff';
  g.lineWidth = 5;
  g.strokeRect(x + 8, cy - th, w - 16, th * 2);
  g.fillStyle = 'rgba(159,196,255,0.08)';
  g.fillRect(x + 8, cy - th, w - 16, th * 2);
  g.fillStyle = '#eef2f6';
  g.beginPath();
  g.ellipse(x + w * 0.5, cy, w * 0.14, th * 0.5, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#9fd0ff';
  for (let i = 0; i < 14; i++) {
    g.beginPath();
    g.arc(x + 20 + ((i * 53) % (w - 40)), cy - th + 10 + ((i * 37) % (th * 2 - 20)), 3, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = OR2;
  g.font = '800 34px sans-serif';
  g.textAlign = 'center';
  g.fillText(TEXT.hyper.tag, x + w / 2, y + h * 0.78);
  g.font = '700 28px sans-serif';
  g.fillStyle = '#ffffff';
  g.fillText(TEXT.hyper.noLine, x + w / 2, y + h * 0.9);
  g.textAlign = 'left';
};

/** 전기차는 배기가스가 없다: 터널 단면 속 차 */
export const drawWhy: Draw = (g, x, y, w, h) => {
  const cx = x + w / 2;
  const cy = y + h * 0.45;
  const R = Math.min(w, h) * 0.38;
  g.strokeStyle = OR;
  g.lineWidth = 10;
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.06)';
  g.fill();
  // 차(옆모습 단순화)
  g.fillStyle = '#e9edf2';
  g.beginPath();
  g.moveTo(cx - R * 0.55, cy + R * 0.5);
  g.lineTo(cx - R * 0.5, cy + R * 0.22);
  g.quadraticCurveTo(cx - R * 0.2, cy + R * 0.02, cx + R * 0.1, cy + R * 0.02);
  g.quadraticCurveTo(cx + R * 0.45, cy + R * 0.08, cx + R * 0.55, cy + R * 0.3);
  g.lineTo(cx + R * 0.55, cy + R * 0.5);
  g.closePath();
  g.fill();
  g.fillStyle = '#10141c';
  for (const wx of [-0.3, 0.32]) {
    g.beginPath();
    g.arc(cx + R * wx, cy + R * 0.5, R * 0.12, 0, Math.PI * 2);
    g.fill();
  }
  // 배기 끝(×)
  g.strokeStyle = '#ff6a5a';
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(cx - R * 0.9, cy + R * 0.28);
  g.lineTo(cx - R * 0.7, cy + R * 0.48);
  g.moveTo(cx - R * 0.7, cy + R * 0.28);
  g.lineTo(cx - R * 0.9, cy + R * 0.48);
  g.stroke();
  g.fillStyle = '#ffffff';
  g.font = '800 30px sans-serif';
  g.textAlign = 'center';
  g.fillText(TEXT.panels.why.noExhaust, cx, y + h * 0.94);
  g.textAlign = 'left';
};

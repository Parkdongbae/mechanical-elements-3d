// 스페이스X 관 — 칸막이(x 10.3) 서쪽 면 「화성 탐사 구상」 벽 + 지구·화성 크기 비교 받침(전시대 1개).
// 벽: z −16.7…12.98, y 0.3…5.7 (29.68 × 5.4 m). 캔바 그림 두 장(mars-plain / mars-base 아래 띠)을 깔고
// 그 위에 여섯 구간 글 패널·여정 그림·반응식·비교 그림을 캔버스로 그려 한 장의 텍스처로 만든다.
// 캔버스는 가로 4096 두 장(왼쪽 반·오른쪽 반) → 메시 2개 = 그리기 2번.
// 읽는 순서: 왼쪽(북쪽) → 오른쪽(남쪽, 비행 기록실 입구 쪽).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../types';
import { FONT, roundRect, wrapText } from '../../../kit/text';
import { earth } from '../../../kit/minis';
import { TEXT } from '../data';
import { plinth, type Ctx, type Zone } from '../tech/common';

const T = TEXT.marsWall;

// 벽 자리
const FACE_X = 10.2 - 0.02;
const Z0 = -16.7;
const Y0 = 0.3;
const P = 276; // 1 m 당 픽셀
const CW = 4096; // 캔버스 한 장 가로
const CH = Math.round(5.4 * P); // 1490
const LEN = (CW * 2) / P; // 29.68 m
const HGT = CH / P;

// 구간 가로 자리(m, 벽 왼쪽 끝에서)
const S1: [number, number] = [0.3, 4.0];
const S2: [number, number] = [4.25, 9.95];
const GAP: [number, number] = [9.95, 13.9];
const S3: [number, number] = [14.15, 18.35];
const S4: [number, number] = [18.6, 21.5];
const S5: [number, number] = [21.75, 25.6];
const S6: [number, number] = [25.85, 29.45];
const SECTIONS = [S1, S2, S3, S4, S5, S6];

const m = (v: number): number => Math.round(v * P);
const PLAN = '#ffb547';
const FACT = '#5fd68a';
const ORANGE = '#ff8a4c';
const INK = '#f4f7fc';
const SOFT = '#cdd7e6';
const PANEL = 'rgba(8, 11, 18, 0.84)';

type G = CanvasRenderingContext2D;

function font(w: number, px: number): string {
  return `${w} ${px}px ${FONT}`;
}

/** 글자 뒤 숫자를 아래 첨자로 그린 화학식. 돌려주는 값 = 너비 */
function formula(g: G, f: string, x: number, y: number, px: number, draw = true): number {
  let cx = x;
  let prevLetter = false;
  for (const ch of f) {
    const digit = ch >= '0' && ch <= '9';
    const sub = digit && prevLetter;
    g.font = font(800, sub ? Math.round(px * 0.62) : px);
    if (draw) g.fillText(ch, cx, sub ? y + px * 0.42 : y);
    cx += g.measureText(ch).width;
    prevLetter = !digit;
  }
  return cx - x;
}

/** 줄바꿈(줄 머리에 온 문장 부호·닫는 괄호는 앞 줄 끝으로 붙인다) */
function wrap(g: G, text: string, w: number): string[] {
  const lines = wrapText(g, text, w).map((l) => l.trimEnd());
  for (let i = 1; i < lines.length; i++) {
    // 줄 끝의 여는 괄호는 다음 줄로
    if (lines[i - 1]!.endsWith('(') || lines[i - 1]!.endsWith('「')) {
      lines[i] = lines[i - 1]!.slice(-1) + lines[i]!;
      lines[i - 1] = lines[i - 1]!.slice(0, -1);
    }
    const mt = /^([.,)」%]+)\s*/.exec(lines[i]!);
    if (mt) {
      lines[i - 1] = lines[i - 1]! + mt[1]!;
      lines[i] = lines[i]!.slice(mt[0].length);
    }
  }
  return lines.filter((l) => l.length);
}

/** 줄바꿈 문단. 돌려주는 값 = 다음 y(draw 가 false 면 재기만) */
function para(g: G, text: string, x: number, y: number, w: number, px: number, color = SOFT, lh = 1.45, weight = 500, draw = true): number {
  g.font = font(weight, px);
  g.fillStyle = color;
  g.textBaseline = 'top';
  for (const l of wrap(g, text, w)) {
    if (draw) g.fillText(l, x, y);
    y += px * lh;
  }
  return y;
}

function panel(g: G, x0: number, y0: number, x1: number, y1: number, accent: string): void {
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.45)';
  g.shadowBlur = 30;
  g.fillStyle = PANEL;
  roundRect(g, x0, y0, x1 - x0, y1 - y0, 18);
  g.fill();
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,0.14)';
  g.lineWidth = 2;
  roundRect(g, x0, y0, x1 - x0, y1 - y0, 18);
  g.stroke();
  g.fillStyle = accent;
  roundRect(g, x0, y0, x1 - x0, 10, 5);
  g.fill();
}

function pill(g: G, text: string, x: number, y: number, color: string, px = 26, fill = false): number {
  g.font = font(800, px);
  const w = g.measureText(text).width + px * 1.1;
  const h = px * 1.55;
  roundRect(g, x, y, w, h, h / 2);
  if (fill) {
    g.fillStyle = color;
    g.fill();
  } else {
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fill();
    g.strokeStyle = color;
    g.lineWidth = 3;
    g.stroke();
  }
  g.fillStyle = fill ? '#10141c' : color;
  g.textBaseline = 'middle';
  g.fillText(text, x + px * 0.55, y + h / 2 + 1);
  g.textBaseline = 'top';
  return w;
}

/** 구간 머리: 번호 동그라미 + 제목 + 표시(구상/사실). 돌려주는 값 = 다음 y */
function heading(g: G, n: string, title: string, tag: string, tagColor: string, x: number, y: number, w: number, accent = ORANGE): number {
  const r = 38;
  g.fillStyle = accent;
  g.beginPath();
  g.arc(x + r, y + r, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#10141c';
  g.font = font(900, 48);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(n, x + r, y + r + 2);
  g.textAlign = 'left';
  let px = 66;
  g.font = font(900, px);
  while (g.measureText(title).width > w - r * 2 - 24 && px > 40) {
    px -= 2;
    g.font = font(900, px);
  }
  g.fillStyle = INK;
  g.fillText(title, x + r * 2 + 22, y + r + 2);
  g.textBaseline = 'top';
  pill(g, tag, x + r * 2 + 22, y + r * 2 + 16, tagColor, 26);
  return y + r * 2 + 16 + 26 * 1.55 + 26;
}

function arrowHead(g: G, x: number, y: number, dx: number, dy: number, s: number, color: string): void {
  const l = Math.hypot(dx, dy) || 1;
  const ux = dx / l;
  const uy = dy / l;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x + ux * s, y + uy * s);
  g.lineTo(x - ux * s * 0.6 - uy * s * 0.7, y - uy * s * 0.6 + ux * s * 0.7);
  g.lineTo(x - ux * s * 0.6 + uy * s * 0.7, y - uy * s * 0.6 - ux * s * 0.7);
  g.closePath();
  g.fill();
}

function numDot(g: G, n: number, x: number, y: number, r = 22): void {
  g.fillStyle = ORANGE;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#10141c';
  g.font = font(900, Math.round(r * 1.25));
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(n), x, y + 1);
  g.textAlign = 'left';
  g.textBaseline = 'top';
}

/** 태양 둘레 두 궤도와 호만 꼴 이동 경로(반시계 방향 공전 = 북쪽에서 본 모습) */
function orbitDiagram(g: G, cx: number, cy: number, rM: number): void {
  const L = T.s2;
  const rE = rM / 1.52; // 실제 궤도 반지름 비
  const at = (r: number, deg: number): [number, number] => [cx + r * Math.cos((deg * Math.PI) / 180), cy - r * Math.sin((deg * Math.PI) / 180)];
  const tangent = (deg: number): [number, number] => [-Math.sin((deg * Math.PI) / 180), -Math.cos((deg * Math.PI) / 180)];
  // 궤도
  const orbit = (r: number, col: string, arrows: number[]): void => {
    g.strokeStyle = col;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
    for (const a of arrows) {
      const [x, y] = at(r, a);
      const [dx, dy] = tangent(a);
      arrowHead(g, x, y, dx, dy, 16, col);
    }
  };
  orbit(rE, '#6fb2ff', [35, 215]);
  orbit(rM, '#ff8f5e', [150, 205, 20]);
  // 태양
  const sg = g.createRadialGradient(cx, cy, 0, cx, cy, 60);
  sg.addColorStop(0, '#fff6c8');
  sg.addColorStop(0.45, '#ffd04a');
  sg.addColorStop(1, 'rgba(255,190,60,0)');
  g.fillStyle = sg;
  g.beginPath();
  g.arc(cx, cy, 60, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#10141c';
  g.font = font(800, 24);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(L.sun, cx, cy + 1);
  // 이동 경로: 근일점(지구, 아래) → 원일점(화성, 위), 오른쪽 반 타원
  const a = (rE + rM) / 2;
  const b = Math.sqrt(rE * rM);
  const off = (rM - rE) / 2;
  const pt = (t: number): [number, number] => [cx + b * Math.cos(t), cy - (off + a * Math.sin(t))];
  g.strokeStyle = '#ffcf5a';
  g.lineWidth = 6;
  g.setLineDash([18, 12]);
  g.beginPath();
  for (let i = 0; i <= 80; i++) {
    const [x, y] = pt(-Math.PI / 2 + (i / 80) * Math.PI * 0.985);
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  g.setLineDash([]);
  {
    const [x, y] = pt(Math.PI / 2 - 0.03);
    arrowHead(g, x - 4, y, -1, 0.02, 20, '#ffcf5a');
  }
  // 행성 자리: 지구 출발 −90°, 화성 출발 −46°(지구보다 약 44° 앞), 화성 도착 90°, 지구 도착 165°
  const planet = (r: number, deg: number, rad: number, col: string, solid: boolean): [number, number] => {
    const [x, y] = at(r, deg);
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    if (solid) {
      g.fillStyle = col;
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.8)';
      g.lineWidth = 2.5;
      g.stroke();
    } else {
      g.fillStyle = 'rgba(8,11,18,0.9)';
      g.fill();
      g.setLineDash([6, 5]);
      g.strokeStyle = col;
      g.lineWidth = 4;
      g.stroke();
      g.setLineDash([]);
    }
    return [x, y];
  };
  const eD = planet(rE, -90, 22, '#3f8cff', true);
  const eA = planet(rE, 165, 20, '#6fb2ff', false);
  const mD = planet(rM, -46, 18, '#ff8f5e', false);
  const mA = planet(rM, 90, 18, '#e8582c', true);
  const label = (t: string, x: number, y: number, col: string, align: CanvasTextAlign): void => {
    g.font = font(800, 27);
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(8,11,18,0.9)';
    g.strokeText(t, x, y);
    g.fillStyle = col;
    g.fillText(t, x, y);
  };
  label(L.earthDep, eD[0], eD[1] + 50, '#9cc9ff', 'center');
  label(L.earthArr, eA[0] + 34, eA[1] - 30, '#9cc9ff', 'left');
  label(L.marsDep, mD[0] + 28, mD[1] + 34, '#ffb08a', 'left');
  label(L.marsArr, mA[0], mA[1] - 42, '#ffb08a', 'center');
  // 궤도 이름
  {
    const [x, y] = at(rE, 128);
    label(L.earthOrbit, x + 18, y + 26, '#6fb2ff', 'left');
    const [x2, y2] = at(rM, 232);
    label(L.marsOrbit, x2 - 6, y2 + 30, '#ff8f5e', 'center');
  }
  // 단계 번호: ① 지구 곁(궤도에서 재보급) ② 출발점 ③ 가는 길 가운데 ④ 화성 도착
  numDot(g, 1, eD[0] - 56, eD[1] - 6);
  {
    const [x, y] = pt(-Math.PI / 2 + 0.28);
    numDot(g, 2, x + 30, y + 22);
    const [x3, y3] = pt(0);
    numDot(g, 3, x3 + 36, y3);
  }
  numDot(g, 4, mA[0] - 48, mA[1] + 10);
  g.textAlign = 'left';
  g.textBaseline = 'top';
}

/** 구 그림(빛 받은 공) */
function globe(g: G, x: number, y: number, r: number, c0: string, c1: string, c2: string): void {
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  gr.addColorStop(0, c0);
  gr.addColorStop(0.55, c1);
  gr.addColorStop(1, c2);
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function check(g: G, x: number, y: number, s: number, col: string): void {
  g.strokeStyle = col;
  g.lineWidth = s * 0.22;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x, y + s * 0.5);
  g.lineTo(x + s * 0.38, y + s * 0.85);
  g.lineTo(x + s, y + s * 0.1);
  g.stroke();
  g.lineCap = 'butt';
}

function ring(g: G, x: number, y: number, s: number, col: string): void {
  g.strokeStyle = col;
  g.lineWidth = s * 0.18;
  g.beginPath();
  g.arc(x + s / 2, y + s / 2, s * 0.4, 0, Math.PI * 2);
  g.stroke();
}

/** 벽 전체(가로 2·CW) 그리기. ox = 이 캔버스의 왼쪽 끝(픽셀) */
function drawWall(g: G, ox: number, plain: HTMLImageElement | null, base: HTMLImageElement | null): void {
  g.setTransform(1, 0, 0, 1, -ox, 0);
  g.textBaseline = 'top';
  // 바탕 그림
  const half = CW;
  if (plain) g.drawImage(plain, 0, 137, 2048, 745, 0, 0, half, CH);
  else {
    const bg = g.createLinearGradient(0, 0, 0, CH);
    bg.addColorStop(0, '#d98a4a');
    bg.addColorStop(1, '#7a3218');
    g.fillStyle = bg;
    g.fillRect(0, 0, half, CH);
  }
  // mars-base: 아래 띠만(위쪽 하늘의 크게 그린 달 두 개는 잘라 냄)
  if (base) g.drawImage(base, 0, 1024 - 745, 2048, 745, half, 0, half, CH);
  else {
    const bg = g.createLinearGradient(0, 0, 0, CH);
    bg.addColorStop(0, '#5a4a78');
    bg.addColorStop(1, '#6a2a18');
    g.fillStyle = bg;
    g.fillRect(half, 0, half, CH);
  }
  // 두 그림 이음매를 부드럽게
  const seam = g.createLinearGradient(half - 60, 0, half + 60, 0);
  seam.addColorStop(0, 'rgba(20,10,8,0)');
  seam.addColorStop(0.5, 'rgba(20,10,8,0.55)');
  seam.addColorStop(1, 'rgba(20,10,8,0)');
  g.fillStyle = seam;
  g.fillRect(half - 60, 0, 120, CH);

  const pad = 46;
  const top = m(0.22);
  /** 글 높이를 먼저 재어(투명하게 한 번 그려) 패널을 맞춘 뒤 다시 그린다 */
  const section = (s: [number, number], minBottom: number, content: (x: number, w: number, y: number) => number): void => {
    const x0 = m(s[0]);
    const x1 = m(s[1]);
    const a = g.globalAlpha;
    g.globalAlpha = 0;
    const end = content(x0 + pad, x1 - x0 - pad * 2, top + pad);
    g.globalAlpha = a;
    panel(g, x0, top, x1, Math.max(m(minBottom), end + pad - 6), ORANGE);
    content(x0 + pad, x1 - x0 - pad * 2, top + pad);
  };
  /** 안쪽 상자: 글을 재고 상자를 그린 뒤 글 */
  const box = (x: number, y: number, w: number, fill: string, stroke: string | null, content: (yy: number) => number): number => {
    const a = g.globalAlpha;
    g.globalAlpha = 0;
    const end = content(y);
    g.globalAlpha = a;
    g.fillStyle = fill;
    roundRect(g, x, y, w, end - y, 14);
    g.fill();
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = 3;
      roundRect(g, x, y, w, end - y, 14);
      g.stroke();
    }
    content(y);
    return end;
  };

  // ── 1. 왜 화성인가(+ 벽 제목)
  section(S1, 3.6, (x, w, y) => {
    g.font = font(800, 30);
    g.fillStyle = ORANGE;
    g.fillText(T.heroKicker, x, y);
    y += 50;
    let px = 112;
    g.font = font(900, px);
    while (g.measureText(T.heroTitle).width > w && px > 70) {
      px -= 4;
      g.font = font(900, px);
    }
    g.fillStyle = INK;
    g.fillText(T.heroTitle, x, y);
    y += px * 1.18;
    y = para(g, T.heroSub, x, y, w, 32, SOFT, 1.4, 600);
    y += 10;
    let tx = x;
    tx += pill(g, T.tagPlan, tx, y, PLAN, 24) + 14;
    pill(g, T.tagFact, tx, y, FACT, 24);
    y += 24 * 1.55 + 28;
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.fillRect(x, y, w, 3);
    y += 30;
    y = heading(g, T.s1.n, T.s1.title, T.s1.tag, PLAN, x, y, w);
    for (const p of T.s1.body) y = para(g, p, x, y, w, 35, SOFT, 1.42) + 12;
    return y;
  });

  // ── 2. 가는 길(여정 그림 + 네 단계 띠)
  section(S2, 4.95, (x, w, y0) => {
    let y = heading(g, T.s2.n, T.s2.title, T.s2.tag, PLAN, x, y0, w);
    const dW = 780;
    const rM = 300;
    orbitDiagram(g, x + dW / 2 + 10, y + rM + 50, rM);
    // 오른쪽 범례
    const lx = x + dW + 40;
    const lw = x + w - lx;
    let ly = y + 30;
    const L = T.s2;
    const legend = (draw: (cx: number, cy: number) => void, t: string): void => {
      draw(lx + 22, ly + 20);
      g.font = font(700, 30);
      g.fillStyle = INK;
      g.textBaseline = 'middle';
      g.fillText(t, lx + 64, ly + 20);
      g.textBaseline = 'top';
      ly += 60;
    };
    const dot = (col: string, solid: boolean) => (cx: number, cy: number): void => {
      g.beginPath();
      g.arc(cx, cy, 16, 0, Math.PI * 2);
      if (solid) {
        g.fillStyle = col;
        g.fill();
      } else {
        g.fillStyle = 'rgba(8,11,18,0.9)';
        g.fill();
        g.setLineDash([5, 4]);
        g.strokeStyle = col;
        g.lineWidth = 4;
        g.stroke();
        g.setLineDash([]);
      }
    };
    legend(dot('#3f8cff', true), L.earthDep);
    legend(dot('#6fb2ff', false), L.earthArr);
    legend(dot('#ff8f5e', false), L.marsDep);
    legend(dot('#e8582c', true), L.marsArr);
    legend((cx, cy) => {
      g.strokeStyle = '#ffcf5a';
      g.lineWidth = 6;
      g.setLineDash([12, 8]);
      g.beginPath();
      g.moveTo(cx - 22, cy);
      g.lineTo(cx + 14, cy);
      g.stroke();
      g.setLineDash([]);
      arrowHead(g, cx + 16, cy, 1, 0, 14, '#ffcf5a');
    }, L.path);
    legend((cx, cy) => {
      // 반시계 방향으로 도는 작은 원 화살표
      g.strokeStyle = '#cdd7e6';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(cx, cy, 15, Math.PI * 0.2, -Math.PI * 1.4, true);
      g.stroke();
      const a = -Math.PI * 1.4;
      arrowHead(g, cx + 15 * Math.cos(a), cy + 15 * Math.sin(a), Math.sin(a), -Math.cos(a), 11, '#cdd7e6');
    }, L.spin);
    ly += 14;
    ly = para(g, L.note, lx, ly, lw, 30, SOFT, 1.45, 500);
    ly += 14;
    para(g, L.scale, lx, ly, lw, 26, '#8fa0b8', 1.4, 600);
    // 네 단계 띠
    const sy = y + rM * 2 + 120;
    const gap = 34;
    const cw = (w - gap * 3) / 4;
    const ch = m(4.95) - pad - sy;
    T.s2.steps.forEach((s, i) => {
      const cx = x + i * (cw + gap);
      g.fillStyle = 'rgba(255,255,255,0.06)';
      roundRect(g, cx, sy, cw, ch, 14);
      g.fill();
      g.strokeStyle = 'rgba(255,138,76,0.55)';
      g.lineWidth = 2;
      roundRect(g, cx, sy, cw, ch, 14);
      g.stroke();
      numDot(g, i + 1, cx + 34, sy + 36, 22);
      let yy = para(g, s.t, cx + 66, sy + 18, cw - 80, 31, INK, 1.28, 800);
      yy = Math.max(yy, sy + 66) + 10;
      para(g, s.d, cx + 20, yy, cw - 36, 28, SOFT, 1.4, 500);
      if (i < 3) arrowHead(g, cx + cw + gap / 2 + 2, sy + 36, 1, 0, 14, ORANGE);
    });
    return sy + ch;
  });

  // ── 그림 틈: 로켓 두 대(상상도 표시)
  {
    g.font = font(800, 27);
    const t = T.rocketsTag;
    const w = g.measureText(t).width + 40;
    const cx = m((GAP[0] + GAP[1]) / 2);
    const y = m(4.55);
    g.fillStyle = 'rgba(8,11,18,0.78)';
    roundRect(g, cx - w / 2, y, w, 50, 25);
    g.fill();
    g.fillStyle = '#ffe2c8';
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillText(t, cx, y + 26);
    g.textAlign = 'left';
    g.textBaseline = 'top';
  }

  // ── 3. 화성에서 연료 만들기
  section(S3, 4.0, (x, w, y0) => {
    let y = heading(g, T.s3.n, T.s3.title, T.s3.tag, PLAN, x, y0, w);
    for (const p of T.s3.body) y = para(g, p, x, y, w, 32, SOFT, 1.42) + 8;
    y += 12;
    const chip = (f: string, lab: string, cx: number, cy: number, col: string): number => {
      const fw = formula(g, f, 0, 0, 48, false);
      const bw = Math.max(fw + 40, 150);
      g.fillStyle = col;
      roundRect(g, cx, cy, bw, 72, 12);
      g.fill();
      g.fillStyle = '#0d1118';
      g.textBaseline = 'top';
      formula(g, f, cx + (bw - fw) / 2, cy + 10, 48);
      g.font = font(700, 25);
      g.fillStyle = SOFT;
      g.textAlign = 'center';
      g.fillText(lab, cx + bw / 2, cy + 82);
      g.textAlign = 'left';
      return bw;
    };
    const op = (s: string, cx: number, cy: number): number => {
      g.font = font(900, 44);
      g.fillStyle = INK;
      g.textBaseline = 'middle';
      g.fillText(s, cx, cy + 36);
      g.textBaseline = 'top';
      return g.measureText(s).width;
    };
    const COLS: Record<string, string> = { CO2: '#c9b8a6', H2: '#9fd6ff', CH4: '#ffb56b', H2O: '#7fc4ff', O2: '#9fe6b4' };
    const colOf = (f: string): string => COLS[f.replace(/^\d+/, '')] ?? '#ddd';
    const reaction = (r: typeof T.s3.r1, yy: number): number => {
      g.font = font(800, 31);
      g.fillStyle = PLAN;
      g.fillText(r.name, x, yy);
      const nw = g.measureText(r.name).width;
      g.font = font(600, 26);
      g.fillStyle = '#9fb0c8';
      g.fillText(r.cond, x + nw + 18, yy + 4);
      yy += 50;
      let cx = x;
      let k = 0;
      r.lhs.forEach((f, i) => {
        if (i) cx += op('+', cx + 10, yy) + 20;
        cx += chip(f, r.labels[k++]!, cx, yy, colOf(f));
      });
      cx += 14;
      g.strokeStyle = INK;
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(cx, yy + 36);
      g.lineTo(cx + 54, yy + 36);
      g.stroke();
      arrowHead(g, cx + 60, yy + 36, 1, 0, 14, INK);
      cx += 84;
      r.rhs.forEach((f, i) => {
        if (i) cx += op('+', cx + 10, yy) + 20;
        cx += chip(f, r.labels[k++]!, cx, yy, colOf(f));
      });
      return yy + 132;
    };
    y = reaction(T.s3.r1, y);
    y = reaction(T.s3.r2, y);
    y = para(g, T.s3.loop, x, y, w, 29, SOFT, 1.4, 500);
    y = para(g, T.s3.fuel, x, y + 4, w, 29, '#ffd2a8', 1.4, 700);
    y = para(g, T.s3.plant, x, y + 4, w, 31, PLAN, 1.4, 800) + 16;
    // MOXIE: 이미 이뤄진 실증(초록)
    return box(x, y, w, 'rgba(95,214,138,0.10)', FACT, (by) => {
      const tw = pill(g, T.s3.moxie.tag, x + 22, by + 20, FACT, 26, true);
      g.font = font(900, 36);
      g.fillStyle = INK;
      g.textBaseline = 'middle';
      g.fillText(T.s3.moxie.title, x + 22 + tw + 18, by + 20 + 21);
      g.textBaseline = 'top';
      let yy = by + 84;
      for (const p of T.s3.moxie.body) yy = para(g, p, x + 24, yy, w - 48, 28, SOFT, 1.4) + 4;
      return yy + 18;
    });
  });

  // ── 4. 기지·자급 도시(그림이 보이게 머리는 위, 글은 아래)
  {
    const x0 = m(S4[0]);
    const x1 = m(S4[1]);
    const x = x0 + pad;
    const w = x1 - x0 - pad * 2;
    panel(g, x0, top, x1, m(1.2), ORANGE);
    heading(g, T.s4.n, T.s4.title, T.s4.tag, PLAN, x, top + 34, w);
    // 상상도 표시
    pill(g, T.baseTag, x0 + 6, m(1.32), '#ffe2c8', 24, false);
    // 글 높이를 먼저 재어 패널을 맞춘다(아래 끝 y 5.15 m)
    let need = 0;
    for (const p of T.s4.body) need = para(g, p, x, need, w, 31, SOFT, 1.42, 500, false) + 12;
    const py = m(5.15) - need - 70;
    panel(g, x0, py, x1, m(5.15), ORANGE);
    let y = py + 40;
    for (const p of T.s4.body) y = para(g, p, x, y, w, 31, SOFT, 1.42) + 12;
  }

  // ── 5. 지구와 화성 견주기
  section(S5, 4.0, (x, w, y0) => {
    let y = heading(g, T.s5.n, T.s5.title, T.s5.tag, FACT, x, y0, w);
    // 같은 비율 구: 지름 12,742 : 6,779
    const rE = 150;
    const rMs = Math.round((rE * 6779) / 12742);
    const gy = y + rE + 6;
    const ex = x + 40 + rE;
    const mx = ex + rE + 120 + rMs;
    const my = gy + rE - rMs;
    globe(g, ex, gy, rE, '#bfe3ff', '#2f7fd8', '#0b2a5c');
    // 지구: 대륙 흉내(옅은 초록 얼룩)·극 얼음
    g.save();
    g.beginPath();
    g.arc(ex, gy, rE, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = 'rgba(110,190,110,0.55)';
    for (const [dx, dy, rx, ry, a] of [[-50, -40, 55, 34, 0.4], [40, 30, 40, 60, -0.3], [-20, 70, 30, 18, 0.2], [70, -70, 30, 20, 0.6]] as const) {
      g.beginPath();
      g.ellipse(ex + dx, gy + dy, rx, ry, a, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.beginPath();
    g.ellipse(ex, gy - rE + 8, 70, 16, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
    globe(g, mx, my, rMs, '#ffcf9e', '#c8562a', '#4a1708');
    g.save();
    g.beginPath();
    g.arc(mx, my, rMs, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = 'rgba(70,20,8,0.45)';
    g.beginPath();
    g.ellipse(mx - 10, my + 6, 40, 16, 0.3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.beginPath();
    g.ellipse(mx, my - rMs + 5, 26, 8, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // 같은 바닥선
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(x, gy + rE + 2, mx + rMs + 30 - x, 2);
    g.textAlign = 'center';
    g.font = font(900, 36);
    g.fillStyle = INK;
    g.fillText(T.s5.earth, ex, gy + rE + 14);
    g.fillText(T.s5.mars, mx, gy + rE + 14);
    g.font = font(600, 26);
    g.fillStyle = SOFT;
    g.fillText(T.s5.earthD, ex, gy + rE + 58);
    g.fillText(T.s5.marsD, mx, gy + rE + 58);
    g.textAlign = 'left';
    // 오른쪽 짧은 설명
    const nx = mx + rMs + 40;
    para(g, T.s5.sizeNote, nx, gy - 60, x + w - nx, 28, SOFT, 1.42, 600);
    y = gy + rE + 108;
    // 표
    const c0 = w * 0.3;
    const c1 = w * 0.33;
    const rowH = 58;
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(x, y, w, rowH);
    g.font = font(800, 28);
    T.s5.head.forEach((h, i) => {
      g.fillStyle = i === 1 ? '#9cc9ff' : i === 2 ? '#ffb08a' : '#9fb0c8';
      g.textBaseline = 'middle';
      g.fillText(h, x + 16 + (i === 0 ? 0 : i === 1 ? c0 : c0 + c1), y + rowH / 2);
    });
    y += rowH;
    T.s5.rows.forEach((r, k) => {
      if (k % 2) {
        g.fillStyle = 'rgba(255,255,255,0.04)';
        g.fillRect(x, y, w, rowH);
      }
      r.forEach((cell, i) => {
        let px = i === 0 ? 28 : 30;
        g.font = font(i === 0 ? 700 : 600, px);
        g.fillStyle = i === 0 ? '#9fb0c8' : INK;
        const cx = x + 16 + (i === 0 ? 0 : i === 1 ? c0 : c0 + c1);
        const maxW = (i === 0 ? c0 : i === 1 ? c1 : w - c0 - c1) - 24;
        while (g.measureText(cell).width > maxW && px > 18) {
          px -= 1;
          g.font = font(i === 0 ? 700 : 600, px);
        }
        g.textBaseline = 'middle';
        g.fillText(cell, cx, y + rowH / 2);
      });
      y += rowH;
    });
    g.textBaseline = 'top';
    y += 20;
    for (const n of T.s5.notes) {
      g.fillStyle = ORANGE;
      g.beginPath();
      g.arc(x + 8, y + 19, 6, 0, Math.PI * 2);
      g.fill();
      y = para(g, n, x + 26, y, w - 26, 29, SOFT, 1.38) + 5;
    }
    return y;
  });

  // ── 6. 지금 어디까지 왔나(이뤄진 일 / 아직 안 된 일 나란히 + 어려운 점)
  section(S6, 4.0, (x, w, y0) => {
    let y = heading(g, T.s6.n, T.s6.title, T.s6.tag, FACT, x, y0, w);
    const colGap = 30;
    const cw = (w - colGap) / 2;
    const col = (title: string, items: string[], cx: number, color: string, done: boolean): number => {
      g.fillStyle = done ? 'rgba(95,214,138,0.12)' : 'rgba(255,181,71,0.10)';
      roundRect(g, cx, y, cw, 60, 10);
      g.fill();
      g.font = font(900, 32);
      g.fillStyle = color;
      g.textBaseline = 'middle';
      g.fillText(title, cx + 18, y + 31);
      g.textBaseline = 'top';
      let yy = y + 80;
      for (const it of items) {
        if (done) check(g, cx + 6, yy + 5, 24, color);
        else ring(g, cx + 6, yy + 5, 24, color);
        yy = para(g, it, cx + 42, yy, cw - 44, 28, INK, 1.34, 600) + 12;
      }
      return yy;
    };
    const ya = col(T.s6.doneTitle, T.s6.done, x, FACT, true);
    const yb = col(T.s6.notYetTitle, T.s6.notYet, x + cw + colGap, PLAN, false);
    g.fillStyle = 'rgba(255,255,255,0.14)';
    g.fillRect(x + cw + colGap / 2 - 1, y, 2, Math.max(ya, yb) - y);
    y = Math.max(ya, yb) + 6;
    y = para(g, T.s6.order, x, y, w, 28, '#ffd2a8', 1.4, 700) + 18;
    // 어려운 점
    return box(x, y, w, 'rgba(255,255,255,0.06)', null, (by) => {
      g.font = font(900, 32);
      g.fillStyle = INK;
      g.fillText(T.s6.hardTitle, x + 20, by + 18);
      let yy = by + 70;
      for (const h of T.s6.hard) {
        g.fillStyle = '#9fb0c8';
        g.beginPath();
        g.arc(x + 28, yy + 17, 6, 0, Math.PI * 2);
        g.fill();
        yy = para(g, h, x + 46, yy, w - 66, 28, SOFT, 1.38) + 6;
      }
      return yy + 14;
    });
  });
  g.setTransform(1, 0, 0, 1, 0, 0);
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
}

/** 화성 겉모습(작은 캔버스 텍스처) */
function marsTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#b5532a';
  g.fillRect(0, 0, W, H);
  let s = 7;
  const rnd = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 260; i++) {
    const x = rnd() * W;
    const y = H * 0.15 + rnd() * H * 0.7;
    const r = 4 + rnd() * 26;
    g.fillStyle = rnd() < 0.5 ? `rgba(90,30,12,${0.15 + rnd() * 0.3})` : `rgba(230,140,80,${0.1 + rnd() * 0.25})`;
    g.beginPath();
    g.ellipse(x, y, r * 1.6, r, rnd() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = 'rgba(245,240,235,0.95)';
  g.fillRect(0, 0, W, 14);
  g.fillRect(0, H - 10, W, 10);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 전시대 체험: 구간을 골라 카메라를 그 앞으로 옮기고 글을 크게 보여 준다 */
class MarsExp implements Experience {
  enter(x: ExperienceCtx): void {
    const S = T.station;
    x.panel.title(S.title, TEXT.asOf);
    x.panel.text(S.intro);
    let box: HTMLElement | null = null;
    const show = (i: number): void => {
      if (!box) return;
      box.replaceChildren(...sectionText(i).map((t) => {
        const p = document.createElement('p');
        p.textContent = t;
        return p;
      }));
      const [a, b] = SECTIONS[i]!;
      const z = Z0 + (a + b) / 2;
      const wdt = b - a;
      // 조작 칸이 화면 오른쪽(폰 세로는 아래)을 가리므로 구간이 남은 자리에 오게 비켜 본다
      const narrow = window.innerWidth < 760 && window.innerHeight > window.innerWidth;
      const d = narrow ? Math.max(5.5, wdt * 1.9 + 1.2) : Math.max(4.2, wdt * 1.25 + 1.2);
      const dz = narrow ? 0 : wdt * 0.24;
      const ty = narrow ? 1.6 : 2.95;
      x.focus({ pos: [FACE_X - d, 2.95, z + dz], target: [FACE_X, ty, z + dz] }, 1.0);
    };
    x.panel.choices(S.picks, show, 0);
    box = x.panel.text(['']);
    x.panel.text(S.globes, 'mk-exp-note');
    show(0);
  }
  update(): void {}
  exit(): void {}
}

/** 조작 칸에 보일 구간 글(벽과 같은 글) */
function sectionText(i: number): string[] {
  const sub = (f: string): string => f.replace(/([A-Za-z])(\d)/g, (_, a: string, d: string) => a + '₀₁₂₃₄₅₆₇₈₉'[Number(d)]!);
  const head = (n: string, t: string, tag: string): string => `${n}. ${t} (${tag})`;
  switch (i) {
    case 0:
      return [head(T.s1.n, T.s1.title, T.s1.tag), ...T.s1.body];
    case 1:
      return [head(T.s2.n, T.s2.title, T.s2.tag), ...T.s2.steps.map((s, k) => `${k + 1}) ${s.t}: ${s.d}`), T.s2.note, T.s2.scale];
    case 2: {
      const r = (x: typeof T.s3.r1): string => `${x.name}: ${x.lhs.map(sub).join(' + ')} → ${x.rhs.map(sub).join(' + ')} (${x.cond})`;
      return [head(T.s3.n, T.s3.title, T.s3.tag), ...T.s3.body, r(T.s3.r1), r(T.s3.r2), T.s3.loop, T.s3.fuel, T.s3.plant, `${T.s3.moxie.tag} — ${T.s3.moxie.title}: ${T.s3.moxie.body.join(' ')}`];
    }
    case 3:
      return [head(T.s4.n, T.s4.title, T.s4.tag), ...T.s4.body, T.baseTag];
    case 4:
      return [head(T.s5.n, T.s5.title, T.s5.tag), `${T.s5.earth} ${T.s5.earthD} · ${T.s5.mars} ${T.s5.marsD}`, ...T.s5.rows.map((r) => `${r[0]}: ${T.s5.earth} ${r[1]} / ${T.s5.mars} ${r[2]}`), ...T.s5.notes];
    default:
      return [head(T.s6.n, T.s6.title, T.s6.tag), `${T.s6.doneTitle}: ${T.s6.done.join(' · ')}`, `${T.s6.notYetTitle}: ${T.s6.notYet.join(' · ')}`, T.s6.order, `${T.s6.hardTitle}: ${T.s6.hard.join(' ')}`];
  }
}

export function buildMars(c: Ctx): Zone {
  const kit = c.kit;
  let alive = true;
  // 벽화 두 장(왼쪽 반, 오른쪽 반)
  const canv: HTMLCanvasElement[] = [];
  const texs: THREE.CanvasTexture[] = [];
  const paint = (plain: HTMLImageElement | null, base: HTMLImageElement | null): void => {
    canv.forEach((cv, i) => drawWall(cv.getContext('2d')!, i * CW, plain, base));
    texs.forEach((t) => (t.needsUpdate = true));
  };
  for (let i = 0; i < 2; i++) {
    const cv = document.createElement('canvas');
    cv.width = CW;
    cv.height = CH;
    canv.push(cv);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    texs.push(tex);
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false });
    mat.color.setScalar(kit.bright ? 0.96 : 0.86);
    const w = LEN / 2;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, HGT), mat);
    mesh.rotation.y = -Math.PI / 2; // 서쪽(−x)을 본다, 그림 왼쪽 = 북쪽
    mesh.position.set(FACE_X, Y0 + HGT / 2, Z0 + w * i + w / 2);
    mesh.userData.noAO = true;
    kit.root.add(mesh);
  }
  paint(null, null);
  void Promise.all([loadImage('/musk/bg/mars-plain.jpg'), loadImage('/musk/bg/mars-base.jpg'), document.fonts?.ready]).then(([plain, base]) => {
    if (alive) paint(plain, base);
  });
  // 벽화 위아래 빛 띠(정적 묶음에 합쳐진다)
  for (const y of [Y0 - 0.04, Y0 + HGT + 0.04]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, LEN + 0.2), c.M.glow);
    s.position.set(FACE_X - 0.02, y, Z0 + LEN / 2);
    c.statics.add(s);
  }

  // 지구·화성 크기 비교 받침(지름 비 12,742 : 6,779) = 「화성 탐사 구상」 전시대
  const px = 7.6;
  const pz = 5.2;
  const ph = 0.95;
  plinth(c, px, pz, 0.62, ph);
  const obj = new THREE.Group();
  const rE = 0.3;
  const rM = (rE * 6779) / 12742;
  const e = earth(rE);
  e.object.position.set(0, rE + 0.02, -0.2);
  if (kit.bright) e.object.children[2]!.visible = false; // 가산 혼합 대기 빛은 밝은 바탕에서 뿌옇다
  const marsMat = new THREE.MeshStandardMaterial({ map: marsTexture(), roughness: 0.85, metalness: 0, emissive: 0x2a0c04, emissiveIntensity: kit.bright ? 0.2 : 0.6 });
  const mars = new THREE.Mesh(new THREE.SphereGeometry(rM, 48, 32), marsMat);
  mars.position.set(0, rM + 0.02, 0.34);
  obj.add(e.object, mars);
  obj.position.y = ph;
  kit.station({
    id: 'mars-vision',
    title: T.station.title,
    pos: [px, pz],
    object: obj,
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 2.6,
    bubbleY: ph + 0.9,
    verb: T.station.verb,
    experience: new MarsExp()
  });
  return {
    stations: 1,
    update(_dt: number, t: number): void {
      e.tick?.(t, _dt);
      mars.rotation.y = t * 0.08;
    },
    dispose(): void {
      alive = false;
    }
  };
}

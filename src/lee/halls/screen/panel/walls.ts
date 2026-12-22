// 벽 패널 넷(글은 PANEL.walls): 다음 세대 북쪽 벽 — 액정 화면의 층 · 화면이 바뀐 길(연표), 지금 구역 — 화소 하나의 단면(북쪽 벽) · 빛 섞기 표(동쪽 벽).
// 도해는 코드로 그린다(textBaseline 지정). 패널 합치기는 관(index.ts)이 mergeKitPanels 로 한다.

import type { Ctx } from '../common';
import { SCREEN_COLOR } from '../common';
import { FONT } from '../../../../musk/kit/text';
import { PANEL } from '../data';
import { LCD_POS } from './lcd';
import { OLED_POS } from './oled';
import { WALL_X } from './pixel';

const NORTH_Z = -13.94;
const EAST_X = 22.94;

function label(g: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, color: string, align: CanvasTextAlign = 'left'): void {
  g.font = `800 ${px}px ${FONT}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(s, x, y);
}

/** 액정 화면의 층: 아래에서 위로 다섯 층 + 빛 화살 */
function drawLcd(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const names = PANEL.walls.lcd.layers;
  const cols = ['#fff3cf', '#7f8b9c', '#c9a8ff', '#e27a7a', '#7f8b9c'];
  const n = names.length;
  const lh = Math.min(46, (h - 20) / n - 8);
  const bw = w * 0.5;
  for (let i = 0; i < n; i++) {
    const yy = y + h - 10 - (i + 1) * (lh + 8);
    g.fillStyle = cols[i]!;
    g.fillRect(x, yy, bw, lh);
    label(g, names[i]!, x + bw + 24, yy + lh / 2, 28, '#e6eef8');
  }
  // 빛 화살(아래 → 위)
  g.strokeStyle = '#ffd36b';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(x + bw * 0.5, y + h - 14);
  g.lineTo(x + bw * 0.5, y + 14);
  g.stroke();
  g.fillStyle = '#ffd36b';
  g.beginPath();
  g.moveTo(x + bw * 0.5, y + 2);
  g.lineTo(x + bw * 0.5 - 14, y + 26);
  g.lineTo(x + bw * 0.5 + 14, y + 26);
  g.fill();
}

/** 화면이 바뀐 길: 연표 띠 */
function drawTime(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const ev = PANEL.walls.nextTime.events;
  const n = ev.length;
  const ly = y + 34;
  g.strokeStyle = '#7f9bc0';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(x, ly);
  g.lineTo(x + w, ly);
  g.stroke();
  const step = w / n;
  ev.forEach((e, i) => {
    const cx = x + step * i + step / 2;
    const next = Number(e.y) >= 1987;
    g.fillStyle = next ? '#4f7dff' : '#c89b45';
    g.beginPath();
    g.arc(cx, ly, 11, 0, Math.PI * 2);
    g.fill();
    label(g, e.y, cx, ly + 36, 28, '#ffffff', 'center');
    // 짧은 글(띄어쓰기로 줄바꿈)
    g.font = `700 19px ${FONT}`;
    const words = e.t.split(' ');
    // 한 낱말이 칸보다 넓으면 옆 칸 글과 겹치므로 글자를 줄인다
    const widest = Math.max(...words.map((wd) => g.measureText(wd).width));
    if (widest > step - 10) g.font = `700 ${Math.floor((19 * (step - 10)) / widest)}px ${FONT}`;
    g.fillStyle = '#c9d3e2';
    g.textAlign = 'center';
    g.textBaseline = 'top';
    let line = '';
    let yy = ly + 62;
    for (const wd of words) {
      const t = line ? `${line} ${wd}` : wd;
      if (g.measureText(t).width > step - 10 && line) {
        g.fillText(line, cx, yy);
        yy += 25;
        line = wd;
      } else line = t;
      if (yy > y + h - 24) break;
    }
    if (line && yy <= y + h - 24) g.fillText(line, cx, yy);
  });
}

/** 빛 섞기: 세 빛 원이 겹치는 곳(더하면 밝아짐) */
function drawMix(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  g.fillStyle = '#000000';
  g.fillRect(x, y, w, h);
  const r = Math.min(w, h) * 0.3;
  const cx = x + w * 0.5;
  const cy = y + h * 0.52;
  g.save();
  g.globalCompositeOperation = 'lighter';
  const circ = (dx: number, dy: number, c: string): void => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
    g.fill();
  };
  circ(0, -r * 0.55, '#ff0000');
  circ(-r * 0.55, r * 0.4, '#00ff00');
  // 순수한 파랑(#0000ff)은 어두운 전시장에서 검은 바탕에 묻혀서 조금 밝은 파랑(셋이 겹치면 여전히 흰색)
  circ(r * 0.55, r * 0.4, '#2f5bff');
  g.restore();
  const N = PANEL.walls.mix.names;
  label(g, N[0]!, cx, cy - r * 1.15, 24, '#ffffff', 'center');
  label(g, N[1]!, cx - r * 1.35, cy + r * 0.9, 24, '#ffffff', 'center');
  label(g, N[2]!, cx + r * 1.35, cy + r * 0.9, 24, '#ffffff', 'center');
  label(g, N[3]!, cx, cy + r * 0.05, 22, '#1b2230', 'center');
}

/** 화소 하나의 단면: 켜짐 / 꺼짐 (+ 액정은 뒤의 빛을 막음) */
function drawOled(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const L = PANEL.walls.oled.labels;
  const col = w / 3;
  const draw = (i: number, kind: 'on' | 'off' | 'lcd'): void => {
    const ox = x + col * i + 16;
    const cw = col - 32;
    const by = y + h - 50;
    // 층(아래 → 위)
    const layers = kind === 'lcd' ? ['#fff3cf', '#7f8b9c', '#2a2f3a', '#7f8b9c'] : ['#9fc4e6', kind === 'on' ? '#ffd36b' : '#2a2f3a', '#d8ecff'];
    const lh = 22;
    layers.forEach((c, k) => {
      g.fillStyle = c;
      g.fillRect(ox, by - (k + 1) * (lh + 6), cw, lh);
    });
    const top = by - layers.length * (lh + 6);
    if (kind === 'on') {
      g.fillStyle = 'rgba(255,220,120,0.8)';
      g.fillRect(ox + cw * 0.35, top - 70, cw * 0.3, 64);
    } else if (kind === 'lcd') {
      g.fillStyle = 'rgba(255,240,200,0.18)';
      g.fillRect(ox + cw * 0.42, top - 70, cw * 0.16, 64);
    }
    label(g, L[i]!, ox + cw / 2, by + 26, 22, '#e6eef8', 'center');
  };
  draw(0, 'on');
  draw(1, 'off');
  draw(2, 'lcd');
}

export function buildWalls(c: Ctx): void {
  const W = PANEL.walls;
  c.kit.panel({ title: W.lcd.title, body: `${W.lcd.body}\n${W.lcd.note}`, kicker: W.lcd.kicker, color: SCREEN_COLOR, pos: [LCD_POS[0] - 2.6, NORTH_Z], width: 3.2, ratio: 0.9, y: 2.6, drawAt: 'bottom', draw: drawLcd });
  c.kit.panel({ title: W.nextTime.title, body: W.nextTime.note, kicker: W.nextTime.kicker, color: SCREEN_COLOR, pos: [LCD_POS[0] + 2.6, NORTH_Z], width: 4.6, ratio: 0.66, y: 2.6, drawAt: 'bottom', draw: drawTime });
  c.kit.panel({ title: W.oled.title, body: `${W.oled.body}\n${W.oled.note}`, kicker: W.oled.kicker, color: SCREEN_COLOR, pos: [OLED_POS[0] - 1.4, NORTH_Z], width: 3.2, ratio: 0.9, y: 2.6, drawAt: 'bottom', draw: drawOled });
  c.kit.panel({ title: W.mix.title, body: `${W.mix.body}\n${W.mix.note}`, kicker: W.mix.kicker, color: SCREEN_COLOR, pos: [EAST_X, 5.4], rotY: -Math.PI / 2, width: 3.0, ratio: 0.95, y: 2.4, drawAt: 'bottom', draw: drawMix });
  void WALL_X;
}

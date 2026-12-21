// 동쪽 벽 패널 두 장: 접히는 화면의 단면 · 화소 묶기. 글은 NOW.wallFold · NOW.wallPixel, 그림은 코드로 그린다(숫자는 값 표 그대로).

import type { Ctx } from '../common';
import { COOL } from '../common';
import { FONT } from '../../../../musk/kit/text';
import { NOW } from '../data';
import { SPOTS, WALL_X } from './nowCommon';

function drawFold(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const cx = x + w * 0.5;
  const top = y + h * 0.18;
  const r = Math.min(h * 0.3, w * 0.14);
  const flat = w * 0.3;
  g.lineCap = 'round';
  // 접힌 단면: 평평 → 둥글게 말림 → 평평. 바깥(굵고 길다) · 안쪽(짧다)
  const curl = (rad: number, color: string, lw: number): void => {
    g.strokeStyle = color;
    g.lineWidth = lw;
    g.beginPath();
    g.moveTo(cx - flat - r, top);
    g.lineTo(cx - r * 0.2, top);
    g.arc(cx - r * 0.2, top + rad, rad, -Math.PI / 2, Math.PI / 2 + 0.0, false);
    g.lineTo(cx - flat - r, top + rad * 2);
    g.stroke();
  };
  curl(r * 1.0, '#ff9a6a', 12);
  curl(r * 0.78, '#6ad8ff', 12);
  g.fillStyle = '#ff9a6a';
  g.font = `800 26px ${FONT}`;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillText('바깥 층 — 늘어나요', cx + r * 1.4, top + r * 0.6);
  g.fillStyle = '#6ad8ff';
  g.fillText('안쪽 층 — 줄어요', cx + r * 1.4, top + r * 1.5);
}

function drawPixel(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const sizes = [8, 4, 2];
  const labels = ['2억 화소', '5천만 화소 · 1.2 µm', '1,250만 화소 · 2.4 µm'];
  const col = w / 3;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const cell = Math.min(col * 0.6, h * 0.5);
  sizes.forEach((n, i) => {
    const ox = x + col * i + (col - cell) / 2;
    const oy = y + h * 0.12;
    const s = cell / n;
    for (let a = 0; a < n; a++) {
      for (let b = 0; b < n; b++) {
        const ch = (a % 2) * 2 + (b % 2);
        g.fillStyle = (n === 8 ? ['#ff8a8a', '#7fe08a', '#7fe08a', '#7fa8ff'] : ['#ff6a6a', '#5fd070', '#5fd070', '#5f90ff'])[ch]!;
        g.fillRect(ox + b * s + 1, oy + a * s + 1, s - 2, s - 2);
      }
    }
    g.fillStyle = '#ffffff';
    g.font = `800 ${n === 8 ? 24 : 22}px ${FONT}`;
    g.fillText(labels[i]!, x + col * i + col / 2, oy + cell + 40);
  });
}

export function buildPanels(c: Ctx): void {
  const base = { color: COOL, rotY: -Math.PI / 2, width: 3.4, ratio: 0.72, y: 2.5, drawAt: 'bottom' as const };
  const F = NOW.wallFold;
  const P = NOW.wallPixel;
  c.kit.panel({ ...base, pos: [WALL_X, SPOTS.hinge.z], title: F.title, body: `${F.body}\n${F.note}`, kicker: NOW.foldHinge.kicker, draw: drawFold });
  c.kit.panel({ ...base, pos: [WALL_X, SPOTS.camera.z], title: P.title, body: `${P.body}\n${P.note}`, kicker: NOW.camera.kicker, draw: drawPixel });
}

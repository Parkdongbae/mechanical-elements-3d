// 생활 산업관 창업 세대 구역의 글 도해(주인): 줄 위에 매단 「만드는 길」 띠 셋(국수·설탕·옷감), 벽 패널 둘(삼성상회에서 세 갈래로 · 그전에는 수입했어요).
// 띠는 양면이라 앞뒤에서 모두 읽힌다(뒷면은 같은 그림을 돌려 붙임).

import * as THREE from 'three';
import { type Ctx, canvasTex, LIFE_COLOR } from '../common';
import { TEXT } from '../data';
import { FONT, roundRect } from '../../../../musk/kit/text';
import { ROOM_D as D, ROOM_H as H, X0 } from '../zone';

interface StripSpec {
  title: string;
  cells: string[];
  /** 칸 아래 한 줄(칸 번호 범위) */
  lines?: { text: string; from: number; to: number }[];
  color: string;
  /** 가운데 x, z, 높이 y, 가로 길이 */
  x: number;
  z: number;
  y: number;
  w: number;
}

function drawStrip(s: StripSpec, bright: boolean): THREE.CanvasTexture {
  const CW = 2048;
  const CH = Math.round(CW * (s.lines ? 0.19 : 0.14));
  return canvasTex(CW, CH, (g) => {
    g.fillStyle = bright ? 'rgba(18,22,28,0.92)' : 'rgba(10,13,18,0.92)';
    roundRect(g, 0, 0, CW, CH, 30);
    g.fill();
    g.fillStyle = s.color;
    g.fillRect(0, 0, 22, CH);
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = '#ffffff';
    g.font = `900 52px ${FONT}`;
    g.fillText(s.title, 60, 52);
    const n = s.cells.length;
    const x0 = 60;
    const x1 = CW - 50;
    const gap = 70;
    const cw = (x1 - x0 - gap * (n - 1)) / n;
    const cy = s.lines ? 140 : 140;
    const chh = 92;
    s.cells.forEach((t, i) => {
      const cx = x0 + i * (cw + gap);
      g.fillStyle = 'rgba(255,255,255,0.1)';
      roundRect(g, cx, cy - chh / 2, cw, chh, 20);
      g.fill();
      g.strokeStyle = s.color;
      g.lineWidth = 4;
      g.stroke();
      g.fillStyle = s.color;
      g.beginPath();
      g.arc(cx + 34, cy, 20, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#10161f';
      g.font = `900 26px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(String(i + 1), cx + 34, cy + 1);
      g.fillStyle = '#ffffff';
      g.font = `800 ${t.length > 8 ? 36 : 44}px ${FONT}`;
      g.fillText(t, cx + cw / 2 + 22, cy + 2);
      if (i < n - 1) {
        const ax = cx + cw + 10;
        g.strokeStyle = s.color;
        g.fillStyle = s.color;
        g.lineWidth = 7;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(ax, cy);
        g.lineTo(ax + gap - 26, cy);
        g.stroke();
        g.beginPath();
        g.moveTo(ax + gap - 10, cy);
        g.lineTo(ax + gap - 30, cy - 14);
        g.lineTo(ax + gap - 30, cy + 14);
        g.closePath();
        g.fill();
      }
    });
    if (s.lines) {
      g.font = `700 32px ${FONT}`;
      g.fillStyle = '#e8e4da';
      g.textAlign = 'center';
      for (const l of s.lines) {
        const a = x0 + l.from * (cw + gap);
        const b = x0 + l.to * (cw + gap) + cw;
        g.fillText(l.text, (a + b) / 2, cy + chh / 2 + 42);
      }
    }
  });
}

/** 줄 위 띠: 앞면(남쪽 +z) + 뒷면(북쪽) 두 장, 천장 트러스에 줄로 매단다 */
function hangStrip(c: Ctx, s: StripSpec): void {
  const tex = drawStrip(s, c.bright);
  const h = s.w * (s.lines ? 0.19 : 0.14);
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.65, roughness: 0.85, metalness: 0, transparent: true }); // 매끈하면 밝은 모드 높은 시점에서 등빛이 하얗게 번진다
  const geo = new THREE.PlaneGeometry(s.w, h);
  const f = new THREE.Mesh(geo, mat);
  f.position.set(s.x, s.y, s.z + 0.02);
  const b = new THREE.Mesh(geo, mat);
  b.position.set(s.x, s.y, s.z - 0.02);
  b.rotation.y = Math.PI;
  c.kit.root.add(f, b);
  const core = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.04, h + 0.04, 0.03), c.M.frame);
  core.position.set(s.x, s.y, s.z);
  c.statics.add(core);
  const top = H - 0.95;
  for (const dx of [-s.w / 2 + 0.3, s.w / 2 - 0.3]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - (s.y + h / 2), 4), c.M.frame);
    w.position.set(s.x + dx, (top + s.y + h / 2) / 2, s.z);
    c.statics.add(w);
  }
}

type Draw = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void;

/** 삼성상회에서 세 갈래로: 가운데 「1938 삼성상회」에서 왼쪽·아래·오른쪽으로 화살표 */
const drawThree: Draw = (g, x, y, w, h) => {
  const T = TEXT.strips.sanghoe;
  const box = (cx: number, cy: number, bw: number, bh: number, label: string, col: string, size: number): void => {
    g.fillStyle = '#10161f';
    roundRect(g, cx - bw / 2, cy - bh / 2, bw, bh, 18);
    g.fill();
    g.strokeStyle = col;
    g.lineWidth = 5;
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = `800 ${size}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, cx, cy + 2);
  };
  const arrow = (x1: number, y1: number, x2: number, y2: number, col: string): void => {
    const a = Math.atan2(y2 - y1, x2 - x1);
    g.strokeStyle = col;
    g.fillStyle = col;
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2 - Math.cos(a) * 12, y2 - Math.sin(a) * 12);
    g.stroke();
    g.beginPath();
    g.moveTo(x2, y2);
    g.lineTo(x2 - Math.cos(a - 0.45) * 22, y2 - Math.sin(a - 0.45) * 22);
    g.lineTo(x2 - Math.cos(a + 0.45) * 22, y2 - Math.sin(a + 0.45) * 22);
    g.closePath();
    g.fill();
  };
  const cx = x + w / 2;
  const cy = y + h * 0.3;
  const bw = w * 0.3;
  const bh = h * 0.2;
  box(cx, cy, bw * 1.1, bh, T.center, '#d9b26a', Math.round(h * 0.075));
  const lx = x + w * 0.17;
  const rx = x + w * 0.83;
  const dy = y + h * 0.68;
  box(lx, dy, bw, bh, T.left, '#e0cc96', Math.round(h * 0.065));
  box(cx, dy, bw * 1.05, bh, T.down, '#f4f1ea', Math.round(h * 0.052));
  box(rx, dy, bw, bh, T.right, '#c0676a', Math.round(h * 0.06));
  arrow(cx - bw * 0.45, cy + bh / 2, lx + bw * 0.1, dy - bh / 2, '#e0cc96');
  arrow(cx, cy + bh / 2, cx, dy - bh / 2, '#f4f1ea');
  arrow(cx + bw * 0.45, cy + bh / 2, rx - bw * 0.1, dy - bh / 2, '#c0676a');
  g.fillStyle = '#d9d4c4';
  g.font = `600 ${Math.round(h * 0.044)}px ${FONT}`;
  g.textAlign = 'center';
  g.fillText(T.note, cx, y + h * 0.93);
};

/** 수입 의존도 막대: 가로 한 줄이 1953년 설탕 총소비량, 97.5% 가 수입에 기댄 몫 */
const drawImport: Draw = (g, x, y, w, h) => {
  const T = TEXT.importWall;
  const bx = x + w * 0.04;
  const bw = w * 0.92;
  const by = y + h * 0.3;
  const bh = h * 0.24;
  g.fillStyle = '#f4f1ea';
  roundRect(g, bx, by, bw, bh, 16);
  g.fill();
  g.fillStyle = '#c0674a';
  roundRect(g, bx, by, bw * 0.975, bh, 16);
  g.fill();
  g.fillStyle = '#ffffff';
  g.font = `900 ${Math.round(bh * 0.42)}px ${FONT}`;
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillText(T.barImport, bx + bw * 0.45, by + bh / 2);
  g.fillStyle = '#d9d4c4';
  g.font = `700 ${Math.round(h * 0.06)}px ${FONT}`;
  g.fillText(T.barTotal, x + w / 2, by - h * 0.1);
  g.textAlign = 'right';
  g.fillStyle = '#c9c4b4';
  g.font = `700 ${Math.round(h * 0.056)}px ${FONT}`;
  g.fillText(T.barRest, bx + bw, by + bh + h * 0.09);
  // 화살표: 나머지(작은 조각)
  g.strokeStyle = '#f4f1ea';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(bx + bw * 0.99, by + bh);
  g.lineTo(bx + bw * 0.99, by + bh + h * 0.05);
  g.stroke();
};

export function buildWalls(c: Ctx): void {
  const S = TEXT.strips;
  hangStrip(c, { title: S.noodle.title, cells: S.noodle.cells, lines: S.noodle.lines.map((t, i) => ({ text: t, from: i, to: i })), color: '#e7d49a', x: -10.0, z: -10.3, y: 4.3, w: 8.6 });
  hangStrip(c, {
    title: S.sugar.title,
    cells: S.sugar.cells,
    lines: [
      { text: S.sugar.lines[0]!, from: 0, to: 0 },
      { text: S.sugar.lines[1]!, from: 1, to: 1 },
      { text: S.sugar.lines[2]!, from: 2, to: 3 },
      { text: S.sugar.lines[3]!, from: 4, to: 4 }
    ],
    color: '#f4f1ea',
    x: -8.6,
    z: -3.2,
    y: 5.4,
    w: 9.6
  });
  hangStrip(c, { title: S.wool.title, cells: S.wool.cells, color: '#c0676a', x: -11.0, z: 5.4, y: 3.9, w: 7.6 });
  // 벽 패널
  const A = TEXT.strips.sanghoe;
  c.kit.panel({ title: A.title, kicker: TEXT.gateEarly.kicker, body: A.note, color: LIFE_COLOR, pos: [-17.6, D / 2 - 0.06], rotY: Math.PI, width: 3.4, ratio: 0.72, y: 2.4, drawAt: 'bottom', draw: drawThree });
  const I = TEXT.importWall;
  c.kit.panel({ title: I.title, kicker: I.kicker, body: `${I.body} ${I.note}`, color: 0xc0674a, pos: [X0 + 0.06, -7.0], rotY: Math.PI / 2, width: 3.2, ratio: 0.8, y: 2.8, drawAt: 'bottom', draw: drawImport });
}

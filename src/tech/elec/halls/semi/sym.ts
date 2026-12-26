// 회로 기호(값 표 2 「2. 회로 기호」의 교과서 꼴)와 회로도 그리기 — 부품 도감의 관(../parts/sym.ts)에서 이 관이 쓰는 것만 옮겨 적었다.
//   기호는 가운데가 [0,0], 전류가 +x 로 흐르는 꼴로 그린다(전지: 짧은 선 − 가 왼쪽, 긴 선 + 가 오른쪽).
//   교과서에 기호가 없는 부품(전구·집적 회로 따위)은 상자와 이름(kind 'box').
//   schem(): 네모난 닫힌 길. 전류는 시계 방향(위 → 오른쪽 → 아래 → 왼쪽). live 가 아니면 화살표를 그리지 않는다.

import { FONT } from '../../../../musk/kit/text';

export type SymKind = 'battery' | 'ac' | 'swOpen' | 'swClosed' | 'res' | 'diode' | 'led' | 'box' | 'wire';

export interface SymItem {
  k: SymKind;
  /** 곁에 쓰는 이름(상자는 상자 안에) */
  name?: string;
  /** 전지 칸 수 */
  n?: number;
  /** 다이오드가 거꾸로 */
  rev?: boolean;
  /** 빛의 세기 0~1(발광 다이오드·상자 전구) */
  lit?: number;
  /** 빛 색 */
  glow?: string;
  /** 반 너비(px, 기본 46) */
  a?: number;
}

export const INK = '#1d4350';
export const HOT = '#e0861a';

function zigzag(g: CanvasRenderingContext2D, x0: number, y: number, x1: number, amp: number, n = 6): void {
  const lead = (x1 - x0) * 0.12;
  const a = x0 + lead;
  const w = (x1 - x0 - lead * 2) / (n * 2);
  g.beginPath();
  g.moveTo(x0, y);
  g.lineTo(a, y);
  for (let i = 0; i < n * 2; i++) g.lineTo(a + w * (i + 0.5), y + (i % 2 ? amp : -amp));
  g.lineTo(x1 - lead, y);
  g.lineTo(x1, y);
  g.stroke();
}

export function line(g: CanvasRenderingContext2D, ...p: number[]): void {
  g.beginPath();
  g.moveTo(p[0]!, p[1]!);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
  g.stroke();
}
export function arrowHead(g: CanvasRenderingContext2D, x: number, y: number, ang: number, r: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.beginPath();
  g.moveTo(r, 0);
  g.lineTo(-r * 0.7, -r * 0.75);
  g.lineTo(-r * 0.7, r * 0.75);
  g.closePath();
  g.fill();
  g.restore();
}
export function dot(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
}

/** 가운데 [0,0], −a ~ +a 를 잇는 기호. 선 색은 g.strokeStyle, 채움은 같은 색 */
export function drawSym(g: CanvasRenderingContext2D, it: SymItem, a = it.a ?? 46): void {
  const ink = g.strokeStyle;
  const lw = g.lineWidth;
  g.fillStyle = ink;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const s = a / 46;
  switch (it.k) {
    case 'wire':
      line(g, -a, 0, a, 0);
      break;
    case 'battery': {
      const n = it.n ?? 1;
      const d = 13 * s;
      const w = (n * 2 - 1) * d;
      const x0 = -w / 2;
      line(g, -a, 0, x0, 0);
      line(g, x0 + w, 0, a, 0);
      for (let i = 0; i < n * 2; i++) {
        const long = i % 2 === 1;
        g.lineWidth = long ? lw : lw * 1.9;
        const h = long ? 30 * s : 16 * s;
        line(g, x0 + i * d, -h, x0 + i * d, h);
      }
      g.lineWidth = lw;
      break;
    }
    case 'ac': {
      const r = 25 * s;
      line(g, -a, 0, -r, 0);
      line(g, r, 0, a, 0);
      g.beginPath();
      g.arc(0, 0, r, 0, 7);
      g.stroke();
      g.beginPath();
      for (let i = 0; i <= 20; i++) {
        const x = -r * 0.62 + (i / 20) * r * 1.24;
        const y = -Math.sin((i / 20) * Math.PI * 2) * r * 0.42;
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.stroke();
      break;
    }
    case 'swOpen':
    case 'swClosed': {
      const w = 26 * s;
      line(g, -a, 0, -w, 0);
      line(g, w, 0, a, 0);
      if (it.k === 'swOpen') line(g, -w, 0, w * 0.75, -26 * s);
      else line(g, -w, 0, w, 0);
      dot(g, -w, 0, lw * 1.25);
      dot(g, w, 0, lw * 1.25);
      break;
    }
    case 'res':
      zigzag(g, -a, 0, a, 14 * s, 4);
      break;
    case 'diode':
    case 'led': {
      const d = it.rev ? -1 : 1;
      const w = 16 * s;
      const h = 18 * s;
      if (it.k === 'led' && (it.lit ?? 0) > 0) {
        g.save();
        g.globalAlpha = 0.25 + 0.55 * it.lit!;
        g.fillStyle = it.glow ?? '#ff5a3c';
        dot(g, 0, 0, 30 * s);
        g.restore();
        g.fillStyle = ink;
      }
      line(g, -a, 0, a, 0);
      g.beginPath();
      g.moveTo(-w * d, -h);
      g.lineTo(-w * d, h);
      g.lineTo(w * d, 0);
      g.closePath();
      g.fill();
      line(g, w * d, -h, w * d, h);
      if (it.k === 'led')
        for (const x of [-4, 12]) {
          line(g, x * s, -24 * s, (x + 12) * s, -38 * s);
          arrowHead(g, (x + 14) * s, -40 * s, Math.atan2(-14, 12), 7 * s);
        }
      break;
    }
    case 'box': {
      const w = 34 * s;
      const h = 20 * s;
      line(g, -a, 0, -w, 0);
      line(g, w, 0, a, 0);
      if ((it.lit ?? 0) > 0) {
        g.save();
        g.globalAlpha = 0.25 + 0.6 * it.lit!;
        g.fillStyle = '#ffc23c';
        g.fillRect(-w, -h, w * 2, h * 2);
        g.restore();
      }
      g.strokeRect(-w, -h, w * 2, h * 2);
      break;
    }
  }
  g.lineWidth = lw;
}

/** 트랜지스터: 동그라미 안 세로 막대(왼쪽 선)와 오른쪽 위·아래 선, 아래 선에 바깥쪽 화살표. 선 끝은 [−1.6r,0]·[0.42r,−1.6r]·[0.42r,1.6r] */
export function transistor(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.save();
  g.translate(x, y);
  g.beginPath();
  g.arc(0, 0, r, 0, 7);
  g.stroke();
  const bx = -r * 0.32;
  const ex = r * 0.42;
  line(g, -r * 1.6, 0, bx, 0);
  const lw = g.lineWidth;
  g.lineWidth = lw * 1.7;
  line(g, bx, -r * 0.55, bx, r * 0.55);
  g.lineWidth = lw;
  line(g, bx, -r * 0.2, ex, -r * 0.72, ex, -r * 1.6);
  line(g, bx, r * 0.2, ex, r * 0.72, ex, r * 1.6);
  arrowHead(g, ex - r * 0.17, r * 0.6, Math.atan2(0.52, 0.74), r * 0.24);
  g.restore();
}

export function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, color: string, align: CanvasTextAlign = 'center', maxW = 0, weight = 800): void {
  let fs = px;
  g.font = `${weight} ${fs}px ${FONT}`;
  while (maxW && fs > 12 && g.measureText(s).width > maxW) g.font = `${weight} ${--fs}px ${FONT}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(s, x, y);
}

/** 기호 하나를 [x, y] 에 rot 만큼 돌려 그리고 이름을 dy 아래(돌렸으면 옆)에 쓴다 */
export function symAt(g: CanvasRenderingContext2D, it: SymItem, x: number, y: number, o: { rot?: number; a?: number; fs?: number; dx?: number; dy?: number; align?: CanvasTextAlign } = {}): void {
  const lw = g.lineWidth;
  g.save();
  g.translate(x, y);
  g.rotate(o.rot ?? 0);
  g.strokeStyle = g.fillStyle = INK;
  drawSym(g, it, o.a ?? it.a ?? 46);
  g.restore();
  g.lineWidth = lw;
  if (it.name) {
    if (it.k === 'box') text(g, it.name, x, y + 1, o.fs ?? 26, INK, 'center', 62 * ((o.a ?? 46) / 46));
    else text(g, it.name, x + (o.dx ?? 0), y + (o.dy ?? 42), o.fs ?? 26, INK, o.align ?? 'center');
  }
  g.strokeStyle = g.fillStyle = INK;
}

export interface Schem {
  top?: SymItem[];
  right?: SymItem[];
  bottom?: SymItem[];
  left?: SymItem[];
}

/** 네모난 닫힌 길의 회로도. 전류는 시계 방향. live 일 때만 화살표(back = 거꾸로 흐름) */
export function schem(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, s: Schem, o: { live?: boolean; back?: boolean; lw?: number; fs?: number; a?: number; arrow?: number } = {}): void {
  const lw = o.lw ?? 6;
  const fs = o.fs ?? 28;
  const sides: [SymItem[], number, number, number, number, number][] = [
    [s.top ?? [], x0, y0, x1, y0, 0],
    [s.right ?? [], x1, y0, x1, y1, Math.PI / 2],
    [s.bottom ?? [], x1, y1, x0, y1, Math.PI],
    [s.left ?? [], x0, y1, x0, y0, -Math.PI / 2]
  ];
  g.lineWidth = lw;
  g.strokeStyle = INK;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  sides.forEach(([items, ax, ay, bx, by, ang], side) => {
    const len = Math.hypot(bx - ax, by - ay);
    const ux = (bx - ax) / len;
    const uy = (by - ay) / len;
    let from = 0;
    const step = len / items.length;
    const segs: [number, number][] = [];
    items.forEach((it, i) => {
      const a = it.a ?? o.a ?? 46;
      const c = step * (i + 0.5);
      segs.push([from, c - a]);
      from = c + a;
      const cx = ax + ux * c;
      const cy = ay + uy * c;
      g.save();
      g.translate(cx, cy);
      g.rotate(ang);
      g.strokeStyle = INK;
      drawSym(g, it, a);
      g.restore();
      g.lineWidth = lw;
      g.strokeStyle = INK;
      const k = a / 46;
      if (!it.name) return;
      if (it.k === 'box') return text(g, it.name, cx, cy + 1, fs, INK, 'center', (side % 2 ? 40 : 66) * k);
      if (side === 0) text(g, it.name, cx, cy + 44 * k + 4, fs, INK);
      else if (side === 2) text(g, it.name, cx, cy - 44 * k - 2, fs, INK);
      else if (side === 1) text(g, it.name, cx - 44 * k, cy, fs, INK, 'right');
      else text(g, it.name, cx + 40 * k, cy, fs, INK, 'left');
    });
    segs.push([from, len]);
    for (const [p, q] of segs) {
      if (q - p < 1) continue;
      line(g, ax + ux * p, ay + uy * p, ax + ux * q, ay + uy * q);
      if (o.live && q - p > 46) {
        g.fillStyle = HOT;
        const m = (p + q) / 2;
        arrowHead(g, ax + ux * m, ay + uy * m, ang + (o.back ? Math.PI : 0), 9 + (o.arrow ?? 0.5) * 12);
      }
    }
  });
}

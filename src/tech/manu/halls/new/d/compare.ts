// new-compare 그때 → 지금(견줌) — 네 줄(모양 만들기 · 설계 · 자동차 부품의 무게 · 공장 살피기)의 벽. 왼 칸 = 그때, 오른 칸 = 지금.
// 쉬움 = 눌러 읽기 여덟 칸, 보통 = 벽을 보고 네 물음. 무게 막대만 값에 맞춘다(60~70 % 를 줄이면 30~40 % 가 남는다 — 옅은 부분이 그 범위).

import type { ExpPanel } from '../../../../../musk/kit/ui';
import { FONT, roundRect } from '../../../../../musk/kit/text';
import { type Part, Board, el } from '../common';
import { COMPARE, X_COMPARE as X, fill } from '../data';
import { Asker, DEV, Lab, show, picks, type Frame, type Picks } from '../kit';
import { COL, join, pbox } from '../mech';

type G = CanvasRenderingContext2D;
const PW = 1280;
const PH = 660;
const HEAD = 62;
const NAME = 230;

class CompareLab extends Lab {
  private read = new Set<number>();
  private sel = -1;
  private q = 0;
  private bad = -1;
  private wait = 0;
  private board: Board;
  private rows: Picks[] = [];
  private asker: Asker | null = null;
  private heads: HTMLElement[] = [];

  constructor(f: Frame) {
    super(f, COMPARE, X);
    this.board = new Board(PW, PH, 2.6, 1.34, (g) => this.paint(g));
    this.board.mesh.position.set(0, 0.83, -0.1);
    f.g.add(this.board.mesh);
    f.still(join([pbox(COL.dark, 2.7, 1.44, 0.04, 0, 0.83, -0.125), ...[-1, 1].flatMap((s) => [pbox(COL.steelDark, 0.06, 0.14, 0.06, s * 1.0, 0.07, -0.125), pbox(COL.steelDark, 0.1, 0.03, 0.5, s * 1.0, 0.015, -0.1)])]));
    DEV.report[COMPARE.id] = () => ({ 읽음: this.read.size, 고름: this.sel, 물음: this.q, res: this.res?.kind() });
  }
  protected build(p: ExpPanel): void {
    this.rows = X.rows.map((r, i) => {
      const h = el('p', 'mnw-sec', r.n);
      p.body.appendChild(h);
      this.heads.push(h);
      const q = picks(p.body, `row${i}_`, [X.then, X.now], -1, (k) => this.act(() => this.look(i * 2 + k), true));
      return q;
    });
    this.asker = new Asker(p.body, 3, (i) => this.act(() => this.answer(i)));
  }
  protected closed(): void {
    this.rows = [];
    this.heads = [];
    this.asker = null;
  }
  protected reset(): void {
    this.read.clear();
    this.sel = this.bad = -1;
    this.q = 0;
    this.wait = 0;
    this.board.redraw();
    this.draw();
  }
  private look(i: number): void {
    if (!this.easy) return;
    this.sel = i;
    this.read.add(i);
    const r = X.rows[i >> 1]!;
    const say = i % 2 ? r.sb : r.sa;
    if (this.read.size === 8 && !this.done) this.finish(`${say} ${X.easyDone}`);
    else this.res?.set('info', say);
    this.board.redraw();
    this.draw();
  }
  private answer(i: number): void {
    if (this.easy || this.wait > 0) return;
    const a = X.asks[this.q]!;
    if (i === a.ok) {
      this.bad = -1;
      this.wait = 1.8;
      this.res?.set('ok', a.why[i]!);
    } else {
      this.bad = i;
      this.res?.set('bad', a.why[i]!);
    }
    this.draw();
  }
  private draw(): void {
    if (!this.open) return;
    const E = this.easy;
    this.todo(E ? fill(X.read, { 수: this.read.size }) : fill(X.askNo, { 수: Math.min(4, this.q + 1) }));
    for (const h of this.heads) show(h, E);
    this.rows.forEach((r, i) => {
      show(r.row, E);
      r.set(this.sel >> 1 === i && this.sel >= 0 ? this.sel % 2 : -1);
      r.buttons.forEach((b, k) => b.classList.toggle('good', this.read.has(i * 2 + k) && this.sel !== i * 2 + k));
    });
    const a = X.asks[Math.min(3, this.q)]!;
    this.asker?.show(E ? null : a, this.wait > 0 || this.done ? a.ok : -1, this.bad);
  }
  protected demoSteps(): [number, () => void][] {
    if (this.easy) return Array.from({ length: 8 }, (_, i): [number, () => void] => [0.4 + i * 2.6, () => this.look(i)]);
    return X.asks.map((a, i): [number, () => void] => [0.8 + i * 3.2, () => this.answer(a.ok)]);
  }
  tick(dt: number): void {
    if (this.wait <= 0) return;
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0;
    this.q++;
    if (this.q >= 4) this.finish(X.normalDone);
    else this.res?.set('', '');
    this.draw();
  }

  // ───── 벽 그림 ─────
  private paint(g: G): void {
    g.fillStyle = '#f6f3ea';
    g.fillRect(0, 0, PW, PH);
    const cw = (PW - NAME - 30) / 2;
    const rh = (PH - HEAD - 14) / 4;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 34px ${FONT}`;
    [X.then, X.now].forEach((t, k) => {
      g.fillStyle = k ? '#3f6f1a' : '#7a5636';
      g.fillText(t, NAME + cw * (k + 0.5) + k * 10, HEAD / 2 + 2);
    });
    X.rows.forEach((r, i) => {
      const y = HEAD + i * rh;
      g.fillStyle = '#2b2f36';
      g.textAlign = 'center';
      const words = r.n.split(' ');
      const lines = words.length > 2 ? [words.slice(0, 2).join(' '), words.slice(2).join(' ')] : [r.n];
      g.font = `900 30px ${FONT}`;
      lines.forEach((l, k) => g.fillText(l, NAME / 2, y + rh / 2 + (k - (lines.length - 1) / 2) * 38));
      [r.a, r.b].forEach((t, k) => {
        const x = NAME + k * (cw + 10);
        const id = i * 2 + k;
        g.fillStyle = k ? '#e4efd2' : '#efe2cd';
        roundRect(g, x, y + 4, cw, rh - 8, 12);
        g.fill();
        if (this.sel === id) {
          g.strokeStyle = '#d79a10';
          g.lineWidth = 7;
          g.stroke();
        }
        g.save();
        g.translate(x + cw / 2, y + 88);
        this.icon(g, i, k);
        g.restore();
        g.fillStyle = '#2b2f36';
        let fs = 25;
        g.font = `800 ${fs}px ${FONT}`;
        while (fs > 15 && g.measureText(t).width > cw - 24) g.font = `800 ${--fs}px ${FONT}`;
        g.fillText(t, x + cw / 2, y + rh - 24);
      });
    });
  }
  /** 작은 그림(가운데 아래 = 원점, 위로 78 px 안) */
  private icon(g: G, i: number, k: number): void {
    const box = (x: number, y: number, w: number, h: number, c: string): void => {
      g.fillStyle = c;
      g.fillRect(x, y, w, h);
    };
    const poly = (p: [number, number][], c: string): void => {
      g.fillStyle = c;
      g.beginPath();
      p.forEach(([x, y], n) => (n ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fill();
    };
    if (i === 0 && k === 0) {
      box(-50, -46, 100, 46, '#9aa3ad');
      box(-50, -62, 54, 16, '#c3c9d0');
      box(4, -78, 14, 30, '#c49a48');
      for (const x of [60, 74, 88]) poly([[x, -4], [x + 8, -12], [x + 12, -2]], '#8d959e');
    } else if (i === 0) {
      for (let n = 0; n < 6; n++) box(-46 + n * 2, -8 - n * 9, 92 - n * 4, 7.5, n % 2 ? '#8a5fd2' : '#a98be0');
      poly([[20, -56], [14, -66], [26, -66]], '#c49a48');
      box(8, -80, 24, 15, '#2b2f36');
    } else if (i === 1 && k === 0) {
      box(-46, -70, 92, 60, '#2b2f36');
      box(-39, -63, 78, 46, '#1d4a3a');
      g.strokeStyle = '#9fe0b8';
      g.lineWidth = 3;
      g.strokeRect(-24, -54, 34, 26);
      g.strokeStyle = '#c49a48';
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(10, -28);
      g.lineTo(62, -4);
      g.stroke();
    } else if (i === 1) {
      poly([[0, -76], [40, -56], [0, -36], [-40, -56]], '#cbb8f0');
      poly([[-40, -56], [0, -36], [0, 2], [-40, -18]], '#a98be0');
      poly([[40, -56], [0, -36], [0, 2], [40, -18]], '#8a5fd2');
      g.strokeStyle = '#3c2470';
      g.lineWidth = 2;
      g.beginPath();
      for (const [a, b] of [[[-40, -56], [0, 2]], [[40, -56], [0, 2]], [[0, -76], [0, -36]]] as [[number, number], [number, number]][]) {
        g.moveTo(...a);
        g.lineTo(...b);
      }
      g.stroke();
    } else if (i === 2) {
      // 길이 = 무게(강철 부품 체계 = 100)
      const full = 300;
      box(-full / 2, -54, full, 30, 'rgba(0,0,0,.08)');
      if (k === 0) box(-full / 2, -54, full, 30, '#8d959e');
      else {
        box(-full / 2, -54, full * 0.4, 30, 'rgba(45,49,54,.45)');
        box(-full / 2, -54, full * 0.3, 30, '#2d3136');
      }
    } else if (k === 0) {
      box(-10, -52, 70, 52, '#7b838c');
      box(2, -42, 22, 16, '#e08a2a');
      g.fillStyle = '#3a5a86';
      g.beginPath();
      g.arc(-46, -62, 11, 0, 7);
      g.fill();
      box(-57, -48, 22, 48, '#3a5a86');
    } else {
      box(-78, -44, 54, 44, '#7b838c');
      box(-68, -36, 18, 14, '#e08a2a');
      box(20, -62, 74, 54, '#0d1b2a');
      box(34, -46, 40, 30, '#58b4ff');
      g.strokeStyle = '#3f9a5a';
      g.lineWidth = 4;
      for (const [y, d] of [[-34, 1], [-20, -1]] as const) {
        g.beginPath();
        g.moveTo(-18, y);
        g.lineTo(14, y);
        const e = d > 0 ? 14 : -18;
        g.moveTo(e - d * 8, y - 6);
        g.lineTo(e, y);
        g.lineTo(e - d * 8, y + 6);
        g.stroke();
      }
    }
  }
}

export function buildCompare(f: Frame): Part {
  const l = new CompareLab(f);
  l.mount({ dist: 2.9, h: 0.95, look: 0.8, notes: [X.note], bubbleY: 2.55 });
  return { update: (dt, t) => l.update(dt, t) };
}

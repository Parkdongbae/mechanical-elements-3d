// 체험 화면 위 계기(단계 칩·안내·눈금 그림·큰 알림). 체험 layer 에 붙이고 나갈 때 지운다. 글은 data.ts 에서.

import { MILL_TEXT } from './data';
import { heatCss } from './hot';
import type { PassResult } from './sim';

const T = MILL_TEXT.play;
const FONT = `'Pretendard Variable', Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif`;

const CSS = `
.ml-root{position:absolute;inset:0;pointer-events:none;color:#f4ece4;font-family:inherit;--ml-c:#ff6a2a}
.ml-top{position:absolute;left:calc(50% - 190px);top:12px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:7px;width:min(560px,calc(100% - 660px));min-width:320px}
.ml-chips{display:flex;gap:4px}
.ml-chips span{font-size:12.5px;font-weight:800;padding:4px 10px;border-radius:99px;background:rgba(20,14,10,.62);border:1px solid rgba(255,200,160,.16);color:#bfae9f;white-space:nowrap}
.ml-chips span.on{background:var(--ml-c);color:#1a0a02;border-color:transparent}
.ml-chips span.done{color:#ffd9b0}
.ml-badges{display:flex;gap:6px}
.ml-badges span{display:none;border-radius:99px;padding:2px 10px;font-size:12px;font-weight:900;background:#ffd27a;color:#2a1405}
.ml-root.is-auto .ml-auto{display:inline-block}
.ml-step{background:rgba(20,14,10,.68);border:1px solid rgba(255,200,160,.2);border-radius:99px;padding:7px 16px;font-size:15px;font-weight:800;text-align:center}
.ml-cue{font-size:20px;font-weight:900;text-shadow:0 2px 12px rgba(0,0,0,.8);min-height:26px;text-align:center}
.ml-cue.good{color:#8dffb8}.ml-cue.warn{color:#ffd166}.ml-cue.bad{color:#ff8a7a}
.ml-left{position:absolute;left:16px;top:76px;width:250px;background:rgba(20,14,10,.66);border:1px solid rgba(255,200,160,.18);border-radius:14px;padding:8px;backdrop-filter:blur(6px)}
.ml-left canvas{display:block;width:100%;height:auto}
.ml-left p{margin:6px 2px 0;font-size:12px;font-weight:700;color:#e8d8c8;line-height:1.35}
.ml-left p b{color:#ffd27a}
.ml-msg{position:absolute;left:calc(50% - 190px);top:38%;transform:translate(-50%,-50%) scale(.9);opacity:0;text-align:center;transition:opacity .35s,transform .35s;white-space:nowrap}
.ml-msg b{display:block;font-size:46px;font-weight:900;text-shadow:0 4px 30px rgba(0,0,0,.85)}
.ml-msg span{display:block;font-size:20px;font-weight:800;text-shadow:0 2px 14px rgba(0,0,0,.85);margin-top:4px}
.ml-msg.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
.ml-msg.ok b{color:#8dffb8}.ml-msg.bad b{color:#ff7a6b}
.ml-flash{position:absolute;inset:0;background:#fff;opacity:0}
.ml-note{position:absolute;left:16px;bottom:14px;font-size:11.5px;font-weight:700;color:#c9b8a8;background:rgba(20,14,10,.55);padding:4px 10px;border-radius:99px;max-width:calc(100% - 420px)}
.ml-hidden .ml-top,.ml-hidden .ml-left,.ml-hidden .ml-note{display:none}
.ml-noleft .ml-left{display:none}
.mk-exp.ml-compact .mk-exp-text.mk-exp-small{display:none}
@media (max-width:760px){
  .ml-top{left:50%;top:118px;width:calc(100% - 16px);min-width:0;gap:4px}
  .ml-chips span{font-size:10.5px;padding:3px 7px}
  .ml-step{font-size:12px;padding:4px 10px}
  .ml-cue{font-size:14px;min-height:18px}
  .ml-left{left:8px;top:214px;width:142px;padding:5px;border-radius:10px}
  .ml-left p{font-size:10px;margin-top:3px}
  .ml-msg{left:50%;top:30%}
  .ml-msg b{font-size:30px}.ml-msg span{font-size:14px}
  .ml-note{display:none}
}
`;

export class MillHud {
  readonly root: HTMLElement;
  private el: Record<string, HTMLElement> = {};
  private cv: HTMLCanvasElement;
  private stepText = '';
  private cueKey = '';
  constructor(parent: HTMLElement, color: string) {
    const r = document.createElement('div');
    r.className = 'ml-root ml-hidden';
    r.style.setProperty('--ml-c', color);
    r.innerHTML = `<style>${CSS}</style>
      <div class="ml-top"><div class="ml-chips">${T.stepNames.map((n, i) => `<span data-i="${i}">${i + 1} ${n}</span>`).join('')}</div>
        <div class="ml-badges"><span class="ml-auto">${T.hud.auto}</span></div>
        <div class="ml-step"></div><div class="ml-cue"></div></div>
      <div class="ml-left"><canvas width="500" height="420"></canvas><p class="ml-sub"></p></div>
      <div class="ml-msg"><b></b><span></span></div>
      <div class="ml-note">${T.simple}</div>
      <div class="ml-flash"></div>`;
    parent.appendChild(r);
    this.root = r;
    this.el.step = r.querySelector('.ml-step')!;
    this.el.cue = r.querySelector('.ml-cue')!;
    this.el.msg = r.querySelector('.ml-msg')!;
    this.el.flash = r.querySelector('.ml-flash')!;
    this.el.sub = r.querySelector('.ml-sub')!;
    this.cv = r.querySelector('canvas')!;
  }
  show(on: boolean): void {
    this.root.classList.toggle('ml-hidden', !on);
  }
  setAuto(on: boolean): void {
    this.root.classList.toggle('is-auto', on);
  }
  setLeft(on: boolean): void {
    this.root.classList.toggle('ml-noleft', !on);
  }
  setStage(i: number): void {
    this.root.querySelectorAll<HTMLElement>('.ml-chips span').forEach((s, k) => {
      s.classList.toggle('on', k === i);
      s.classList.toggle('done', k < i);
    });
  }
  setStep(text: string): void {
    if (text === this.stepText) return;
    this.stepText = text;
    this.el.step!.textContent = text;
    this.el.step!.style.display = text ? '' : 'none';
  }
  setCue(text: string, kind: '' | 'good' | 'warn' | 'bad' = ''): void {
    const key = kind + text;
    if (key === this.cueKey) return;
    this.cueKey = key;
    this.el.cue!.textContent = text;
    this.el.cue!.className = `ml-cue ${kind}`;
  }
  setSub(html: string): void {
    if (this.el.sub!.innerHTML !== html) this.el.sub!.innerHTML = html;
  }
  message(big: string, small = '', ok: boolean | null = null): void {
    const m = this.el.msg!;
    m.querySelector('b')!.textContent = big;
    m.querySelector('span')!.textContent = small;
    m.className = `ml-msg ${big ? 'on' : ''} ${ok === null ? '' : ok ? 'ok' : 'bad'}`;
  }
  flash(k: number, dur = 0.3, color = '#fff'): void {
    const f = this.el.flash!;
    f.style.background = color;
    f.style.transition = 'none';
    f.style.opacity = String(k);
    void f.offsetWidth;
    f.style.transition = `opacity ${dur}s ease-out`;
    f.style.opacity = '0';
  }

  private g(): CanvasRenderingContext2D {
    const g = this.cv.getContext('2d')!;
    g.clearRect(0, 0, this.cv.width, this.cv.height);
    return g;
  }

  /** 세로 눈금(탄소·쇳물 높이): v·band 는 0~1(위가 1) */
  private vbar(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, v: number, band: [number, number], label: string, top: string, bottom: string, fill: string): void {
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(80,255,150,0.28)';
    g.fillRect(x, y + h * (1 - band[1]), w, h * (band[1] - band[0]));
    g.strokeStyle = '#7dffb0';
    g.lineWidth = 3;
    g.strokeRect(x, y + h * (1 - band[1]), w, h * (band[1] - band[0]));
    const vv = Math.max(0, Math.min(1, v));
    g.fillStyle = fill;
    g.fillRect(x + 8, y + h * (1 - vv), w - 16, h * vv);
    // 바늘
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(x + w + 4, y + h * (1 - vv));
    g.lineTo(x + w + 22, y + h * (1 - vv) - 11);
    g.lineTo(x + w + 22, y + h * (1 - vv) + 11);
    g.fill();
    g.font = `800 26px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillStyle = '#ffe2c4';
    g.fillText(label, 8, 6);
    g.font = `700 20px ${FONT}`;
    g.fillStyle = '#c9b8a8';
    g.textBaseline = 'top';
    g.fillText(top, x + w + 30, y);
    g.textBaseline = 'bottom';
    g.fillText(bottom, x + w + 30, y + h);
  }

  drawCarbon(c: number, band: [number, number]): void {
    const g = this.g();
    this.vbar(g, 40, 52, 90, 340, c / 100, [band[0] / 100, band[1] / 100], T.bof.carbon, T.bof.many, T.bof.few, '#9aa3ad');
    g.font = `900 40px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(String(Math.round(c)), 200, 230);
    g.font = `700 20px ${FONT}`;
    g.fillStyle = '#7dffb0';
    g.fillText(`${T.bof.target} ${band[0]}~${band[1]}`, 200, 280);
  }

  drawCast(level: number, band: [number, number], ls: number, sCut: number, len: number, v: number, q: number, prog: number): void {
    const g = this.g();
    this.vbar(g, 26, 52, 70, 230, level, band, T.cast.level, '', '', '#ffb347');
    // 가닥 그림: 굽은 길을 곧게 편 막대. 다 굳는 곳·자르는 곳
    const x0 = 150;
    const x1 = 480;
    const y = 120;
    const X = (s: number): number => x0 + ((x1 - x0) * s) / len;
    g.fillStyle = '#7a2a10';
    g.fillRect(x0, y - 22, x1 - x0, 44);
    g.fillStyle = '#ffd27a';
    g.beginPath();
    g.moveTo(x0, y - 20);
    g.lineTo(X(Math.min(len, ls)), y);
    g.lineTo(x0, y + 20);
    g.fill();
    g.strokeStyle = ls > sCut ? '#ff6b6b' : '#ffffff';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(X(Math.min(len, ls)), y - 34);
    g.lineTo(X(Math.min(len, ls)), y + 34);
    g.stroke();
    g.strokeStyle = '#9fd4ff';
    g.setLineDash([6, 5]);
    g.beginPath();
    g.moveTo(X(sCut), y - 40);
    g.lineTo(X(sCut), y + 40);
    g.stroke();
    g.setLineDash([]);
    g.font = `700 19px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.fillStyle = ls > sCut ? '#ff8a7a' : '#ffffff';
    g.fillText(T.cast.solid, Math.min(x1 - 40, Math.max(x0 + 40, X(Math.min(len, ls)))), y - 38);
    g.textBaseline = 'top';
    g.fillStyle = '#9fd4ff';
    g.fillText(T.cast.cutter, Math.min(x1 - 30, X(sCut)), y + 42);
    // 숫자
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillStyle = '#ffe2c4';
    g.font = `800 22px ${FONT}`;
    g.fillText(`${T.cast.inflow} ${q.toFixed(2)}`, x0, 210);
    g.fillText(`${T.cast.speed} ${v.toFixed(2)}`, x0, 244);
    // 진행 막대
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(26, 330, 454, 22);
    g.fillStyle = '#ff9a3a';
    g.fillRect(26, 330, 454 * Math.max(0, Math.min(1, prog)), 22);
    g.fillStyle = '#e8d8c8';
    g.font = `700 20px ${FONT}`;
    g.fillText(T.cast.progress, 26, 300);
  }

  /** 압연 계획 그림: 두께 막대(처음 + 스탠드 넷), 줄이는 비율과 한계, 온도 색, 빠르기 */
  drawRoll(plan: PassResult[], target: number, tol: number, easy: boolean, passed: number, sel: number, failIdx = -1): void {
    const g = this.g();
    const W = 500;
    g.font = `800 24px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillStyle = '#ffe2c4';
    g.fillText(T.roll.plan, 8, 4);
    const colW = 86;
    const base = 230;
    const scale = 170 / 200;
    const xs = [30, 120, 210, 300, 390];
    // 목표 선
    const ty = base - target * scale;
    g.strokeStyle = '#7dffb0';
    g.setLineDash([8, 6]);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(20, ty);
    g.lineTo(W - 8, ty);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#7dffb0';
    g.font = `700 18px ${FONT}`;
    g.textAlign = 'right';
    g.textBaseline = 'top';
    g.fillText(`${T.roll.target} ${target}±${tol} mm ‒ ‒`, W - 8, 8);
    const hs = [200, ...plan.map((p) => p.hOut)];
    const ks = [plan[0] ? plan[0].k + 0.04 : 0.9, ...plan.map((p) => p.k - 0.035)];
    hs.forEach((h, i) => {
      const x = xs[i]!;
      const bh = h * scale;
      g.fillStyle = heatCss(ks[i]!);
      g.fillRect(x, base - bh, colW - 22, bh);
      if (i > 0 && i === sel + 1) {
        g.strokeStyle = '#ffffff';
        g.lineWidth = 3;
        g.strokeRect(x - 3, base - bh - 3, colW - 16, bh + 6);
      }
      g.fillStyle = '#ffffff';
      g.font = `800 20px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText(h.toFixed(0), x + (colW - 22) / 2, base - bh - 4);
      g.textBaseline = 'top';
      g.fillStyle = '#c9b8a8';
      g.font = `700 16px ${FONT}`;
      g.fillText(i === 0 ? '0' : `${i}`, x + (colW - 22) / 2, base + 4);
    });
    // 줄이는 비율 / 한계(쉬움만), 빠르기
    g.textAlign = 'center';
    plan.forEach((p, i) => {
      const x = xs[i + 1]! + (colW - 22) / 2;
      const over = p.fail !== null;
      g.font = `800 19px ${FONT}`;
      g.textBaseline = 'top';
      g.fillStyle = over && (easy || i < passed || i === failIdx) ? '#ff8a7a' : '#ffe2c4';
      g.fillText(`${Math.round(p.r * 100)}%`, x, base + 26);
      if (easy) {
        g.fillStyle = '#9fd4ff';
        g.font = `700 16px ${FONT}`;
        g.fillText(`≤${Math.round(Math.min(p.rMax, 0.62) * 100)}%`, x, base + 50);
      }
      g.fillStyle = '#ffd27a';
      g.font = `700 16px ${FONT}`;
      g.fillText(`×${p.speed.toFixed(1)}`, x, base + 74);
      if (i < passed) {
        g.fillStyle = '#7dffb0';
        g.fillText('✓', x, base + 96);
      }
    });
    g.textAlign = 'left';
    g.fillStyle = '#c9b8a8';
    g.font = `700 16px ${FONT}`;
    g.fillText(T.roll.cut + (easy ? ` / ${T.roll.limit}` : ''), 4, base + 120);
    g.fillText(`${T.roll.speed} ×`, 4, base + 142);
  }

  clearGauge(): void {
    this.g();
  }

  dispose(): void {
    this.root.remove();
  }
}

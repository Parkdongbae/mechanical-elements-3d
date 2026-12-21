// 칩 한 층 만들기 — 화면 위 계기(놓은 카드 줄·안내·큰 알림·색 풀이). 체험 layer 에 붙이고 나갈 때 지운다. 글은 ../data.ts.

import { TEXT } from '../data';
import { SEC_COL } from './section';

const T = TEXT.fab.play;
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export const FAB_CSS = `
.fb-root{position:absolute;inset:0;pointer-events:none;color:#f6f1e2;--fb-c:#f5cf3a}
.fb-top{position:absolute;left:calc(50% - 190px);top:12px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:7px;width:min(640px,calc(100% - 420px));min-width:330px}
.fb-slots{display:flex;gap:4px;flex-wrap:nowrap}
.fb-slots span{font-size:12px;font-weight:800;padding:4px 8px;border-radius:9px;background:rgba(24,20,10,.66);border:1px dashed rgba(255,230,150,.28);color:#bfb393;white-space:nowrap;min-width:30px;text-align:center}
.fb-slots span.on{border:1px solid var(--fb-c);color:#fff3c4;background:rgba(80,64,10,.7)}
.fb-slots span.done{border:1px solid rgba(141,255,184,.5);color:#d9ffe6;background:rgba(18,52,32,.72)}
.fb-slots span.bad{border:1px solid #ff7a6b;color:#ffd5cf;background:rgba(80,20,14,.78)}
.fb-step{background:rgba(24,20,10,.72);border:1px solid rgba(255,230,150,.22);border-radius:99px;padding:7px 16px;font-size:15px;font-weight:800;text-align:center;max-width:100%}
.fb-cue{font-size:15px;font-weight:800;text-shadow:0 2px 12px rgba(0,0,0,.85);text-align:center;min-height:20px;max-width:100%}
.fb-cue.good{color:#8dffb8}.fb-cue.warn{color:#ffd166}.fb-cue.bad{color:#ff8a7a}
.fb-auto{display:none;border-radius:99px;padding:2px 10px;font-size:12px;font-weight:900;background:#ffd27a;color:#2a1405}
.fb-root.is-auto .fb-auto{display:inline-block}
.fb-legend{position:absolute;left:14px;bottom:14px;background:rgba(24,20,10,.7);border:1px solid rgba(255,230,150,.2);border-radius:12px;padding:8px 11px;display:grid;grid-template-columns:auto auto;gap:3px 12px;font-size:12px;font-weight:700}
.fb-legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-2px}
.fb-legend em{grid-column:1/-1;font-style:normal;color:#d8cba4;font-size:11px;margin-top:3px}
.fb-msg{position:absolute;left:calc(50% - 190px);top:36%;transform:translate(-50%,-50%) scale(.92);opacity:0;text-align:center;transition:opacity .35s,transform .35s;width:min(620px,calc(100% - 420px))}
.fb-msg b{display:block;font-size:40px;font-weight:900;text-shadow:0 4px 30px rgba(0,0,0,.9)}
.fb-msg span{display:block;font-size:18px;font-weight:800;text-shadow:0 2px 14px rgba(0,0,0,.9);margin-top:6px;line-height:1.4}
.fb-msg.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
.fb-msg.ok b{color:#8dffb8}.fb-msg.bad b{color:#ff8a7a}
.fb-bubble{position:absolute;left:calc(50% - 190px);bottom:18px;transform:translateX(-50%);max-width:min(560px,calc(100% - 700px));min-width:300px;background:rgba(255,246,214,.95);color:#2b2108;border-radius:14px;padding:9px 14px;font-size:14px;font-weight:700;line-height:1.45;opacity:0;transition:opacity .3s}
.fb-bubble.on{opacity:1}
.fb-bubble b{color:#7a5200}
.fb-flash{position:absolute;inset:0;background:#fff;opacity:0}
.fb-hidden .fb-top,.fb-hidden .fb-legend,.fb-hidden .fb-bubble{display:none}
.fb-cards{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.fb-cards button{position:relative;text-align:left;padding:8px 9px 8px 34px;border-radius:11px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);color:#f2ecdc;font-size:13.5px;font-weight:800;line-height:1.25;min-height:44px;pointer-events:auto;cursor:pointer}
.fb-cards button b{position:absolute;left:8px;top:50%;transform:translateY(-50%);width:20px;height:20px;border-radius:6px;background:rgba(245,207,58,.2);color:#f5cf3a;font-size:12px;display:flex;align-items:center;justify-content:center}
.fb-cards button:hover{background:rgba(255,255,255,.13)}
.fb-cards button.is-next{border-color:#f5cf3a;box-shadow:0 0 0 2px rgba(245,207,58,.45);animation:fbPulse 1.1s ease-in-out infinite}
.fb-cards button.is-next::after{content:'◀';position:absolute;right:8px;top:50%;transform:translateY(-50%);color:#f5cf3a;font-size:12px}
.fb-cards button.is-used{opacity:.32;pointer-events:none}
.fb-cards button:disabled{opacity:.45;cursor:default}
.fb-cards button.is-used:disabled{opacity:.32}
@keyframes fbPulse{50%{box-shadow:0 0 0 5px rgba(245,207,58,.15)}}
.fb-why{border-left:3px solid #f5cf3a;padding-left:10px}
@media (max-width:760px){
  .fb-top{left:50%;top:112px;width:calc(100% - 12px);min-width:0;gap:4px}
  .fb-slots{gap:2px}
  .fb-slots span{font-size:10px;padding:2px 4px;min-width:0}
  .fb-step{font-size:12px;padding:4px 10px}
  .fb-cue{font-size:12px;min-height:15px}
  .fb-legend{left:6px;right:6px;bottom:calc(46% + 8px);grid-template-columns:repeat(4,auto);justify-content:center;font-size:9.5px;padding:4px 7px;gap:1px 8px;border-radius:9px}
  .fb-legend em{text-align:center}
  .fb-legend i{width:9px;height:9px;margin-right:4px}
  .fb-legend em{font-size:9px}
  .fb-msg{left:50%;top:27%;width:calc(100% - 24px)}
  .fb-msg b{font-size:26px}.fb-msg span{font-size:13px}
  .fb-bubble{display:none}
  .fb-cards{gap:4px}
  .fb-cards button{font-size:12.5px;min-height:38px;padding:6px 6px 6px 30px}
}
`;

export class FabHud {
  readonly root: HTMLElement;
  private slots: HTMLElement[] = [];
  private step: HTMLElement;
  private cue: HTMLElement;
  private msg: HTMLElement;
  private bubble: HTMLElement;
  private flashEl: HTMLElement;
  private flashT = 0;
  private flashDur = 1;
  constructor(parent: HTMLElement) {
    const r = document.createElement('div');
    r.className = 'fb-root fb-hidden';
    const L = T.legend;
    const chip = (c: number, t: string): string => `<span><i style="background:${hex(c)}"></i>${esc(t)}</span>`;
    r.innerHTML = `<style>${FAB_CSS}</style>
      <div class="fb-top"><div class="fb-slots">${Array.from({ length: 8 }, (_, i) => `<span>${i + 1}</span>`).join('')}</div>
        <span class="fb-auto">${esc(T.auto)}</span>
        <div class="fb-step"></div><div class="fb-cue"></div></div>
      <div class="fb-legend">${chip(SEC_COL.base, L.base)}${chip(SEC_COL.film, L.film)}${chip(SEC_COL.resist, L.resist)}${chip(SEC_COL.exposed, L.exposed)}${chip(SEC_COL.dope, L.dope)}${chip(SEC_COL.well, L.well)}${chip(SEC_COL.film2, L.film2)}<em>${esc(TEXT.scaleBig)}</em></div>
      <div class="fb-msg"><b></b><span></span></div>
      <div class="fb-bubble"></div>
      <div class="fb-flash"></div>`;
    parent.appendChild(r);
    this.root = r;
    this.slots = [...r.querySelectorAll<HTMLElement>('.fb-slots span')];
    this.step = r.querySelector('.fb-step')!;
    this.cue = r.querySelector('.fb-cue')!;
    this.msg = r.querySelector('.fb-msg')!;
    this.bubble = r.querySelector('.fb-bubble')!;
    this.flashEl = r.querySelector('.fb-flash')!;
  }
  show(on: boolean): void {
    this.root.classList.toggle('fb-hidden', !on);
  }
  setAuto(on: boolean): void {
    this.root.classList.toggle('is-auto', on);
  }
  /** 놓은 카드 줄: names[i] 가 있으면 채운 칸, cur = 지금 칸, bad = 틀린 칸 */
  setSlots(names: string[], cur: number, bad = -1): void {
    this.slots.forEach((s, i) => {
      s.textContent = names[i] ? `${i + 1} ${names[i]}` : String(i + 1);
      s.className = i === bad ? 'bad' : names[i] ? 'done' : i === cur ? 'on' : '';
    });
  }
  setStep(t: string): void {
    this.step.textContent = t;
    this.step.style.display = t ? '' : 'none';
  }
  setCue(t: string, kind: '' | 'good' | 'warn' | 'bad' = ''): void {
    this.cue.textContent = t;
    this.cue.className = `fb-cue ${kind}`;
  }
  message(big: string, small = '', ok: boolean | null = null): void {
    this.msg.querySelector('b')!.textContent = big;
    this.msg.querySelector('span')!.textContent = small;
    this.msg.classList.toggle('on', !!big);
    this.msg.classList.toggle('ok', ok === true);
    this.msg.classList.toggle('bad', ok === false);
  }
  say(title: string, text: string): void {
    this.bubble.innerHTML = title ? `<b>${esc(title)}</b> — ${esc(text)}` : '';
    this.bubble.classList.toggle('on', !!title);
  }
  flash(dur: number, k = 0.6, color = '#fff'): void {
    this.flashDur = dur;
    this.flashT = dur;
    this.flashEl.style.background = color;
    this.flashEl.dataset.k = String(k);
  }
  update(dt: number): void {
    if (this.flashT > 0) {
      this.flashT = Math.max(0, this.flashT - dt);
      this.flashEl.style.opacity = String((this.flashT / this.flashDur) * Number(this.flashEl.dataset.k ?? 0.6));
    }
  }
  dispose(): void {
    this.root.remove();
  }
}

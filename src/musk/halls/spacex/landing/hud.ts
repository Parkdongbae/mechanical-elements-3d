// 착륙 체험 화면 위 계기판·단계 안내·터치 단추(체험 layer 에 붙이고, 나갈 때 통째로 지운다).
// 글은 data.ts 에서. 스타일은 이 파일이 만든 <style> 하나(layer 안)에만 있다.

import { LANDING_TEXT as T } from './data';

const CSS = `
.ld-root{position:absolute;inset:0;pointer-events:none;font-family:inherit;color:#eef3fa;--ld-c:#6ea8ff}
.ld-ins{position:absolute;left:16px;top:78px;width:212px;display:flex;flex-direction:column;gap:6px}
.ld-card{background:rgba(8,12,20,.62);border:1px solid rgba(190,210,240,.18);border-radius:12px;padding:7px 11px;backdrop-filter:blur(6px)}
.ld-card small{display:block;font-size:11px;font-weight:800;color:#9fb0c6;letter-spacing:.02em}
.ld-card b{font:900 22px/1.15 var(--font-num,inherit);letter-spacing:-.02em}
.ld-card b i{font-style:normal;font-size:12px;font-weight:700;color:#9fb0c6;margin-left:3px}
.ld-row{display:flex;gap:6px}.ld-row>.ld-card{flex:1}
.ld-bar{position:relative;height:7px;border-radius:9px;background:rgba(255,255,255,.12);margin-top:5px;overflow:hidden}
.ld-bar>s{position:absolute;left:0;top:0;bottom:0;border-radius:9px;background:var(--ld-c)}
.ld-vs{position:relative;height:9px;border-radius:9px;background:rgba(255,255,255,.1);margin-top:6px}
.ld-vs>s{position:absolute;top:-3px;width:4px;height:15px;border-radius:2px;background:#fff;box-shadow:0 0 6px #fff}
.ld-vs>u{position:absolute;top:0;bottom:0;border-radius:9px;background:rgba(80,220,140,.55)}
.ld-tilt{display:flex;align-items:center;gap:10px}
.ld-tilt svg{width:34px;height:34px;flex:none}
.ld-good b{color:#7dffb0}.ld-warn b{color:#ffd166}.ld-bad b{color:#ff6b6b}
.ld-top{position:absolute;left:50%;top:14px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:8px;width:min(560px,calc(100% - 520px))}
.ld-step{background:rgba(8,12,20,.66);border:1px solid rgba(190,210,240,.2);border-radius:99px;padding:8px 16px;font-size:15px;font-weight:800;text-align:center;transition:opacity .3s}
.ld-step.pop{animation:ld-pop .5s ease}
.ld-cue{font-size:26px;font-weight:900;text-shadow:0 2px 12px rgba(0,0,0,.7);letter-spacing:-.01em;min-height:34px;text-align:center}
.ld-cue.burn{color:#ffb347;animation:ld-blink .5s ease-in-out infinite alternate}
.ld-cue.good{color:#7dffb0}.ld-cue.warn{color:#ffd166}.ld-cue.flip{color:#ff8fd0;animation:ld-blink .4s ease-in-out infinite alternate}
.ld-auto{display:none;background:var(--ld-c);color:#08101c;border-radius:99px;padding:4px 12px;font-size:13px;font-weight:900}
.ld-root.is-auto .ld-auto{display:inline-block}
.ld-msg{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%) scale(.9);opacity:0;font-size:54px;font-weight:900;text-shadow:0 4px 30px rgba(0,0,0,.8);transition:opacity .35s,transform .35s;white-space:nowrap}
.ld-msg.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
.ld-msg.ok{color:#7dffb0}.ld-msg.bad{color:#ff7a6b}
.ld-flash{position:absolute;inset:0;background:#fff;opacity:0;transition:opacity .25s}
.ld-arrow{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;display:none}
.ld-arrow svg{width:100%;height:100%;filter:drop-shadow(0 0 6px rgba(0,0,0,.6))}
.ld-arrow span{position:absolute;left:50%;top:46px;transform:translateX(-50%);font-size:12px;font-weight:900;white-space:nowrap;text-shadow:0 1px 4px #000}
.ld-touch{position:absolute;left:16px;right:396px;bottom:16px;display:flex;justify-content:space-between;align-items:flex-end;pointer-events:none}
.ld-touch button{pointer-events:auto;border:1px solid rgba(190,210,240,.28);background:rgba(10,16,28,.62);color:#fff;font-weight:900;border-radius:18px;touch-action:none;user-select:none;-webkit-user-select:none;backdrop-filter:blur(6px)}
.ld-touch button.on{background:var(--ld-c);color:#08101c}
.ld-lr{display:flex;gap:10px}
.ld-lr button{width:76px;height:64px;font-size:15px}
.ld-th{width:132px;height:84px;font-size:20px}
.ld-th.flip{background:rgba(255,120,200,.35)}
.ld-root.no-touch .ld-touch{display:none}
.ld-keys{position:absolute;left:50%;bottom:18px;transform:translateX(-50%);font-size:13px;font-weight:700;color:#cdd8e6;background:rgba(8,12,20,.55);padding:6px 12px;border-radius:99px;white-space:nowrap}
.ld-root.is-auto .ld-keys,.ld-root.is-auto .ld-touch{display:none}
.ld-hidden .ld-ins,.ld-hidden .ld-top,.ld-hidden .ld-touch,.ld-hidden .ld-keys{display:none}
.ld-intro .ld-ins,.ld-intro .ld-touch,.ld-intro .ld-keys{display:none}
.ld-done .ld-touch,.ld-done .ld-keys{display:none}
@keyframes ld-blink{from{opacity:1}to{opacity:.45}}
@keyframes ld-pop{from{transform:scale(1.08)}to{transform:scale(1)}}
.mk-exp.ld-compact .mk-exp-body{max-height:220px}
@media (max-width:760px){
  .ld-ins{left:8px;right:8px;top:118px;width:auto;flex-direction:row;flex-wrap:wrap;gap:4px}
  .ld-row{display:contents}
  .ld-card{flex:1 1 30%;padding:3px 7px;border-radius:9px}
  .ld-card b{font-size:15px}.ld-card small{font-size:10px}.ld-card b i{font-size:10px}
  .ld-bar{height:4px;margin-top:3px}.ld-vs{height:6px;margin-top:4px}
  .ld-tilt svg{width:20px;height:20px}
  .ld-top{top:auto;bottom:calc(38% + 110px);width:calc(100% - 16px)}
  .ld-step{font-size:12px;padding:5px 10px}
  .ld-cue{font-size:20px;min-height:26px}
  .ld-msg{font-size:36px}
  .ld-touch{left:8px;right:8px;bottom:calc(var(--ld-panel,100px) + 10px)}
  .ld-lr button{width:68px;height:60px}
  .ld-th{width:112px;height:76px}
  .ld-keys{display:none}
  /* 폰: 조종 중에는 설명을 숨기고 「다시 하기·임무 고르기」 줄만 남긴다 */
  .mk-exp.ld-compact .mk-exp-body{max-height:none;overflow:visible}
  .mk-exp.ld-compact .mk-exp-body>*:not(.mk-exp-row){display:none}
  .mk-exp.ld-compact .mk-exp-row .mk-btn{padding-top:7px;padding-bottom:7px}
}
`;

export interface HudData {
  alt: number;
  catchMode: boolean;
  vs: number;
  /** 알맞은 내려가는 속도(음수) */
  vRef: number;
  hs: number;
  tilt: number;
  fuel: number;
  thrust: number;
  ok: { v: number; tilt: number };
}

export class LandingHud {
  readonly root: HTMLElement;
  left = false;
  right = false;
  thrust = false;
  private el: Record<string, HTMLElement> = {};
  private cueKey = '';
  private stepText = '';
  constructor(parent: HTMLElement, color: string) {
    const r = document.createElement('div');
    r.className = 'ld-root ld-hidden';
    r.style.setProperty('--ld-c', color);
    const H = T.hud;
    r.innerHTML = `<style>${CSS}</style>
      <div class="ld-ins">
        <div class="ld-card" data-k="alt"><small>${H.alt}</small><b>0<i>${H.m}</i></b></div>
        <div class="ld-card" data-k="vs"><small>${H.vs}</small><b>0<i>${H.ms}</i></b><div class="ld-vs"><u></u><s></s></div></div>
        <div class="ld-row">
          <div class="ld-card" data-k="hs"><small>${H.hs}</small><b>0<i>${H.ms}</i></b></div>
          <div class="ld-card ld-tilt" data-k="tilt"><svg viewBox="-20 -20 40 40"><g><rect x="-3" y="-15" width="6" height="26" rx="3" fill="#e8edf3"/><path d="M-3 11 L-6 16 L6 16 L3 11Z" fill="#9aa6b4"/></g><line x1="-18" y1="17" x2="18" y2="17" stroke="#6f7c8c" stroke-width="2"/></svg><div><small>${H.tilt}</small><b>0<i>${H.deg}</i></b></div></div>
        </div>
        <div class="ld-row">
          <div class="ld-card" data-k="fuel"><small>${H.fuel}</small><b>100<i>${H.pct}</i></b><div class="ld-bar"><s></s></div></div>
          <div class="ld-card" data-k="thr"><small>${H.thrust}</small><b>0<i>${H.pct}</i></b><div class="ld-bar"><s style="background:#ffb347"></s></div></div>
        </div>
      </div>
      <div class="ld-top"><span class="ld-auto">${H.auto}</span><div class="ld-step"></div><div class="ld-cue"></div></div>
      <div class="ld-arrow"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19" fill="rgba(8,12,20,.6)" stroke="var(--ld-c)" stroke-width="3"/><path d="M22 9 L31 25 L22 21 L13 25Z" fill="#fff"/></svg><span>${H.target}</span></div>
      <div class="ld-msg"></div>
      <div class="ld-touch">
        <div class="ld-lr"><button type="button" data-b="left">◀ ${T.touch.left}</button><button type="button" data-b="right">${T.touch.right} ▶</button></div>
        <button type="button" class="ld-th" data-b="thrust">${T.touch.thrust}</button>
      </div>
      <div class="ld-keys"></div>
      <div class="ld-flash"></div>`;
    parent.appendChild(r);
    this.root = r;
    for (const k of ['alt', 'vs', 'hs', 'tilt', 'fuel', 'thr']) this.el[k] = r.querySelector(`[data-k="${k}"]`)!;
    this.el.step = r.querySelector('.ld-step')!;
    this.el.cue = r.querySelector('.ld-cue')!;
    this.el.msg = r.querySelector('.ld-msg')!;
    this.el.flash = r.querySelector('.ld-flash')!;
    this.el.arrow = r.querySelector('.ld-arrow')!;
    this.el.keys = r.querySelector('.ld-keys')!;
    this.el.th = r.querySelector('.ld-th')!;
    // 터치·마우스 단추: 누르는 동안만
    r.querySelectorAll<HTMLButtonElement>('.ld-touch button').forEach((b) => {
      const k = b.dataset.b as 'left' | 'right' | 'thrust';
      const on = (e: PointerEvent): void => {
        e.preventDefault();
        e.stopPropagation();
        b.setPointerCapture?.(e.pointerId);
        this[k] = true;
        b.classList.add('on');
      };
      const off = (e: PointerEvent): void => {
        e.preventDefault();
        this[k] = false;
        b.classList.remove('on');
      };
      b.addEventListener('pointerdown', on);
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      b.addEventListener('lostpointercapture', off);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    r.classList.toggle('no-touch', false);
    void touch;
  }

  /** 비행 중 계기를 보이기/숨기기 */
  show(on: boolean): void {
    this.root.classList.toggle('ld-hidden', !on);
    if (!on) this.releaseAll();
  }
  setAuto(on: boolean): void {
    this.root.classList.toggle('is-auto', on);
  }
  setDone(on: boolean): void {
    this.root.classList.toggle('ld-done', on);
  }
  setIntro(on: boolean): void {
    this.root.classList.toggle('ld-intro', on);
  }
  private belly: boolean | null = null;
  setShipMode(belly: boolean): void {
    if (belly === this.belly) return;
    this.belly = belly;
    this.el.th!.textContent = belly ? T.touch.flip : T.touch.thrust;
    this.el.th!.classList.toggle('flip', belly);
    this.el.keys!.textContent = belly ? T.keysShip : T.keys;
  }
  releaseAll(): void {
    this.left = this.right = this.thrust = false;
    this.root.querySelectorAll('.ld-touch button').forEach((b) => b.classList.remove('on'));
  }
  setPanelHeight(px: number): void {
    this.root.style.setProperty('--ld-panel', `${Math.round(px)}px`);
  }

  setStep(text: string): void {
    if (text === this.stepText) return;
    this.stepText = text;
    const s = this.el.step!;
    s.textContent = text;
    s.style.opacity = text ? '1' : '0';
    s.classList.remove('pop');
    void s.offsetWidth;
    s.classList.add('pop');
  }
  setCue(text: string, kind: '' | 'burn' | 'good' | 'warn' | 'flip'): void {
    const key = kind + text;
    if (key === this.cueKey) return;
    this.cueKey = key;
    this.el.cue!.textContent = text;
    this.el.cue!.className = `ld-cue ${kind}`;
  }
  message(text: string, ok: boolean | null): void {
    const m = this.el.msg!;
    m.textContent = text;
    m.className = `ld-msg ${text ? 'on' : ''} ${ok === null ? '' : ok ? 'ok' : 'bad'}`;
  }
  flash(k: number, dur = 0.25, color = '#fff'): void {
    const f = this.el.flash!;
    f.style.background = color;
    f.style.transition = 'none';
    f.style.opacity = String(k);
    void f.offsetWidth;
    f.style.transition = `opacity ${dur}s ease-out`;
    f.style.opacity = '0';
  }
  /** 화면 밖 목표를 가리키는 화살표(px). null = 숨김 */
  arrow(p: { x: number; y: number; ang: number } | null): void {
    const a = this.el.arrow!;
    if (!p) {
      a.style.display = 'none';
      return;
    }
    a.style.display = 'block';
    a.style.left = `${p.x}px`;
    a.style.top = `${p.y}px`;
    (a.querySelector('svg') as SVGElement).style.transform = `rotate(${p.ang}rad)`;
  }

  update(d: HudData): void {
    const H = T.hud;
    const set = (k: string, v: string, cls = ''): void => {
      const c = this.el[k]!;
      const b = c.querySelector('b')!;
      const unit = b.querySelector('i')!;
      if (b.firstChild && b.firstChild.nodeType === 3) b.firstChild.textContent = v;
      else b.insertBefore(document.createTextNode(v), unit);
      c.classList.toggle('ld-good', cls === 'good');
      c.classList.toggle('ld-warn', cls === 'warn');
      c.classList.toggle('ld-bad', cls === 'bad');
    };
    this.el.alt!.querySelector('small')!.textContent = d.catchMode ? H.altCatch : H.alt;
    set('alt', String(Math.max(0, Math.round(d.alt))));
    const down = Math.max(0, -d.vs);
    const ref = Math.max(0, -d.vRef);
    set('vs', down.toFixed(down < 10 ? 1 : 0), d.vs < d.vRef - 3 ? 'bad' : d.vs < d.vRef - 0.5 ? 'warn' : 'good');
    // 속도 막대: 0 ~ 100 m/s, 초록 = 알맞은 속도 둘레
    const vsBar = this.el.vs!.querySelector('.ld-vs')!;
    const sc = (v: number): number => Math.min(100, Math.sqrt(Math.max(0, v) / 120) * 100);
    (vsBar.querySelector('s') as HTMLElement).style.left = `calc(${sc(down)}% - 2px)`;
    const u = vsBar.querySelector('u') as HTMLElement;
    u.style.left = `${sc(Math.max(0, ref - 4))}%`;
    u.style.width = `${Math.max(3, sc(ref + 1.5) - sc(Math.max(0, ref - 4)))}%`;
    set('hs', Math.abs(d.hs).toFixed(1), Math.abs(d.hs) > d.ok.v ? 'warn' : '');
    const tiltD = (d.tilt * 180) / Math.PI;
    set('tilt', Math.abs(tiltD).toFixed(0), Math.abs(tiltD) > d.ok.tilt ? 'warn' : '');
    (this.el.tilt!.querySelector('svg g') as SVGGElement).setAttribute('transform', `rotate(${tiltD})`);
    set('fuel', String(Math.round(d.fuel * 100)), d.fuel < 0.15 ? 'bad' : d.fuel < 0.3 ? 'warn' : '');
    (this.el.fuel!.querySelector('.ld-bar s') as HTMLElement).style.width = `${d.fuel * 100}%`;
    set('thr', String(Math.round(d.thrust * 100)));
    (this.el.thr!.querySelector('.ld-bar s') as HTMLElement).style.width = `${d.thrust * 100}%`;
  }

  dispose(): void {
    this.root.remove();
  }
}

// 크레인 조종 체험 화면 위 계기판·위에서 본 지도·단계 안내·터치 단추·진수 막대(체험 layer 에 붙이고 나갈 때 지운다).
// 글은 data.ts 에서. 스타일은 이 파일이 만든 <style> 하나(layer 안)에만 있다.

import { CRANE_TEXT } from './data';

const T = CRANE_TEXT.play;

const CSS = `
.cr-root{position:absolute;inset:0;pointer-events:none;font-family:inherit;color:#eef3fa;--cr-c:#5aa6e8}
.cr-ins{position:absolute;left:16px;top:78px;width:214px;display:flex;flex-direction:column;gap:6px}
.cr-card{background:rgba(8,12,20,.64);border:1px solid rgba(190,210,240,.18);border-radius:12px;padding:7px 11px;backdrop-filter:blur(6px)}
.cr-card small{display:block;font-size:11px;font-weight:800;color:#9fb0c6;letter-spacing:.02em}
.cr-card b{font:900 21px/1.15 var(--font-num,inherit);letter-spacing:-.02em}
.cr-card b i{font-style:normal;font-size:12px;font-weight:700;color:#9fb0c6;margin-left:3px}
.cr-card em{display:block;font-style:normal;font-size:12px;font-weight:700;color:#cbd6e4;margin-top:2px}
.cr-row{display:flex;gap:6px}.cr-row>.cr-card{flex:1}
.cr-sway{display:flex;align-items:center;gap:10px}
.cr-sway svg{width:38px;height:38px;flex:none}
.cr-good b{color:#7dffb0}.cr-warn b{color:#ffd166}.cr-bad b{color:#ff6b6b}
.cr-map{position:absolute;left:16px;top:372px;width:214px;background:rgba(8,12,20,.64);border:1px solid rgba(190,210,240,.18);border-radius:12px;padding:6px 8px 8px;backdrop-filter:blur(6px)}
.cr-map small{display:block;font-size:11px;font-weight:800;color:#9fb0c6;margin-bottom:4px}
.cr-map canvas{display:block;width:100%;height:auto;border-radius:6px}
.cr-top{position:absolute;left:calc(50% - 190px);top:14px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:8px;width:min(520px,calc(100% - 660px));min-width:300px}
.cr-badges{display:flex;gap:6px}
.cr-badges span{display:none;border-radius:99px;padding:3px 11px;font-size:12px;font-weight:900}
.cr-badges .cr-auto{background:var(--cr-c);color:#08101c}
.cr-badges .cr-assist{background:rgba(125,255,176,.85);color:#06160d}
.cr-root.is-auto .cr-auto,.cr-root.is-assist .cr-assist{display:inline-block}
.cr-step{background:rgba(8,12,20,.66);border:1px solid rgba(190,210,240,.2);border-radius:99px;padding:8px 16px;font-size:15px;font-weight:800;text-align:center}
.cr-step.pop{animation:cr-pop .5s ease}
.cr-cue{font-size:21px;font-weight:900;text-shadow:0 2px 12px rgba(0,0,0,.75);min-height:28px;text-align:center}
.cr-cue.good{color:#7dffb0}.cr-cue.warn{color:#ffd166}.cr-cue.bad{color:#ff8a7a}
.cr-msg{position:absolute;left:50%;top:36%;transform:translate(-50%,-50%) scale(.9);opacity:0;text-align:center;transition:opacity .35s,transform .35s;white-space:nowrap}
.cr-msg b{display:block;font-size:50px;font-weight:900;text-shadow:0 4px 30px rgba(0,0,0,.8)}
.cr-msg span{display:block;font-size:22px;font-weight:800;text-shadow:0 2px 14px rgba(0,0,0,.8);margin-top:4px}
.cr-msg.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
.cr-msg.ok b{color:#7dffb0}.cr-msg.bad b{color:#ff7a6b}
.cr-flash{position:absolute;inset:0;background:#fff;opacity:0}
.cr-touch{position:absolute;left:16px;right:396px;bottom:16px;display:flex;justify-content:space-between;align-items:flex-end;pointer-events:none;gap:10px}
.cr-touch button{pointer-events:auto;border:1px solid rgba(190,210,240,.28);background:rgba(10,16,28,.62);color:#fff;font-weight:900;border-radius:16px;touch-action:none;user-select:none;-webkit-user-select:none;backdrop-filter:blur(6px);width:70px;height:56px;font-size:14px;line-height:1.1}
.cr-touch button.on{background:var(--cr-c);color:#08101c}
.cr-pad{display:grid;grid-template-columns:repeat(3,70px);grid-template-rows:repeat(2,56px);gap:6px}
.cr-pad [data-b=back]{grid-column:2;grid-row:2}.cr-pad [data-b=fwd]{grid-column:2;grid-row:1}
.cr-pad [data-b=left]{grid-column:1;grid-row:2}.cr-pad [data-b=right]{grid-column:3;grid-row:2}
.cr-hoist{display:flex;flex-direction:column;gap:6px}
.cr-hoist button{width:84px}
.cr-keys{position:absolute;left:calc(50% - 190px);top:128px;transform:translateX(-50%);font-size:12.5px;font-weight:700;color:#cdd8e6;background:rgba(8,12,20,.58);padding:6px 12px;border-radius:99px;white-space:nowrap}
.cr-root.is-auto .cr-touch,.cr-root.is-auto .cr-keys{display:none}
.cr-hidden .cr-ins,.cr-hidden .cr-top,.cr-hidden .cr-touch,.cr-hidden .cr-keys,.cr-hidden .cr-map{display:none}
.cr-launch .cr-ins,.cr-launch .cr-touch,.cr-launch .cr-keys,.cr-launch .cr-map{display:none}
.cr-bars{position:absolute;left:16px;top:78px;width:240px;display:none;flex-direction:column;gap:6px}
.cr-launch .cr-bars{display:flex}
.cr-bar{background:rgba(8,12,20,.64);border:1px solid rgba(190,210,240,.18);border-radius:12px;padding:7px 11px}
.cr-bar small{display:flex;justify-content:space-between;font-size:11.5px;font-weight:800;color:#9fb0c6}
.cr-bar small output{color:#fff}
.cr-bar i{display:block;height:9px;border-radius:9px;background:rgba(255,255,255,.12);margin-top:5px;overflow:hidden}
.cr-bar i s{display:block;height:100%;border-radius:9px;background:var(--cr-c);transition:width .15s}
.cr-bar.b i s{background:#7dd3ff}.cr-bar.k i s{background:#ffb347}
@keyframes cr-pop{from{transform:scale(1.08)}to{transform:scale(1)}}
.mk-exp.cr-compact .mk-exp-body{max-height:300px}
@media (max-width:760px){
  .cr-ins{left:8px;right:8px;top:112px;width:auto;flex-direction:row;flex-wrap:wrap;gap:4px}
  .cr-row{display:contents}
  .cr-card{flex:1 1 30%;padding:3px 7px;border-radius:9px}
  .cr-card b{font-size:15px}.cr-card small{font-size:10px}.cr-card em{display:none}
  .cr-sway svg{width:20px;height:20px}
  .cr-map{left:auto;right:8px;top:auto;bottom:calc(var(--cr-panel,100px) + 182px);width:120px;padding:4px}
  .cr-map small{display:none}
  .cr-top{left:50%;top:auto;bottom:calc(38% + 120px);width:calc(100% - 16px);min-width:0}
  .cr-step{font-size:12px;padding:5px 10px}
  .cr-cue{font-size:16px;min-height:22px}
  .cr-msg b{font-size:34px}.cr-msg span{font-size:16px}
  .cr-touch{left:8px;right:8px;bottom:calc(var(--cr-panel,100px) + 8px)}
  .cr-touch button{width:56px;height:48px;font-size:12px}
  .cr-pad{grid-template-columns:repeat(3,56px);grid-template-rows:repeat(2,48px);gap:4px}
  .cr-hoist button{width:66px}
  .cr-keys{display:none}
  .cr-bars{left:8px;top:112px;width:200px}
  .mk-exp.cr-compact .mk-exp-body{max-height:none;overflow:visible}
  .mk-exp.cr-compact .mk-exp-body>*:not(.mk-exp-row){display:none}
}
`;

export type Btn = 'left' | 'right' | 'fwd' | 'back' | 'up' | 'down';

export interface HudData {
  rope: number;
  hookY: number;
  sway: number;
  swayX: number;
  swayZ: number;
  err: number;
  /** 주행·횡행 방향으로 남은 거리(+ = 그쪽으로 가야 함) */
  dx: number;
  dz: number;
  gap: number;
  sink: number;
  okErr: number;
  okSway: number;
}

export interface MapData {
  dock: { x0: number; x1: number; hw: number };
  /** 놓인 블록(x0, x1, z 반폭) */
  placed: [number, number, number][];
  target: [number, number, number, number] | null; // x, z, 반길이, 반폭
  block: [number, number, number, number] | null;
  staged: [number, number, number, number][];
  gantryX: number;
  trolleyZ: number;
  railZ: number;
}

export class CraneHud {
  readonly root: HTMLElement;
  readonly held: Record<Btn, boolean> = { left: false, right: false, fwd: false, back: false, up: false, down: false };
  private el: Record<string, HTMLElement> = {};
  private stepText = '';
  private cueKey = '';
  private map: HTMLCanvasElement;
  constructor(parent: HTMLElement, color: string, onView: () => void) {
    const r = document.createElement('div');
    r.className = 'cr-root cr-hidden';
    r.style.setProperty('--cr-c', color);
    const H = T.hud;
    const L = T.launch;
    r.innerHTML = `<style>${CSS}</style>
      <div class="cr-ins">
        <div class="cr-row">
          <div class="cr-card" data-k="rope"><small>${H.rope}</small><b>0<i>${H.m}</i></b></div>
          <div class="cr-card" data-k="hook"><small>${H.hookY}</small><b>0<i>${H.m}</i></b></div>
        </div>
        <div class="cr-card cr-sway" data-k="sway"><svg viewBox="-20 -20 40 40"><line x1="-16" y1="-16" x2="16" y2="-16" stroke="#6f7c8c" stroke-width="2"/><g><line x1="0" y1="-16" x2="0" y2="8" stroke="#cfd8e6" stroke-width="1.6"/><rect x="-6" y="8" width="12" height="8" rx="1.5" fill="#e9a92b"/></g></svg><div><small>${H.sway}</small><b>0<i>${H.deg}</i></b></div></div>
        <div class="cr-card" data-k="err"><small>${H.err}</small><b>0<i>${H.m}</i></b><em></em></div>
        <div class="cr-row">
          <div class="cr-card" data-k="gap"><small>${H.gap}</small><b>0<i>${H.m}</i></b></div>
          <div class="cr-card" data-k="sink"><small>${H.speed}</small><b>0<i>${H.ms}</i></b></div>
        </div>
      </div>
      <div class="cr-map"><small>${H.map}</small><canvas width="440" height="300"></canvas></div>
      <div class="cr-top"><div class="cr-badges"><span class="cr-auto">${H.auto}</span><span class="cr-assist">${H.assist}</span></div><div class="cr-step"></div><div class="cr-cue"></div></div>
      <div class="cr-bars">
        <div class="cr-bar" data-k="water"><small><span>${L.water}</span><output></output></small><i><s></s></i></div>
        <div class="cr-bar b" data-k="buoy"><small><span>${L.buoy}</span><output></output></small><i><s></s></i></div>
        <div class="cr-bar k" data-k="keel"><small><span>${L.blocks}</span><output></output></small><i><s></s></i></div>
      </div>
      <div class="cr-msg"><b></b><span></span></div>
      <div class="cr-touch">
        <div class="cr-pad">
          <button type="button" data-b="fwd">▲<br>${T.touch.fwd}</button>
          <button type="button" data-b="left">◀<br>${T.touch.left}</button>
          <button type="button" data-b="back">▼<br>${T.touch.back}</button>
          <button type="button" data-b="right">▶<br>${T.touch.right}</button>
        </div>
        <div class="cr-hoist">
          <button type="button" data-b="up">⤒ ${T.touch.up}</button>
          <button type="button" data-b="down">⤓ ${T.touch.down}</button>
          <button type="button" data-v="1">${T.view[1]}</button>
        </div>
      </div>
      <div class="cr-keys">${T.keys}</div>
      <div class="cr-flash"></div>`;
    parent.appendChild(r);
    this.root = r;
    for (const k of ['rope', 'hook', 'sway', 'err', 'gap', 'sink', 'water', 'buoy', 'keel']) this.el[k] = r.querySelector(`[data-k="${k}"]`)!;
    this.el.step = r.querySelector('.cr-step')!;
    this.el.cue = r.querySelector('.cr-cue')!;
    this.el.msg = r.querySelector('.cr-msg')!;
    this.el.flash = r.querySelector('.cr-flash')!;
    this.el.viewBtn = r.querySelector('[data-v]')!;
    this.map = r.querySelector('.cr-map canvas')!;
    r.querySelectorAll<HTMLButtonElement>('.cr-touch button[data-b]').forEach((b) => {
      const k = b.dataset.b as Btn;
      const on = (e: PointerEvent): void => {
        e.preventDefault();
        e.stopPropagation();
        b.setPointerCapture?.(e.pointerId);
        this.held[k] = true;
        b.classList.add('on');
      };
      const off = (e: PointerEvent): void => {
        e.preventDefault();
        this.held[k] = false;
        b.classList.remove('on');
      };
      b.addEventListener('pointerdown', on);
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      b.addEventListener('lostpointercapture', off);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    this.el.viewBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    this.el.viewBtn.addEventListener('click', () => onView());
  }

  show(on: boolean): void {
    this.root.classList.toggle('cr-hidden', !on);
    if (!on) this.releaseAll();
  }
  setAuto(on: boolean): void {
    this.root.classList.toggle('is-auto', on);
  }
  setAssist(on: boolean): void {
    this.root.classList.toggle('is-assist', on);
  }
  setLaunch(on: boolean): void {
    this.root.classList.toggle('cr-launch', on);
  }
  setViewLabel(top: boolean): void {
    this.el.viewBtn!.textContent = T.view[top ? 0 : 1];
  }
  setPanelHeight(px: number): void {
    this.root.style.setProperty('--cr-panel', `${Math.round(px)}px`);
  }
  releaseAll(): void {
    for (const k of Object.keys(this.held) as Btn[]) this.held[k] = false;
    this.root.querySelectorAll('.cr-touch button').forEach((b) => b.classList.remove('on'));
  }
  setStep(text: string): void {
    if (text === this.stepText) return;
    this.stepText = text;
    const s = this.el.step!;
    s.textContent = text;
    s.style.display = text ? '' : 'none';
    s.classList.remove('pop');
    void s.offsetWidth;
    s.classList.add('pop');
  }
  setCue(text: string, kind: '' | 'good' | 'warn' | 'bad' = ''): void {
    const key = kind + text;
    if (key === this.cueKey) return;
    this.cueKey = key;
    this.el.cue!.textContent = text;
    this.el.cue!.className = `cr-cue ${kind}`;
  }
  message(big: string, small = '', ok: boolean | null = null): void {
    const m = this.el.msg!;
    m.querySelector('b')!.textContent = big;
    m.querySelector('span')!.textContent = small;
    m.className = `cr-msg ${big ? 'on' : ''} ${ok === null ? '' : ok ? 'ok' : 'bad'}`;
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

  update(d: HudData): void {
    const H = T.hud;
    const set = (k: string, v: string, cls = '', unit?: string): void => {
      const c = this.el[k]!;
      const b = c.querySelector('b')!;
      const u = b.querySelector('i')!;
      if (unit !== undefined) u.textContent = unit;
      if (b.firstChild && b.firstChild.nodeType === 3) b.firstChild.textContent = v;
      else b.insertBefore(document.createTextNode(v), u);
      c.classList.toggle('cr-good', cls === 'good');
      c.classList.toggle('cr-warn', cls === 'warn');
      c.classList.toggle('cr-bad', cls === 'bad');
    };
    set('rope', d.rope.toFixed(1));
    set('hook', d.hookY.toFixed(1), d.hookY > 79.9 ? 'warn' : '');
    set('sway', d.sway.toFixed(1), d.sway > d.okSway * 2.5 ? 'bad' : d.sway > d.okSway ? 'warn' : 'good');
    const g = this.el.sway!.querySelector('svg g') as SVGGElement;
    const ang = Math.max(-40, Math.min(40, d.swayX * 6));
    g.setAttribute('transform', `rotate(${-ang} 0 -16)`);
    if (d.err < 1) set('err', String(Math.round(d.err * 100)), d.err <= d.okErr ? 'good' : 'warn', H.cm);
    else set('err', d.err.toFixed(1), d.err <= d.okErr ? 'good' : '', H.m);
    const ar = (v: number, pos: string, neg: string): string => (Math.abs(v) < 0.05 ? '' : `${v > 0 ? pos : neg} ${Math.abs(v).toFixed(1)}`);
    const parts = [ar(d.dx, `${H.gx} ▶`, `${H.gx} ◀`), ar(-d.dz, `${H.tz} ▲`, `${H.tz} ▼`)].filter(Boolean);
    this.el.err!.querySelector('em')!.textContent = parts.join(' · ');
    set('gap', d.gap.toFixed(1), d.gap < 3 ? 'warn' : '');
    set('sink', Math.max(0, d.sink).toFixed(2), d.sink > 1.0 ? 'bad' : d.sink > 0.45 ? 'warn' : '');
  }

  bars(water: number, waterText: string, buoy: number, buoyText: string, keel: number, keelText: string): void {
    const put = (k: string, v: number, t: string): void => {
      const c = this.el[k]!;
      (c.querySelector('s') as HTMLElement).style.width = `${Math.max(0, Math.min(1, v)) * 100}%`;
      c.querySelector('output')!.textContent = t;
    };
    put('water', water, waterText);
    put('buoy', buoy, buoyText);
    put('keel', keel, keelText);
  }

  drawMap(m: MapData): void {
    const c = this.map;
    const g = c.getContext('2d')!;
    const W = c.width;
    const Hh = c.height;
    g.clearRect(0, 0, W, Hh);
    // 보기 범위: x -140 ~ 140, z -70 ~ 70 (위 = -z)
    const sx = W / 290;
    const X = (x: number): number => (x + 145) * sx;
    const Z = (z: number): number => Hh / 2 + z * sx;
    g.fillStyle = 'rgba(190,190,182,0.22)';
    g.fillRect(0, 0, W, Hh);
    // 레일
    g.strokeStyle = 'rgba(160,170,180,0.7)';
    g.lineWidth = 2;
    for (const z of [-m.railZ, m.railZ]) {
      g.beginPath();
      g.moveTo(0, Z(z));
      g.lineTo(W, Z(z));
      g.stroke();
    }
    // 도크
    g.fillStyle = 'rgba(20,40,60,0.75)';
    g.fillRect(X(m.dock.x0), Z(-m.dock.hw), (m.dock.x1 - m.dock.x0) * sx, 2 * m.dock.hw * sx);
    // 바다
    g.fillStyle = 'rgba(40,110,150,0.8)';
    g.fillRect(X(m.dock.x1 + 5), 0, W - X(m.dock.x1 + 5), Hh);
    g.fillStyle = 'rgba(150,160,170,0.9)';
    for (const [x0, x1, hz] of m.placed) g.fillRect(X(x0), Z(-hz), (x1 - x0) * sx, 2 * hz * sx);
    g.fillStyle = 'rgba(120,130,140,0.85)';
    for (const [x, z, hx, hz] of m.staged) g.fillRect(X(x - hx), Z(z - hz), 2 * hx * sx, 2 * hz * sx);
    if (m.target) {
      const [x, z, hx, hz] = m.target;
      g.setLineDash([6, 4]);
      g.strokeStyle = '#7dffb0';
      g.lineWidth = 3;
      g.strokeRect(X(x - hx), Z(z - hz), 2 * hx * sx, 2 * hz * sx);
      g.setLineDash([]);
    }
    if (m.block) {
      const [x, z, hx, hz] = m.block;
      g.fillStyle = 'rgba(233,169,43,0.85)';
      g.fillRect(X(x - hx), Z(z - hz), 2 * hx * sx, 2 * hz * sx);
    }
    // 크레인(거더 선 + 트롤리 점)
    g.strokeStyle = '#ffd166';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(X(m.gantryX), Z(-m.railZ - 4));
    g.lineTo(X(m.gantryX), Z(m.railZ + 4));
    g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(X(m.gantryX), Z(m.trolleyZ), 6, 0, Math.PI * 2);
    g.fill();
  }

  dispose(): void {
    this.root.remove();
  }
}

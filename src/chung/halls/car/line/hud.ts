// 조립 라인 체험 화면 위: 공정 띠(아홉 칸 + 차 표시 + 작업 진행), 빠르기·대수 계기, 부품 상자(단추 아홉 + 숫자 키),
// 도장 색 고르기, 큰 알림, 놓친 공정 기록. 체험 layer 에 붙이고 나갈 때 지운다. 글은 data.ts.

import { LINE_TEXT, STEPS, type StepId } from './data';

const T = LINE_TEXT.play;

const ICON: Record<StepId, string> = {
  weld: '<path d="M4 20l7-7M13 11l2-2M15 5l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" />',
  paint: '<rect x="7" y="9" width="8" height="12" rx="1.5"/><path d="M9 9V6h4v3M15 6h3M18 4v4" />',
  engine: '<path d="M4 10h3V8h8v2h2l2 2v5h-2v2H7l-3-3z"/><path d="M9 8V5h4v3" />',
  axle: '<circle cx="5" cy="16" r="3"/><circle cx="19" cy="16" r="3"/><path d="M8 16h8M12 16V6" />',
  seat: '<path d="M7 4h4l1 10h6v3H8z"/><path d="M9 17v3M16 17v3" />',
  glass: '<path d="M4 18l3-11h10l3 11z"/><path d="M8 15l3-5" />',
  door: '<path d="M5 4h11l3 6v10H5z"/><path d="M5 10h14M14 14h2" />',
  wheel: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 4v5M12 15v5M4 12h5M15 12h5" />',
  check: '<path d="M4 12a8 5 0 0 1 9-5v10a8 5 0 0 1-9-5z"/><path d="M15 8h5M15 12h6M15 16h5" />'
};

const CSS = `
.ln-root{position:absolute;inset:0;pointer-events:none;font-family:inherit;color:#eef3fa;--ln-c:#f07a28}
.ln-hidden .ln-strip,.ln-hidden .ln-info,.ln-hidden .ln-tray,.ln-hidden .ln-log,.ln-hidden .ln-keys{display:none}
.ln-strip{position:absolute;left:16px;right:396px;top:74px;display:grid;grid-template-columns:repeat(9,1fr);gap:4px;padding:6px;background:rgba(8,12,20,.62);border:1px solid rgba(190,210,240,.18);border-radius:14px;backdrop-filter:blur(6px)}
.ln-cell{position:relative;height:52px;border-radius:9px;background:rgba(255,255,255,.06);padding:4px 6px;overflow:hidden}
.ln-cell small{display:block;font-size:10.5px;font-weight:900;color:#9fb0c6}
.ln-cell b{display:block;font-size:12.5px;font-weight:800;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ln-cell i{position:absolute;left:0;bottom:0;height:5px;width:0;background:var(--ln-c);transition:width .1s}
.ln-cell.occ{background:rgba(240,122,40,.18);box-shadow:inset 0 0 0 1px rgba(240,122,40,.55)}
.ln-cell.done-flash{animation:ln-ok .6s ease}
.ln-cell.miss-flash{animation:ln-bad .7s ease}
.ln-cars{position:absolute;left:6px;right:6px;bottom:-12px;height:22px}
.ln-car{position:absolute;top:0;transform:translateX(-50%);min-width:22px;height:20px;border-radius:10px;background:#fff;color:#08101c;font:900 12px/20px inherit;text-align:center;padding:0 5px;box-shadow:0 2px 8px rgba(0,0,0,.5)}
.ln-car.bad{background:#ff8a7a}.ln-car.ok{background:#7dffb0}
.ln-info{position:absolute;left:16px;top:150px;width:200px;display:flex;flex-direction:column;gap:6px}
.ln-card{background:rgba(8,12,20,.64);border:1px solid rgba(190,210,240,.18);border-radius:12px;padding:7px 11px;backdrop-filter:blur(6px)}
.ln-card small{display:block;font-size:11px;font-weight:800;color:#9fb0c6}
.ln-card b{font:900 21px/1.15 inherit}
.ln-card b i{font-style:normal;font-size:12px;font-weight:700;color:#9fb0c6;margin-left:3px}
.ln-card em{display:block;font-style:normal;font-size:10.5px;font-weight:700;color:#ffd166;margin-top:1px}
.ln-badges{display:flex;gap:6px}
.ln-badges span{display:none;border-radius:99px;padding:3px 11px;font-size:12px;font-weight:900;background:var(--ln-c);color:#08101c}
.ln-root.is-demo .ln-b-demo,.ln-root.is-hint .ln-b-hint{display:inline-block}
.ln-root.is-hint .ln-b-hint{background:rgba(125,255,176,.9);color:#06160d}
.ln-tray{position:absolute;left:16px;right:396px;bottom:14px;display:flex;flex-direction:column;gap:6px;align-items:center}
.ln-colors{display:flex;gap:6px;align-items:center;pointer-events:auto;background:rgba(8,12,20,.62);border-radius:99px;padding:4px 10px;font-size:12px;font-weight:800}
.ln-colors button{width:26px;height:26px;border-radius:50%;border:2px solid rgba(255,255,255,.35);cursor:pointer}
.ln-colors button.on{border-color:#fff;box-shadow:0 0 0 2px var(--ln-c)}
.ln-btns{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:6px;width:100%;max-width:900px}
.ln-btns button{pointer-events:auto;position:relative;border:1px solid rgba(190,210,240,.28);background:rgba(12,18,30,.78);color:#fff;border-radius:12px;padding:6px 4px 7px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px;font:800 12px/1.15 inherit;touch-action:manipulation;overflow:hidden;min-height:66px}
.ln-btns button:hover{background:rgba(30,40,58,.9)}
.ln-btns button kbd{position:absolute;left:5px;top:4px;font:900 11px inherit;color:#9fb0c6}
.ln-btns svg{width:26px;height:26px;fill:none;stroke:#f3e7c9;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.ln-btns button.hint{border-color:#7dffb0;box-shadow:0 0 0 2px rgba(125,255,176,.55),0 0 18px rgba(125,255,176,.45);animation:ln-pulse 1s ease-in-out infinite}
.ln-btns button.work{background:rgba(240,122,40,.35)}
.ln-btns button.lock{opacity:.45}
.ln-btns button s{position:absolute;left:0;bottom:0;height:4px;width:0;background:var(--ln-c)}
.ln-root.is-demo .ln-btns button{pointer-events:none}
.ln-msg{position:absolute;left:calc(50% - 190px);top:40%;transform:translate(-50%,-50%) scale(.92);opacity:0;text-align:center;transition:opacity .3s,transform .3s;width:min(640px,calc(100% - 440px))}
.ln-msg b{display:block;font-size:40px;font-weight:900;text-shadow:0 4px 26px rgba(0,0,0,.85)}
.ln-msg span{display:block;font-size:19px;font-weight:800;text-shadow:0 2px 12px rgba(0,0,0,.9);margin-top:6px;line-height:1.35}
.ln-msg.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
.ln-msg.ok b{color:#7dffb0}.ln-msg.bad b{color:#ff7a6b}.ln-msg.warn b{color:#ffd166}
.ln-log{position:absolute;left:16px;top:370px;width:220px;display:flex;flex-direction:column;gap:4px}
.ln-log p{margin:0;background:rgba(8,12,20,.62);border-left:3px solid #ff8a7a;border-radius:8px;padding:5px 8px;font-size:12px;font-weight:800}
.ln-log p.ok{border-left-color:#7dffb0}
.ln-keys{position:absolute;left:calc(50% - 190px);bottom:150px;transform:translateX(-50%);font-size:12px;font-weight:700;color:#cdd8e6;background:rgba(8,12,20,.58);padding:5px 12px;border-radius:99px;white-space:nowrap}
.ln-root.is-demo .ln-keys{display:none}
@keyframes ln-pulse{50%{box-shadow:0 0 0 3px rgba(125,255,176,.8),0 0 26px rgba(125,255,176,.6)}}
@keyframes ln-ok{0%{background:rgba(125,255,176,.6)}100%{background:rgba(255,255,255,.06)}}
@keyframes ln-bad{0%{background:rgba(255,100,90,.7)}100%{background:rgba(255,255,255,.06)}}
.mk-exp.ln-compact .mk-exp-body{max-height:330px}
@media (max-width:760px){
  .ln-strip{left:6px;right:6px;top:112px;gap:2px;padding:4px;border-radius:10px}
  .ln-cell{height:30px;padding:2px 3px;border-radius:6px}
  .ln-cell b{display:none}
  .ln-cell small{font-size:12px;text-align:center}
  .ln-cars{bottom:-10px;height:18px}
  .ln-car{min-width:18px;height:16px;font-size:10px;line-height:16px}
  .ln-info{left:6px;right:6px;top:162px;width:auto;flex-direction:row;flex-wrap:wrap;gap:4px}
  .ln-card{flex:1 1 28%;padding:3px 7px;border-radius:9px}
  .ln-card b{font-size:14px}.ln-card small{font-size:9.5px}.ln-card em{display:none}
  .ln-badges{display:none}
  .ln-tray{left:6px;right:6px;bottom:calc(var(--ln-panel,100px) + 6px)}
  .ln-btns{grid-template-columns:repeat(5,minmax(0,1fr));gap:4px}
  .ln-btns button{min-height:50px;font-size:10.5px;padding:4px 2px;border-radius:9px}
  .ln-btns svg{width:20px;height:20px}
  .ln-colors{padding:3px 8px}.ln-colors button{width:22px;height:22px}
  .ln-msg{left:50%;top:38%;width:calc(100% - 20px)}
  .ln-msg b{font-size:26px}.ln-msg span{font-size:14px}
  .ln-log{left:6px;top:218px;width:170px}
  .ln-log p{font-size:10.5px;padding:3px 6px}
  .ln-keys{display:none}
  .mk-exp.ln-compact .mk-exp-body{max-height:none;overflow:visible}
  .mk-exp.ln-compact .mk-exp-body>*:not(.mk-exp-row):not(.ln-keep){display:none}
}
`;

export class LineHud {
  readonly root: HTMLElement;
  private cells: HTMLElement[] = [];
  private bars: HTMLElement[] = [];
  private cars: HTMLElement[] = [];
  private btns = new Map<StepId, HTMLButtonElement>();
  private btnBars = new Map<StepId, HTMLElement>();
  private colorBtns: HTMLButtonElement[] = [];
  private el: Record<string, HTMLElement> = {};
  private msgTimer = 0;
  private logLines: HTMLElement[] = [];
  /** 단추 순서(부품 상자 칸 → 공정) */
  order: StepId[] = STEPS.map((s) => s.id);

  constructor(parent: HTMLElement, color: string, private onPick: (s: StepId) => void, private onColor: (i: number) => void, colors: number[]) {
    const r = document.createElement('div');
    r.className = 'ln-root ln-hidden';
    r.style.setProperty('--ln-c', color);
    const H = T.hud;
    r.innerHTML = `<style>${CSS}</style>
      <div class="ln-strip">${STEPS.map((s, i) => `<div class="ln-cell"><small>${i + 1}</small><b>${s.name}</b><i></i></div>`).join('')}<div class="ln-cars"></div></div>
      <div class="ln-info">
        <div class="ln-badges"><span class="ln-b-demo">${H.demo}</span><span class="ln-b-hint">${H.hint}</span></div>
        <div class="ln-card" data-k="speed"><small>${H.speed}</small><b>1<i></i></b></div>
        <div class="ln-card" data-k="rate"><small>${H.rate}</small><b>0<i>${H.unit}</i></b><em>${H.calc}</em></div>
        <div class="ln-card" data-k="made"><small>${H.cars}</small><b>0<i></i></b></div>
      </div>
      <div class="ln-log"></div>
      <div class="ln-msg"><b></b><span></span></div>
      <div class="ln-keys">${T.keys}</div>
      <div class="ln-tray">
        <div class="ln-colors"><span>${T.colorLabel}</span>${colors.map((c, i) => `<button type="button" data-c="${i}" aria-label="${T.colors[i]}" style="background:#${c.toString(16).padStart(6, '0')}"></button>`).join('')}</div>
        <div class="ln-btns"></div>
      </div>`;
    parent.appendChild(r);
    this.root = r;
    this.cells = [...r.querySelectorAll<HTMLElement>('.ln-cell')];
    this.bars = this.cells.map((c) => c.querySelector('i')!);
    for (const k of ['speed', 'rate', 'made']) this.el[k] = r.querySelector(`[data-k="${k}"]`)!;
    this.el.msg = r.querySelector('.ln-msg')!;
    this.el.log = r.querySelector('.ln-log')!;
    this.el.cars = r.querySelector('.ln-cars')!;
    this.el.btns = r.querySelector('.ln-btns')!;
    this.colorBtns = [...r.querySelectorAll<HTMLButtonElement>('.ln-colors button')];
    this.colorBtns.forEach((b, i) => {
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      b.addEventListener('click', () => this.onColor(i));
    });
    this.buildButtons();
  }

  /** 부품 상자 단추(order 순서) */
  buildButtons(): void {
    const box = this.el.btns!;
    box.innerHTML = '';
    this.btns.clear();
    this.btnBars.clear();
    this.order.forEach((id, i) => {
      const s = STEPS.find((x) => x.id === id)!;
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.s = id;
      b.innerHTML = `<kbd>${i + 1}</kbd><svg viewBox="0 0 24 24">${ICON[id]}</svg><span>${s.part}</span><s></s>`;
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      b.addEventListener('click', () => this.onPick(id));
      box.appendChild(b);
      this.btns.set(id, b);
      this.btnBars.set(id, b.querySelector('s')!);
    });
  }

  show(on: boolean): void {
    this.root.classList.toggle('ln-hidden', !on);
  }
  setDemo(on: boolean): void {
    this.root.classList.toggle('is-demo', on);
  }
  setHint(on: boolean): void {
    this.root.classList.toggle('is-hint', on);
  }
  setColor(i: number): void {
    this.colorBtns.forEach((b, k) => b.classList.toggle('on', k === i));
  }
  setPanelHeight(px: number): void {
    this.root.style.setProperty('--ln-panel', `${Math.round(px)}px`);
  }

  info(speedLevel: number, rate: number, made: number, total: number): void {
    const put = (k: string, v: string, unit?: string): void => {
      const b = this.el[k]!.querySelector('b')!;
      const u = b.querySelector('i')!;
      if (unit !== undefined) u.textContent = unit;
      if (b.firstChild && b.firstChild.nodeType === 3) b.firstChild.textContent = v;
      else b.insertBefore(document.createTextNode(v), u);
    };
    put('speed', String(speedLevel), ' / 5');
    put('rate', `${T.hud.about} ${Math.round(rate)}`);
    put('made', `${made} / ${total}`, '');
  }

  /** 칸 상태: occupied(차 있음), work(0~1 진행) */
  cell(i: number, occupied: boolean, work: number): void {
    this.cells[i]!.classList.toggle('occ', occupied);
    this.bars[i]!.style.width = `${Math.max(0, Math.min(1, work)) * 100}%`;
  }
  flashCell(i: number, ok: boolean): void {
    const c = this.cells[i]!;
    c.classList.remove('done-flash', 'miss-flash');
    void c.offsetWidth;
    c.classList.add(ok ? 'done-flash' : 'miss-flash');
  }

  /** 차 표시(띠 위 위치 0~1, 번호, 상태) */
  carMarks(list: { k: number; n: number; state: '' | 'ok' | 'bad' }[]): void {
    const box = this.el.cars!;
    while (this.cars.length < list.length) {
      const d = document.createElement('span');
      d.className = 'ln-car';
      box.appendChild(d);
      this.cars.push(d);
    }
    this.cars.forEach((d, i) => {
      const c = list[i];
      d.style.display = c ? '' : 'none';
      if (!c) return;
      d.style.left = `${Math.max(0, Math.min(1, c.k)) * 100}%`;
      d.textContent = String(c.n);
      d.className = `ln-car ${c.state}`;
    });
  }

  /** 단추 상태: hint(지금 끼울 것), work(작업 중 진행), lock(잠깐 막힘) */
  buttons(hint: Set<StepId>, work: Map<StepId, number>, lock: boolean): void {
    for (const [id, b] of this.btns) {
      b.classList.toggle('hint', hint.has(id));
      const w = work.get(id);
      b.classList.toggle('work', w !== undefined);
      b.classList.toggle('lock', lock);
      this.btnBars.get(id)!.style.width = `${(w ?? 0) * 100}%`;
    }
  }

  message(big: string, small = '', kind: '' | 'ok' | 'bad' | 'warn' = '', hold = 2.2): void {
    const m = this.el.msg!;
    m.querySelector('b')!.textContent = big;
    m.querySelector('span')!.textContent = small;
    m.className = `ln-msg ${big ? 'on' : ''} ${kind}`;
    this.msgTimer = big ? hold : 0;
  }
  log(text: string, ok = false): void {
    const p = document.createElement('p');
    p.textContent = text;
    if (ok) p.className = 'ok';
    this.el.log!.prepend(p);
    this.logLines.unshift(p);
    while (this.logLines.length > 4) this.logLines.pop()!.remove();
  }
  clearLog(): void {
    this.logLines.forEach((p) => p.remove());
    this.logLines = [];
  }
  tick(dt: number): void {
    if (this.msgTimer > 0) {
      this.msgTimer -= dt;
      if (this.msgTimer <= 0) this.el.msg!.classList.remove('on');
    }
  }

  dispose(): void {
    this.root.remove();
  }
}

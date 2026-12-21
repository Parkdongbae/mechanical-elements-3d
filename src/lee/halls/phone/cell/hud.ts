// ★ 전화가 이어지는 길 체험 화면 위 표시(DOM): 단계 표, 안내 한 줄, 숫자 카드, 신호 막대 두 개, 범례, 지도 위 이름표, 확대 단추,
// 「통화 넘기기」 큰 단추, 실패·결과 창. 체험 layer 에 붙이고 나갈 때 통째로 지운다. 스타일은 이 파일의 <style> 하나에만.

import { CELL } from '../data';

const T = CELL.handover;

export const HUES = ['#2fd3c4', '#ffb547', '#a78bff', '#7fdc5a', '#5cb8ff', '#ffd84d', '#eef2f5', '#3f6dff'];

const CSS = `
.pc-root{position:absolute;inset:0;pointer-events:none;color:#eef3fa;font-weight:700;--pc-c:#19b7a8}
.pc-top{position:absolute;left:16px;top:76px;right:400px;display:flex;flex-direction:column;align-items:flex-start;gap:8px}
.pc-steps{display:flex;gap:6px;background:rgba(8,14,20,.72);border:1px solid rgba(180,230,225,.22);border-radius:99px;padding:5px;flex-wrap:wrap}
.pc-steps span{padding:5px 12px;border-radius:99px;font-size:14px;font-weight:800;color:#9fb6c0;white-space:nowrap}
.pc-steps span.on{background:var(--pc-c);color:#04201d}
.pc-steps span.done{color:#7dffb0}
.pc-demo{display:none;background:#ffd166;color:#201600!important;border-radius:99px}
.pc-root.is-demo .pc-demo{display:inline-block}
.pc-cue{background:rgba(8,14,20,.72);border:1px solid rgba(180,230,225,.22);border-radius:14px;padding:8px 14px;font-size:16px;font-weight:800;max-width:600px}
.pc-cue.ok{color:#7dffb0;border-color:rgba(125,255,176,.5)}.pc-cue.warn{color:#ffd166;border-color:rgba(255,209,102,.5)}.pc-cue.bad{color:#ff8a7a;border-color:rgba(255,122,107,.6)}
.pc-cards{display:flex;gap:8px;flex-wrap:wrap}
.pc-card{background:rgba(8,14,20,.72);border:1px solid rgba(180,230,225,.22);border-radius:14px;padding:7px 12px;min-width:104px}
.pc-card small{display:block;font-size:12px;font-weight:800;color:#9fb6c0;white-space:nowrap}
.pc-card b{font-size:21px;font-weight:900;letter-spacing:-.02em}
.pc-card.bad b{color:#ff8a7a}.pc-card.ok b{color:#7dffb0}
.pc-sig{background:rgba(8,14,20,.78);border:1px solid rgba(180,230,225,.25);border-radius:14px;padding:9px 13px;width:330px;display:none}
.pc-root.run .pc-sig{display:block}
.pc-sig-row{margin:3px 0 7px}
.pc-sig-head{display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:800;gap:8px}
.pc-sig-head i{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:6px;vertical-align:-1px;background:var(--c,#888)}
.pc-bar{position:relative;height:14px;border-radius:7px;background:rgba(255,255,255,.1);margin-top:4px;overflow:hidden}
.pc-bar b{position:absolute;left:0;top:0;bottom:0;border-radius:7px;background:var(--c,#2fd3c4);transition:width .08s linear}
.pc-bar u{position:absolute;top:0;bottom:0;width:2px;background:rgba(255,255,255,.7)}
.pc-bar u.d{background:#ff7a6b}
.pc-bar-ticks{position:relative;height:13px;font-size:10px;color:#9fb6c0}
.pc-bar-ticks span{position:absolute;transform:translateX(-50%);white-space:nowrap}
.pc-call{display:flex;justify-content:space-between;font-size:13px;font-weight:800;margin-top:2px}
.pc-call .on{color:#7dffb0}.pc-call .off{color:#ff8a7a}
.pc-legend{position:absolute;left:16px;bottom:48px;display:flex;gap:10px;background:rgba(8,14,20,.62);padding:5px 11px;border-radius:99px;font-size:12px;font-weight:800}
.pc-legend span i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-2px}
.pc-note{position:absolute;left:16px;bottom:14px;font-size:14px;font-weight:800;color:#cfe0e6;background:rgba(8,14,20,.6);padding:5px 11px;border-radius:99px;max-width:calc(100% - 440px)}
.pc-zoom{position:absolute;right:400px;top:76px;display:flex;flex-direction:column;gap:6px;pointer-events:auto}
.pc-zoom button{width:44px;height:40px;border-radius:12px;border:1px solid rgba(180,230,225,.3);background:rgba(8,14,20,.72);color:#eef3fa;font-size:13px;font-weight:900;cursor:pointer;touch-action:manipulation}
.pc-press{position:absolute;left:calc(50% - 200px);bottom:70px;transform:translateX(-50%);pointer-events:auto;display:none;padding:16px 30px;border-radius:99px;border:2px solid rgba(255,255,255,.5);background:rgba(8,14,20,.8);color:#fff;font-size:21px;font-weight:900;cursor:pointer;touch-action:manipulation;box-shadow:0 6px 24px rgba(0,0,0,.4)}
.pc-press.on{display:block}
.pc-press.hint{background:var(--pc-c);color:#04201d;border-color:#c9fff6;animation:pc-glow .6s ease-in-out infinite alternate}
.pc-press small{display:block;font-size:12px;font-weight:800;opacity:.85}
.pc-labels{position:absolute;inset:0;overflow:hidden}
.pc-lab{position:absolute;transform:translate(-50%,-100%);white-space:nowrap;font-size:12px;font-weight:900;padding:3px 9px;border-radius:99px;background:rgba(8,14,20,.78);border:1px solid rgba(255,255,255,.28);color:#fff}
.pc-lab.t{padding:2px 7px;font-size:11px;border-color:var(--c);color:var(--c)}
.pc-lab.warn{background:rgba(120,20,16,.85);border-color:#ff8a7a;color:#ffe3df;font-size:13px}
.pc-lab.shade{background:rgba(30,36,44,.85);border-color:#9aa6b4;color:#dfe6ee}
.pc-lab.ray{background:rgba(8,14,20,.7);border-color:#ffd166;color:#ffe9b0}
.pc-lab.me{border-color:#7dffb0;color:#d8ffe8}
.pc-pop{position:absolute;left:calc(50% - 200px);top:30%;transform:translateX(-50%);font-size:28px;font-weight:900;text-shadow:0 2px 14px rgba(0,0,0,.85);opacity:0;transition:opacity .25s;white-space:nowrap}
.pc-pop.on{opacity:1}.pc-pop.ok{color:#7dffb0}.pc-pop.warn{color:#ffd166}.pc-pop.bad{color:#ff8a7a}
.pc-over{position:absolute;inset:0;display:none;align-items:center;justify-content:center;padding-right:390px;background:rgba(4,8,12,.35);pointer-events:auto}
.pc-over.on{display:flex}
.pc-root.dlg .pc-cue,.pc-root.dlg .pc-pop,.pc-root.dlg .pc-press{visibility:hidden}
.pc-box{max-width:520px;background:rgba(10,16,22,.95);border:1px solid rgba(180,230,225,.35);border-radius:20px;padding:20px 24px;box-shadow:0 12px 40px rgba(0,0,0,.5)}
.pc-box.bad{border-color:rgba(255,122,107,.7)}
.pc-box h3{margin:0 0 10px;font-size:22px;font-weight:900}
.pc-box.bad h3{color:#ff9d90}.pc-box.good h3{color:#7dffb0}
.pc-box p{margin:0 0 9px;font-size:15px;line-height:1.55;font-weight:700;color:#dbe6ec}
.pc-box p.why{color:#fff;font-weight:800;background:rgba(255,255,255,.06);border-radius:10px;padding:8px 11px}
.pc-box .pc-stats{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 10px}
.pc-box .pc-stats div{background:rgba(255,255,255,.06);border-radius:12px;padding:7px 11px}
.pc-box .pc-stats small{display:block;font-size:11px;color:#9fb6c0}
.pc-box .pc-stats b{font-size:19px;font-weight:900;color:var(--pc-c)}
.pc-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
.pc-row button{padding:10px 18px;border-radius:99px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.08);color:#fff;font-size:15px;font-weight:900;cursor:pointer;touch-action:manipulation}
.pc-row button.p{background:var(--pc-c);color:#04201d;border-color:transparent}
@keyframes pc-glow{from{box-shadow:0 0 0 rgba(47,211,196,.0)}to{box-shadow:0 0 26px rgba(47,211,196,.9)}}
@media (max-width:760px){
  .pc-top{left:8px;right:60px;top:112px;gap:5px}
  .pc-steps{padding:3px;gap:3px}.pc-steps span{padding:3px 8px;font-size:11px}
  .pc-cue{font-size:13px;padding:5px 10px}
  .pc-cards{gap:5px}.pc-card{padding:4px 8px;min-width:0}.pc-card small{font-size:10px}.pc-card b{font-size:15px}
  .pc-sig{width:auto;max-width:100%;padding:5px 9px}.pc-sig-row{margin:1px 0 3px}.pc-bar{height:9px}.pc-sig-head{font-size:11px}.pc-bar-ticks{display:none}.pc-call{font-size:11px}
  .pc-root.run .pc-cards{display:none}
  .pc-legend{left:8px;bottom:auto;top:calc(55% - 84px);font-size:10px;gap:6px;padding:3px 8px}
  .pc-note{left:8px;bottom:auto;top:calc(55% - 58px);font-size:12px;line-height:1.3;max-width:calc(100% - 16px);padding:4px 10px;border-radius:12px}
  .pc-zoom{right:8px;top:112px;z-index:2}.pc-zoom button{width:40px;height:36px;font-size:12px;background:#0b1218}
  /* 걷는 중에는 단계 표를 감추고 신호 막대 칸을 좁혀 지도를 덜 가린다 */
  .pc-root.run .pc-steps,.pc-root.run .pc-legend{display:none}
  .pc-root.run .pc-cue{font-size:12px;padding:4px 9px;max-width:calc(100% - 52px)}
  .pc-root.run .pc-sig{width:54%;max-width:210px;padding:4px 8px;background:rgba(8,14,20,.66)}
  .pc-root.run .pc-sig-head .nm{font-size:10px}
  .pc-press{left:50%;bottom:auto;top:calc(55% - 118px);padding:11px 22px;font-size:17px}
  .pc-pop{left:50%;top:34%;font-size:20px}
  .pc-over{padding:0 8px 46vh;align-items:flex-end}
  .pc-box{padding:14px 16px;max-height:52vh;overflow:auto}.pc-box h3{font-size:18px}.pc-box p{font-size:13px}
}
`;

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export interface SigView {
  serving: { id: number; s: number } | null;
  other: { id: number; s: number } | null;
  live: boolean;
  count: number;
}

export class CellHud {
  readonly root: HTMLElement;
  private steps: HTMLElement[];
  private cueEl: HTMLElement;
  private cards: HTMLElement;
  private rows: { head: HTMLElement; bar: HTMLElement; val: HTMLElement }[];
  private callEl: HTMLElement;
  private countEl: HTMLElement;
  private press: HTMLButtonElement;
  private labels: HTMLElement;
  private labelEls = new Map<string, HTMLElement>();
  private pop: HTMLElement;
  private popT = 0;
  private over: HTMLElement;
  private box: HTMLElement;
  onPress: (() => void) | null = null;
  onZoom: ((k: number) => void) | null = null;

  constructor(layer: HTMLElement, sMin: number, sDrop: number) {
    const r = document.createElement('div');
    r.className = 'pc-root';
    const L = T.legend;
    r.innerHTML = `<style>${CSS}</style>
      <div class="pc-labels"></div>
      <div class="pc-top">
        <div class="pc-steps">${T.stepNames.map((s, i) => `<span>${i + 1}. ${esc(s)}</span>`).join('')}<span class="pc-demo">${esc(T.demoBadge)}</span></div>
        <div class="pc-cue"></div>
        <div class="pc-cards"></div>
        <div class="pc-sig">
          ${[T.s2.serving, T.s2.other]
            .map(
              (l) => `<div class="pc-sig-row"><div class="pc-sig-head"><span><i></i><span class="nm">${esc(l)}</span></span><b class="v">—</b></div>
            <div class="pc-bar"><b style="width:0%"></b><u class="d" style="left:${sDrop * 100}%"></u><u style="left:${sMin * 100}%"></u></div></div>`
            )
            .join('')}
          <div class="pc-bar-ticks"><span style="left:${sDrop * 100}%;color:#ff9d90">${esc(T.s2.drop)}</span><span style="left:${sMin * 100 + 6}%">${esc(T.s2.weak)}</span></div>
          <div class="pc-call"><span class="st on"></span><span class="ct"></span></div>
        </div>
      </div>
      <div class="pc-zoom"><button type="button" data-z="0.8">${esc(T.zoom[0]!)}</button><button type="button" data-z="1.25">${esc(T.zoom[1]!)}</button><button type="button" data-z="0">${esc(T.zoom[2]!)}</button></div>
      <button type="button" class="pc-press">${esc(T.s2.press)}<small></small></button>
      <div class="pc-pop"></div>
      <div class="pc-legend">
        <span><i style="background:rgba(47,211,196,.75)"></i>${esc(L[0]!)}</span>
        <span><i style="background:repeating-linear-gradient(45deg,#e9fffb 0 3px,rgba(47,211,196,.8) 3px 6px)"></i>${esc(L[1]!)}</span>
        <span><i style="background:#ff5a4e"></i>${esc(L[2]!)}</span>
        <span><i style="background:#56606c"></i>${esc(L[3]!)}</span>
      </div>
      <div class="pc-note">${esc(T.scale)} · ${esc(T.model)}</div>
      <div class="pc-over"><div class="pc-box"></div></div>`;
    layer.appendChild(r);
    this.root = r;
    this.steps = [...r.querySelectorAll<HTMLElement>('.pc-steps span:not(.pc-demo)')];
    this.cueEl = r.querySelector('.pc-cue')!;
    this.cards = r.querySelector('.pc-cards')!;
    this.rows = [...r.querySelectorAll<HTMLElement>('.pc-sig-row')].map((e) => ({ head: e.querySelector('.pc-sig-head')!, bar: e.querySelector('.pc-bar b')!, val: e.querySelector('.v')! }));
    this.callEl = r.querySelector('.pc-call .st')!;
    this.countEl = r.querySelector('.pc-call .ct')!;
    this.press = r.querySelector('.pc-press')!;
    this.labels = r.querySelector('.pc-labels')!;
    this.pop = r.querySelector('.pc-pop')!;
    this.over = r.querySelector('.pc-over')!;
    this.box = r.querySelector('.pc-box')!;
    this.press.addEventListener('click', () => this.onPress?.());
    this.press.addEventListener('pointerdown', (e) => e.stopPropagation());
    r.querySelectorAll<HTMLButtonElement>('.pc-zoom button').forEach((b) => {
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      b.addEventListener('click', () => this.onZoom?.(Number(b.dataset.z)));
    });
    this.over.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  setStep(i: number): void {
    this.steps.forEach((s, k) => {
      s.classList.toggle('on', k === i);
      s.classList.toggle('done', k < i);
    });
  }
  demo(on: boolean): void {
    this.root.classList.toggle('is-demo', on);
  }
  cue(text: string, kind: '' | 'ok' | 'warn' | 'bad' = ''): void {
    if (this.cueEl.textContent !== text) this.cueEl.textContent = text;
    this.cueEl.className = `pc-cue ${kind}`;
    this.cueEl.style.visibility = this.popT > 0 && this.pop.textContent === text ? 'hidden' : '';
  }
  setCards(list: { k: string; v: string; cls?: string }[]): void {
    const html = list.map((c) => `<div class="pc-card ${c.cls ?? ''}"><small>${esc(c.k)}</small><b>${esc(c.v)}</b></div>`).join('');
    if (this.cards.innerHTML !== html) this.cards.innerHTML = html;
  }
  run(on: boolean): void {
    this.root.classList.toggle('run', on);
  }
  setSig(v: SigView): void {
    const set = (i: number, o: { id: number; s: number } | null): void => {
      const row = this.rows[i]!;
      const c = o ? HUES[o.id % HUES.length]! : '#556';
      row.head.style.setProperty('--c', c);
      row.bar.style.setProperty('--c', c);
      row.bar.style.width = `${Math.max(0, Math.min(1, o?.s ?? 0)) * 100}%`;
      row.val.textContent = o ? `${T.s2.tower} ${o.id + 1}` : '—';
    };
    set(0, v.serving);
    set(1, v.other);
    this.callEl.textContent = v.live ? `● ${T.s2.talking}` : `✕ ${T.s2.ended}`;
    this.callEl.className = `st ${v.live ? 'on' : 'off'}`;
    this.countEl.textContent = `${T.s2.count} ${v.count}${T.s2.times}`;
  }
  showPress(on: boolean, hint = false): void {
    this.press.classList.toggle('on', on);
    this.press.classList.toggle('hint', on && hint);
    const sm = this.press.querySelector('small')!;
    const t = hint ? T.s2.hintNow : '';
    if (sm.textContent !== t) sm.textContent = t;
  }
  flash(text: string, kind: 'ok' | 'warn' | 'bad', dur = 1.4): void {
    this.pop.textContent = text;
    this.pop.className = `pc-pop on ${kind}`;
    // 가운데 큰 글과 왼쪽 위 안내 한 줄이 같은 글이면 한 번만 보이게(큰 글이 떠 있는 동안 안내 줄을 감춘다)
    this.cueEl.style.visibility = this.cueEl.textContent === text ? 'hidden' : '';
    this.popT = dur;
  }
  /** 지도 위 이름표(화면 좌표). null 이면 숨김 */
  label(key: string, text: string, p: { x: number; y: number } | null, cls = '', color?: string): void {
    let el = this.labelEls.get(key);
    if (!p) {
      if (el) el.style.display = 'none';
      return;
    }
    if (!el) {
      el = document.createElement('div');
      this.labels.appendChild(el);
      this.labelEls.set(key, el);
    }
    el.style.display = '';
    if (el.textContent !== text) el.textContent = text;
    const c = `pc-lab ${cls}`;
    if (el.className !== c) el.className = c;
    if (color) el.style.setProperty('--c', color);
    el.style.left = `${p.x.toFixed(1)}px`;
    el.style.top = `${p.y.toFixed(1)}px`;
  }
  hideLabels(prefix: string): void {
    for (const [k, el] of this.labelEls) if (k.startsWith(prefix)) el.style.display = 'none';
  }
  /** 실패·결과 창 */
  dialog(kind: 'bad' | 'good', title: string, paras: { t: string; why?: boolean }[], stats: { k: string; v: string }[], buttons: { label: string; primary?: boolean; fn: () => void }[]): void {
    this.box.className = `pc-box ${kind}`;
    this.box.innerHTML = `<h3>${esc(title)}</h3>${paras.map((p) => `<p class="${p.why ? 'why' : ''}">${esc(p.t)}</p>`).join('')}${
      stats.length ? `<div class="pc-stats">${stats.map((s) => `<div><small>${esc(s.k)}</small><b>${esc(s.v)}</b></div>`).join('')}</div>` : ''
    }<div class="pc-row"></div>`;
    const row = this.box.querySelector('.pc-row')!;
    for (const b of buttons) {
      const el = document.createElement('button');
      el.type = 'button';
      el.textContent = b.label;
      if (b.primary) el.className = 'p';
      el.addEventListener('click', () => b.fn());
      row.appendChild(el);
    }
    this.over.classList.add('on');
    // 결과 창 뒤에 같은 안내 글(안내 한 줄·가운데 글)이 겹쳐 보이지 않게
    this.root.classList.add('dlg');
  }
  closeDialog(): void {
    this.over.classList.remove('on');
    this.root.classList.remove('dlg');
  }
  get dialogOpen(): boolean {
    return this.over.classList.contains('on');
  }
  tick(dt: number): void {
    if (this.popT > 0) {
      this.popT -= dt;
      if (this.popT <= 0) {
        this.pop.classList.remove('on');
        this.cueEl.style.visibility = '';
      }
    }
  }
  dispose(): void {
    this.root.remove();
  }
}

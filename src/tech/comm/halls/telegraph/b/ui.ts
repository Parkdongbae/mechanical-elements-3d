// 전신관 B 구역·전신국 체험의 조작 칸 도우미(DOM): 글자판, 부호표, 시간 막대 그림, 결과 줄, 짝 맞추기 카드.
// 화면 글은 ../data.ts 에서 받는다. 꾸밈은 이 파일의 TG_CSS 하나(처음 쓸 때 한 번 붙인다).

import { MORSE } from '../data';
import { MORSE_ORDER, type Seg } from './sim';
import { sfx } from '../../../../../musk/kit/audio';

export const TG_CSS = `
.tg-pad{display:grid;grid-template-columns:repeat(9,1fr);gap:4px;margin:6px 0}
.tg-pad button{min-height:34px;border-radius:8px;border:1px solid rgba(201,162,74,.45);background:rgba(201,162,74,.12);color:inherit;font-weight:900;font-size:15px;cursor:pointer;padding:0}
.tg-pad button:hover{background:rgba(201,162,74,.28)}
.tg-pad button.wide{grid-column:span 3;font-size:13px}
.tg-pad button:disabled{opacity:.35;cursor:default}
.tg-table{display:grid;grid-template-columns:repeat(6,1fr);gap:2px 6px;font-size:12.5px;margin:6px 0;padding:8px;border-radius:10px;background:rgba(243,230,196,.08);border:1px solid rgba(201,162,74,.3)}
.tg-table span{white-space:nowrap;font-variant-numeric:tabular-nums}
.tg-table b{display:inline-block;min-width:13px;color:#c9a24a}
.tg-table.is-hl span.on{background:rgba(201,162,74,.35);border-radius:4px}
.tg-word{font-size:22px;font-weight:900;letter-spacing:.12em;min-height:30px;padding:4px 10px;border-radius:9px;background:rgba(0,0,0,.18);border:1px solid rgba(201,162,74,.3);margin:6px 0;font-family:ui-monospace,Consolas,monospace}
.tg-bar{width:100%;height:58px;display:block;margin:4px 0;border-radius:8px;background:#f3e6c4}
.tg-res{margin:6px 0;padding:8px 10px;border-radius:10px;font-weight:800;font-size:14px;line-height:1.45;display:none}
.tg-res.ok{display:block;background:rgba(60,160,90,.18);border:1px solid rgba(110,210,140,.6)}
.tg-res.bad{display:block;background:rgba(200,70,50,.16);border:1px solid rgba(255,130,110,.6)}
.tg-res.info{display:block;background:rgba(201,162,74,.14);border:1px solid rgba(201,162,74,.5)}
.tg-key{display:block;width:100%;min-height:64px;border-radius:14px;border:2px solid #c9a24a;background:linear-gradient(#5a3a1c,#3a2410);color:#ffe7b0;font-size:20px;font-weight:900;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none;margin:6px 0}
.tg-key small{display:block;font-size:12px;font-weight:700;opacity:.8}
.tg-key.down{background:linear-gradient(#c9a24a,#8f6e2c);color:#1a1208;transform:translateY(2px)}
.tg-cards{display:grid;grid-template-columns:1fr 1.6fr;gap:6px;margin:6px 0}
.tg-cards .col{display:flex;flex-direction:column;gap:5px}
.tg-cards button{text-align:left;border-radius:9px;border:1px solid rgba(201,162,74,.4);background:rgba(201,162,74,.1);color:inherit;font-size:13px;font-weight:800;padding:7px 8px;cursor:pointer;line-height:1.3;min-height:36px;position:relative}
.tg-cards button.sel{border-color:#c9a24a;background:rgba(201,162,74,.35)}
.tg-cards button.done{opacity:.45;border-color:rgba(110,210,140,.7);cursor:default}
.tg-cards button.bad{animation:tgShake .35s}
.tg-cards button i{position:absolute;right:6px;top:4px;font-style:normal;font-size:11px;opacity:.55}
@keyframes tgShake{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
.tg-quote{margin:8px 0;padding:10px 12px;border-left:4px solid #c9a24a;background:rgba(243,230,196,.08);border-radius:6px;line-height:1.55}
.tg-quote q{font-weight:900;font-style:italic;quotes:'「' '」'}
.tg-steps{margin:6px 0;padding-left:0;list-style:none;font-size:13.5px;line-height:1.5}
.tg-steps li{opacity:.45;padding:2px 6px;border-radius:6px}
.tg-steps li.on{opacity:1;background:rgba(255,179,65,.2);font-weight:800}
.tg-row{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.tg-row .mk-btn{flex:1 1 auto;margin:0}
.tg-inp{width:100%;font-size:18px;font-weight:800;padding:8px 10px;border-radius:9px;border:1px solid rgba(201,162,74,.5);background:rgba(0,0,0,.2);color:inherit;text-transform:uppercase;box-sizing:border-box;margin:4px 0}
@media (max-width:760px){.tg-pad button{min-height:30px;font-size:13px}.tg-table{font-size:11px;grid-template-columns:repeat(4,1fr)}.tg-key{min-height:56px}}
`;

let cssOn = false;
export function ensureCss(): void {
  if (cssOn || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.tg = '1';
  s.textContent = TG_CSS;
  document.head.appendChild(s);
  cssOn = true;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

/** 점·줄 글자로 보이기(가운뎃점·긴 줄) */
export function pretty(code: string): string {
  return [...code].map((c) => (c === '.' ? '·' : '−')).join('');
}

/** 영문·숫자 글자판. extra: 아래 넓은 단추들 */
export function letterPad(parent: HTMLElement, onKey: (k: string) => void, extra: { label: string; key: string }[] = [], digits = true): { el: HTMLElement; enable(on: boolean): void } {
  const d = el('div', 'tg-pad');
  const keys = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ...(digits ? [...'1234567890'] : [])];
  const btns: HTMLButtonElement[] = [];
  for (const k of keys) {
    const b = el('button', '', k);
    b.type = 'button';
    b.addEventListener('click', () => onKey(k));
    d.appendChild(b);
    btns.push(b);
  }
  for (const x of extra) {
    const b = el('button', 'wide', x.label);
    b.type = 'button';
    b.addEventListener('click', () => onKey(x.key));
    d.appendChild(b);
    btns.push(b);
  }
  parent.appendChild(d);
  return {
    el: d,
    enable(on: boolean): void {
      for (const b of btns) b.disabled = !on;
    }
  };
}

/** 부호표(영문 26 + 숫자 10) */
export function codeTable(parent: HTMLElement): { el: HTMLElement; highlight(ch: string | null): void } {
  const d = el('div', 'tg-table is-hl');
  const spans = new Map<string, HTMLElement>();
  for (const k of MORSE_ORDER) {
    const s = el('span');
    s.append(el('b', '', k), document.createTextNode(` ${pretty(MORSE[k]!)}`));
    d.appendChild(s);
    spans.set(k, s);
  }
  parent.appendChild(d);
  return {
    el: d,
    highlight(ch: string | null): void {
      for (const [k, s] of spans) s.classList.toggle('on', k === ch);
    }
  };
}

/** 시간 막대 그림(캔버스): segs 를 단위 칸으로. upto = 지금까지 흐른 단위(재생 중 밝히기), bad = 빨간 줄 그을 누름 번호 */
export function drawBar(cv: HTMLCanvasElement, segs: Seg[], o: { upto?: number; bad?: number; labels?: { dot: string; dash: string; gap: string } } = {}): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = cv.clientWidth || 320;
  const H = cv.clientHeight || 58;
  if (cv.width !== Math.round(W * dpr)) cv.width = Math.round(W * dpr);
  if (cv.height !== Math.round(H * dpr)) cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#f3e6c4';
  g.fillRect(0, 0, W, H);
  const total = Math.max(1, segs.reduce((a, s) => a + s.u, 0));
  const cell = Math.min(18, (W - 12) / total);
  // 단위 눈금
  g.strokeStyle = 'rgba(80,60,20,.18)';
  g.lineWidth = 1;
  for (let i = 0; i <= total; i++) {
    const x = 6 + i * cell;
    g.beginPath();
    g.moveTo(x, 8);
    g.lineTo(x, H - 18);
    g.stroke();
  }
  let x = 6;
  let acc = 0;
  let mi = 0;
  for (const s of segs) {
    const w = s.u * cell;
    const lit = o.upto === undefined || acc < o.upto;
    if (s.on) {
      g.fillStyle = lit ? '#1d1a16' : 'rgba(29,26,22,.25)';
      g.fillRect(x + 1, H / 2 - 9, Math.max(2, w - 2), 14);
      if (o.bad === mi) {
        g.strokeStyle = '#d8402c';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(x - 2, H / 2 + 10);
        g.lineTo(x + w + 2, H / 2 - 14);
        g.stroke();
      }
      mi++;
    } else if (s.kind !== 'in') {
      g.fillStyle = s.kind === 'word' ? 'rgba(201,120,40,.35)' : 'rgba(201,162,74,.35)';
      g.fillRect(x + 1, H - 14, Math.max(2, w - 2), 6);
    }
    x += w;
    acc += s.u;
  }
  if (o.labels) {
    g.font = '700 10px sans-serif';
    g.fillStyle = '#5a4520';
    g.textBaseline = 'top';
    g.fillText(`■ ${o.labels.dot}·${o.labels.dash}   ▬ ${o.labels.gap}`, 6, 0);
  }
}

/** 결과 줄 */
export function resultLine(parent: HTMLElement): { el: HTMLElement; set(kind: 'ok' | 'bad' | 'info' | '', text: string): void } {
  const d = el('div', 'tg-res');
  parent.appendChild(d);
  return {
    el: d,
    set(kind, text): void {
      d.className = `tg-res ${kind}`;
      d.textContent = text;
      if (kind === 'ok') sfx('ok');
      else if (kind === 'bad') sfx('wrong');
    }
  };
}

/** 음향기 딸깍(전류가 흐를 때 / 끊길 때). 소리 끔 단추를 따른다(공용 audio.ts) */
export function clickDown(): void {
  sfx('step', 2.2);
}
export function clickUp(): void {
  sfx('step', 1.0);
}

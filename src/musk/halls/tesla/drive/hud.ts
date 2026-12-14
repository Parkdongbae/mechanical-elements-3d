// 운전 체험 계기판(DOM): 속도·기어, 순간 전력 막대(왼쪽 회생/오른쪽 소비), 배터리 %, 동력 흐름 도해, 과제 띠, 앞 보기 확인, 화면 페달·조향 단추.
// 모두 체험 층(x.layer) 안에 만들고 dispose 에서 지운다. 글은 data.ts.

import { DRIVE } from './data';
import { FONT } from '../../../kit/text';

const H = DRIVE.hud;

const CSS = `
.dv-root{position:absolute;inset:0;pointer-events:none;font-family:${FONT};color:#eef2f7;--dv-right:384px;--dv-red:#e8333a;--dv-use:#ff9a3c;--dv-regen:#3fdc86}
.dv-root *{box-sizing:border-box}
.dv-glass{background:linear-gradient(180deg,rgba(14,18,26,.80),rgba(8,10,16,.86));border:1px solid rgba(255,255,255,.12);box-shadow:0 14px 40px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.06);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-radius:18px}
.dv-dash{position:absolute;bottom:14px;left:calc((100% - var(--dv-right)) / 2);transform:translateX(-50%);display:flex;align-items:stretch;gap:14px;padding:10px 16px;width:min(560px,calc(100% - var(--dv-right) - 300px))}
.dv-speed{min-width:104px;display:flex;flex-direction:column;align-items:center;justify-content:center}
.dv-speed b{font-size:46px;line-height:1;font-weight:900;font-variant-numeric:tabular-nums;letter-spacing:-1px}
.dv-speed small{font-size:12px;opacity:.7;margin-top:2px}
.dv-gear{display:flex;gap:6px;margin-top:6px;font-weight:900;font-size:13px}
.dv-gear span{opacity:.3}.dv-gear span.on{opacity:1;color:#fff;text-shadow:0 0 10px rgba(255,255,255,.6)}
.dv-pw{flex:1;display:flex;flex-direction:column;justify-content:center;min-width:150px}
.dv-pw-head{display:flex;justify-content:space-between;font-size:12px;font-weight:800;opacity:.85;margin-bottom:6px}
.dv-pw-head .r{color:var(--dv-regen)}.dv-pw-head .u{color:var(--dv-use)}
.dv-bar{position:relative;height:16px;border-radius:9px;background:rgba(255,255,255,.08);overflow:hidden}
.dv-bar::after{content:'';position:absolute;left:50%;top:-2px;bottom:-2px;width:2px;background:rgba(255,255,255,.55);transform:translateX(-1px)}
.dv-bar i{position:absolute;top:0;bottom:0;border-radius:9px;transition:width .08s linear}
.dv-bar .u{left:50%;background:linear-gradient(90deg,#ffb15c,#ff6a2a);box-shadow:0 0 14px rgba(255,120,40,.7)}
.dv-bar .r{right:50%;background:linear-gradient(270deg,#5cf0a0,#1fbf6a);box-shadow:0 0 14px rgba(60,230,140,.7)}
.dv-flow{margin-top:6px;font-size:12px;font-weight:700;text-align:center;opacity:.9;min-height:16px}
.dv-bat{min-width:96px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px}
.dv-bat-ico{position:relative;width:64px;height:28px;border:2px solid rgba(255,255,255,.75);border-radius:6px;padding:2px}
.dv-bat-ico::after{content:'';position:absolute;right:-7px;top:8px;width:4px;height:8px;border-radius:0 2px 2px 0;background:rgba(255,255,255,.75)}
.dv-bat-ico i{display:block;height:100%;border-radius:3px;background:linear-gradient(90deg,#3fdc86,#a6f5c7);transition:width .2s}
.dv-bat b{font-size:18px;font-weight:900;font-variant-numeric:tabular-nums}
.dv-bat small{font-size:11px;opacity:.7}
.dv-bat.up b{color:var(--dv-regen);text-shadow:0 0 12px rgba(63,220,134,.8)}
.dv-diag{width:104px;display:flex;flex-direction:column;align-items:center;justify-content:center}
.dv-diag canvas{width:84px;height:118px}
.dv-diag small{font-size:11px;opacity:.8;margin-top:2px;white-space:nowrap}
.dv-mis{position:absolute;top:76px;left:calc((100% - var(--dv-right)) / 2);transform:translateX(-50%);min-width:300px;max-width:min(560px,calc(100% - var(--dv-right) - 160px));padding:10px 16px;text-align:center;pointer-events:auto;transition:opacity .25s}
.dv-mis.off{opacity:0;pointer-events:none}
.dv-mis h3{margin:0;font-size:15px;font-weight:900;color:#ffd0d2}
.dv-mis p{margin:4px 0 0;font-size:14px;font-weight:700;line-height:1.4}
.dv-mis .big{font-size:30px;font-weight:900;font-variant-numeric:tabular-nums;margin-top:2px}
.dv-mis .ok{color:var(--dv-regen)}.dv-mis .bad{color:#ff7b7b}
.dv-mis .meter{height:8px;border-radius:5px;background:rgba(255,255,255,.1);margin-top:8px;overflow:hidden}
.dv-mis .meter i{display:block;height:100%;width:0;background:linear-gradient(90deg,#1fbf6a,#5cf0a0)}
.dv-mis button{margin-top:8px;pointer-events:auto;border:0;border-radius:12px;padding:8px 16px;font:800 14px ${FONT};color:#fff;background:var(--dv-red);cursor:pointer}
.dv-ap{position:absolute;top:76px;left:16px;display:none;align-items:center;gap:8px;padding:8px 12px;font-size:13px;font-weight:900;color:#9fd6ff;border-color:rgba(95,184,255,.5)}
.dv-ap.on{display:flex}
.dv-ap i{width:10px;height:10px;border-radius:50%;background:#5fb8ff;box-shadow:0 0 12px #5fb8ff}
.dv-eyes{position:absolute;top:262px;left:calc((100% - var(--dv-right)) / 2);transform:translate(-50%,0);display:none;flex-direction:column;align-items:center;gap:8px;padding:14px 18px;pointer-events:auto;border-color:rgba(95,184,255,.7);animation:dvPulse .8s ease-in-out infinite alternate}
.dv-eyes.on{display:flex}
.dv-eyes.warn{border-color:#ff5a5a;animation-duration:.35s}
.dv-eyes b{font-size:20px;font-weight:900}
.dv-eyes button{border:0;border-radius:14px;padding:12px 20px;font:900 17px ${FONT};color:#06101c;background:#9fd6ff;cursor:pointer}
.dv-eyes .tm{width:180px;height:6px;border-radius:4px;background:rgba(255,255,255,.12);overflow:hidden}
.dv-eyes .tm i{display:block;height:100%;background:#5fb8ff}
.dv-eyes.warn .tm i{background:#ff5a5a}
@keyframes dvPulse{from{box-shadow:0 0 0 rgba(95,184,255,0)}to{box-shadow:0 0 34px rgba(95,184,255,.55)}}
.dv-note{position:absolute;bottom:170px;left:calc((100% - var(--dv-right)) / 2);transform:translateX(-50%);padding:8px 14px;font-size:14px;font-weight:800;opacity:0;transition:opacity .25s;white-space:nowrap}
.dv-note.on{opacity:1}
.dv-btn{position:absolute;pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;border-radius:18px;color:#fff;font-weight:900;cursor:pointer;transition:transform .06s,background .06s}
.dv-btn kbd{font:800 11px ${FONT};opacity:.6}
.dv-btn.on{transform:scale(.94)}
.dv-steer{bottom:14px;width:64px;height:64px;font-size:26px}
.dv-steer.l{left:16px}.dv-steer.r{left:90px}
.dv-steer.on{background:rgba(232,51,58,.55)}
.dv-ped{bottom:14px;width:66px;font-size:14px}
.dv-ped.go{right:calc(var(--dv-right) + 16px);height:104px;border-color:rgba(255,154,60,.55)}
.dv-ped.go.on{background:rgba(255,140,40,.55)}
.dv-ped.br{right:calc(var(--dv-right) + 92px);height:70px}
.dv-ped.br.on{background:rgba(232,51,58,.6)}
.mk-exp.dv-panel .dv-fold{display:none}
@media (max-width:760px){
  .dv-root{--dv-right:0px}
  .dv-dash{bottom:96px;width:calc(100% - 16px);padding:8px 10px;gap:8px}
  .dv-speed{min-width:70px}.dv-speed b{font-size:32px}
  .dv-diag{width:64px}.dv-diag canvas{width:54px;height:76px}.dv-diag small{display:none}
  .dv-bat{min-width:64px}.dv-bat-ico{width:48px;height:22px}.dv-bat b{font-size:15px}
  .dv-pw{min-width:0}.dv-flow{font-size:11px}
  .dv-mis{top:132px;min-width:0;width:calc(100% - 16px);max-width:none;padding:8px 12px}
  .dv-mis .big{font-size:24px}
  .dv-ap{top:132px}
  .dv-eyes{top:300px}
  .dv-btn kbd{display:none}
  .dv-note{bottom:250px;white-space:normal;width:calc(100% - 32px);text-align:center}
  .dv-steer{bottom:12px;width:70px;height:70px}.dv-steer.l{left:10px}.dv-steer.r{left:88px}
  .dv-ped.go{right:10px;height:86px;width:76px}.dv-ped.br{right:94px;height:70px;width:76px}
  .mk-exp.dv-panel{top:64px;bottom:auto;max-height:52%}
  .mk-exp.dv-panel .dv-fold{display:inline-flex;margin-left:8px;height:32px;align-items:center;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#fff;border-radius:10px;padding:0 10px;font:800 13px ${FONT}}
  .mk-exp.dv-panel.dv-folded .mk-exp-body{display:none}
  .mk-exp.dv-panel.dv-folded .mk-exp-title{font-size:16px}
}
`;

export interface HudHandlers {
  pedal(down: boolean): void;
  brake(down: boolean): void;
  steer(dir: -1 | 1, down: boolean): void;
  eyes(): void;
  retry(): void;
}

export interface MissionView {
  title: string;
  lines: string[];
  big?: string;
  cls?: '' | 'ok' | 'bad';
  meter?: number;
  retry?: boolean;
}

export class DriveHud {
  readonly root: HTMLElement;
  private style: HTMLStyleElement;
  private speedEl: HTMLElement;
  private gearEls: HTMLElement[];
  private useBar: HTMLElement;
  private regenBar: HTMLElement;
  private flowEl: HTMLElement;
  private batBar: HTMLElement;
  private batTxt: HTMLElement;
  private batBox: HTMLElement;
  private diag: HTMLCanvasElement;
  private diagLabel: HTMLElement;
  private mis: HTMLElement;
  private ap: HTMLElement;
  private eyes: HTMLElement;
  private eyesBar: HTMLElement;
  private eyesTitle: HTMLElement;
  private note: HTMLElement;
  private noteTimer = 0;
  private btns: Record<string, HTMLElement> = {};
  private last: Record<string, string> = {};
  private misKey = '';
  private foldBtn: HTMLButtonElement | null = null;
  private panelEl: HTMLElement;

  constructor(layer: HTMLElement, panelEl: HTMLElement, private h: HudHandlers) {
    this.panelEl = panelEl;
    this.style = document.createElement('style');
    this.style.textContent = CSS;
    layer.appendChild(this.style);
    const r = document.createElement('div');
    r.className = 'dv-root';
    r.innerHTML = `
      <div class="dv-dash dv-glass">
        <div class="dv-speed"><b>0</b><small>${H.kmh}</small><div class="dv-gear"><span>${H.gearP}</span><span>${H.gearR}</span><span>${H.gearD}</span></div></div>
        <div class="dv-pw"><div class="dv-pw-head"><span class="r">◀ ${H.regen}</span><span>${H.power}</span><span class="u">${H.use} ▶</span></div>
          <div class="dv-bar"><i class="r"></i><i class="u"></i></div><div class="dv-flow"></div></div>
        <div class="dv-bat"><small>${H.battery}</small><div class="dv-bat-ico"><i></i></div><b>0%</b></div>
        <div class="dv-diag"><canvas width="168" height="236"></canvas><small></small></div>
      </div>
      <div class="dv-mis dv-glass off"></div>
      <div class="dv-ap dv-glass"><i></i><span>${DRIVE.autopilot.badge}</span></div>
      <div class="dv-eyes dv-glass"><b>${H.eyesTitle}</b><div class="tm"><i></i></div><button type="button">${H.eyesBtn}</button></div>
      <div class="dv-note dv-glass"></div>
      <div class="dv-btn dv-glass dv-steer l" data-k="l">◀<kbd>A</kbd></div>
      <div class="dv-btn dv-glass dv-steer r" data-k="r">▶<kbd>D</kbd></div>
      <div class="dv-btn dv-glass dv-ped br" data-k="br">${H.pedalBrake}<kbd>S</kbd></div>
      <div class="dv-btn dv-glass dv-ped go" data-k="go">${H.pedalGo}<kbd>W</kbd></div>`;
    layer.appendChild(r);
    this.root = r;
    const q = <T extends HTMLElement>(s: string): T => r.querySelector(s) as T;
    this.speedEl = q('.dv-speed b');
    this.gearEls = Array.from(r.querySelectorAll<HTMLElement>('.dv-gear span'));
    this.useBar = q('.dv-bar .u');
    this.regenBar = q('.dv-bar .r');
    this.flowEl = q('.dv-flow');
    this.batBar = q('.dv-bat-ico i');
    this.batTxt = q('.dv-bat b');
    this.batBox = q('.dv-bat');
    this.diag = q('.dv-diag canvas');
    this.diagLabel = q('.dv-diag small');
    this.mis = q('.dv-mis');
    this.ap = q('.dv-ap');
    this.eyes = q('.dv-eyes');
    this.eyesBar = q('.dv-eyes .tm i');
    this.eyesTitle = q('.dv-eyes b');
    this.note = q('.dv-note');
    q<HTMLButtonElement>('.dv-eyes button').addEventListener('click', (e) => {
      (e.currentTarget as HTMLElement).blur();
      this.h.eyes();
    });
    this.mis.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.tagName === 'BUTTON') {
        t.blur();
        this.h.retry();
      }
    });
    r.querySelectorAll<HTMLElement>('.dv-btn').forEach((b) => {
      const k = b.dataset.k!;
      this.btns[k] = b;
      const set = (down: boolean): void => {
        if (k === 'l') this.h.steer(1, down);
        else if (k === 'r') this.h.steer(-1, down);
        else if (k === 'go') this.h.pedal(down);
        else this.h.brake(down);
      };
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
          b.setPointerCapture(e.pointerId);
        } catch {
          void 0;
        }
        set(true);
      });
      const up = (e: PointerEvent): void => {
        e.stopPropagation();
        set(false);
      };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('lostpointercapture', () => set(false));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    // 좁은 화면: 조작 칸을 접는 단추
    panelEl.classList.add('dv-panel');
    const head = panelEl.querySelector('.mk-exp-head');
    if (head) {
      const fb = document.createElement('button');
      fb.type = 'button';
      fb.className = 'dv-fold';
      fb.textContent = `${H.menu} ▾`;
      fb.addEventListener('click', () => {
        const folded = panelEl.classList.toggle('dv-folded');
        fb.textContent = `${H.menu} ${folded ? '▾' : '▴'}`;
        fb.blur();
      });
      head.querySelector('.mk-exp-close')?.after(fb);
      this.foldBtn = fb;
      if (window.innerWidth <= 760) panelEl.classList.add('dv-folded');
    }
  }

  private txt(el: HTMLElement, key: string, v: string): void {
    if (this.last[key] === v) return;
    this.last[key] = v;
    el.textContent = v;
  }

  /** 단추 눌림 모양(키보드로 눌러도) */
  pressed(k: 'l' | 'r' | 'go' | 'br', on: boolean): void {
    this.btns[k]?.classList.toggle('on', on);
  }

  dash(o: { kmh: number; gear: 'P' | 'R' | 'D'; powerKW: number; scaleKW: number; pct: number; decimals: number; rising: boolean; flow: string; driven: string }): void {
    this.txt(this.speedEl, 'spd', String(Math.round(o.kmh)));
    const gi = o.gear === 'P' ? 0 : o.gear === 'R' ? 1 : 2;
    this.gearEls.forEach((g, i) => g.classList.toggle('on', i === gi));
    const k = Math.min(1, Math.sqrt(Math.abs(o.powerKW) / o.scaleKW));
    const w = `${(k * 50).toFixed(1)}%`;
    this.useBar.style.width = o.powerKW > 0.3 ? w : '0%';
    this.regenBar.style.width = o.powerKW < -0.3 ? w : '0%';
    this.txt(this.flowEl, 'flow', o.flow);
    this.flowEl.style.color = o.powerKW < -0.3 ? '#5cf0a0' : o.powerKW > 3 ? '#ffb15c' : '';
    this.batBar.style.width = `${Math.max(2, Math.min(100, o.pct))}%`;
    this.txt(this.batTxt, 'bat', `${o.pct.toFixed(o.decimals)}%`);
    this.batBox.classList.toggle('up', o.rising);
    this.txt(this.diagLabel, 'drv', o.driven);
  }

  get diagCanvas(): HTMLCanvasElement {
    return this.diag;
  }

  mission(v: MissionView | null): void {
    if (!v) {
      this.mis.classList.add('off');
      this.misKey = '';
      return;
    }
    this.mis.classList.remove('off');
    const key = `${v.title}|${v.lines.join('|')}|${v.big ?? ''}|${v.cls ?? ''}|${v.retry ? 1 : 0}`;
    if (key !== this.misKey) {
      this.misKey = key;
      const esc = (s: string): string => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
      this.mis.innerHTML =
        `<h3>${esc(v.title)}</h3>` +
        (v.big ? `<div class="big ${v.cls ?? ''}">${esc(v.big)}</div>` : '') +
        v.lines.map((l, i) => `<p class="${i === 0 ? (v.cls ?? '') : ''}">${esc(l)}</p>`).join('') +
        (v.meter !== undefined ? '<div class="meter"><i></i></div>' : '') +
        (v.retry ? `<button type="button">${esc(DRIVE.retry)}</button>` : '');
    }
    const mi = this.mis.querySelector<HTMLElement>('.meter i');
    if (mi && v.meter !== undefined) mi.style.width = `${Math.max(0, Math.min(1, v.meter)) * 100}%`;
  }

  autopilot(on: boolean): void {
    this.ap.classList.toggle('on', on);
  }

  /** 앞 보기 확인 창. k = 남은 시간 비율(1→0), warn = 시간이 거의 끝남 */
  eyesPrompt(show: boolean, k = 1, warn = false): void {
    this.eyes.classList.toggle('on', show);
    this.eyes.classList.toggle('warn', warn);
    this.txt(this.eyesTitle, 'eyesT', warn ? H.eyesWarn : H.eyesTitle);
    this.eyesBar.style.width = `${Math.max(0, Math.min(1, k)) * 100}%`;
  }

  /** 잠깐 뜨는 알림 */
  flash(msg: string, sec = 2.2): void {
    this.note.textContent = msg;
    this.note.classList.add('on');
    window.clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => this.note.classList.remove('on'), sec * 1000);
  }

  dispose(): void {
    window.clearTimeout(this.noteTimer);
    this.root.remove();
    this.style.remove();
    this.foldBtn?.remove();
    this.panelEl.classList.remove('dv-panel', 'dv-folded');
  }
}

/**
 * 동력 흐름 도해(위에서 본 차, 앞이 위): 배터리 팩 → 모터 → 굴리는 바퀴.
 * flow > 0 소비(주황, 배터리→바퀴), < 0 회생(초록, 바퀴→배터리). phase 는 점선이 흐르는 시간.
 */
export function drawDrivetrain(c: HTMLCanvasElement, driven: 'rear' | 'awd' | 'tri', flow: number, phase: number): void {
  const g = c.getContext('2d');
  if (!g) return;
  const W = c.width;
  const Hh = c.height;
  g.clearRect(0, 0, W, Hh);
  const s = W / 168;
  g.save();
  g.scale(s, s);
  const cx = 84;
  // 차체
  g.fillStyle = 'rgba(255,255,255,0.06)';
  g.strokeStyle = 'rgba(255,255,255,0.45)';
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(44, 14, 80, 208, 30);
  g.fill();
  g.stroke();
  // 바퀴
  const wheels: [number, number, boolean][] = [
    [34, 56, driven !== 'rear'],
    [134, 56, driven !== 'rear'],
    [34, 180, true],
    [134, 180, true]
  ];
  const col = flow > 0.02 ? '255,154,60' : flow < -0.02 ? '63,220,134' : '200,210,220';
  const k = Math.min(1, Math.abs(flow));
  for (const [x, y, on] of wheels) {
    g.fillStyle = on ? `rgba(${col},${0.35 + 0.65 * k})` : 'rgba(255,255,255,0.18)';
    if (on && k > 0.05) {
      g.shadowColor = `rgba(${col},0.9)`;
      g.shadowBlur = 14;
    }
    g.beginPath();
    g.roundRect(x - 11, y - 22, 22, 44, 7);
    g.fill();
    g.shadowBlur = 0;
  }
  // 배터리 팩(바닥 가운데)
  g.fillStyle = 'rgba(95,184,255,0.25)';
  g.strokeStyle = 'rgba(95,184,255,0.9)';
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(58, 84, 52, 70, 6);
  g.fill();
  g.stroke();
  g.strokeStyle = 'rgba(95,184,255,0.45)';
  g.lineWidth = 1;
  for (let y = 94; y < 150; y += 10) {
    g.beginPath();
    g.moveTo(62, y);
    g.lineTo(106, y);
    g.stroke();
  }
  // 모터 자리
  const motors: [number, number][] = [];
  if (driven !== 'rear') motors.push([cx, 56]);
  if (driven === 'tri') motors.push([cx - 22, 180], [cx + 22, 180]);
  else motors.push([cx, 180]);
  // 선: 배터리 → 모터 → 바퀴
  const lines: [number, number, number, number][] = [];
  for (const [mx, my] of motors) {
    lines.push([cx, my < 100 ? 84 : 154, mx, my]);
    const ws = wheels.filter(([, wy, on]) => on && Math.abs(wy - my) < 10);
    for (const [wx, wy] of ws) {
      if (driven === 'tri' && my > 100 && Math.sign(wx - cx) !== Math.sign(mx - cx)) continue;
      lines.push([mx, my, wx, wy]);
    }
  }
  g.lineCap = 'round';
  for (const [x1, y1, x2, y2] of lines) {
    g.strokeStyle = 'rgba(255,255,255,0.15)';
    g.lineWidth = 5;
    g.setLineDash([]);
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
    if (k > 0.03) {
      g.strokeStyle = `rgba(${col},${0.5 + 0.5 * k})`;
      g.lineWidth = 4;
      g.setLineDash([7, 7]);
      g.lineDashOffset = (flow > 0 ? -1 : 1) * phase * 40;
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke();
    }
  }
  g.setLineDash([]);
  for (const [mx, my] of motors) {
    g.fillStyle = '#2a2f37';
    g.strokeStyle = k > 0.03 ? `rgb(${col})` : 'rgba(255,255,255,0.6)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(mx, my, 11, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = k > 0.03 ? `rgb(${col})` : '#cfd6de';
    g.font = `900 12px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(H.motorMark, mx, my + 1);
  }
  // 앞 표시
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.beginPath();
  g.moveTo(cx, 4);
  g.lineTo(cx - 7, 13);
  g.lineTo(cx + 7, 13);
  g.closePath();
  g.fill();
  g.restore();
}

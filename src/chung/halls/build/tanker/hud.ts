// 유조선 공법 체험 화면 위 표시(체험 layer 안): 단계 띠, 밀물·틈의 물살, 「단순하게 나타낸 모형」, 조종 단추,
// 배 대기 판정 계기, 배 단면(흘수 눈금), 가운데 큰 글, 실패·결과 카드. 글은 data.ts.

import { SCENE as S, SIMPLE, TIDE_LINE } from './data';
import { DEPTH, DRAFT_EMPTY, SHIP_B, SHIP_D } from './sim';

const CSS = `
.tk-root{position:absolute;inset:0;pointer-events:none;color:#eef3fa;font-family:inherit;--tk-c:#f5c518}
.tk-top{position:absolute;left:16px;top:74px;display:flex;flex-direction:column;gap:6px;max-width:min(560px,calc(100% - 410px))}
.tk-steps{display:flex;gap:4px;margin:0;padding:0;list-style:none;flex-wrap:wrap}
.tk-steps li{background:rgba(8,12,20,.6);border:1px solid rgba(190,210,240,.2);border-radius:99px;padding:5px 11px;font-size:13px;font-weight:800;color:#b9c6d6;white-space:nowrap}
.tk-steps li b{display:inline-block;margin-right:5px;color:#8fa0b6}
.tk-steps li.on{background:var(--tk-c);color:#141006;border-color:transparent}
.tk-steps li.on b{color:#141006}
.tk-steps li.done{color:#9fe3b0}
.tk-steps li.done b{color:#7dffb0}
.tk-info{display:flex;gap:6px;flex-wrap:wrap}
.tk-chip{background:rgba(8,12,20,.62);border:1px solid rgba(190,210,240,.18);border-radius:12px;padding:6px 11px;font-size:13px;font-weight:700}
.tk-chip b{font-weight:900;color:#fff}
.tk-flow i{display:block;height:6px;border-radius:9px;background:rgba(255,255,255,.13);margin-top:5px;overflow:hidden;width:150px}
.tk-flow i s{display:block;height:100%;background:#5fd7ff;border-radius:9px;transition:width .25s}
.tk-note{font-size:12px;color:#c5d0de;background:rgba(8,12,20,.5);border-radius:10px;padding:5px 10px;align-self:flex-start}
.tk-demo{display:none;align-self:flex-start;background:var(--tk-c);color:#141006;border-radius:99px;padding:4px 12px;font-size:13px;font-weight:900}
.tk-root.is-demo .tk-demo{display:inline-block}
.tk-ins{position:absolute;left:16px;bottom:16px;width:236px;display:none;flex-direction:column;gap:6px}
.tk-root.s2 .tk-ins{display:flex}
.tk-card{background:rgba(8,12,20,.66);border:1px solid rgba(190,210,240,.2);border-radius:12px;padding:7px 11px}
.tk-card small{display:block;font-size:11px;font-weight:800;color:#9fb0c6}
.tk-card b{font-size:20px;font-weight:900}
.tk-card b i{font-style:normal;font-size:12px;color:#9fb0c6;margin-left:3px}
.tk-card.good b{color:#7dffb0}.tk-card.warn b{color:#ffd166}
.tk-bar{position:relative;height:8px;border-radius:9px;background:rgba(255,255,255,.12);margin-top:5px;overflow:hidden}
.tk-bar s{position:absolute;top:0;bottom:0;background:var(--tk-c);border-radius:9px}
.tk-bar u{position:absolute;top:-2px;bottom:-2px;width:2px;background:#fff;left:33.3%}
.tk-pad{position:absolute;left:268px;right:396px;bottom:16px;display:none;justify-content:center;gap:10px;align-items:flex-end}
.tk-root.s2.run:not(.is-demo) .tk-pad{display:flex}
.tk-pad button{pointer-events:auto;border:1px solid rgba(190,210,240,.3);background:rgba(10,16,28,.66);color:#fff;font:inherit;font-weight:900;font-size:15px;border-radius:16px;width:84px;height:60px;touch-action:none;user-select:none;-webkit-user-select:none}
.tk-pad button.on{background:var(--tk-c);color:#141006}
.tk-pad .tk-pw{display:flex;flex-direction:column;gap:6px}
.tk-pad .tk-pw button{height:44px}
.tk-keys{position:absolute;left:50%;bottom:122px;transform:translateX(-50%);display:none;font-size:13px;font-weight:700;color:#cdd8e6;background:rgba(8,12,20,.55);padding:5px 12px;border-radius:99px;white-space:nowrap}
.tk-root.s2.run:not(.is-demo) .tk-keys{display:block}
.tk-sec{position:absolute;left:16px;bottom:16px;display:none;background:rgba(8,12,20,.66);border:1px solid rgba(190,210,240,.2);border-radius:12px}
.tk-root.s35 .tk-sec{display:block}
.tk-msg{position:absolute;left:50%;top:36%;transform:translate(-50%,-50%) scale(.92);opacity:0;font-size:44px;font-weight:900;text-shadow:0 4px 26px rgba(0,0,0,.85);transition:opacity .35s,transform .35s;white-space:nowrap;text-align:center}
.tk-msg.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
.tk-msg.ok{color:#7dffb0}.tk-msg.bad{color:#ff8a7a}.tk-msg.info{color:#fff}
.tk-msg small{display:block;font-size:17px;font-weight:700;color:#e6edf6;margin-top:6px;white-space:normal;max-width:520px}
.tk-over{position:absolute;inset:0;display:none;align-items:center;justify-content:center;padding:20px 400px 20px 20px;background:rgba(3,6,10,.35);pointer-events:auto}
.tk-over.on{display:flex}
.tk-box{background:rgba(10,14,22,.94);border:1px solid rgba(190,210,240,.25);border-radius:18px;padding:20px 22px;max-width:480px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.5)}
.tk-box h3{margin:0 0 6px;font-size:24px;font-weight:900}
.tk-box p{margin:6px 0;font-size:15px;line-height:1.55;color:#d6dfea}
.tk-box table{width:100%;border-collapse:collapse;margin:10px 0}
.tk-box td{padding:7px 4px;border-bottom:1px solid rgba(190,210,240,.15);font-size:15px}
.tk-box td:last-child{text-align:right;font-weight:900;color:var(--tk-c)}
.tk-box .tk-src{font-size:12.5px;color:#9fb0c6}
.tk-box .tk-row{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}
.tk-box button{font:inherit;font-weight:800;font-size:15px;border-radius:12px;padding:10px 16px;border:1px solid rgba(190,210,240,.3);background:rgba(255,255,255,.06);color:#fff;cursor:pointer}
.tk-box button.p{background:var(--tk-c);color:#141006;border-color:transparent}
.tk-box.bad h3{color:#ff8a7a}
@media (max-width:760px){
  .tk-top{left:8px;right:8px;top:118px;max-width:none;gap:4px}
  .tk-steps li{padding:3px 7px;font-size:11px}
  .tk-chip{font-size:11px;padding:4px 8px}.tk-flow i{width:110px}
  .tk-note{font-size:10.5px}
  .tk-ins{left:8px;right:8px;width:auto;bottom:calc(46% + 70px);flex-direction:row}
  .tk-ins .tk-card{flex:1;padding:4px 7px}.tk-card b{font-size:14px}
  .tk-pad{left:8px;right:8px;bottom:calc(46% + 8px)}
  .tk-pad button{width:66px;height:50px;font-size:13px}
  .tk-pad .tk-pw{flex-direction:row}
  .tk-keys{display:none!important}
  .tk-sec{left:8px;bottom:calc(46% + 10px);transform:scale(.8);transform-origin:left bottom}
  .tk-msg{font-size:28px;top:30%}
  .tk-over{padding:12px 12px 48% 12px}
}
`;

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export interface PadState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
}

export class TankerHud {
  readonly root: HTMLElement;
  readonly pad: PadState = { left: false, right: false, up: false, down: false };
  private steps: HTMLElement[];
  private flowB: HTMLElement;
  private flowBar: HTMLElement;
  private msgEl: HTMLElement;
  private over: HTMLElement;
  private sec: HTMLCanvasElement;
  private ins: { power: HTMLElement; powerBar: HTMLElement; off: HTMLElement; ang: HTMLElement; spd: HTMLElement; spdBar: HTMLElement; offC: HTMLElement; angC: HTMLElement; spdC: HTMLElement };
  private msgTimer = 0;

  constructor(layer: HTMLElement, color: string) {
    const r = document.createElement('div');
    r.className = 'tk-root';
    r.style.setProperty('--tk-c', color);
    r.innerHTML = `<style>${CSS}</style>
      <div class="tk-top">
        <ol class="tk-steps">${S.steps.map((s, i) => `<li><b>${i + 1}</b>${esc(s)}</li>`).join('')}</ol>
        <div class="tk-info">
          <span class="tk-chip">${esc(S.tideFlood)}</span>
          <span class="tk-chip tk-flow">${esc(S.flowLabel)} <b></b><i><s></s></i></span>
          <span class="tk-demo">${esc(S.demoBadge)}</span>
        </div>
        <span class="tk-note">${esc(SIMPLE)} · ${esc(TIDE_LINE)}</span>
      </div>
      <div class="tk-ins">
        <div class="tk-card"><small>${esc(S.s2.power)}</small><b class="k-pw"></b><div class="tk-bar"><s class="k-pwb"></s><u></u></div></div>
        <div class="tk-card k-offc"><small>${esc(S.s2.offX)}</small><b class="k-off"></b></div>
        <div class="tk-card k-angc"><small>${esc(S.s2.angle)}</small><b class="k-ang"></b></div>
        <div class="tk-card k-spdc"><small>${esc(S.s2.speed)}</small><b class="k-spd"></b><div class="tk-bar"><s class="k-spdb"></s></div></div>
      </div>
      <div class="tk-pad">
        <button type="button" data-k="left">${esc(S.s2.left)}</button>
        <div class="tk-pw"><button type="button" data-k="up">${esc(S.s2.up)}</button><button type="button" data-k="down">${esc(S.s2.down)}</button></div>
        <button type="button" data-k="right">${esc(S.s2.right)}</button>
      </div>
      <div class="tk-keys">${esc(S.s2.keys)}</div>
      <canvas class="tk-sec" width="300" height="232"></canvas>
      <div class="tk-msg"></div>
      <div class="tk-over"><div class="tk-box"></div></div>`;
    layer.appendChild(r);
    this.root = r;
    this.steps = [...r.querySelectorAll<HTMLElement>('.tk-steps li')];
    this.flowB = r.querySelector('.tk-flow b')!;
    this.flowBar = r.querySelector('.tk-flow s')!;
    this.msgEl = r.querySelector('.tk-msg')!;
    this.over = r.querySelector('.tk-over')!;
    this.sec = r.querySelector('.tk-sec')!;
    const q = (s: string): HTMLElement => r.querySelector(s)!;
    this.ins = { power: q('.k-pw'), powerBar: q('.k-pwb'), off: q('.k-off'), ang: q('.k-ang'), spd: q('.k-spd'), spdBar: q('.k-spdb'), offC: q('.k-offc'), angC: q('.k-angc'), spdC: q('.k-spdc') };
    r.querySelectorAll<HTMLButtonElement>('.tk-pad button').forEach((b) => {
      const k = b.dataset.k as keyof PadState;
      const on = (e: PointerEvent): void => {
        e.preventDefault();
        this.pad[k] = true;
        b.classList.add('on');
        b.setPointerCapture?.(e.pointerId);
      };
      const off = (): void => {
        this.pad[k] = false;
        b.classList.remove('on');
      };
      b.addEventListener('pointerdown', on);
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      b.addEventListener('lostpointercapture', off);
    });
    // 겹침 판 위 클릭이 카메라 끌기로 새지 않게
    this.over.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  releaseAll(): void {
    this.pad.left = this.pad.right = this.pad.up = this.pad.down = false;
    this.root.querySelectorAll('.tk-pad button').forEach((b) => b.classList.remove('on'));
  }

  /** 단계(1~5, 6 = 결과) */
  setStep(step: number): void {
    this.steps.forEach((li, i) => {
      li.classList.toggle('on', i + 1 === step);
      li.classList.toggle('done', i + 1 < step);
    });
    this.root.classList.toggle('s2', step === 2);
    this.root.classList.toggle('s35', step === 3 || step === 5);
  }

  /** 배 대기 조종 중(조종 단추를 보인다) */
  setRun(on: boolean): void {
    this.root.classList.toggle('run', on);
  }

  setDemo(on: boolean): void {
    this.root.classList.toggle('is-demo', on);
  }

  /** 틈의 물살(처음 = 1) */
  setFlow(k: number): void {
    this.flowB.textContent = k < 0.06 ? S.flowStill : S.flowFmt(k);
    this.flowBar.style.width = `${Math.min(1, k) * 100}%`;
  }

  /** 배 대기 계기 */
  setDrive(power: number, offX: number, angDeg: number, speed: number, tol: { x: number; a: number; v: number }): void {
    const I = this.ins;
    I.power.textContent = S.s2.powerFmt(power);
    // 세기 막대: -0.5 ~ 1 을 0~100% 로(0 은 1/3 자리)
    const k0 = 1 / 3;
    const k = (power + 0.5) / 1.5;
    I.powerBar.style.left = `${Math.min(k, k0) * 100}%`;
    I.powerBar.style.width = `${Math.abs(k - k0) * 100}%`;
    I.off.innerHTML = `${Math.round(Math.abs(offX))}<i>m</i>`;
    I.ang.innerHTML = `${angDeg.toFixed(1)}<i>°</i>`;
    I.spdBar.style.width = `${Math.min(1, Math.abs(speed) / 9) * 100}%`;
    I.spd.innerHTML = `${Math.abs(speed).toFixed(1)}<i>m/s</i>`;
    I.offC.className = `tk-card k-offc ${Math.abs(offX) <= tol.x ? 'good' : 'warn'}`;
    I.angC.className = `tk-card k-angc ${angDeg <= tol.a ? 'good' : 'warn'}`;
    I.spdC.className = `tk-card k-spdc ${Math.abs(speed) <= tol.v ? 'good' : 'warn'}`;
  }

  /** 배 단면(흘수 눈금): draft = 잠긴 깊이, tank = 배 속 물(0~1) */
  drawSection(draft: number, tank: number, grounded: boolean, rising = false): void {
    const c = this.sec;
    const g = c.getContext('2d')!;
    const W = c.width;
    const H = c.height;
    g.clearRect(0, 0, W, H);
    const k = 3.3; // px / m
    const wl = 112; // 물높이
    const bed = wl + DEPTH * k;
    g.textBaseline = 'middle';
    g.font = `800 12px sans-serif`;
    // 물
    g.fillStyle = 'rgba(60,140,180,0.45)';
    g.fillRect(8, wl, W - 16, bed - wl);
    g.strokeStyle = '#9fdcff';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(8, wl);
    g.lineTo(W - 16, wl);
    g.stroke();
    // 바닥
    g.fillStyle = '#6b5f47';
    g.fillRect(8, bed, W - 16, H - bed - 8);
    // 배 단면(둥근 바닥 모서리)
    const bw = SHIP_B * k * 0.9;
    const cx = 120;
    const keel = wl + draft * k;
    const top = keel - SHIP_D * k;
    const x0 = cx - bw / 2;
    const r = 10;
    g.fillStyle = '#3a3d40';
    g.beginPath();
    g.moveTo(x0, top);
    g.lineTo(x0 + bw, top);
    g.lineTo(x0 + bw, keel - r);
    g.quadraticCurveTo(x0 + bw, keel, x0 + bw - r, keel);
    g.lineTo(x0 + r, keel);
    g.quadraticCurveTo(x0, keel, x0, keel - r);
    g.closePath();
    g.fill();
    // 배 속 물(탱크)
    const inner = SHIP_D * k - 8;
    g.fillStyle = 'rgba(80,170,230,0.85)';
    g.fillRect(x0 + 6, keel - 4 - inner * tank * 0.85, bw - 12, inner * tank * 0.85);
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 1;
    g.strokeRect(x0 + 6, keel - 4 - inner * 0.85, bw - 12, inner * 0.85);
    // 흘수 눈금(오른쪽): 빈 배 자리와 바닥
    const gx = 222;
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(gx, wl);
    g.lineTo(gx, bed);
    g.stroke();
    g.fillStyle = '#c7d2df';
    g.textAlign = 'left';
    const ye = wl + DRAFT_EMPTY * k;
    g.fillRect(gx - 5, ye - 1, 10, 2);
    g.fillText(S.s3.draftEmpty, gx + 9, ye);
    g.fillRect(gx - 5, bed - 1, 10, 2);
    g.fillText(S.s3.draftBottom, gx + 9, bed - 7);
    // 지금 잠긴 깊이(노란 막대)
    g.fillStyle = grounded ? '#7dffb0' : '#ffd23a';
    g.fillRect(gx - 3, wl, 6, draft * k);
    g.beginPath();
    g.moveTo(gx - 9, keel);
    g.lineTo(gx - 2, keel);
    g.lineTo(gx - 9, keel - 5);
    g.closePath();
    g.fill();
    // 제목
    g.fillStyle = '#ffffff';
    g.font = `900 13px sans-serif`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(`${S.s3.section} · ${S.s3.draft}`, 12, 10);
    g.font = `800 12px sans-serif`;
    g.fillStyle = grounded ? '#7dffb0' : '#ffd23a';
    g.fillText(grounded ? S.s3.grounded : draft > DRAFT_EMPTY + 0.3 ? (rising ? S.s3.rising : S.s3.sinking) : S.s3.floating, 12, 28);
  }

  /** 가운데 큰 글 */
  msg(text: string, kind: 'ok' | 'bad' | 'info', note = '', dur = 2.6): void {
    this.msgEl.className = `tk-msg on ${kind}`;
    this.msgEl.innerHTML = `${esc(text)}${note ? `<small>${esc(note)}</small>` : ''}`;
    window.clearTimeout(this.msgTimer);
    this.msgTimer = window.setTimeout(() => this.msgEl.classList.remove('on'), dur * 1000);
  }

  hideMsg(): void {
    window.clearTimeout(this.msgTimer);
    this.msgEl.classList.remove('on');
  }

  /** 겹침 카드(실패·결과). buttons: [글, 할 일, 강조] */
  card(html: string, buttons: [string, () => void, boolean?][], bad = false): void {
    const box = this.over.querySelector<HTMLElement>('.tk-box')!;
    box.className = `tk-box${bad ? ' bad' : ''}`;
    box.innerHTML = `${html}<div class="tk-row"></div>`;
    const row = box.querySelector('.tk-row')!;
    for (const [label, fn, primary] of buttons) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      if (primary) b.className = 'p';
      b.addEventListener('click', fn);
      row.appendChild(b);
    }
    this.over.classList.add('on');
  }

  hideCard(): void {
    this.over.classList.remove('on');
  }

  get cardOpen(): boolean {
    return this.over.classList.contains('on');
  }

  dispose(): void {
    window.clearTimeout(this.msgTimer);
    this.root.remove();
  }
}

export { esc };

// 체험 「하루 전기 맞추기」: 마을 미니어처 + 실시간으로 그려지는 발전·사용·배터리 그래프 + 메가팩 슬라이더.
import type { Experience, ExperienceCtx } from '../../types';
import { sfx } from '../../kit/audio';
import { TEXT } from './data';
import { DayTable } from './daytable';
import { SIM, genAt, useAt } from './sim';
import { addStyle, removeStyle } from './style';

const COL = { gen: '#ffd34a', use: '#7dffa0', soc: '#5fd7ff', outage: '#ff5a5a', waste: '#ff9a3a' };

export class DayExperience implements Experience {
  private cv: HTMLCanvasElement | null = null;
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private socMeter: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private timeSlider: ReturnType<ExperienceCtx['panel']['slider']> | null = null;
  private playBtn: HTMLButtonElement | null = null;
  private wasteEl: HTMLElement | null = null;
  private outageEl: HTMLElement | null = null;
  private verdictEl: HTMLElement | null = null;
  private lastDraw = 0;
  private lastPacks = -1;

  constructor(
    private table: DayTable,
    private viewPos: [number, number, number],
    private viewTarget: [number, number, number]
  ) {}

  enter(x: ExperienceCtx): void {
    addStyle();
    this.table.setPacks(0);
    const T = TEXT.day;
    const p = x.panel;
    p.title(T.title, T.kicker);
    p.text(T.intro).classList.add('mke-intro');
    // 그래프
    const wrap = document.createElement('div');
    wrap.className = 'mke-graph';
    const cv = document.createElement('canvas');
    wrap.appendChild(cv);
    const top = document.createElement('div');
    top.className = 'mke-sticky';
    top.appendChild(wrap);
    p.body.appendChild(top);
    this.cv = cv;
    const lg = document.createElement('div');
    lg.className = 'mke-legend';
    lg.innerHTML = [
      [COL.gen, T.graph.gen],
      [COL.use, T.graph.use],
      [COL.soc, T.graph.soc],
      [COL.outage, T.graph.outageTag],
      [COL.waste, T.graph.wasteTag]
    ]
      .map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`)
      .join('');
    top.appendChild(lg);
    p.text(T.example, 'mk-exp-small');
    p.slider({
      label: T.packsLabel,
      min: 0,
      max: SIM.maxPacks,
      step: 1,
      value: this.table.packs,
      format: T.packsFmt,
      ends: T.packsEnds,
      onInput: (v) => {
        this.table.setPacks(v);
        sfx('blip', 0.5);
        this.updateTotals();
      }
    });
    const totals = document.createElement('div');
    totals.className = 'mke-totals';
    this.wasteEl = document.createElement('div');
    this.outageEl = document.createElement('div');
    totals.append(this.wasteEl, this.outageEl);
    p.body.appendChild(totals);
    this.verdictEl = document.createElement('div');
    this.verdictEl.className = 'mke-verdict';
    p.body.appendChild(this.verdictEl);
    this.timeSlider = p.slider({
      label: T.timeLabel,
      min: 0,
      max: 24,
      step: 0.05,
      value: 0,
      format: (v) => T.hourFmt(SIM.startHour + v),
      onInput: (v) => {
        this.table.playing = false;
        this.table.t = Math.min(23.99, v);
        this.syncPlay();
      }
    });
    const row = document.createElement('div');
    row.className = 'mke-row';
    p.body.appendChild(row);
    this.playBtn = p.button(T.pause, () => {
      this.table.playing = !this.table.playing;
      this.syncPlay();
    }, true);
    const rs = p.button(T.restart, () => {
      this.table.restart();
      this.table.playing = true;
      this.syncPlay();
    });
    row.append(this.playBtn, rs);
    // 지금 시각의 상태 카드·배터리 눈금은 조작 아래로(폰에서도 그래프·메가팩 수·결과가 먼저 보이게)
    this.card = p.card();
    this.socMeter = p.meter(T.soc);
    p.text(T.notes, 'mk-exp-small');
    this.table.restart();
    this.table.playing = true;
    this.syncPlay();
    this.updateTotals();
    x.setOrbitLimits(3.5, 12);
    x.focus({ pos: this.viewPos, target: this.viewTarget });
  }

  private syncPlay(): void {
    if (this.playBtn) this.playBtn.textContent = this.table.playing ? TEXT.day.pause : TEXT.day.play;
  }

  private updateTotals(): void {
    const r = this.table.result;
    const T = TEXT.day;
    if (this.wasteEl) {
      this.wasteEl.textContent = T.totals.waste(r.wasteMWh);
      this.wasteEl.className = r.wasteMWh > 1 ? 'is-bad' : 'is-ok';
    }
    if (this.outageEl) {
      this.outageEl.textContent = T.totals.outage(r.outageH);
      this.outageEl.className = r.outageH > 0.05 ? 'is-bad' : 'is-ok';
    }
    if (this.verdictEl) {
      let v = T.verdict.perfect;
      let bad = false;
      if (r.packs === 0) {
        v = T.verdict.none;
        bad = true;
      } else if (r.outageH > 0.05) {
        v = T.verdict.outage;
        bad = true;
      } else if (r.wasteMWh >= 1) v = T.verdict.noOutage;
      this.verdictEl.textContent = v;
      this.verdictEl.classList.toggle('is-bad', bad);
    }
    this.lastPacks = r.packs;
  }

  update(_dt: number, t: number): void {
    const tb = this.table;
    const s = tb.current();
    const T = TEXT.day;
    if (this.lastPacks !== tb.result.packs) this.updateTotals();
    if (tb.playing) this.timeSlider?.set(tb.t);
    // 상태 카드
    let st: string = T.status.direct;
    if (s.short > 0.01) st = T.status.outage;
    else if (s.waste > 0.05) st = T.status.waste;
    else if (s.discharge > 0.03) st = T.status.discharge;
    else if (s.charge > 0.03) st = T.status.charge;
    else if (s.gen < 0.05 && s.use < 0.05) st = T.status.idle;
    if (this.card && st !== this.lastStatus) {
      this.lastStatus = st;
      this.card.set(T.stateTitle(s.hour), st, `${T.graph.gen} ${s.gen.toFixed(1)} · ${T.graph.use} ${s.use.toFixed(1)} ${T.graph.unit}`);
    } else if (this.card) {
      const note = this.card.el.querySelector('p');
      const strong = this.card.el.querySelector('strong');
      const txt = `${T.graph.gen} ${s.gen.toFixed(1)} · ${T.graph.use} ${s.use.toFixed(1)} ${T.graph.unit}`;
      if (note && note.textContent !== txt) note.textContent = txt;
      const h = T.stateTitle(s.hour);
      if (strong && strong.textContent !== h) strong.textContent = h;
    }
    const cap = tb.result.cap;
    this.socMeter?.set(cap > 0 ? s.soc / cap : 0, T.socText(s.soc, cap));
    // 그래프(약 30 번/초)
    if (t - this.lastDraw > 0.033) {
      this.lastDraw = t;
      this.draw();
    }
  }

  private lastStatus = '';

  private draw(): void {
    const cv = this.cv;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.clientWidth;
    const h = cv.clientHeight;
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    const g = cv.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const x0 = 30;
    const x1 = w - 8;
    const y0 = 10;
    const y1 = h - 28;
    const ymax = 7;
    const X = (tt: number): number => x0 + (tt / 24) * (x1 - x0);
    const Y = (v: number): number => y1 - (v / ymax) * (y1 - y0);
    const res = this.table.result;
    const now = this.table.t;
    const idx = Math.round(now / SIM.step);
    // 눈금
    g.font = '600 10px sans-serif';
    g.textBaseline = 'middle';
    g.textAlign = 'right';
    g.lineWidth = 1;
    for (const v of [0, 2, 4, 6]) {
      g.strokeStyle = 'rgba(255,255,255,0.1)';
      g.beginPath();
      g.moveTo(x0, Y(v));
      g.lineTo(x1, Y(v));
      g.stroke();
      g.fillStyle = 'rgba(200,215,235,0.7)';
      g.fillText(String(v), x0 - 4, Y(v));
    }
    g.textAlign = 'center';
    g.textBaseline = 'top';
    TEXT.day.graph.axis.forEach((lb, i) => {
      const xx = X(i * 6);
      g.strokeStyle = 'rgba(255,255,255,0.08)';
      g.beginPath();
      g.moveTo(xx, y0);
      g.lineTo(xx, y1 + 3);
      g.stroke();
      g.fillStyle = 'rgba(200,215,235,0.8)';
      g.fillText(lb, Math.min(x1 - 8, Math.max(x0 + 8, xx)), y1 + 6);
    });
    g.textAlign = 'left';
    g.fillStyle = 'rgba(200,215,235,0.55)';
    g.fillText(TEXT.day.graph.unit, 2, 0);
    // 밤 배경(해가 없는 시간)
    g.fillStyle = 'rgba(40,60,120,0.18)';
    g.fillRect(X(12), y0, X(24) - X(12), y1 - y0); // 18시~6시
    // 아직 안 그린 하루(희미한 안내선)
    g.setLineDash([3, 3]);
    for (const [fn, col] of [
      [(i: number): number => genAt(SIM.startHour + i), COL.gen],
      [(i: number): number => useAt(SIM.startHour + i), COL.use]
    ] as const) {
      g.strokeStyle = col + '55';
      g.beginPath();
      for (let k = 0; k <= 96; k++) {
        const tt = k * 0.25;
        k === 0 ? g.moveTo(X(tt), Y(fn(tt))) : g.lineTo(X(tt), Y(fn(tt)));
      }
      g.stroke();
    }
    g.setLineDash([]);
    // 정전·버림 띠(그래프 아래)
    for (let i = 0; i < idx; i++) {
      const s = res.samples[i]!;
      const xx = X(s.t);
      const ww = Math.max(1, X(SIM.step) - X(0) + 0.5);
      if (s.short > 0.001) {
        g.fillStyle = 'rgba(255,90,90,0.28)';
        g.fillRect(xx, y0, ww, y1 - y0);
      }
    }
    // 발전량 면
    g.beginPath();
    g.moveTo(X(0), Y(0));
    for (let i = 0; i <= idx; i++) {
      const s = res.samples[i]!;
      g.lineTo(X(s.t), Y(s.gen));
    }
    g.lineTo(X(res.samples[Math.min(idx, res.samples.length - 1)]!.t), Y(0));
    g.closePath();
    g.fillStyle = 'rgba(255,211,74,0.22)';
    g.fill();
    // 버리는 전기(발전량 위 주황 면): 발전량 - 버림 ~ 발전량
    g.beginPath();
    let started = false;
    for (let i = 0; i <= idx; i++) {
      const s = res.samples[i]!;
      const yy = Y(s.gen);
      started ? g.lineTo(X(s.t), yy) : g.moveTo(X(s.t), yy);
      started = true;
    }
    for (let i = idx; i >= 0; i--) {
      const s = res.samples[i]!;
      g.lineTo(X(s.t), Y(Math.max(0, s.gen - s.waste)));
    }
    g.closePath();
    g.fillStyle = 'rgba(255,154,58,0.7)';
    g.fill();
    const line = (get: (i: number) => number, col: string, wd: number): void => {
      g.beginPath();
      for (let i = 0; i <= idx; i++) {
        const s = res.samples[i]!;
        const v = get(i);
        i === 0 ? g.moveTo(X(s.t), Y(v)) : g.lineTo(X(s.t), Y(v));
      }
      g.strokeStyle = col;
      g.lineWidth = wd;
      g.lineJoin = 'round';
      g.stroke();
    };
    line((i) => res.samples[i]!.gen, COL.gen, 2.2);
    line((i) => res.samples[i]!.use, COL.use, 2.2);
    if (res.cap > 0) line((i) => (res.samples[i]!.soc / res.cap) * ymax * 0.92, COL.soc, 1.8);
    // 지금 표시
    const nx = X(now);
    g.strokeStyle = 'rgba(255,255,255,0.8)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(nx, y0);
    g.lineTo(nx, y1);
    g.stroke();
    const cs = res.samples[Math.min(idx, res.samples.length - 1)]!;
    for (const [v, col] of [
      [cs.gen, COL.gen],
      [cs.use, COL.use]
    ] as const) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(nx, Y(v), 3.4, 0, Math.PI * 2);
      g.fill();
    }
  }

  exit(): void {
    this.table.setPacks(3);
    this.table.playing = true;
    this.table.restart();
    removeStyle();
    this.cv = null;
  }
}

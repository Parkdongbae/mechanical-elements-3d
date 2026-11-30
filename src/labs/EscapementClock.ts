// 탐구 실험 — 탈진기 시계: 진자 벽시계와 회중시계를 태엽 감기부터 바늘까지 한 단계씩 살펴본다.
// 3D 모형(clock/wall.ts·pocket.ts)은 ClockModel 계약(clock/types.ts)으로만 다룬다. 화면 문구는 clock/data.ts.

import type { AppMode, ModeContext } from '../modes/types';
import { el, button } from '../modes/dom';
import { LabLabels, type LabelSpec } from './common/labels';
import type { ClockKind, ClockModel, ClockSide, ClockState, HandSel, RestMode } from './clock/types';
import { WallClock } from './clock/wall';
import { PocketWatch } from './clock/pocket';
import { CLOCK_NAME, ESCAPE_LABEL, HAND_SELS, HAND_STAGES, KEY_LINE, LAPSE_RATE, SIDE_NOTES, SPEEDS, STAGES, TXT, fmtTurn, handInfo, holderName } from './clock/data';

const KINDS: ClockKind[] = ['wall', 'pocket'];
const RESTS: RestMode[] = ['solid', 'ghost', 'hide'];

export class EscapementClock implements AppMode {
  private ctx: ModeContext | null = null;
  private model: ClockModel | null = null;
  private kind: ClockKind = 'wall';
  private stage = 0;
  private playing = true;
  private speed = 1;
  private rest: RestMode = 'ghost';
  private st: ClockState | null = null;
  /** 바늘 보기(전체·시침·분침·초침), 시간 빨리 보기, 누르고 있는 '분침 돌리기' 빠르기 */
  private handSel: HandSel = 'all';
  private lapse = false;
  private holdRate = 0;

  private wrap: HTMLElement | null = null;
  private dock!: HTMLElement;
  private seg!: HTMLElement;
  private guide!: HTMLElement;
  private ctrl!: HTMLElement;
  private side!: HTMLElement;
  private ctrlRow!: HTMLElement;
  private stageWrap!: HTMLElement;
  private speedWrap!: HTMLElement;
  private labels: LabLabels | null = null;
  private bounds = { x0: 0, y0: 0, x1: 0, y1: 0 };
  private segBtns: HTMLButtonElement[] = [];
  private stageBtns: HTMLButtonElement[] = [];
  private speedBtns: HTMLButtonElement[] = [];
  private restBtns: HTMLButtonElement[] = [];
  private handBtns: HTMLButtonElement[] = [];
  private lapseBtn!: HTMLButtonElement;
  private handRow!: HTMLElement;
  private handInfoEl: HTMLElement | null = null;
  private playBtn!: HTMLButtonElement;
  private flipBtn!: HTMLButtonElement;
  private prevBtn: HTMLButtonElement | null = null;
  private nextBtn: HTMLButtonElement | null = null;
  private windBtn: HTMLButtonElement | null = null;
  private escBtn: HTMLButtonElement | null = null;
  private live = new Map<string, HTMLElement>();
  private flipText = '';

  private savedMinDist = 2;
  private viewKey = '';
  private frameT = 0;
  private lastW = 0;
  private lastH = 0;

  private onKey = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    if (e.key === 'ArrowRight') this.setStage(this.stage + 1);
    else if (e.key === 'ArrowLeft') this.setStage(this.stage - 1);
    else if (e.key === ' ' && !(t && t.tagName === 'BUTTON')) this.setPlaying(!this.playing);
    else return;
    e.preventDefault();
  };

  private onResize = (): void => {
    this.fly(false);
  };

  enter(ctx: ModeContext): void {
    this.ctx = ctx;
    this.kind = 'wall';
    this.playing = true;
    this.rest = 'ghost';
    this.speed = SPEEDS.wall.def;
    this.savedMinDist = ctx.sceneMgr.controls.minDistance;
    ctx.sceneMgr.controls.minDistance = 1.0;
    this.buildDom(ctx.root);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('resize', this.onResize);
    this.setKind('wall', true);
    (window as unknown as { __clk?: unknown }).__clk = {
      state: () => this.model?.state(),
      stage: (i: number) => this.setStage(i),
      kind: (k: ClockKind) => this.setKind(k),
      rest: (m: RestMode) => this.setRest(m),
      hand: (h: HandSel) => this.setHand(h),
      lapse: (b: boolean) => this.setLapse(b),
      side: (s: ClockSide) => this.model?.setSide(s, true),
      play: (b: boolean) => this.setPlaying(b),
      wind: () => this.model?.startWinding(),
      engaged: (b: boolean) => this.model?.setEngaged(b),
      info: () => ({ kind: this.kind, stage: this.stage, rest: this.rest, playing: this.playing, speed: this.speed, hand: this.handSel, lapse: this.lapse })
    };
  }

  exit(): void {
    delete (window as unknown as { __clk?: unknown }).__clk;
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('resize', this.onResize);
    const ctx = this.ctx;
    if (ctx) {
      ctx.sceneMgr.camera.clearViewOffset();
      ctx.sceneMgr.controls.minDistance = this.savedMinDist;
      if (this.model) ctx.sceneMgr.remove(this.model.root);
    }
    this.model?.setHandsTurn(0);
    this.model?.dispose();
    this.model = null;
    this.st = null;
    this.labels?.dispose();
    this.labels = null;
    this.wrap?.remove();
    this.wrap = null;
    this.segBtns = [];
    this.stageBtns = [];
    this.speedBtns = [];
    this.restBtns = [];
    this.handBtns = [];
    this.handInfoEl = null;
    this.handSel = 'all';
    this.lapse = false;
    this.holdRate = 0;
    this.live.clear();
    this.prevBtn = this.nextBtn = this.windBtn = this.escBtn = null;
    this.viewKey = '';
    this.lastW = 0;
    this.flipText = '';
    this.ctx = null;
  }

  // ───────────────────────── 시계 종류 전환 ─────────────────────────

  private setKind(kind: ClockKind, first = false): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (!first && kind === this.kind && this.model) return;
    this.kind = kind;
    this.handSel = 'all';
    this.lapse = false;
    this.holdRate = 0;
    if (this.model) {
      this.model.setHandsTurn(0);
      ctx.sceneMgr.remove(this.model.root);
      this.model.dispose();
    }
    const m: ClockModel = kind === 'wall' ? new WallClock() : new PocketWatch();
    this.model = m;
    ctx.sceneMgr.add(m.root);
    this.st = m.state();
    this.playing = true;
    this.speed = SPEEDS[kind].def;
    this.segBtns.forEach((b, i) => {
      const on = KINDS[i] === kind;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', String(on));
    });
    this.buildStageButtons();
    this.buildSpeedButtons();
    this.paintPlay();
    this.buildSide();
    this.stage = 0;
    this.applyStage(first);
  }

  // ───────────────────────── 단계 ─────────────────────────

  private setStage(i: number): void {
    const n = STAGES[this.kind].length;
    const k = Math.min(n - 1, Math.max(0, Math.round(i)));
    if (k === this.stage && this.model) return;
    this.stage = k;
    this.applyStage(false);
  }

  private applyStage(immediate: boolean): void {
    const m = this.model;
    if (!m) return;
    const def = STAGES[this.kind][this.stage]!;
    m.setSide(def.side);
    if (!HAND_STAGES.includes(this.stage) && (this.handSel !== 'all' || this.lapse)) {
      this.handSel = 'all';
      this.lapse = false;
    }
    m.setFocus(def.focus, def.focus ? this.rest : 'solid');
    m.setHandView(this.handSel);
    if (this.stage >= 1) {
      const s = m.state();
      if (s.wind <= 0 && !s.winding) m.windFull();
    }
    if (def.action !== 'escape') m.setEngaged(true);
    if (def.action !== 'hands') this.holdRate = 0;
    this.pushHands();
    this.st = m.state();
    this.paintStages();
    this.renderGuide();
    this.paintHand();
    this.setLabels();
    this.fly(immediate);
  }

  private paintStages(): void {
    this.stageBtns.forEach((b, i) => {
      const on = i === this.stage;
      b.classList.toggle('is-on', on);
      b.classList.toggle('is-done', i < this.stage);
      if (on) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
  }

  private setRest(mode: RestMode): void {
    this.rest = mode;
    this.restBtns.forEach((b, i) => {
      const on = RESTS[i] === mode;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', String(on));
    });
    const def = STAGES[this.kind][this.stage];
    if (this.model && def) this.model.setFocus(def.focus, def.focus ? mode : 'solid');
  }

  // ───────────────────────── 바늘 보기 ─────────────────────────

  private setHand(sel: HandSel): void {
    if (!HAND_STAGES.includes(this.stage)) return;
    this.handSel = sel;
    // 시침·분침은 너무 느려서 처음부터 시간 빨리 보기를 켠다(끄는 것도 자유)
    this.lapse = sel === 'hour' || sel === 'min';
    this.model?.setHandView(sel);
    this.pushHands();
    this.paintHand();
    this.setLabels();
  }

  private setLapse(on: boolean): void {
    this.lapse = on && (this.handSel === 'hour' || this.handSel === 'min');
    this.pushHands();
    this.paintHand();
  }

  /** 누르고 있는 분침 돌리기가 먼저, 없으면 시간 빨리 보기 */
  private pushHands(): void {
    const rate = this.holdRate !== 0 ? this.holdRate : this.lapse ? LAPSE_RATE[this.kind] : 0;
    this.model?.setHandsTurn(rate);
  }

  private paintHand(): void {
    if (!this.handRow) return;
    this.handRow.hidden = !HAND_STAGES.includes(this.stage);
    this.handBtns.forEach((b, i) => {
      const on = HAND_SELS[i] === this.handSel;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    const canLapse = this.handSel === 'hour' || this.handSel === 'min';
    this.lapseBtn.disabled = !canLapse;
    this.lapseBtn.classList.toggle('is-on', this.lapse);
    this.lapseBtn.setAttribute('aria-pressed', String(this.lapse));
    this.paintHandInfo();
  }

  private paintHandInfo(): void {
    const box = this.handInfoEl;
    if (!box) return;
    const info = this.model ? handInfo(this.kind, this.handSel, this.model.wheels) : null;
    box.replaceChildren();
    box.hidden = !info || !HAND_STAGES.includes(this.stage);
    if (!info || box.hidden) return;
    box.dataset.hand = this.handSel;
    box.append(el('span', 'clk-hi-l', info.line), el('span', 'clk-hi-r', info.ratio));
    if (this.handSel === 'hour' || this.handSel === 'min') box.append(el('span', 'clk-hi-r', TXT.lapseHint));
  }

  private setPlaying(on: boolean): void {
    this.playing = on;
    this.paintPlay();
  }

  private paintPlay(): void {
    if (!this.playBtn) return;
    this.playBtn.textContent = this.playing ? TXT.pause : TXT.play;
    this.playBtn.classList.toggle('is-on', this.playing);
  }

  private setSpeed(v: number): void {
    this.speed = v;
    this.speedBtns.forEach((b, i) => {
      const on = SPEEDS[this.kind].values[i] === v;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', String(on));
    });
  }

  // ───────────────────────── DOM ─────────────────────────

  private buildDom(root: HTMLElement): void {
    const wrap = el('div', 'clk-wrap');
    this.wrap = wrap;
    this.dock = el('div', 'clk-dock');

    this.seg = el('div', 'clk-seg clk-panel');
    this.seg.setAttribute('role', 'radiogroup');
    this.seg.setAttribute('aria-label', TXT.kindGroup);
    this.segBtns = [];
    for (const k of KINDS) {
      const b = el('button', 'clk-seg-b', CLOCK_NAME[k]);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.addEventListener('click', () => this.setKind(k));
      this.segBtns.push(b);
      this.seg.append(b);
    }

    this.guide = el('section', 'clk-guide clk-panel');
    this.guide.setAttribute('aria-live', 'polite');
    this.ctrl = this.buildCtrl();
    this.side = el('aside', 'clk-side clk-panel');
    this.dock.append(this.seg, this.ctrl, this.guide, this.side);
    wrap.append(this.dock);
    root.append(wrap);
    const labels = new LabLabels(this.ctx!, wrap, { bounds: () => this.bounds });
    this.labels = labels;
    this.ctrlRow.append(labels.button);
  }

  private buildCtrl(): HTMLElement {
    const p = el('section', 'clk-ctrl clk-panel');
    p.setAttribute('aria-label', TXT.ctrlLabel);
    this.stageWrap = el('div', 'clk-stages');
    this.stageWrap.setAttribute('role', 'group');
    this.stageWrap.setAttribute('aria-label', TXT.stageGroup);
    p.append(this.stageWrap);

    const row = el('div', 'clk-row');
    this.playBtn = button('clk-btn clk-play', TXT.pause, () => this.setPlaying(!this.playing));

    const sp = el('div', 'clk-field');
    sp.append(el('span', 'clk-field-l', TXT.speedLabel));
    this.speedWrap = el('div', 'clk-mini');
    this.speedWrap.setAttribute('role', 'radiogroup');
    this.speedWrap.setAttribute('aria-label', TXT.speedGroup);
    sp.append(this.speedWrap);

    const rs = el('div', 'clk-field');
    rs.append(el('span', 'clk-field-l', TXT.restLabel));
    const rg = el('div', 'clk-mini');
    rg.setAttribute('role', 'radiogroup');
    rg.setAttribute('aria-label', TXT.restGroup);
    this.restBtns = RESTS.map((m) => {
      const b = el('button', 'clk-mini-b', TXT.rest[m]);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(m === this.rest));
      b.classList.toggle('is-on', m === this.rest);
      b.addEventListener('click', () => this.setRest(m));
      rg.append(b);
      return b;
    });
    rs.append(rg);

    this.flipBtn = button('clk-btn clk-flip', TXT.flipToDial, () => {
      const s = this.model?.state();
      if (s) this.model?.setSide(s.side === 'movement' ? 'dial' : 'movement');
    });

    row.append(this.playBtn, sp, rs, this.flipBtn);
    this.ctrlRow = row;
    p.append(row);

    // 바늘 보기 — 단계 ③·⑥·⑦ 에서만 나온다
    const hr = el('div', 'clk-row clk-hand-row');
    hr.hidden = true;
    hr.setAttribute('role', 'group');
    hr.setAttribute('aria-label', TXT.handGroup);
    const hf = el('div', 'clk-field');
    hf.append(el('span', 'clk-field-l', TXT.handLabel));
    const hg = el('div', 'clk-mini clk-hand-seg');
    this.handBtns = HAND_SELS.map((h) => {
      const b = el('button', 'clk-mini-b clk-hand-b', TXT.hand[h]);
      b.type = 'button';
      b.dataset.hand = h;
      b.setAttribute('aria-pressed', String(h === this.handSel));
      b.classList.toggle('is-on', h === this.handSel);
      b.addEventListener('click', () => this.setHand(h));
      hg.append(b);
      return b;
    });
    hf.append(hg);
    this.lapseBtn = button('clk-btn clk-lapse', TXT.lapse, () => this.setLapse(!this.lapse));
    this.lapseBtn.setAttribute('aria-pressed', 'false');
    this.lapseBtn.disabled = true;
    hr.append(hf, this.lapseBtn);
    this.handRow = hr;
    p.append(hr);
    return p;
  }

  private buildStageButtons(): void {
    const list = STAGES[this.kind];
    this.stageWrap.replaceChildren();
    this.stageWrap.style.setProperty('--n', String(list.length));
    this.stageBtns = list.map((s, i) => {
      const b = el('button', 'clk-stage');
      b.type = 'button';
      b.append(el('span', 'clk-stage-n', String(i + 1)), el('span', 'clk-stage-l', s.short));
      b.setAttribute('aria-label', `단계 ${i + 1}, ${s.title.replace(/^[^\s]+\s/, '')}`);
      b.addEventListener('click', () => this.setStage(i));
      this.stageWrap.append(b);
      return b;
    });
  }

  private buildSpeedButtons(): void {
    const cfg = SPEEDS[this.kind];
    this.speedWrap.replaceChildren();
    this.speedBtns = cfg.values.map((v) => {
      const b = el('button', 'clk-mini-b');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.append(el('span', undefined, `${v}×`));
      if (v === 1) {
        b.append(el('small', 'clk-mini-s', TXT.realSpeed));
        b.setAttribute('aria-label', `속도 ${v}×, ${TXT.realSpeed}`);
      } else {
        b.setAttribute('aria-label', `속도 ${v}×`);
      }
      b.addEventListener('click', () => this.setSpeed(v));
      this.speedWrap.append(b);
      return b;
    });
    this.setSpeed(cfg.def);
  }

  private buildSide(): void {
    const s = this.side;
    s.replaceChildren();
    const keyBox = el('div', 'clk-key');
    const k = KEY_LINE[this.kind];
    keyBox.append(el('strong', 'clk-key-s', k.strong), el('span', 'clk-key-r', k.rest));
    s.append(keyBox);

    const h = el('h3', 'clk-h3', TXT.wheelsTitle);
    s.append(h);
    const tbl = el('div', 'clk-tbl');
    tbl.setAttribute('role', 'table');
    tbl.setAttribute('aria-label', TXT.wheelsLabel);
    const head = el('div', 'clk-tr is-head');
    head.setAttribute('role', 'row');
    for (const t of [TXT.colName, TXT.colTeeth, TXT.colPinion, TXT.colTurn]) {
      const c = el('span', undefined, t);
      c.setAttribute('role', 'columnheader');
      head.append(c);
    }
    tbl.append(head);
    for (const w of this.model?.wheels ?? []) {
      const row = el('div', 'clk-tr');
      row.setAttribute('role', 'row');
      const cells = [w.name, w.teeth > 0 ? String(w.teeth) : '–', w.pinion > 0 ? String(w.pinion) : '–', fmtTurn(w.secPerTurn)];
      cells.forEach((t, i) => {
        const c = el('span', i === 0 ? 'clk-td-n' : undefined, t);
        c.setAttribute('role', 'cell');
        row.append(c);
      });
      tbl.append(row);
    }
    s.append(tbl, el('p', 'clk-note', TXT.wheelsNote));
    for (const t of SIDE_NOTES[this.kind]) s.append(el('p', 'clk-note', t));
  }

  // ───────────────────────── 안내 패널 ─────────────────────────

  private renderGuide(): void {
    const g = this.guide;
    g.replaceChildren();
    this.live.clear();
    this.windBtn = this.escBtn = null;
    const list = STAGES[this.kind];
    const def = list[this.stage]!;

    const head = el('div', 'clk-head');
    head.append(el('span', 'clk-badge', String(this.stage + 1)));
    const ht = el('div', 'clk-head-t');
    ht.append(el('span', 'clk-eyebrow', TXT.eyebrow(CLOCK_NAME[this.kind], this.stage + 1, list.length)), el('h2', 'clk-title', def.title));
    head.append(ht);
    g.append(head, el('p', 'clk-body', def.body));

    const look = el('p', 'clk-look');
    look.append(el('strong', 'clk-look-l', TXT.look), el('span', undefined, def.look));
    g.append(look);
    const hi = el('p', 'clk-handinfo');
    hi.setAttribute('aria-live', 'polite');
    hi.hidden = true;
    this.handInfoEl = hi;
    g.append(hi);
    if (def.action) g.append(this.buildAction(def.action));

    const grid = el('dl', 'clk-status');
    grid.setAttribute('aria-live', 'off');
    const rows: [string, string][] = [
      ['wind', TXT.stWind],
      ['state', TXT.stState],
      ['holder', TXT.stHolder],
      ['beats', TXT.stBeats],
      ['swing', this.kind === 'wall' ? TXT.stSwingWall : TXT.stSwingPocket],
      ['time', TXT.stTime]
    ];
    for (const [key, label] of rows) {
      const row = el('div', 'clk-st');
      const v = el('dd', 'clk-st-v');
      row.append(el('dt', 'clk-st-l', label), v);
      grid.append(row);
      this.live.set(key, v);
    }
    g.append(grid);


    const nav = el('div', 'clk-nav');
    this.prevBtn = button('clk-btn', TXT.prev, () => this.setStage(this.stage - 1));
    this.nextBtn = button('clk-btn is-primary', TXT.next, () => this.setStage(this.stage + 1));
    this.prevBtn.disabled = this.stage <= 0;
    this.nextBtn.disabled = this.stage >= list.length - 1;
    nav.append(this.prevBtn, this.nextBtn);
    g.append(nav);
    if (this.st) this.refreshLive(this.st, true);
  }

  private buildAction(action: 'wind' | 'escape' | 'hands'): HTMLElement {
    const box = el('div', 'clk-act');
    if (action === 'wind') {
      this.windBtn = button('clk-btn is-primary', TXT.wind, () => this.model?.startWinding());
      box.append(this.windBtn, button('clk-btn', TXT.unwind, () => this.model?.unwind()));
    } else if (action === 'escape') {
      this.escBtn = button('clk-btn is-primary', ESCAPE_LABEL[this.kind].off, () => {
        const s = this.model?.state();
        if (s) this.model?.setEngaged(!s.engaged);
      });
      box.append(this.escBtn);
    } else {
      box.classList.add('is-2');
      box.append(this.holdButton(TXT.handsFwd, 1, true), this.holdButton(TXT.handsBack, -1, false));
    }
    return box;
  }

  /** 누르고 있는 동안만 분침을 돌리는 버튼(마우스·손가락·키보드 모두) */
  private holdButton(text: string, rate: number, primary: boolean): HTMLButtonElement {
    const b = el('button', `clk-btn${primary ? ' is-primary' : ''}`, text);
    b.type = 'button';
    b.setAttribute('aria-label', rate > 0 ? '분침 돌리기, 누르고 있는 동안' : '분침 거꾸로 돌리기, 누르고 있는 동안');
    const on = (): void => {
      this.holdRate = rate;
      this.pushHands();
      b.classList.add('is-held');
    };
    const off = (): void => {
      if (this.holdRate === rate) this.holdRate = 0;
      this.pushHands();
      b.classList.remove('is-held');
    };
    b.addEventListener('pointerdown', (e) => {
      b.setPointerCapture?.(e.pointerId);
      on();
    });
    b.addEventListener('pointerup', off);
    b.addEventListener('pointerleave', off);
    b.addEventListener('pointercancel', off);
    b.addEventListener('lostpointercapture', off);
    b.addEventListener('blur', off);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!e.repeat) on();
      }
    });
    b.addEventListener('keyup', (e) => {
      if (e.key === 'Enter' || e.key === ' ') off();
    });
    return b;
  }

  private put(key: string, text: string): void {
    const e = this.live.get(key);
    if (e && e.textContent !== text) e.textContent = text;
  }

  private refreshLive(s: ClockState, force = false): void {
    if (force) for (const e of this.live.values()) e.textContent = '';
    this.put('wind', `${Math.round(s.wind * 100)}%`);
    let state: string;
    if (!s.engaged) state = s.wind > 0 ? TXT.stateIdle : TXT.stateStopped;
    else if (s.wind <= 0) state = TXT.stateStopped;
    else if (s.ticking) state = TXT.stateTicking;
    else state = TXT.statePaused;
    this.put('state', state);
    this.put('holder', holderName(this.kind, s.holder));
    this.put('beats', String(s.beats));
    this.put('swing', `${Math.round(s.swing) || 0}°`);
    const h = Math.floor(s.hour) % 12 || 12;
    const mm = Math.floor(s.minute) % 60;
    const ss = Math.floor(s.second) % 60;
    this.put('time', `${h}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`);

    const wb = this.windBtn;
    if (wb) {
      const t = s.winding ? TXT.winding : s.wind >= 0.999 ? TXT.windDone : TXT.wind;
      const dis = s.winding || s.wind >= 0.999;
      if (wb.textContent !== t) wb.textContent = t;
      if (wb.disabled !== dis) wb.disabled = dis;
    }
    const eb = this.escBtn;
    if (eb) {
      const lab = ESCAPE_LABEL[this.kind];
      const t = s.engaged ? lab.off : lab.on;
      if (eb.textContent !== t) eb.textContent = t;
      eb.setAttribute('aria-pressed', String(!s.engaged));
    }
    const ft = s.side === 'movement' ? TXT.flipToDial : TXT.flipToMove;
    if (ft !== this.flipText) {
      this.flipText = ft;
      this.flipBtn.textContent = ft;
    }
  }

  // ───────────────────────── 카메라 ─────────────────────────

  private fly(immediate: boolean): void {
    const ctx = this.ctx;
    const m = this.model;
    if (!ctx || !m) return;
    const portrait = window.innerWidth < window.innerHeight;
    ctx.sceneMgr.flyTo(m.view(this.stage, portrait), immediate);
    this.viewKey = '';
  }

  /** 패널이 가리지 않는 영역 한가운데로 투영 중심을 옮긴다 */
  private updateFrame(): void {
    const ctx = this.ctx;
    if (!ctx || !this.wrap) return;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const portrait = W < H;
    let x0 = 0;
    let x1 = W;
    let y0 = 0;
    let y1 = H;
    if (W >= 1100) {
      x0 = this.guide.getBoundingClientRect().right;
      x1 = this.side.getBoundingClientRect().left;
      y0 = 60;
      y1 = this.ctrl.getBoundingClientRect().top;
    } else {
      y0 = 56;
      y1 = this.dock.getBoundingClientRect().top;
    }
    this.bounds = { x0, y0, x1, y1 };
    const cx = (x0 + x1) / 2;
    const cy = ((portrait && W < 1100 ? 132 : y0) + y1) / 2;
    const key = `${W}x${H}:${Math.round(cx)},${Math.round(cy)}`;
    if (key === this.viewKey && W === this.lastW && H === this.lastH) return;
    this.viewKey = key;
    this.lastW = W;
    this.lastH = H;
    ctx.sceneMgr.camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
  }

  // ───────────────────────── 3D 이름표 ─────────────────────────

  private setLabels(): void {
    const m = this.model;
    const labels = this.labels;
    if (!m || !labels) return;
    const specs: LabelSpec[] = m.tags().map((tag) => ({
      key: tag.key,
      text: tag.label,
      side: tag.side ?? 'above',
      priority: tag.priority ?? 1,
      at: (out) => {
        const focus = STAGES[this.kind][this.stage]?.focus;
        if (focus && this.handSel === 'all' && !focus.includes(tag.part)) return false;
        if (!m.partVisible(tag.part)) return false;
        if (tag.face !== 'both' && tag.face !== this.st?.side) return false;
        return tag.at(out);
      }
    }));
    labels.set(specs);
  }

  // ───────────────────────── 프레임 ─────────────────────────

  update(dt: number): void {
    const m = this.model;
    if (!m) return;
    m.update(dt, this.speed, this.playing);
    const s = m.state();
    this.st = s;
    this.refreshLive(s);

    this.frameT += dt;
    if (this.frameT > 0.2 || window.innerWidth !== this.lastW || window.innerHeight !== this.lastH) {
      this.frameT = 0;
      this.updateFrame();
    }
    this.labels?.update();
  }
}

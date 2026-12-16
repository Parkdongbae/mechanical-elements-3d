// 에어로켓 — DOM 패널(오른쪽 패널 / 좁은 화면 하단 시트). 탭 네 개: 만들기·설계·발사·기록. 계산·3D 는 모른다.
import { el } from '../../modes/dom';
import {
  FIN_COUNTS, FIN_MAT_NAME, FIN_SHAPE_NAME, FIT_NAME, FIT_TEST, NOSE_NAME, NOSE_RANGE, PRESETS, PRESSURE_NAME,
  SAFETY_NOTE, SIM_NOTE, STAGES, TASKS, VERDICT_TEXT, type Preset, type Task
} from './data';
import type { SweepGraph } from './graph';
import type { Design, FinMat, FinShape, Fit, FlightResult, Launch, NoseShape, Pressure, Statics } from './types';

export type TabKey = 'build' | 'design' | 'tunnel' | 'launch' | 'log';
const TABS: [TabKey, string][] = [['build', '만들기'], ['design', '설계'], ['tunnel', '바람 시험'], ['launch', '발사'], ['log', '기록']];
export type TunnelPreset = 'nofin' | 'fin3' | 'fin6' | 'front' | 'big';
export const TUNNEL_PRESETS: [TunnelPreset, string][] = [['nofin', '날개 없음'], ['fin3', '날개 3개'], ['fin6', '날개 6개'], ['front', '날개를 앞으로'], ['big', '큰 날개']];
export type WindLevel = 'low' | 'mid' | 'high';

/** 바람 시험 숫자·풀이 */
export interface TunnelView {
  cp: number;
  cg: number;
  d: number; // 몸통 지름
  share: { nose: number; body: number; fins: number }; // 0~1
  text: string;
  zero: boolean;
}

export interface PanelHandlers {
  tab(k: TabKey): void;
  stage(i: number): void;
  fitTest(f: Fit): void; // 뽁 시험: 조임 고르기(설계 값과 같은 값)
  stomp(): void; // 뽁 시험: 펌프 살짝 밟기
  preset(k: Preset['key']): void;
  design(p: Partial<Design>): void;
  whirl(): void;
  launch(p: Partial<Launch>): void;
  fire(): void;
  slow(on: boolean): void;
  sweep(): void;
  loadLog(i: number): void;
  clearLog(): void;
  tunnelWind(w: WindLevel): void;
  tunnelAlpha(deg: number): void;
  tunnelPreset(k: TunnelPreset): void;
  markSave(): void;
  markClear(): void;
  release(): void;
}

export interface LogRow {
  no: number;
  change: string;
  mass: number;
  margin: number;
  range: number | null; // null = 빠지지 않음
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const f1 = (x: number): string => x.toFixed(1);

interface Slider {
  input: HTMLInputElement;
  val: HTMLElement;
  wrap: HTMLElement;
  fmt: (v: number) => string;
}

export class RocketPanel {
  readonly wrap: HTMLElement;
  readonly dock: HTMLElement;
  readonly side: HTMLElement;
  private readonly h: PanelHandlers;
  private tabBtns: HTMLButtonElement[] = [];
  private stageBtns: HTMLButtonElement[] = [];
  private guide!: HTMLElement;
  private extra!: HTMLElement;
  private prevBtn!: HTMLButtonElement;
  private nextBtn!: HTMLButtonElement;
  private hudBand!: HTMLElement;
  private hudNums!: HTMLElement;
  private sliders = new Map<string, Slider>();
  private segs = new Map<string, HTMLButtonElement[]>();
  private nums = new Map<string, HTMLElement>();
  private whirlText!: HTMLElement;
  private whirlBtn!: HTMLButtonElement;
  private fireBtn!: HTMLButtonElement;
  private slowBtn!: HTMLButtonElement;
  private resBox!: HTMLElement;
  private resNums = new Map<string, HTMLElement>();
  private diagBox!: HTMLElement;
  private sweepBtn!: HTMLButtonElement;
  private logBody!: HTMLElement;
  private logEmpty!: HTMLElement;
  private taskList!: HTMLElement;
  private noteEl!: HTMLElement;
  private noteTimer = 0;
  private labelSlot!: HTMLElement;
  private fitOut: HTMLElement | null = null;
  private stage = 0;
  private finN = 3;
  private releaseBtn!: HTMLButtonElement;
  private tunnelHint!: HTMLElement;
  private tunnelText!: HTMLElement;
  private markText!: HTMLElement;
  private shareEls = new Map<string, { fill: HTMLElement; v: HTMLElement }>();

  constructor(h: PanelHandlers, graph: SweepGraph) {
    this.h = h;
    this.wrap = el('div', 'rk-wrap');
    this.dock = el('div', 'rk-dock');
    this.side = el('div', 'rk-side rk-panel');
    this.side.dataset.tab = 'design';
    this.noteEl = el('div', 'rk-note');
    this.noteEl.setAttribute('role', 'status');
    this.noteEl.setAttribute('aria-live', 'polite');

    // 머리글 + 판정 띠(늘 보인다)
    const head = el('div', 'rk-head');
    const titleRow = el('div', 'rk-title-row');
    titleRow.append(el('h2', 'rk-title', '에어로켓 설계·발사'));
    this.labelSlot = el('span', 'rk-slot');
    titleRow.append(this.labelSlot);
    this.hudBand = el('div', 'rk-band');
    this.hudBand.setAttribute('aria-live', 'polite');
    this.hudNums = el('div', 'rk-hudnums');
    head.append(titleRow, this.hudBand, this.hudNums);

    const tabs = el('div', 'rk-tabs');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', '실험 구역');
    for (const [k, label] of TABS) {
      const b = el('button', 'rk-tab', label);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.dataset.tab = k;
      b.addEventListener('click', () => this.h.tab(k));
      this.tabBtns.push(b);
      tabs.append(b);
    }
    const sticky = el('div', 'rk-sticky');
    sticky.append(head, tabs);

    this.side.append(sticky, this.buildBuild(), this.buildDesign(), this.buildTunnel(), this.buildLaunch(graph), this.buildLog());
    this.dock.append(this.side);
    this.wrap.append(this.noteEl, this.dock);
    this.setStage(0);
  }

  // ───────────── 구성 ─────────────

  private sec(tab: TabKey): HTMLElement {
    const s = el('section', 'rk-sec');
    s.dataset.tab = tab;
    return s;
  }

  private buildBuild(): HTMLElement {
    const s = this.sec('build');
    const steps = el('nav', 'rk-steps');
    steps.setAttribute('aria-label', '만들기 단계');
    STAGES.forEach((st, i) => {
      const b = el('button', 'rk-step', String(i + 1));
      b.type = 'button';
      b.title = st.title;
      b.setAttribute('aria-label', `${i + 1}단계 ${st.title}`);
      b.addEventListener('click', () => this.h.stage(i + 1));
      this.stageBtns.push(b);
      steps.append(b);
    });
    this.guide = el('div', 'rk-guide');
    this.guide.setAttribute('aria-live', 'polite');
    this.extra = el('div', 'rk-extra');
    const nav = el('div', 'rk-nav');
    this.prevBtn = el('button', 'rk-btn', '이전');
    this.prevBtn.type = 'button';
    this.prevBtn.addEventListener('click', () => this.h.stage(Math.max(1, this.stage - 1)));
    this.nextBtn = el('button', 'rk-btn is-primary', '다음');
    this.nextBtn.type = 'button';
    this.nextBtn.addEventListener('click', () => {
      if (this.stage >= STAGES.length) this.h.tab('design');
      else this.h.stage(this.stage + 1);
    });
    nav.append(this.prevBtn, this.nextBtn);
    s.append(steps, this.guide, this.extra, nav);
    return s;
  }

  private slider(key: string, label: string, min: number, max: number, step: number, fmt: (v: number) => string, on: (v: number) => void, scale?: [string, string]): HTMLElement {
    const wrap = el('label', 'rk-field');
    const top = el('span', 'rk-field-top');
    const val = el('span', 'rk-field-v');
    top.append(el('span', 'rk-field-l', label), val);
    const input = el('input', 'rk-range');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.setAttribute('aria-label', label);
    input.addEventListener('input', () => on(Number(input.value)));
    wrap.append(top, input);
    if (scale) {
      const sc = el('span', 'rk-scale');
      sc.append(el('span', 'is-l', scale[0]), el('span', 'is-r', scale[1]));
      wrap.append(sc);
    }
    this.sliders.set(key, { input, val, wrap, fmt });
    return wrap;
  }

  private seg<T extends string | number>(key: string, label: string, items: [T, string][], on: (v: T) => void): HTMLElement {
    const wrap = el('div', 'rk-field');
    wrap.append(el('span', 'rk-field-l', label));
    const g = el('div', 'rk-seg');
    g.setAttribute('role', 'radiogroup');
    g.setAttribute('aria-label', label);
    const btns: HTMLButtonElement[] = [];
    for (const [v, text] of items) {
      const b = el('button', 'rk-seg-b', text);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.dataset.v = String(v);
      b.addEventListener('click', () => on(v));
      btns.push(b);
      g.append(b);
    }
    wrap.append(g);
    this.segs.set(key, btns);
    return wrap;
  }

  private buildDesign(): HTMLElement {
    const s = this.sec('design');
    const pre = el('div', 'rk-presets');
    pre.setAttribute('aria-label', '미리 넣어 둔 예');
    for (const p of PRESETS) {
      const b = el('button', 'rk-btn rk-preset', p.name);
      b.type = 'button';
      b.dataset.preset = p.key;
      b.title = p.note;
      b.addEventListener('click', () => this.h.preset(p.key));
      pre.append(b);
    }

    const numsBox = el('dl', 'rk-nums');
    const rows: [string, string][] = [['mass', '전체 무게'], ['cg', '무게중심(머리 끝에서)'], ['cp', '공력중심(머리 끝에서)'], ['margin', '안정 여유'], ['cd', '항력계수']];
    for (const [k, label] of rows) {
      const r = el('div', 'rk-num');
      r.dataset.key = k;
      const v = el('dd', 'rk-num-v');
      r.append(el('dt', 'rk-num-l', label), v);
      this.nums.set(k, v);
      numsBox.append(r);
    }
    const legend = el('p', 'rk-legend');
    const k1 = el('span', 'rk-key');
    k1.append(el('span', 'rk-dot is-cg'), document.createTextNode('무게중심'));
    const k2 = el('span', 'rk-key');
    k2.append(el('span', 'rk-dot is-cp'), document.createTextNode('공력중심'));
    legend.append(k1, k2, el('span', 'rk-key-t', '무게중심이 공력중심보다 앞(머리 쪽)에 있어야 곧게 날아요.'));

    const whirlRow = el('div', 'rk-whirl');
    this.whirlBtn = el('button', 'rk-btn', '줄에 매달아 돌려 보기');
    this.whirlBtn.type = 'button';
    this.whirlBtn.addEventListener('click', () => this.h.whirl());
    this.whirlText = el('p', 'rk-small');
    this.whirlText.textContent = '무게중심에 줄을 매고 빙글 돌려 봐요. 수업에서 실제로 하는 확인 방법이에요.';
    whirlRow.append(this.whirlBtn, this.whirlText);

    const g1 = el('div', 'rk-group');
    g1.append(
      el('h3', 'rk-h3', '몸통'),
      this.slider('bodyLen', '몸통 길이', 15, 40, 1, (v) => `${v} cm`, (v) => this.h.design({ bodyLen: v })),
      this.seg<Fit>('fit', '몸통 조임', (['tight', 'good', 'loose'] as Fit[]).map((f) => [f, FIT_NAME[f]]), (v) => this.h.design({ fit: v }))
    );
    const g2 = el('div', 'rk-group');
    g2.append(
      el('h3', 'rk-h3', '머리(노즈콘)'),
      this.seg<NoseShape>('nose', '머리 모양', (['flat', 'hemi', 'cone', 'longcone', 'ogive'] as NoseShape[]).map((n) => [n, NOSE_NAME[n]]), (v) => this.h.design({ nose: v })),
      this.slider('noseLen', '머리 길이', 2, 12, 0.5, (v) => `${f1(v)} cm`, (v) => this.h.design({ noseLen: v })),
      this.slider('clay', '머리 추(클레이)', 0, 10, 0.5, (v) => `${f1(v)} g`, (v) => this.h.design({ clay: v }))
    );
    const g3 = el('div', 'rk-group');
    g3.append(
      el('h3', 'rk-h3', '날개'),
      this.seg<number>('finN', '날개 개수', FIN_COUNTS.map((n) => [n, `${n}개`]), (v) => this.h.design({ finN: v })),
      this.seg<FinShape>('finShape', '날개 모양', (['tri', 'trap', 'rect'] as FinShape[]).map((n) => [n, FIN_SHAPE_NAME[n]]), (v) => this.h.design({ finShape: v })),
      this.slider('finSpan', '날개 너비(몸통에서 바깥으로)', 1, 8, 0.5, (v) => `${f1(v)} cm`, (v) => this.h.design({ finSpan: v })),
      this.slider('finRoot', '날개 길이(몸통에 붙는 쪽)', 2, 12, 0.5, (v) => `${f1(v)} cm`, (v) => this.h.design({ finRoot: v })),
      this.slider('finPos', '날개 위치(몸통 끝에서 앞으로)', 0, 15, 0.5, (v) => `${f1(v)} cm`, (v) => this.h.design({ finPos: v })),
      this.seg<FinMat>('finMat', '날개 재료', (['ohp', 'paper', 'foam'] as FinMat[]).map((n) => [n, FIN_MAT_NAME[n]]), (v) => this.h.design({ finMat: v })),
      this.slider('finCant', '날개 비뚤어짐', 0, 10, 1, (v) => `${v}°`, (v) => this.h.design({ finCant: v }))
    );
    s.append(el('h3', 'rk-h3', '미리 넣어 둔 예'), pre, numsBox, legend, whirlRow, g1, g2, g3, el('p', 'rk-small rk-sim', SIM_NOTE));
    return s;
  }

  private buildTunnel(): HTMLElement {
    const s = this.sec('tunnel');
    s.append(el('p', 'rk-small', '바람이 오른쪽에서 불어와요. 로켓은 무게중심에 꽂힌 핀 위에 있어요. 화살표는 바람이 로켓 여러 곳을 미는 힘이고, 빨간 굵은 화살표가 그 힘을 하나로 모은 것 — 그 자리가 공력중심이에요.'));
    const ctl = el('div', 'rk-group');
    ctl.append(
      this.seg<WindLevel>('t-wind', '바람 세기', [['low', '약'], ['mid', '중'], ['high', '강']], (v) => this.h.tunnelWind(v)),
      el('p', 'rk-small', '바람이 세지면 화살표(힘)는 길어지지만 공력중심 자리는 그대로예요.'),
      this.slider('t-alpha', '기울기(받음각)', 0, 90, 1, (v) => `${v}°`, (v) => this.h.tunnelAlpha(v), ['0°', '90°'])
    );
    this.tunnelHint = el('p', 'rk-hint', '기울여야 힘이 생겨요. 옅은 빨간 점은 조금 기울였을 때의 공력중심 자리예요.');
    this.tunnelHint.hidden = true;
    ctl.append(this.tunnelHint);
    const pre = el('div', 'rk-presets is-5');
    for (const [k, name] of TUNNEL_PRESETS) {
      const b = el('button', 'rk-btn rk-preset', name);
      b.type = 'button';
      b.dataset.tpreset = k;
      b.addEventListener('click', () => this.h.tunnelPreset(k));
      pre.append(b);
    }
    const row = el('div', 'rk-trow');
    const save = el('button', 'rk-btn', '자리 남기기');
    save.type = 'button';
    save.dataset.act = 'mark';
    save.addEventListener('click', () => this.h.markSave());
    const clr = el('button', 'rk-btn', '지우기');
    clr.type = 'button';
    clr.dataset.act = 'mark-clear';
    clr.addEventListener('click', () => this.h.markClear());
    this.releaseBtn = el('button', 'rk-btn is-primary', '놓아 보기');
    this.releaseBtn.type = 'button';
    this.releaseBtn.dataset.act = 'release';
    this.releaseBtn.addEventListener('click', () => this.h.release());
    row.append(save, clr, this.releaseBtn);
    this.markText = el('p', 'rk-small', '「자리 남기기」로 지금 공력중심 자리를 자 위에 남기고, 모양을 바꿔 비교해 보세요(최대 5개).');

    const nums = el('dl', 'rk-nums');
    for (const [k, label] of [['t-cp', '공력중심(머리 끝에서)'], ['t-cg', '무게중심(머리 끝에서)'], ['t-gap', '둘 사이']] as const) {
      const r = el('div', 'rk-num');
      r.dataset.key = k === 't-cp' ? 'cp' : k === 't-cg' ? 'cg' : k;
      const v = el('dd', 'rk-num-v');
      r.append(el('dt', 'rk-num-l', label), v);
      this.nums.set(k, v);
      nums.append(r);
    }
    const bars = el('div', 'rk-bars');
    bars.setAttribute('aria-label', '부품별 힘 비율');
    for (const [k, label] of [['nose', '머리'], ['body', '몸통 옆면'], ['fins', '날개']] as const) {
      const r = el('div', `rk-bar-row is-${k}`);
      const track = el('span', 'rk-bar-track');
      const fill = el('span', 'rk-bar-fill');
      track.append(fill);
      const v = el('span', 'rk-bar-v', '0%');
      r.append(el('span', 'rk-bar-l', label), track, v);
      this.shareEls.set(k, { fill, v });
      bars.append(r);
    }
    this.tunnelText = el('div', 'rk-diag-main');
    this.tunnelText.setAttribute('aria-live', 'polite');

    const shape = el('div', 'rk-group');
    shape.append(
      el('h3', 'rk-h3', '모양 바꾸기(설계 탭과 같은 값)'),
      this.seg<NoseShape>('t-nose', '머리 모양', (['flat', 'hemi', 'cone', 'longcone', 'ogive'] as NoseShape[]).map((n) => [n, NOSE_NAME[n]]), (v) => this.h.design({ nose: v })),
      this.slider('t-noseLen', '머리 길이', 2, 12, 0.5, (v) => `${f1(v)} cm`, (v) => this.h.design({ noseLen: v })),
      this.seg<number>('t-finN', '날개 개수', FIN_COUNTS.map((n) => [n, `${n}개`]), (v) => this.h.design({ finN: v })),
      this.slider('t-finSpan', '날개 너비', 1, 8, 0.5, (v) => `${f1(v)} cm`, (v) => this.h.design({ finSpan: v })),
      this.slider('t-finRoot', '날개 길이', 2, 12, 0.5, (v) => `${f1(v)} cm`, (v) => this.h.design({ finRoot: v })),
      this.slider('t-finPos', '날개 위치(몸통 끝에서 앞으로)', 0, 15, 0.5, (v) => `${f1(v)} cm`, (v) => this.h.design({ finPos: v })),
      this.slider('t-bodyLen', '몸통 길이', 15, 40, 1, (v) => `${v} cm`, (v) => this.h.design({ bodyLen: v }))
    );
    s.append(ctl, el('h3', 'rk-h3', '예'), pre, row, this.markText, nums, bars, this.tunnelText, shape, el('p', 'rk-small rk-sim', SIM_NOTE));
    return s;
  }

  setTunnel(alpha: number, wind: WindLevel, released: boolean): void {
    const s = this.sliders.get('t-alpha')!;
    if (document.activeElement !== s.input) s.input.value = String(Math.round(alpha));
    s.val.textContent = s.fmt(Math.round(alpha));
    s.input.disabled = released;
    s.wrap.classList.toggle('is-off', released);
    this.setSeg('t-wind', wind);
    this.releaseBtn.textContent = released ? '다시 고정' : '놓아 보기';
    this.releaseBtn.setAttribute('aria-pressed', String(released));
  }

  setTunnelView(v: TunnelView): void {
    this.nums.get('t-cp')!.textContent = `${f1(v.cp)} cm`;
    this.nums.get('t-cg')!.textContent = `${f1(v.cg)} cm`;
    const gap = (v.cp - v.cg) / v.d;
    this.nums.get('t-gap')!.textContent = Math.abs(gap) < 0.05 ? '거의 같은 자리' : `공력중심이 ${f1(Math.abs(gap))} 배(지름) ${gap > 0 ? '뒤' : '앞'}`;
    for (const k of ['nose', 'body', 'fins'] as const) {
      const e = this.shareEls.get(k)!;
      const p = Math.round(v.share[k] * 100);
      e.fill.style.width = `${p}%`;
      e.v.textContent = `${p}%`;
    }
    this.tunnelHint.hidden = !v.zero;
    if (this.tunnelText.dataset.t !== v.text) {
      this.tunnelText.dataset.t = v.text;
      this.tunnelText.replaceChildren(el('strong', undefined, '풀이 한마디'), el('p', undefined, v.text));
      this.tunnelText.classList.toggle('is-bad', v.text.includes('넘어뜨려요'));
    }
  }

  setMarks(names: string[]): void {
    this.markText.textContent = names.length ? `남긴 자리: ${names.join(' · ')}` : '「자리 남기기」로 지금 공력중심 자리를 자 위에 남기고, 모양을 바꿔 비교해 보세요(최대 5개).';
  }

  private buildLaunch(graph: SweepGraph): HTMLElement {
    const s = this.sec('launch');
    const ctl = el('div', 'rk-group');
    ctl.append(
      this.slider('angle', '발사 각도', 10, 85, 1, (v) => `${v}°`, (v) => this.h.launch({ angle: v }), ['10°', '85°']),
      this.seg<Pressure>('pressure', '밟는 세기', (['low', 'mid', 'high'] as Pressure[]).map((p) => [p, PRESSURE_NAME[p]]), (v) => this.h.launch({ pressure: v })),
      el('p', 'rk-small', '발로 펌프를 밟는 세기예요. 반 전체가 같은 세기로 밟는다고 보고 로켓 설계만 바꿔 비교해요.'),
      this.slider('wind', '바람', -5, 5, 0.5, (v) => (v === 0 ? '없음' : v < 0 ? `맞바람 ${f1(-v)} m/s` : `뒷바람 ${f1(v)} m/s`), (v) => this.h.launch({ wind: v }), ['맞바람 5', '뒷바람 5'])
    );
    const row = el('div', 'rk-firerow');
    this.fireBtn = el('button', 'rk-btn is-primary rk-fire', '발사');
    this.fireBtn.type = 'button';
    this.fireBtn.addEventListener('click', () => this.h.fire());
    this.slowBtn = el('button', 'rk-chip', '천천히 보기');
    this.slowBtn.type = 'button';
    this.slowBtn.setAttribute('aria-pressed', 'false');
    this.slowBtn.addEventListener('click', () => this.h.slow(this.slowBtn.getAttribute('aria-pressed') !== 'true'));
    row.append(this.fireBtn, this.slowBtn);

    this.resBox = el('dl', 'rk-res');
    for (const [k, label] of [['range', '날아간 거리'], ['apex', '가장 높은 높이'], ['time', '날아간 시간'], ['v0', '출발 속도']] as const) {
      const c = el('div', 'rk-res-c');
      const v = el('dd', 'rk-res-v', '—');
      c.append(el('dt', 'rk-res-l', label), v);
      this.resNums.set(k, v);
      this.resBox.append(c);
    }
    this.diagBox = el('div', 'rk-diag');
    this.diagBox.setAttribute('aria-live', 'polite');
    this.diagBox.append(el('p', 'rk-small', '「발사」를 누르면 결과와 진단 한마디가 여기에 나와요.'));

    this.sweepBtn = el('button', 'rk-btn', '각도 한꺼번에 시험');
    this.sweepBtn.type = 'button';
    this.sweepBtn.addEventListener('click', () => this.h.sweep());
    s.append(ctl, row, this.resBox, this.diagBox, el('h3', 'rk-h3', '각도–거리'), el('p', 'rk-small', '지금 로켓으로 15~75° 를 5° 간격으로 계산해 비교해요.'), this.sweepBtn, graph.root, el('p', 'rk-small rk-sim', SIM_NOTE), el('p', 'rk-small rk-safe', SAFETY_NOTE));
    return s;
  }

  private buildLog(): HTMLElement {
    const s = this.sec('log');
    const table = el('table', 'rk-log');
    const thead = el('thead');
    const tr = el('tr');
    for (const t of ['번호', '바꾼 점', '무게', '여유', '거리']) tr.append(el('th', undefined, t));
    thead.append(tr);
    this.logBody = el('tbody');
    table.append(thead, this.logBody);
    this.logEmpty = el('p', 'rk-small', '아직 발사 기록이 없어요. 「발사」 탭에서 발사해 보세요.');
    const clear = el('button', 'rk-btn', '모두 지우기');
    clear.type = 'button';
    clear.addEventListener('click', () => this.h.clearLog());
    this.taskList = el('ol', 'rk-tasks');
    s.append(el('h3', 'rk-h3', '발사 기록'), el('p', 'rk-small', '줄을 누르면 그 설계를 다시 불러와요. 운동장에는 지난 길이 옅게 남아요.'), table, this.logEmpty, clear, el('h3', 'rk-h3', '도전 과제'), this.taskList);
    return s;
  }

  setLabelButton(btn: HTMLButtonElement): void {
    this.labelSlot.replaceChildren(btn);
  }

  // ───────────── 상태 반영 ─────────────

  setTab(k: TabKey): void {
    this.side.dataset.tab = k;
    this.wrap.dataset.tab = k;
    this.tabBtns.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === k)));
    this.side.scrollTop = 0;
  }

  setStage(i: number): void {
    this.stage = i;
    this.stageBtns.forEach((b, k) => {
      b.classList.toggle('is-on', k + 1 === i);
      b.classList.toggle('is-done', k + 1 < i);
      if (k + 1 === i) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
    this.guide.replaceChildren();
    this.extra.replaceChildren();
    this.fitOut = null;
    const st = i >= 1 ? STAGES[i - 1] : undefined;
    if (st) {
      this.guide.append(el('span', 'rk-eyebrow', `${i} / ${STAGES.length} 단계`), el('h3', 'rk-gtitle', st.title));
      for (const p of st.body) this.guide.append(el('p', 'rk-body', p));
      this.guide.append(el('p', 'rk-mistake', st.mistake));
      if (i === 5) this.buildFitTest();
      if (i === 6) this.extra.append(this.topView(this.finN));
    } else {
      this.guide.append(el('h3', 'rk-gtitle', '에어로켓 만들기'), el('p', 'rk-body', '「1단계 시작」을 누르면 만드는 순서를 한 단계씩 볼 수 있어요.'));
    }
    this.prevBtn.disabled = i <= 1;
    this.nextBtn.textContent = i === 0 ? '1단계 시작' : i >= STAGES.length ? '설계해 보기' : '다음';
  }

  private buildFitTest(): void {
    const box = el('div', 'rk-fit');
    box.append(el('span', 'rk-field-l', '몸통 조임(설계 탭과 같은 값)'));
    const row = el('div', 'rk-fit-row');
    const g = el('div', 'rk-seg');
    for (const f of ['tight', 'good', 'loose'] as Fit[]) {
      const b = el('button', 'rk-seg-b', FIT_NAME[f]);
      b.type = 'button';
      b.dataset.v = f;
      b.addEventListener('click', () => this.h.fitTest(f));
      g.append(b);
    }
    this.fitOut = el('p', 'rk-fit-out');
    this.fitOut.setAttribute('aria-live', 'polite');
    this.fitOut.textContent = '조임을 고르고 「살짝 밟기」를 눌러 보세요.';
    const st = el('button', 'rk-btn is-primary rk-stomp', '살짝 밟기');
    st.type = 'button';
    st.dataset.act = 'stomp';
    st.addEventListener('click', () => this.h.stomp());
    row.append(g, st);
    box.append(row, this.fitOut);
    this.extra.append(box);
  }

  /** 밟은 뒤 결과 글 */
  showFitTest(f: Fit): void {
    if (!this.fitOut) return;
    const t = FIT_TEST[f];
    this.fitOut.replaceChildren(el('strong', `rk-sound is-${f}`, t.sound), document.createTextNode(` ${t.text}`));
    this.markFit(f);
  }

  /** 고른 조임 표시(밟기 전 결과 글은 지운다) */
  markFit(f: Fit, clear = false): void {
    this.extra.querySelectorAll<HTMLButtonElement>('.rk-fit .rk-seg-b').forEach((b) => b.classList.toggle('is-on', b.dataset.v === f));
    if (clear && this.fitOut) this.fitOut.textContent = `「${FIT_NAME[f]}」 로 감았어요. 「살짝 밟기」를 눌러 보세요.`;
  }

  /** 위에서 본 날개 배치(N 개면 360/N 도 간격) */
  private topView(n: number): HTMLElement {
    const fig = el('figure', 'rk-top');
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '-60 -60 120 120');
    svg.setAttribute('class', 'rk-top-svg');
    svg.setAttribute('role', 'img');
    const N = Math.max(n, 3);
    svg.setAttribute('aria-label', `위에서 본 날개 ${N}개, ${Math.round(360 / N)}도 간격`);
    const c = document.createElementNS(SVG_NS, 'circle');
    c.setAttribute('r', '16');
    c.setAttribute('class', 'rk-top-body');
    svg.append(c);
    for (let i = 0; i < N; i++) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / N;
      const l = document.createElementNS(SVG_NS, 'line');
      l.setAttribute('x1', (Math.cos(a) * 16).toFixed(1));
      l.setAttribute('y1', (Math.sin(a) * 16).toFixed(1));
      l.setAttribute('x2', (Math.cos(a) * 52).toFixed(1));
      l.setAttribute('y2', (Math.sin(a) * 52).toFixed(1));
      l.setAttribute('class', 'rk-top-fin');
      svg.append(l);
    }
    const arc = document.createElementNS(SVG_NS, 'path');
    const a0 = -Math.PI / 2;
    const a1 = a0 + (2 * Math.PI) / N;
    arc.setAttribute('d', `M ${(Math.cos(a0) * 30).toFixed(1)} ${(Math.sin(a0) * 30).toFixed(1)} A 30 30 0 0 1 ${(Math.cos(a1) * 30).toFixed(1)} ${(Math.sin(a1) * 30).toFixed(1)}`);
    arc.setAttribute('class', 'rk-top-arc');
    svg.append(arc);
    const t = document.createElementNS(SVG_NS, 'text');
    const am = (a0 + a1) / 2;
    t.setAttribute('x', (Math.cos(am) * 40).toFixed(1));
    t.setAttribute('y', (Math.sin(am) * 40 + 4).toFixed(1));
    t.setAttribute('class', 'rk-top-t');
    t.setAttribute('text-anchor', 'middle');
    t.textContent = `${Math.round(360 / N)}°`;
    svg.append(t);
    fig.append(svg, el('figcaption', 'rk-small', `위에서 본 모습 — 날개 ${N}개는 ${Math.round(360 / N)}° 씩 같은 간격`));
    return fig;
  }

  setDesign(d: Design): void {
    this.finN = d.finN;
    const setS = (k: string, v: number): void => {
      const s = this.sliders.get(k);
      if (!s) return;
      if (document.activeElement !== s.input) s.input.value = String(v);
      s.val.textContent = s.fmt(v);
      s.input.setAttribute('aria-valuetext', s.fmt(v));
    };
    for (const pre of ['', 't-']) {
      setS(pre + 'bodyLen', d.bodyLen);
      setS(pre + 'clay', d.clay);
      setS(pre + 'finSpan', d.finSpan);
      setS(pre + 'finRoot', d.finRoot);
      setS(pre + 'finPos', d.finPos);
      setS(pre + 'finCant', d.finCant);
      const nl = this.sliders.get(pre + 'noseLen')!;
      const [n0, n1] = NOSE_RANGE[d.nose];
      nl.input.min = String(n0);
      nl.input.max = String(Math.max(n1, n0 + 0.5));
      nl.input.disabled = n0 === n1;
      nl.wrap.classList.toggle('is-off', n0 === n1);
      setS(pre + 'noseLen', d.noseLen);
      if (n0 === n1) nl.val.textContent = d.nose === 'flat' ? '없음' : `${f1(d.noseLen)} cm(반지름)`;
      const fins = d.finN > 0;
      for (const k of ['finSpan', 'finRoot', 'finPos', 'finCant']) {
        const s = this.sliders.get(pre + k);
        if (!s) continue;
        s.input.disabled = !fins;
        s.wrap.classList.toggle('is-off', !fins);
      }
      this.setSeg(pre + 'nose', d.nose);
      this.setSeg(pre + 'finN', d.finN);
    }
    this.setSeg('fit', d.fit);
    this.setSeg('finShape', d.finShape);
    this.setSeg('finMat', d.finMat);
    if (this.stage === 5) this.markFit(d.fit);
    if (this.stage === 6) {
      const old = this.extra.querySelector('.rk-top');
      if (old) old.replaceWith(this.topView(d.finN));
    }
  }

  setLaunch(l: Launch): void {
    for (const k of ['angle', 'wind'] as const) {
      const s = this.sliders.get(k)!;
      if (document.activeElement !== s.input) s.input.value = String(l[k]);
      s.val.textContent = s.fmt(l[k]);
      s.input.setAttribute('aria-valuetext', s.fmt(l[k]));
    }
    this.setSeg('pressure', l.pressure);
  }

  private setSeg(key: string, v: string | number): void {
    for (const b of this.segs.get(key) ?? []) {
      const on = b.dataset.v === String(v);
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', String(on));
    }
  }

  setStatics(s: Statics, label?: string): void {
    this.hudBand.className = `rk-band is-${s.verdict}`;
    this.hudBand.textContent = `판정: ${label ?? VERDICT_TEXT[s.verdict]}`;
    this.hudNums.textContent = `무게 ${f1(s.mass)} g · 안정 여유 ${f1(s.margin)} 배`;
    this.nums.get('mass')!.textContent = `${f1(s.mass)} g`;
    this.nums.get('cg')!.textContent = `${f1(s.cg)} cm`;
    this.nums.get('cp')!.textContent = s.cnNose + s.cnFin > 0 ? `${f1(s.cp)} cm` : '머리 끝';
    this.nums.get('margin')!.textContent = `몸통 지름의 ${f1(s.margin)} 배`;
    this.nums.get('cd')!.textContent = s.cd0.toFixed(2);
  }

  setWhirl(running: boolean, text?: string): void {
    this.whirlBtn.textContent = running ? '멈추기' : '줄에 매달아 돌려 보기';
    this.whirlBtn.setAttribute('aria-pressed', String(running));
    if (text) this.whirlText.textContent = text;
  }

  setSlow(on: boolean): void {
    this.slowBtn.setAttribute('aria-pressed', String(on));
  }

  setFlying(on: boolean): void {
    this.fireBtn.textContent = on ? '날아가는 중…' : '발사';
    this.fireBtn.disabled = on;
    this.sweepBtn.disabled = on;
  }

  clearResult(): void {
    for (const v of this.resNums.values()) v.textContent = '—';
  }

  setResult(r: FlightResult | null, diags: string[]): void {
    if (!r) {
      this.clearResult();
      return;
    }
    const stuck = r.fail === 'stuck';
    this.resNums.get('range')!.textContent = stuck ? '빠지지 않음' : `${f1(r.range)} m`;
    this.resNums.get('apex')!.textContent = stuck ? '—' : `${f1(r.apex)} m`;
    this.resNums.get('time')!.textContent = stuck ? '—' : `${r.time.toFixed(2)} 초`;
    this.resNums.get('v0')!.textContent = stuck ? '0 m/s' : `${f1(r.v0)} m/s`;
    this.diagBox.replaceChildren();
    const box = el('div', `rk-diag-main${stuck || r.tumbled ? ' is-bad' : ''}`);
    box.append(el('strong', undefined, '진단 한마디'), el('p', undefined, diags[0] ?? ''));
    this.diagBox.append(box);
    for (const t of diags.slice(1, 3)) this.diagBox.append(el('p', 'rk-diag-more', t));
    if (!stuck && Math.abs(r.side) >= 0.5) this.diagBox.append(el('p', 'rk-diag-more', `옆으로 ${f1(Math.abs(r.side))} m 휨`));
  }

  /** 결과 칸이 보이게 패널을 굴린다(좁은 화면) */
  showResult(): void {
    if (this.side.dataset.tab === 'launch') this.resBox.scrollIntoView({ block: 'nearest' });
  }

  renderLog(rows: LogRow[], best: number, current: number): void {
    this.logBody.replaceChildren();
    this.logEmpty.hidden = rows.length > 0;
    rows.forEach((r, i) => {
      const tr = el('tr');
      tr.tabIndex = 0;
      tr.setAttribute('role', 'button');
      tr.setAttribute('aria-label', `${r.no}번 설계 다시 불러오기`);
      if (i === best) tr.classList.add('is-best');
      if (i === current) tr.classList.add('is-cur');
      const td = (t: string, cls?: string): HTMLElement => el('td', cls, t);
      tr.append(
        td(i === best ? `${r.no} ★` : String(r.no)),
        td(r.change, 'rk-log-ch'),
        td(`${f1(r.mass)} g`),
        td(`${f1(r.margin)}`),
        td(r.range === null ? '안 빠짐' : `${f1(r.range)} m`)
      );
      const go = (): void => this.h.loadLog(i);
      tr.addEventListener('click', go);
      tr.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          go();
        }
      });
      this.logBody.append(tr);
    });
  }

  renderTasks(done: Set<string>): void {
    this.taskList.replaceChildren();
    TASKS.forEach((t: Task) => {
      const li = el('li', `rk-task${done.has(t.id) ? ' is-done' : ''}`);
      li.append(el('strong', undefined, `${done.has(t.id) ? '통과 · ' : ''}${t.title}`), el('span', 'rk-small', t.hint));
      this.taskList.append(li);
    });
  }

  note(text: string, ms = 2600): void {
    this.noteEl.textContent = text;
    this.noteEl.classList.add('is-on');
    window.clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => this.noteEl.classList.remove('is-on'), ms);
  }

  dispose(): void {
    window.clearTimeout(this.noteTimer);
    this.wrap.remove();
    this.sliders.clear();
    this.segs.clear();
    this.nums.clear();
    this.resNums.clear();
    this.tabBtns = [];
    this.stageBtns = [];
  }
}

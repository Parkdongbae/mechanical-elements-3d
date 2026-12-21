// life-bio-flow 체험: ① 「옮겨 담기」(작은 병 → 작은 통 → 중간 통 → 큰 통) → ② 배양 조건 맞추기(온도·산소·양분 슬라이더를
// 알맞은 띠 안으로, 「배양 시작」, 세포 수 막대가 차면 성공 / 띠 밖이면 세포가 줄고 까닭을 보임 / 너무 줄면 실패)
// → ③ 세포 걸러 내기 · 정제 1~5 를 차례로(순서를 틀리면 까닭) → ④ 완성(병에 담기).
// 쉬움: 계기판에 알맞은 띠·낱말을 보이고, 다음에 누를 단추가 빛난다. 보통: 띠를 숨기고 단추도 빛나지 않는다.
// 「시범 보기」는 한 번 일부러 온도를 너무 높여 까닭을 보인 뒤 바로잡고 끝까지 해 본다. 눈금은 모두 「모형 값」.

import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import type { Ctx } from '../common';
import { BIO } from '../data';
import type { FlowSim, VarKey } from './flow';
import { BANDS } from './flow';
import { Demo, Say, focusFit, head } from './util';

const T = BIO.flow;
const U = BIO.flowUi;

type Slider = { el: HTMLElement; input: HTMLInputElement; set(v: number): void };

export class FlowExp implements Experience {
  private level = 0;
  private demo = new Demo();
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private say: Say | null = null;
  private result: HTMLElement | null = null;
  private meter: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private sl: Partial<Record<VarKey, Slider>> = {};
  private stepBtns: HTMLButtonElement[] = [];
  private btnMove: HTMLButtonElement | null = null;
  private btnGrow: HTMLButtonElement | null = null;
  private btnDemo: HTMLButtonElement | null = null;
  private btnReset: HTMLButtonElement | null = null;
  private lastKey = '';
  private lastOff = '';
  private moving = 0;
  private x: ExperienceCtx | null = null;
  private viewIdx = -1;
  done = false;
  active = false;

  constructor(
    _c: Ctx,
    private sim: FlowSim,
    private pos: [number, number]
  ) {}

  /** 지금 단계(0 옮기기 · 1 배양 · 2 걸러 내기·정제 · 3 완성 누르기 · 4 끝) */
  get step(): number {
    const s = this.sim.s;
    if (this.done) return 4;
    if (s.culture === 0) return 0;
    if (s.culture === 1) return 1;
    if (s.down < 6) return 2;
    return 3;
  }

  private refresh(force = false): void {
    if (!this.card) return;
    const s = this.sim.s;
    const st = this.step;
    const key = `${st}|${this.level}|${s.failed}|${s.down}`;
    if (!force && key === this.lastKey) return;
    this.lastKey = key;
    if (s.failed) {
      this.card.set('✕', U.failTitle, U.failNote);
    } else if (st === 4) {
      this.card.set(U.okBig, U.okTitle, BIO.wall.line);
      if (this.result) this.result.style.display = '';
    } else {
      this.card.set(`${Math.min(4, st + 1)} / 4`, U.stepTitles[Math.min(3, st)]!, this.level === 0 ? U.hints[Math.min(3, st)]! : st === 1 ? U.normalCue : U.hints[Math.min(3, st)]!);
    }
    // 다음 단추 빛내기(쉬움만)
    this.stepBtns.forEach((b, i) => b.classList.toggle('mk-btn-primary', this.level === 0 && st >= 2 && i === s.down && !s.failed));
    if (this.btnMove) this.btnMove.classList.toggle('mk-btn-primary', st === 0);
    if (this.btnGrow) {
      this.btnGrow.textContent = s.growing ? U.pause : U.start;
      this.btnGrow.classList.toggle('mk-btn-primary', st === 1 && !s.failed);
    }
    // 실패하면 다시 할 길(「처음으로」)을 빛낸다
    this.btnReset?.classList.toggle('mk-btn-primary', s.failed);
  }

  // ───── 동작(단추·시범이 함께 쓴다) ─────
  private setLevel(i: number): void {
    this.level = i;
    this.sim.s.easy = i === 0;
    // 슬라이더 옆 낱말: 쉬움만
    for (const k of ['temp', 'oxy', 'feed'] as VarKey[]) this.sl[k]?.set(this.sim.s[k]);
    this.refresh(true);
  }
  private move(): void {
    const s = this.sim.s;
    if (s.culture !== 0 || this.moving > 0) return;
    s.stop = 3;
    this.moving = 1;
    this.say?.set('info', U.moving);
  }
  private setVar(k: VarKey, v: number): void {
    this.sim.s[k] = v;
    this.sl[k]?.set(v);
  }
  private toggleGrow(): void {
    const s = this.sim.s;
    if (s.failed) return;
    if (s.culture === 0) {
      this.say?.set('bad', U.needMove);
      return;
    }
    if (s.culture === 2) return;
    s.growing = !s.growing;
    this.say?.set('info', s.growing ? U.growing : U.paused);
    this.lastOff = '';
    this.refresh(true);
  }
  private press(i: number): void {
    const s = this.sim.s;
    if (s.failed) return;
    if (s.culture !== 2) {
      this.say?.set('bad', s.culture === 0 ? U.needMove : U.needGrow);
      return;
    }
    if (i < s.down) return; // 이미 지난 단계
    if (i > s.down) {
      this.say?.set('bad', U.order);
      return;
    }
    s.down = i + 1;
    s.stop = 4 + i;
    if (i === 0) this.say?.set('ok', U.harvestSay);
    else if (i <= 5) this.say?.set('ok', T.purifySteps[i - 1]!);
    if (i === 6) {
      this.done = true;
      this.say?.set('ok', BIO.wall.line);
      sfx('ok');
    }
    this.refresh(true);
  }
  private resetAll(): void {
    this.stopDemo();
    this.sim.resetAll();
    this.done = false;
    this.moving = 0;
    this.lastOff = '';
    for (const k of ['temp', 'oxy', 'feed'] as VarKey[]) this.sl[k]?.set(this.sim.s[k]);
    if (this.result) this.result.style.display = 'none';
    this.say?.set('info', '');
    this.refresh(true);
  }

  // ───── 시범 보기 ─────
  private startDemo(): void {
    this.resetAll();
    if (this.btnDemo) this.btnDemo.textContent = U.demoStop;
    const mid = (k: VarKey): number => Math.round((BANDS[k][0] + BANDS[k][1]) / 2);
    const steps: [number, () => void][] = [
      [0.4, () => this.move()],
      [4.6, () => { this.setVar('oxy', mid('oxy')); this.setVar('feed', mid('feed')); this.setVar('temp', 88); }],
      [5.4, () => this.toggleGrow()],
      [7.6, () => this.setVar('temp', mid('temp'))],
      [8.4, () => this.say?.set('info', U.growing)],
      [19.5, () => { const s = this.sim.s; if (s.culture === 1) { s.cells = 1; } }],
      [20.4, () => this.press(0)]
    ];
    for (let i = 1; i <= 6; i++) steps.push([20.4 + i * 2.6, () => this.press(i)]);
    steps.push([20.4 + 7 * 2.6 + 1.2, () => { this.say?.set('info', U.demoEnd); if (this.btnDemo) this.btnDemo.textContent = BIO.common.demo; }]);
    this.demo.start(steps);
  }
  private stopDemo(): void {
    if (!this.demo.running) return;
    this.demo.stop();
    if (this.btnDemo) this.btnDemo.textContent = BIO.common.demo;
  }

  // ───── 체험 열기·닫기 ─────
  enter(x: ExperienceCtx): void {
    this.active = true;
    this.sim.autoOff();
    this.sim.resetAll();
    this.level = 0;
    this.sim.s.easy = true;
    this.done = false;
    this.moving = 0;
    this.lastKey = '';
    this.lastOff = '';
    this.sim.popEvents();
    head(x, T);
    x.panel.text([U.levelTitle], 'mk-exp-note');
    x.panel.choices(U.levels, (i) => { this.stopDemo(); this.setLevel(i); }, 0);
    // ① 옮겨 담기
    this.btnMove = x.panel.button(U.move, () => { this.stopDemo(); this.move(); }, true);
    // ② 배양 조건
    const word = (k: VarKey, v: number): string => {
      if (this.level !== 0) return '';
      const [lo, hi] = BANDS[k];
      return v < lo ? U.words.low : v > hi ? U.words.high : U.words.ok;
    };
    for (const [k, label] of [['temp', U.sliders.temp], ['oxy', U.sliders.oxy], ['feed', U.sliders.feed]] as [VarKey, string][]) {
      this.sl[k] = x.panel.slider({ label, min: 0, max: 100, step: 1, value: this.sim.s[k], ends: U.ends, format: (v) => word(k, v), onInput: (v) => { this.stopDemo(); this.sim.s[k] = v; } });
    }
    this.btnGrow = x.panel.button(U.start, () => { this.stopDemo(); this.toggleGrow(); });
    this.meter = x.panel.meter(U.gauge.cells);
    // 단계 카드와 안내 말은 조작 한가운데(슬라이더와 흐름 단추 사이)에 — 어느 단계에서도 눈에 띄게
    this.card = x.panel.card();
    this.say = new Say(x.panel.text([''], 'mk-exp-note'));
    // ③④ 걸러 내기·정제·완성
    const row = document.createElement('div');
    row.className = 'mk-exp-row';
    row.style.flexWrap = 'wrap';
    x.panel.body.appendChild(row);
    this.stepBtns = U.stepBtns.map((label, i) => {
      const b = x.panel.button(label, () => { this.stopDemo(); this.press(i); });
      row.appendChild(b);
      return b;
    });
    this.btnDemo = x.panel.button(BIO.common.demo, () => (this.demo.running ? (this.stopDemo(), this.say?.set('info', '')) : this.startDemo()));
    this.btnReset = x.panel.button(BIO.common.reset, () => this.resetAll());
    this.result = x.panel.text([U.okTitle, BIO.wall.line], '');
    this.result.style.display = 'none';
    x.panel.text([T.desc[1]!]);
    x.panel.text([T.desc[2]!], 'mk-exp-note');
    x.panel.text([BIO.notes.dots, U.gauge.model], 'mk-exp-note');
    this.refresh(true);
    this.x = x;
    this.viewIdx = -1;
    this.aim();
    x.setOrbitLimits(3, 16);
  }

  /** 단계에 맞는 카메라: 0·1 단계는 작은 통·계기판·큰 통, 2 단계는 걸러 내기·정제 줄, 3 단계부터는 병에 담는 줄(천장 구역 표지 아래로 낮게) */
  private aim(): void {
    if (!this.x) return;
    const want = this.step >= 3 ? 2 : this.step >= 2 ? 1 : 0;
    if (want === this.viewIdx) return;
    this.viewIdx = want;
    const [px, pz] = this.pos;
    // 폰 세로 화면은 카메라가 멀리 물러나 가운데 조형(약 성분 모형, [10.4, −3.4])이 작은 병·계기판을 가리므로 조금 동쪽·위에서 본다
    const narrow = window.innerWidth / Math.max(1, window.innerHeight) < 0.7;
    if (want === 0) focusFit(this.x, { pos: [px - (narrow ? 1.9 : 2.9), narrow ? 3.1 : 2.9, pz + 2.6], target: [px - 3.3, 2.1, pz - 4.2] });
    else if (want === 1) focusFit(this.x, { pos: [px - 2.4, 3.4, pz + 5.0], target: [px + 4.2, 1.2, pz - 1.6] });
    else focusFit(this.x, { pos: [px + 3.0, 2.8, pz + 7.8], target: [px + 3.6, 1.3, pz + 4.3] });
  }

  /** 모형이 갱신될 때마다(전시장 갱신 고리) */
  tick(dt: number): void {
    this.demo.update(dt);
    if (!this.active) return;
    const s = this.sim.s;
    if (this.moving > 0 && this.sim.at >= 2.995) {
      this.moving = 0;
      s.culture = 1;
      this.say?.set('ok', U.moved);
    }
    const ev = this.sim.popEvents();
    if (ev.grown) this.say?.set('ok', U.grown);
    if (ev.fail) {
      sfx('wrong');
      this.refresh(true);
    }
    // 띠 밖이면 까닭(바뀔 때만) — 띠 밖인 조건을 모두 말한다
    if (s.culture === 1 && s.growing) {
      const W = U.wrong;
      const msgs: string[] = [];
      let key = '';
      for (const k of ['temp', 'oxy', 'feed'] as VarKey[]) {
        const b = this.sim.inBand(k);
        if (b === 0) continue;
        key += `${k}${b > 0 ? 'H' : 'L'}`;
        msgs.push(k === 'temp' ? (b > 0 ? W.tempHigh : W.tempLow) : k === 'oxy' ? (b > 0 ? W.oxyHigh : W.oxyLow) : b > 0 ? W.feedHigh : W.feedLow);
      }
      if (key !== this.lastOff) {
        this.lastOff = key;
        if (msgs.length) this.say?.set('bad', msgs.join(' '));
        else this.say?.set('info', U.growing);
      }
    }
    this.meter?.set(s.culture === 0 ? 0 : s.cells, '');
    this.refresh();
    this.aim();
  }

  update(): void {}

  exit(): void {
    this.active = false;
    this.x = null;
    this.demo.stop();
    this.sim.resetAll();
    this.sim.autoOn();
    this.done = false;
    this.card = this.meter = null;
    this.say = null;
    this.result = null;
    this.sl = {};
    this.stepBtns = [];
    this.btnMove = this.btnGrow = this.btnDemo = this.btnReset = null;
  }

  dispose(): void {
    this.exit();
  }

  /** 검증 훅이 읽는 상태 */
  state(): Record<string, unknown> {
    const s = this.sim.s;
    return { step: this.step, done: this.done, failed: s.failed, culture: s.culture, cells: +s.cells.toFixed(2), down: s.down, at: +this.sim.at.toFixed(2), temp: s.temp, oxy: s.oxy, feed: s.feed, growing: s.growing, level: this.level };
  }
}

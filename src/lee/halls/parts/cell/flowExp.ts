// parts-battery-flow ★ 체험: ① 이온·전자의 길 이름표 → ② 충전기를 이어 충전 → ③ 전구를 이어 방전해서 켜기 → ④ 바깥 회로 열기·분리막 빼기(선택).
// 쉬움: 다음에 할 일을 알려 주고 충전기·전구를 알아서 이어 준다. 보통: 알려 주는 말 없이 기기를 직접 이어야 한다.
// 틀렸을 때 까닭은 글대로(CELL.batteryFlow.wrong) + 점들이 막히는 모습을 그대로 보여 준다. 「시범 보기」는 차례를 혼자 해 본다.

import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import type { Ctx } from '../common';
import { CELL } from '../data';
import type { FlowSim } from './flow';
import { Demo, focusFit, head } from './util';

const T = CELL.batteryFlow;
const U = CELL.flowUi;

type Choice = { el: HTMLElement; set(i: number): void };

export class FlowExp implements Experience {
  private level = 0;
  /** 0 = 전해질로, 1 = 바깥 회로로, -1 = 아직 안 골랐어요 */
  private ionRoute = -1;
  private eRoute = -1;
  labelOk = false;
  done = false;
  private demo = new Demo();
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private msg: HTMLElement | null = null;
  private result: HTMLElement | null = null;
  private meter: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private ionPick: Choice | null = null;
  private ePick: Choice | null = null;
  private devPick: Choice | null = null;
  private btnOpen: HTMLButtonElement | null = null;
  private btnSep: HTMLButtonElement | null = null;
  private btnDemo: HTMLButtonElement | null = null;
  private lastStatus = '';
  active = false;

  constructor(
    _c: Ctx,
    private sim: FlowSim,
    private pos: [number, number]
  ) {}

  // ───── 단계 ─────
  get step(): number {
    if (!this.labelOk) return 0;
    if (!this.sim.reachedFull) return 1;
    if (this.sim.litTime < 2) return 2;
    return 3;
  }

  private say(kind: 'ok' | 'bad' | 'info', text: string): void {
    if (!this.msg) return;
    const p = this.msg.querySelector('p');
    if (p) p.textContent = text;
    this.msg.style.borderLeft = `4px solid ${kind === 'bad' ? '#ff5a4d' : kind === 'ok' ? '#35d07f' : '#8fb0d0'}`;
    this.msg.style.paddingLeft = '10px';
    this.msg.style.display = text ? '' : 'none';
    if (kind === 'bad') sfx('wrong');
    else if (kind === 'ok') sfx('ok');
  }

  private refreshCard(force = false): void {
    if (!this.card) return;
    const st = this.step;
    const key = `${st}|${this.level}`;
    if (!force && key === this.lastStatus) return;
    this.lastStatus = key;
    if (st === 3) {
      if (!this.done) {
        this.done = true;
        this.say('ok', '');
        sfx('ok');
      }
      this.card.set(U.okBig, U.okTitle, U.okNote);
      if (this.result) this.result.style.display = '';
      return;
    }
    const hint = this.level === 0 ? U.hints[st]! : U.normalCue;
    this.card.set(`${st + 1} / 3`, U.stepTitles[st]!, hint);
  }

  // ───── 동작(단추·시범이 함께 쓴다) ─────
  private setLevel(i: number): void {
    this.level = i;
    this.refreshCard(true);
  }
  private connect(dev: 'charger' | 'bulb', fromUi: boolean): void {
    this.sim.s.dev = dev;
    this.devPick?.set(dev === 'charger' ? 0 : 1);
    if (fromUi) this.sim.stop();
  }
  private checkLabels(): void {
    this.stopDemo();
    if (this.ionRoute < 0 || this.eRoute < 0) {
      this.say('info', U.pickBoth);
      return;
    }
    if (this.eRoute === 0) {
      this.sim.startTrial('electron-electrolyte');
      this.say('bad', T.wrong[0]!);
      return;
    }
    if (this.ionRoute === 1) {
      this.sim.startTrial('ion-wire');
      this.say('bad', U.wrongIon);
      return;
    }
    this.labelOk = true;
    this.sim.s.trial = null;
    this.say('ok', U.labelOk);
    this.refreshCard(true);
  }
  private press(mode: 'charge' | 'discharge'): void {
    this.stopDemo();
    const s = this.sim.s;
    s.trial = null;
    if (this.level === 0) this.connect(mode === 'charge' ? 'charger' : 'bulb', false);
    else if ((mode === 'charge' && s.dev !== 'charger') || (mode === 'discharge' && s.dev !== 'bulb')) {
      this.sim.start('idle');
      this.say('bad', mode === 'charge' ? U.needCharger : U.needBulb);
      return;
    }
    if (mode === 'charge' && s.q >= 1) {
      this.say('info', U.alreadyFull);
      return;
    }
    if (mode === 'discharge' && s.q <= 0.001) {
      this.say('bad', U.emptyDischarge);
      return;
    }
    if (s.open) {
      this.sim.start(mode);
      this.say('bad', T.wrong[1]!);
      return;
    }
    if (s.noSep) {
      this.sim.start(mode);
      this.say('bad', T.wrong[2]!);
      return;
    }
    this.sim.start(mode);
    this.say('info', mode === 'charge' ? U.charging : U.discharging);
  }
  private setOpen(on: boolean): void {
    this.sim.s.open = on;
    if (this.btnOpen) this.btnOpen.textContent = on ? U.closeCircuit : U.openCircuit;
  }
  private setSep(noSep: boolean): void {
    this.sim.s.noSep = noSep;
    if (this.btnSep) this.btnSep.textContent = noSep ? U.putSep : U.removeSep;
  }
  private toggleOpen(): void {
    this.stopDemo();
    const on = !this.sim.s.open;
    this.setOpen(on);
    if (on) {
      if (this.sim.s.mode === 'idle') this.sim.start(this.sim.s.dev === 'bulb' ? 'discharge' : 'charge');
      this.say('bad', T.wrong[1]!);
    } else this.say('info', U.closed);
  }
  private toggleSep(): void {
    this.stopDemo();
    const on = !this.sim.s.noSep;
    this.setSep(on);
    if (on) {
      if (this.sim.s.mode === 'idle') this.sim.start(this.sim.s.dev === 'bulb' ? 'discharge' : 'charge');
      this.say('bad', T.wrong[2]!);
    } else this.say('info', U.sepBack);
  }
  private resetAll(): void {
    this.stopDemo();
    this.sim.resetAll();
    this.ionRoute = -1;
    this.eRoute = -1;
    this.labelOk = false;
    this.done = false;
    this.ionPick?.set(-1);
    this.ePick?.set(-1);
    this.devPick?.set(0);
    this.setOpen(false);
    this.setSep(false);
    if (this.result) this.result.style.display = 'none';
    this.say('info', '');
    this.refreshCard(true);
  }

  // ───── 시범 보기 ─────
  private startDemo(): void {
    this.resetAll();
    if (this.btnDemo) this.btnDemo.textContent = U.demoStop;
    this.demo.start([
      [0.3, () => { this.ionRoute = 0; this.eRoute = 1; this.ionPick?.set(0); this.ePick?.set(1); this.say('info', U.demoLabel); }],
      [1.8, () => this.checkLabelsQuiet()],
      [3.2, () => { this.connect('charger', false); this.sim.start('charge'); this.say('info', U.demoCharge); }],
      [9.0, () => { this.connect('bulb', false); this.sim.start('discharge'); this.say('info', U.demoDischarge); }],
      [12.8, () => { this.setOpen(true); this.say('bad', T.wrong[1]!); }],
      [15.6, () => { this.setOpen(false); this.say('info', U.closed); }],
      [16.4, () => { this.setSep(true); this.say('bad', T.wrong[2]!); }],
      [19.4, () => { this.setSep(false); this.sim.stop(); this.say('info', U.demoEnd); }]
    ]);
  }
  private checkLabelsQuiet(): void {
    this.labelOk = true;
    this.say('ok', U.labelOk);
    this.refreshCard(true);
  }
  private stopDemo(): void {
    if (!this.demo.running) return;
    this.demo.stop();
    if (this.btnDemo) this.btnDemo.textContent = CELL.common.demo;
    this.setOpen(false);
    this.setSep(false);
    this.sim.stop();
  }

  // ───── 체험 열기·닫기 ─────
  enter(x: ExperienceCtx): void {
    this.active = true;
    this.sim.autoOff();
    this.sim.resetAll();
    this.level = 0;
    this.ionRoute = -1;
    this.eRoute = -1;
    this.labelOk = false;
    this.done = false;
    this.lastStatus = '';
    this.sim.popEvents();
    head(x, T, 1);
    x.panel.text([U.levelTitle], 'mk-exp-note');
    x.panel.choices(U.levels as unknown as string[], (i) => this.setLevel(i), 0);
    this.card = x.panel.card();
    // ① 이름표
    x.panel.text([U.ion], 'mk-exp-note');
    this.ionPick = x.panel.choices(U.routes as unknown as string[], (i) => { this.ionRoute = i; this.stopDemo(); }, -1);
    x.panel.text([U.electron], 'mk-exp-note');
    this.ePick = x.panel.choices(U.routes as unknown as string[], (i) => { this.eRoute = i; this.stopDemo(); }, -1);
    x.panel.button(U.labelCheck, () => this.checkLabels(), true);
    // ②③ 기기와 충전·방전
    x.panel.text([U.device], 'mk-exp-note');
    this.devPick = x.panel.choices(U.devices as unknown as string[], (i) => this.connect(i === 0 ? 'charger' : 'bulb', true), 0);
    const row = document.createElement('div');
    row.className = 'mk-exp-row';
    x.panel.body.appendChild(row);
    const mk = (label: string, fn: () => void, primary = false): HTMLButtonElement => {
      const b = x.panel.button(label, fn, primary);
      row.appendChild(b);
      return b;
    };
    mk(U.charge, () => this.press('charge'), true);
    mk(U.discharge, () => this.press('discharge'), true);
    mk(U.stop, () => { this.stopDemo(); this.sim.stop(); this.say('info', ''); });
    this.meter = x.panel.meter(U.meter);
    this.msg = x.panel.text([''], 'mk-exp-note');
    this.msg.style.display = 'none';
    // ④ 해 보기
    x.panel.text([U.tryTitle], 'mk-exp-note');
    this.btnOpen = x.panel.button(U.openCircuit, () => this.toggleOpen());
    this.btnSep = x.panel.button(U.removeSep, () => this.toggleSep());
    this.btnDemo = x.panel.button(CELL.common.demo, () => (this.demo.running ? (this.stopDemo(), this.say('info', '')) : this.startDemo()));
    x.panel.button(CELL.common.reset, () => this.resetAll());
    this.result = x.panel.text([T.result], '');
    this.result.style.display = 'none';
    x.panel.text([T.desc[1]!]);
    x.panel.text([T.desc[2]!], 'mk-exp-note');
    x.panel.text([T.scaleNote], 'mk-exp-note');
    this.refreshCard(true);
    const [px, pz] = this.pos;
    focusFit(x, { pos: [px + 0.9, 2.5, pz + 7.6], target: [px + 1.1, 1.9, pz] });
    x.setOrbitLimits(3.2, 12);
  }

  /** 모형이 갱신될 때마다(전시장 갱신 고리) */
  tick(dt: number): void {
    this.demo.update(dt);
    if (!this.active) return;
    const s = this.sim.s;
    if (s.trial && this.sim.trialTime > 3.8) s.trial = null;
    const ev = this.sim.popEvents();
    if (ev.full) this.say('ok', U.full);
    if (ev.empty) this.say('info', U.empty);
    this.meter?.set(s.q, s.flowing ? (s.cur > 0 ? U.charging : U.discharging) : s.mode === 'idle' ? U.idle : U.stuck);
    this.refreshCard();
  }

  update(): void {}

  exit(): void {
    this.active = false;
    this.demo.stop();
    this.sim.resetAll();
    this.sim.s.q = 0.5;
    this.sim.autoOn();
    this.card = this.msg = this.result = this.meter = null;
    this.ionPick = this.ePick = this.devPick = null;
    this.btnOpen = this.btnSep = this.btnDemo = null;
  }

  dispose(): void {
    this.exit();
  }
}

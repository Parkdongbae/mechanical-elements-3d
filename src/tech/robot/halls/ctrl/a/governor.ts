// ctrl-governor 「빨라지면 늦추는 쇠공」 — 모형과 셈은 gov.ts. 이음 막대를 어떻게 잇느냐(떼어 둠·알맞게·거꾸로)와 짐(덜기·더하기)을 바꿔 빠르기가 초록 띠(48~72) 안에 남는지 본다.
// 실패: 떼어 두면 재기만 하고 고치지 못함, 거꾸로 이으면 빨라질수록 밸브가 더 열림(느려질수록 더 닫힘).

import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, el, photoStand } from '../common';
import { GOVERNOR, LOOP3, X_GOV as X, fill } from '../data';
import { type Bar, type Frame, type Picks, Lab, LoopView, addRow, bar, picks, DEV } from '../kit';
import { GovModel, GovSim, type Link } from './gov';

const LINKS: Link[] = [0, 1, -1];
const LO = 48;
const HI = 72;
/** 모형을 받침 가운데로 */
const DX = 0.27;

class GovernorLab extends Lab {
  private m: GovModel;
  private sim = new GovSim();
  private pick = 1;
  /** 짐을 바꾼 뒤 흐른 시간(−1 = 아직) */
  private clock = -1;
  private inBand = 0;
  private done: [boolean, boolean] = [false, false];
  private ended = false;
  private kl: Picks | null = null;
  private bSpeed: Bar | null = null;
  private bOpen: Bar | null = null;
  private loop: LoopView | null = null;
  private loadT: HTMLElement | null = null;
  private idle = 0;

  constructor(f: Frame) {
    super(f, GOVERNOR, X);
    this.m = new GovModel(f.c);
    this.m.group.position.x = DX;
    f.g.add(this.m.group);
    const B = X.labels;
    f.label(B.pipe, DX - 1.0, 0.86, 0.06);
    f.label(B.valve, DX - 0.72, 0.93, 0.06);
    f.label(B.engine, DX - 0.42, 0.92, 0.08);
    f.label(B.rod, DX - 0.86, 0.5, 0.14);
    f.label(B.balls, DX + 0.28, 1.13, 0.06);
    f.label(B.shaft, DX + 0.47, 0.42, 0.06);
    f.label(B.wheel, DX - 0.02, 0.085, 0.4);
    photoStand(f.c, f.slot, f.top, { lx: -1.24, lz: -0.3, y: 0.56, width: 0.44 });
    photoStand(f.c, f.slot, f.top, { lx: 1.3, lz: -0.3, y: 0.5, width: 0.56, index: 1 });
    DEV.report[GOVERNOR.id] = () => ({ ...this.m.report(), 빠르기: this.sim.w, 짐: this.sim.load, 이음: this.sim.link, 표: { 알맞게: this.m.sweep(1), 거꾸로: this.m.sweep(-1), 떼어둠: this.m.sweep(0) } });
    this.reset();
    this.mount({ dist: 2.9, h: 0.75, look: 0.55, lookX: 0.06 });
  }
  protected build(p: ExpPanel): void {
    p.body.appendChild(el('p', 'ctl-sec', X.link));
    this.kl = picks(p.body, 'link', X.links, 0, (i) => {
      this.hand();
      this.setLink(i);
    });
    addRow(
      p.body,
      btn(X.less, 'less', () => {
        this.hand();
        this.change(0);
      }, 'mk-btn mk-btn-primary'),
      btn(X.more, 'more', () => {
        this.hand();
        this.change(2);
      }, 'mk-btn mk-btn-primary')
    );
    this.loadT = el('p', 'ctl-count');
    p.body.appendChild(this.loadT);
    this.bSpeed = bar(p.body, X.speed, [LO / 100, HI / 100]);
    this.bOpen = bar(p.body, X.open);
    this.loop = new LoopView(p.body, LOOP3, X.loop);
  }
  protected closed(): void {
    this.kl = null;
    this.bSpeed = this.bOpen = null;
    this.loop = null;
    this.loadT = null;
  }
  private setLink(i: number): void {
    this.pick = i;
    this.done = [false, false];
    this.still();
    this.res?.set('', '');
  }
  /** 짐 「보통」, 빠르기 60 에서 다시 시작 */
  private still(): void {
    this.sim.link = LINKS[this.pick]!;
    this.sim.w = this.sim.b = 60;
    this.clock = -1;
    this.ended = false;
    this.inBand = 0;
    this.load(1);
    this.m.setLink(this.sim.link);
    this.kl?.set(this.pick);
  }
  private load(n: number): void {
    this.sim.load = n;
    this.m.setLoad(n);
    if (this.loadT) this.loadT.textContent = `${X.load} · ${X.loads[n]!}`;
  }
  private change(n: number): void {
    // 이미 실패해 띠를 벗어난 뒤라면 처음 빠르기에서 다시
    if (this.ended || this.sim.link !== 1) {
      this.sim.w = this.sim.b = 60;
    }
    this.ended = false;
    this.load(n);
    this.clock = 0;
    this.inBand = 0;
    this.res?.set('info', X.first);
  }
  protected reset(): void {
    this.setLink(this.open ? 0 : 1);
  }
  protected demoSteps(): [number, () => void][] {
    return [
      [0.5, () => this.setLink(0)],
      [1.2, () => this.change(0)],
      [8.2, () => this.setLink(2)],
      [9, () => this.change(0)],
      [16, () => this.setLink(1)],
      [16.8, () => this.change(0)],
      [25, () => this.change(2)]
    ];
  }
  tick(dt: number): void {
    const s = this.sim;
    if (!this.open) {
      // 진열: 짐이 때때로 바뀌고 조속기가 고친다
      this.idle += dt;
      const n = [0, 1, 2, 1][Math.floor(this.idle / 6) % 4]!;
      if (n !== s.load) this.load(n);
      s.step(dt);
    } else if (this.clock >= 0) {
      s.step(dt);
      this.clock += dt;
      if (!this.ended) this.judge(dt);
    }
    this.m.pose(s.b);
    this.m.turn(dt, s.w);
    if (!this.open) return;
    this.bSpeed?.set(s.w / 100, String(Math.round(s.w)), s.w < LO || s.w > HI ? 'rgba(225,95,70,.8)' : undefined);
    this.bOpen?.set(s.open(), fill(X.pct, { 수: Math.round(s.open() * 100) }), 'rgba(230,160,70,.8)');
    const cut = s.link === 0 ? 1 : -1;
    this.loop?.set(this.clock < 0 ? -1 : s.link === 0 ? Math.floor(this.clock / 0.9) % 2 : Math.floor(this.clock / 0.9) % 3, cut);
  }
  private judge(dt: number): void {
    const { w, link, load } = this.sim;
    if (link === 1) {
      this.inBand = w > LO && w < HI ? this.inBand + dt : 0;
      if (this.clock < 5 || this.inBand < 2.5) return;
      this.ended = true;
      this.done[load ? 1 : 0] = true;
      if (this.easy || (this.done[0] && this.done[1])) this.res?.set('ok', X.ok);
      else this.res?.set('info', fill(X.half, { 반대: load ? X.toLess : X.toMore }));
      return;
    }
    if (w > LO - 10 && w < HI + 12) return;
    this.ended = true;
    this.res?.set('bad', link === 0 ? (w > 60 ? X.cutFast : X.cutSlow) : w > 60 ? X.revFast : X.revSlow);
  }
}

export const buildGovernor = (f: Frame): Lab => new GovernorLab(f);

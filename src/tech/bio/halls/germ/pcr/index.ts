// ★ germ-pcr 「유전자 증폭 검사」 — 북쪽 실험대 마당(겉모습) + 전용 장면 체험.
// 네 단계: 1 순서 놓기(검체 채취 → 늘리기 → 확인) · 2 한 번 돌리기(뜨겁게 → 식히기 → 다시 데우기, 두 배씩) · 3 찾아보기(시료·되풀이 횟수·문턱) · 4 눈금 바꾸기(생각 고르기).
// 셈은 sim.ts, 장면은 scene.ts, 글은 data.ts 의 PCR. 개발 중에는 window.__germPcr 로 상태를 읽고 fast 로 시간을 빠르게 돌린다(검증 스크립트).
// 병 이름·진단 흉내는 넣지 않는다. 온도는 숫자로 적지 않는다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, btn, el, ensureCss, holdLamp, infoInto, photoStand, resultLine, D_COLOR } from '../common';
import { PCR, STATIONS, UI, fill } from '../data';
import { type Slot, YARD_X } from '../zone';
import { noteEl } from '../../../../shared/note';
import { warmIsolated } from '../../../../soc/halls/warm';
import { Order, PAINTED, type Seg, addRow, paintAll, pickSeg } from '../kit';
import { ORIGIN, benchG, buildPcrScene, helixG, wheelMesh, type PcrScene } from './scene';
import { CROSS, LINE, MAX, amount, say } from './sim';

const T = STATIONS['germ-pcr'];

/** 마당 겉모습 + 전시대 */
export function buildPcrYard(c: Ctx, s: Slot, tags: TagBag): Part {
  const bench = paintAll(benchG());
  bench.translate(YARD_X, 0, -7.25);
  PAINTED.list.push(bench, paintAll(helixG(YARD_X, -9.4, 2.7, 0.42)));
  const wheel = wheelMesh();
  wheel.position.x += YARD_X;
  wheel.position.z -= 7.25;
  c.kit.root.add(wheel);
  c.kit.collider.addBox(YARD_X, -7.25, 1.75, 0.75);
  c.kit.collider.addBox(YARD_X, -9.4, 0.65, 0.65);
  tags.add(T.title, [YARD_X, 0.45, -6.56], { yaw: s.yaw, color: D_COLOR });
  photoStand(c, s, 0, 'germ-pcr-baby-blue', { lx: -2.35, lz: -3.0, y: 1.55, width: 1.0 });
  photoStand(c, s, 0, 'germ-pcr-cycler', { lx: 2.35, lz: -3.0, y: 1.55, width: 1.0 });

  const scene = buildPcrScene(c);
  c.kit.root.add(scene.group);
  const exp = new PcrExp(scene, c.kit.root);
  let frames = 0;
  let gone = false;
  c.kit.station({ id: s.id, title: T.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.4, verb: T.verb, experience: exp, desc: T.desc });
  return {
    update(dt) {
      if (!exp.isOpen()) wheel.rotation.z -= Math.min(dt, 0.1) * 0.8;
      // 미리 짓기: 두 번 그려 그림자 셰이더까지 엮어 둔다
      if (frames < 40) {
        frames++;
        if ((frames === 3 || frames === 40) && !exp.isOpen()) warmIsolated(c.kit, scene.group, { pos: [ORIGIN.x, 2.6, ORIGIN.z + 8], target: [ORIGIN.x, 1.4, ORIGIN.z] }, () => !gone && !exp.isOpen());
      }
    },
    dispose() {
      gone = true;
      exp.exit();
    }
  };
}

class PcrExp implements Experience {
  private x: ExperienceCtx | null = null;
  private host: HTMLElement | null = null;
  private stageSeg: Seg | null = null;
  private res: ReturnType<typeof resultLine> | null = null;
  private resultBox: HTMLElement | null = null;
  private stage = 0;
  private easy = true;
  private done = [false, false, false, false];
  private demo = false;
  private t = 0;
  private timers: { at: number; fn: () => void }[] = [];
  private order: Order | null = null;
  // 2단계
  private n = 1;
  private turns = 0;
  /** 지금 온도 단계: 0 뜨겁게(갈라짐) · 1 식히기(시작 조각 붙음) · 2 다시 데우기(다 이어짐) · −1 아직 */
  private temp = -1;
  // 3단계
  private pick = 0;
  /** 보통: 「찾는 유전자가 있는 시료」의 번호(섞어 둔다) */
  private real = 0;
  private cycles = 10;
  private shot = 0; // 화면에 나온 횟수(0 = 아직)
  private busy = -1;
  private solved = [false, false];
  private left: HTMLElement | null = null;
  private slider: { set(v: number): void } | null = null;
  // 4단계
  private scale = 0;
  private looked = [true, false];
  private guessed = false;
  private cards: HTMLButtonElement[] = [];
  private gs: HTMLButtonElement[] = [];
  private segs: Record<string, Seg> = {};
  /** 검증용 시간 배속(개발 중만) */
  fast = 1;

  constructor(private s: PcrScene, private root: THREE.Object3D) {
    if (import.meta.env.DEV) (window as unknown as { __germPcr?: PcrExp }).__germPcr = this;
  }

  state(): Record<string, unknown> {
    return {
      open: !!this.x,
      stage: this.stage,
      easy: this.easy,
      done: [...this.done],
      demo: this.demo,
      busy: this.busy >= 0 || this.timers.length > 0,
      n: this.n,
      turns: this.turns,
      temp: this.temp,
      real: this.real,
      pick: this.pick,
      shot: this.shot,
      solved: [...this.solved],
      kind_: this.res?.kind() ?? '',
      text: this.res?.el.textContent ?? '',
      result: this.resultBox?.textContent ?? ''
    };
  }

  isOpen(): boolean {
    return !!this.x;
  }

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    holdLamp(this.root, true);
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const p = x.panel;
    p.title(T.title, T.line);
    this.easy = true;
    pickSeg(p, '', UI.levels, 'lv', (i) => {
      this.easy = i === 0;
      this.render();
    });
    this.stageSeg = pickSeg(p, '', PCR.stages, 'stage', (i) => {
      this.stage = i;
      this.render();
    });
    this.host = el('div', 'gm-host');
    p.body.appendChild(this.host);
    addRow(p, btn(UI.demo, 'demo', () => this.startDemo()), btn(UI.reset, 'reset', () => this.resetAll()));
    this.resultBox = el('div');
    p.body.appendChild(this.resultBox);
    p.text(T.desc);
    const n = el('p', 'mk-exp-note');
    n.append(noteEl('simple'), ' ', noteEl(PCR.note), ' ', noteEl(PCR.part));
    p.body.appendChild(n);
    infoInto(p, T, D_COLOR);
    this.stage = 0;
    this.done = [false, false, false, false];
    this.render();
  }

  exit(): void {
    if (!this.x) return;
    holdLamp(this.root, false);
    this.s.group.visible = false;
    this.s.spin(false);
    this.x = null;
    this.host = this.resultBox = this.left = null;
    this.res = null;
    this.stageSeg = null;
    this.order = null;
    this.slider = null;
    this.segs = {};
    this.cards = [];
    this.gs = [];
    this.timers = [];
    this.demo = false;
    this.busy = -1;
  }

  private view(): void {
    const x = this.x;
    if (!x) return;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const tall = asp < 0.7;
    const k = asp >= 1.3 ? 1 : tall ? 1.5 : 1.2;
    x.focus({ pos: [ORIGIN.x, 1.95 + 0.55 * k, ORIGIN.z + 3.85 * k], target: [ORIGIN.x, tall ? 1.85 : 1.88, ORIGIN.z - 0.2] }, 0.8);
    x.setOrbitLimits(1.6, 9);
  }

  private after(sec: number, fn: () => void): void {
    this.timers.push({ at: this.t + sec, fn });
  }

  private resetAll(): void {
    this.done = [false, false, false, false];
    this.stage = 0;
    this.stageSeg?.set(0);
    if (this.resultBox) this.resultBox.innerHTML = '';
    this.render();
  }

  // ───── 화면 짓기 ─────

  private render(): void {
    const h = this.host;
    const p = this.x?.panel;
    if (!h || !p) return;
    h.innerHTML = '';
    this.demo = false;
    this.busy = -1;
    this.timers = [];
    this.order = null;
    this.slider = null;
    this.segs = {};
    this.cards = [];
    this.gs = [];
    this.left = null;
    this.n = 1;
    this.turns = 0;
    this.temp = -1;
    this.pick = 0;
    this.real = this.easy ? 0 : Math.random() < 0.5 ? 0 : 1;
    this.cycles = 10;
    this.shot = 0;
    this.solved = [false, false];
    this.scale = 0;
    this.looked = [true, false];
    this.guessed = false;
    this.s.spin(false);
    this.s.fresh();
    const st = this.stage;
    const rule = el('p', 'mk-exp-note');
    rule.append(noteEl(PCR.rule));
    if (st === 2) rule.append(' ', noteEl(PCR.virtual));
    if (st >= 2) rule.append(' ', noteEl(PCR.goal));
    h.append(el('p', '', PCR.how[st]), rule, el('p', 'mk-exp-note', (this.easy ? PCR.easys : PCR.normals)[st]!));
    /** 창 도우미가 p.body 끝에 붙인 것을 단계 칸으로 옮긴다 */
    const grab = (make: () => void): void => {
      const n0 = p.body.childElementCount;
      make();
      while (p.body.childElementCount > n0) h.appendChild(p.body.children[n0] as HTMLElement);
    };
    if (st === 0) {
      this.order = new Order(3, () => PCR.cards, () => (this.hand(), this.res?.set('', ''), this.board()));
      this.order.ui(h, PCR.put, 'card', [2, 0, 1]);
      const r = el('div', 'gm-row');
      r.appendChild(btn(UI.check, 'check', () => (this.hand(), this.judge1()), 'mk-btn mk-btn-primary'));
      h.appendChild(r);
    } else if (st === 1) {
      const r = el('div', 'gm-row');
      // 처음부터 맞는 차례로 늘어서지 않게 섞어 둔다
      r.append(...[2, 0, 1].map((i) => btn(PCR.temps[i]!, `temp${i}`, () => (this.hand(), this.heatTo(i)))));
      h.append(r, el('p', 'mk-exp-note', PCR.s2pair));
    } else if (st === 2) {
      grab(() => {
        this.segs.sample = pickSeg(p, PCR.sample, this.easy ? PCR.samples : PCR.samplesN, 'sample', (i) => (this.hand(), this.wipe(), (this.pick = i), this.segs.sample?.set(i), this.board()));
        const sl = p.slider({ label: PCR.cycles, min: 0, max: MAX, step: 1, value: this.cycles, format: (v) => fill(PCR.cyc, { 수: v }), onInput: (v) => (this.hand(), this.wipe(), (this.cycles = v), this.slider?.set(v), this.board()) });
        sl.input.dataset.k = 'cycles';
        this.slider = sl;
      });
      const r = el('div', 'gm-row');
      r.appendChild(btn(PCR.go, 'go', () => (this.hand(), this.go()), 'mk-btn mk-btn-primary'));
      h.append(r, el('div', 'gm-sec', PCR.ask));
      const r2 = el('div', 'gm-row');
      r2.append(...PCR.ans.map((a, i) => btn(a, `ans${i}`, () => (this.hand(), this.answer(i)))));
      this.left = el('p', 'gm-state');
      h.append(r2, this.left);
      this.showLeft();
    } else {
      this.shot = MAX;
      grab(() => {
        this.segs.scale = pickSeg(p, PCR.scale, PCR.scales, 'scale', (i) => (this.hand(), this.setScale(i)));
      });
      const pick = (title: string, cls: string, labels: string[], order: number[], key: string, on: (i: number) => void): HTMLButtonElement[] => {
        h.appendChild(el('div', 'gm-sec', title));
        const box = el('div', cls);
        const out: HTMLButtonElement[] = [];
        for (const i of order) box.appendChild((out[i] = btn(labels[i]!, `${key}${i}`, () => (this.hand(), on(i)), '')));
        h.appendChild(box);
        return out;
      };
      this.cards = pick(PCR.s4q, 'gm-why', PCR.s4cards, [1, 0, 2], 'why', (i) => this.why(i));
      if (!this.easy) this.gs = pick(PCR.s4guess, 'gm-pick', PCR.s4guesses, [0, 1, 2, 3], 'at', (i) => this.guess(i));
    }
    this.res = resultLine(h);
    this.stageLabels();
    this.board();
    this.view();
  }

  private stageLabels(): void {
    this.stageSeg?.el.querySelectorAll('button').forEach((b, i) => (b.textContent = this.done[i] ? `${PCR.stages[i]} · ${PCR.done}` : PCR.stages[i]!));
  }

  private has(): boolean {
    return this.pick === this.real;
  }

  private board(): void {
    const st = this.stage;
    this.s.show({
      stage: st,
      easy: this.easy,
      slots: [...(this.order?.slots ?? [])],
      n: this.n,
      turns: this.turns,
      temp: this.temp,
      cyc: this.shot,
      has: st === 3 || this.has(),
      scale: this.scale,
      name: st === 2 ? (this.easy ? PCR.samples : PCR.samplesN)[this.pick]! : ''
    });
  }

  private showLeft(): void {
    const names = this.easy ? PCR.samples : PCR.samplesN;
    const rest = names.filter((_, i) => !this.solved[i]);
    if (this.left) this.left.textContent = rest.length ? fill(PCR.left, { 수: rest.join(', ') }) : '';
  }

  /** 사용자가 손댔다 — 시범이면 그 단계를 처음부터 */
  private hand(): void {
    if (this.demo) this.render();
  }
  /** 고른 것이 바뀌었다 — 앞 결과를 지운다 */
  private wipe(): void {
    this.busy = -1;
    this.shot = 0;
    this.s.spin(false);
    this.res?.set('', '');
  }

  // ───── 1 순서 ─────

  private judge1(): void {
    const o = this.order;
    if (!o) return;
    if (!o.full()) return void this.res?.set('info', UI.putAll);
    if (o.right()) {
      this.s.spin(true);
      this.after(1.4, () => this.s.spin(false));
      return this.succeed(0, PCR.s1ok);
    }
    // 확인이 늘리기보다 앞이면 그 까닭을, 아니면 검체부터
    this.res?.set('bad', o.slots.indexOf(0) !== 0 ? PCR.s1sample : PCR.s1check);
  }

  // ───── 2 두 배씩 ─────

  private goal(): number {
    return this.easy ? 3 : 4;
  }
  /** 온도 단추 i 를 누름: 차례(뜨겁게 → 식히기 → 다시 데우기)가 맞을 때만 다음 단계로 간다 */
  private heatTo(i: number): void {
    // 다 돌린 뒤(시범이 끝난 뒤에도) 누르면 한 개부터 다시 시작한다
    if (this.turns >= this.goal()) this.render();
    const now = this.temp;
    if (i !== (now + 1) % 3) {
      const why = now === 0 ? (i === 0 ? PCR.s2heatTwice : PCR.s2growEarly) : now === 1 ? (i === 0 ? PCR.s2heatEarly : PCR.s2coolTwice) : i === 1 ? PCR.s2coolFirst : PCR.s2growFirst;
      return void this.res?.set('bad', why);
    }
    this.temp = i;
    const was = this.n;
    if (i === 0) this.s.heat();
    else if (i === 1) this.s.cool();
    else {
      this.s.grow();
      this.n *= 2;
      this.turns++;
    }
    this.board();
    if (this.turns >= this.goal()) return this.succeed(1, fill(PCR.s2ok, { 번: this.turns, 수: this.n }));
    const line = i === 0 ? PCR.s2heat : i === 1 ? PCR.s2cool : fill(PCR.s2grow, { 앞: was, 뒤: this.n });
    this.res?.set(this.easy ? 'info' : '', this.easy ? line : '');
  }

  // ───── 3 찾아보기 ─────

  private go(): void {
    if (this.busy >= 0) return;
    this.wipe();
    if (!this.cycles) return void this.res?.set('info', PCR.runFirst);
    this.shot = this.cycles;
    this.board();
    this.busy = 0;
    this.s.spin(true);
    this.s.run(0);
    this.res?.set('info', PCR.running);
  }
  private ran(): void {
    this.busy = -1;
    this.s.spin(false);
    this.s.run(1);
    if (this.shot < CROSS) return void this.res?.set('info', this.few());
    this.res?.set('info', PCR.read[amount(this.has(), this.shot) >= LINE ? 0 : 1]!);
  }
  private few(): string {
    if (!this.easy) return PCR.fewN;
    return this.has() ? fill(PCR.few, { 수: say(amount(true, this.shot)) }) : PCR.zeroFew;
  }
  private answer(i: number): void {
    if (this.busy >= 0) return;
    if (!this.shot) return void this.res?.set('info', PCR.runFirst);
    if (this.shot < CROSS) return void this.res?.set('bad', this.few());
    const has = this.has();
    if ((i === 0) !== has) return void this.res?.set('bad', has ? PCR.badNo : PCR.badYes);
    this.solved[this.pick] = true;
    this.showLeft();
    const line = has ? PCR.found : PCR.zero;
    if (this.solved.every(Boolean)) this.succeed(2, `${line} ${PCR.s3ok}`);
    else this.res?.set('info', line + PCR.other);
  }

  // ───── 4 눈금 ─────

  private setScale(i: number): void {
    this.scale = i;
    this.looked[i] = true;
    this.segs.scale?.set(i);
    this.res?.set('', '');
    this.board();
  }
  private why(i: number): void {
    for (const q of this.cards) q.classList.remove('good', 'bad');
    if (!this.looked.every(Boolean)) return void this.res?.set('info', PCR.s4look);
    this.cards[i]!.classList.add(i === 0 ? 'good' : 'bad');
    if (i) return void this.res?.set('bad', PCR.s4bad[i]!);
    if (!this.easy && !this.guessed) return void this.res?.set('info', PCR.s4guessNeed);
    this.succeed(3, PCR.s4ok);
  }
  private guess(i: number): void {
    for (const q of this.gs) q.classList.remove('good', 'bad');
    this.gs[i]!.classList.add(i === 2 ? 'good' : 'bad');
    this.guessed = i === 2;
    if (i !== 2) return void this.res?.set('bad', i < 2 ? PCR.s4guessLow : PCR.s4guessHigh);
    if (this.cards[0]?.classList.contains('good')) this.succeed(3, PCR.s4ok);
    else this.res?.set('info', PCR.s4guessOk);
  }

  private succeed(stage: number, text: string): void {
    this.res?.set('ok', text);
    if (this.demo) {
      this.demo = false;
      return;
    }
    this.done[stage] = true;
    this.stageLabels();
    const b = this.resultBox;
    if (!b || b.childElementCount || !this.done.every(Boolean)) return;
    b.appendChild(el('div', 'gm-res ok', PCR.result));
  }

  // ───── 시범(지금 단계) ─────

  private startDemo(): void {
    this.render();
    this.demo = true;
    const st = this.stage;
    this.res?.set('info', PCR.demo[st]!);
    if (st === 0) {
      [0, 1, 2].forEach((i) =>
        this.after(1 + i * 1.1, () => {
          const o = this.order;
          if (!o) return;
          o.slots = [...o.slots, i];
          o.sync();
          this.board();
        })
      );
      this.after(4.6, () => this.judge1());
    } else if (st === 1) {
      for (let i = 0; i < this.goal(); i++) {
        [0, 1, 2].forEach((k) => this.after(1 + i * 5.4 + k * 1.8, () => this.heatTo(k)));
      }
    } else if (st === 2) {
      [this.real, 1 - this.real].forEach((k, i) => {
        const a = 0.8 + i * 6;
        this.after(a, () => {
          this.wipe();
          this.pick = k;
          this.segs.sample?.set(k);
          this.cycles = 34;
          this.slider?.set(34);
          this.board();
        });
        this.after(a + 0.9, () => this.go());
        this.after(a + 5.0, () => this.answer(this.has() ? 0 : 1));
      });
    } else {
      this.after(1.6, () => this.setScale(1));
      this.after(3.4, () => {
        if (!this.easy) this.guess(2);
      });
      this.after(5, () => this.why(0));
    }
  }

  // ───── 매 틀 ─────

  update(dt0: number): void {
    if (!this.x) return;
    const dt = Math.min(0.05, dt0) * this.fast;
    this.t += dt;
    if (this.busy >= 0) {
      this.busy += dt / 2.6;
      if (this.busy >= 1) this.ran();
      else this.s.run(this.busy);
    }
    const due = this.timers.filter((q) => q.at <= this.t);
    if (due.length) {
      this.timers = this.timers.filter((q) => q.at > this.t);
      for (const q of due.sort((a, b) => a.at - b.at)) q.fn();
    }
    this.s.update(dt, this.t);
  }
}

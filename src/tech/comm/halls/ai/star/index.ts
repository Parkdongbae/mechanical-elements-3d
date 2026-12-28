// ★ ai-teach 「본보기로 가르치기」 — 가르침 탁자. 마당 1(선을 손으로 고치기) → 마당 2(본보기를 골라 가르치기) → 마당 3(치우친 본보기 고치기).
// 셈은 모두 logic.ts(손으로 정한 선 lineWrong, 가운데 점 learn·answer·dist), 탁자 모형은 table.ts, 글은 data.ts 의 X_TEACH.

import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, el } from '../common';
import { TEACH, X_TEACH as X } from '../data';
import { DEV, Lab, Todo, addRow, head, picks, setText, show, type Frame, type Picks } from '../kit';
import { CARDS, KIND_NAME, NEWS, SET_A, SET_B, SET_C, SPOON, answer, border, dist, learn, lineWrong, wrongOf, type Model } from '../logic';
import { TeachTable, type TableLook } from './table';

/** 새 물건 하나를 놓는 시간(초) */
const EACH = 0.6;
const PACKS = [SET_A, SET_B];
const f1 = (v: number): string => v.toFixed(1);

interface Ui {
  tabs: Picks;
  line: HTMLElement;
  l: { set(v: number): void };
  r: { set(v: number): void };
  check: HTMLElement;
  cards: HTMLElement;
  packBox: HTMLElement;
  packs: Picks;
  cup: Picks;
  plate: Picks;
  learn: HTMLButtonElement;
  test: HTMLButtonElement;
  need: HTMLElement;
  guessBox: HTMLElement;
  guess: Picks;
  resBox: HTMLElement;
  rows: HTMLElement[];
  spoon: HTMLButtonElement;
  todo: Todo;
}

class TeachLab extends Lab {
  private tab = 0;
  private cleared = [false, false, false];
  // 마당 1
  private l = 10;
  private r = 10;
  // 마당 2 · 3
  private pick: number[] = [];
  private model: Model | null = null;
  /** 시험이 나아간 정도(−1 = 아직 안 함, 0~6) */
  private tk = -1;
  private spoonK = -1;
  // 마당 3
  private pack = -1;
  private guess = -1;
  /** 묶음 그대로 한 번 시험했나 */
  private tried = false;
  private fixed = [false, false];
  private table: TeachTable;
  private ui: Ui | null = null;

  constructor(f: Frame) {
    super(f, TEACH);
    this.table = new TeachTable(f);
    DEV.report[TEACH.id] = () => ({
      tab: this.tab,
      cleared: this.cleared,
      line: [this.l, this.r, lineWrong(this.l, this.r).map((i) => CARDS[i]!.name)],
      pick: this.pick.map((i) => CARDS[i]!.name),
      wrong: this.model && wrongOf(this.model).map((i) => NEWS[i]!.name),
      tk: this.tk,
      pack: this.pack,
      guess: this.guess,
      fixed: this.fixed,
      done: this.done,
      showing: this.showing,
      result: this.res?.kind(),
      text: this.res?.text()
    });
  }
  protected level() {
    return X.levels[this.tab]!;
  }

  protected build(p: ExpPanel): void {
    const b = p.body;
    const tabs = picks(b, 'tab', X.tabs, (i) => this.act(() => this.goTab(i)), '30%');
    // 마당 1
    const line = el('div');
    b.appendChild(line);
    const l = p.slider({ label: X.left, min: 0, max: 20, step: 1, value: 10, ends: ['0', '20'], onInput: (v) => this.act(() => this.setLine(v, this.r)) });
    l.input.dataset.k = 'l';
    const r = p.slider({ label: X.right, min: 0, max: 20, step: 1, value: 10, ends: ['0', '20'], onInput: (v) => this.act(() => this.setLine(this.l, v)) });
    r.input.dataset.k = 'r';
    line.append(l.el, r.el);
    const check = addRow(line, btn(X.check, 'check', () => this.act(() => this.check()), 'mk-btn mk-btn-primary'));
    // 마당 2 · 3
    const cards = el('div');
    b.appendChild(cards);
    const packBox = el('div');
    cards.appendChild(packBox);
    head(packBox, X.packHead);
    const packs = picks(packBox, 'pack', X.packs, (i) => this.stay(() => this.choose(i)), '100%');
    head(cards, X.cupHead);
    const cup = picks(cards, 'cup', CARDS.slice(0, 6).map((c) => c.name), (i) => this.stay(() => this.toggle(i)), '30%');
    head(cards, X.plateHead);
    const plate = picks(cards, 'plate', CARDS.slice(6).map((c) => c.name), (i) => this.stay(() => this.toggle(i + 6)), '30%');
    const need = el('p', 'aih-tip', X.need);
    cards.appendChild(need);
    const learnB = btn(X.learn, 'learn', () => this.stay(() => this.teach()), 'mk-btn mk-btn-primary');
    const testB = btn(X.test, 'test', () => this.stay(() => this.test()));
    addRow(cards, learnB, testB);
    const guessBox = el('div');
    cards.appendChild(guessBox);
    head(guessBox, X.guessHead);
    const guess = picks(guessBox, 'guess', NEWS.map((q) => q.name), (i) => this.stay(() => this.setGuess(i)), '30%');
    const resBox = el('div');
    cards.appendChild(resBox);
    head(resBox, X.resHead);
    const ul = el('ul', 'aih-list plain');
    const rows = NEWS.map(() => {
      const li = el('li');
      ul.appendChild(li);
      return li;
    });
    resBox.appendChild(ul);
    const spoon = btn(X.spoon, 'spoon', () => this.stay(() => this.dropSpoon(), true));
    addRow(cards, spoon);
    const todo = new Todo(b, X.todo);
    this.ui = { tabs, line, l, r, check, cards, packBox, packs, cup, plate, learn: learnB, test: testB, need, guessBox, guess, resBox, rows, spoon, todo };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.tab = 0;
    this.cleared = [false, false, false];
    this.l = this.r = this.open ? 10 : 5;
    this.fixed = [false, false];
    this.empty();
  }
  /** 마당 2 · 3 의 탁자를 비운다 */
  private empty(): void {
    this.pick = [];
    this.model = null;
    this.tk = -1;
    this.spoonK = -1;
    this.pack = -1;
    this.guess = -1;
    this.tried = false;
  }
  protected busy(): boolean {
    return (this.tk >= 0 && this.tk < 6) || (this.spoonK >= 0 && this.spoonK < 1);
  }
  private hold(): boolean {
    if (!this.busy()) return false;
    this.res?.set('info', X.busy);
    return true;
  }
  /** 가운데 점과 거리를 보이나(보통은 시험한 뒤에) */
  private get pins(): boolean {
    return !!this.model && (this.easy || this.tk >= 6);
  }

  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    this.texts();
    u.tabs.set(this.tab, this.cleared);
    show(u.line, this.tab === 0);
    show(u.cards, this.tab > 0);
    show(u.check, !this.easy);
    u.l.set(this.l);
    u.r.set(this.r);
    show(u.packBox, this.tab === 2);
    u.packs.set(this.pack, this.fixed);
    const n = [this.count(0), this.count(6)];
    const on = CARDS.map((_, i) => this.pick.includes(i));
    u.cup.set(-1, on.slice(0, 6));
    u.plate.set(-1, on.slice(6));
    const ready = n[0] === 3 && n[1] === 3;
    show(u.need, !ready && !this.done);
    u.learn.disabled = !ready;
    u.test.disabled = !this.model;
    show(u.guessBox, this.tab === 2 && this.pack >= 0 && !this.tried);
    u.guess.set(this.guess);
    show(u.resBox, this.tk >= 0);
    const m = this.model;
    u.rows.forEach((li, i) => {
      const q = NEWS[i]!;
      const seen = !!m && this.tk >= i + 1;
      show(li, seen);
      if (!seen || !m) return;
      const a = answer(m, q.at);
      const far = this.pins ? ` · 컵까지 ${f1(dist(m, 'cup', q.at))}, 접시까지 ${f1(dist(m, 'plate', q.at))}` : '';
      setText(li, `${a === q.kind ? '○' : '×'} ${q.name} → 「${KIND_NAME[a]}」${far}`);
      li.className = a === q.kind ? '' : 'ng';
    });
    show(u.spoon, this.tk >= 6);
    u.todo.set(...this.cleared);
  }
  private count(from: number): number {
    return this.pick.filter((i) => i >= from && i < from + 6).length;
  }

  private goTab(i: number): void {
    if (i === this.tab || this.hold()) return;
    this.tab = i;
    this.empty();
    this.res?.set('', '');
  }
  /** 마당 하나를 마쳤다. 셋을 모두 마치면 끝 */
  private clear(i: number, say: string): void {
    // 마당 1 은 막대를 끄는 동안 여러 번 불리므로 다음 할 일을 늘 붙인다
    const first = !this.cleared[i] || i === 0;
    this.cleared[i] = true;
    if (this.cleared.every(Boolean)) return this.finish(`${say} ${X.ok}`);
    const left = this.cleared.findIndex((v) => !v);
    this.res?.set('info', first ? `${say} ${X.stage[i]} ${X.left3(`마당 ${left + 1}`)}` : say);
  }

  // ── 마당 1 ──
  private setLine(l: number, r: number): void {
    this.l = l;
    this.r = r;
    if (this.easy) this.judge();
    else this.res?.set('', '');
  }
  private check(): void {
    if (this.tab !== 0) return;
    const n = lineWrong(this.l, this.r).length;
    if (n) this.res?.set('bad', X.count(n));
    else this.judge();
  }
  private judge(): void {
    const w = lineWrong(this.l, this.r);
    if (!w.length) return this.clear(0, this.l === this.r ? X.flat : X.slant);
    const cups = w.filter((i) => i < 6);
    const plates = w.filter((i) => i >= 6);
    const only = (a: number[], b: number[]): boolean => a.length === b.length && a.every((v, i) => v === b[i]);
    this.res?.set('bad', only(w, [3, 4, 5]) ? X.tight : only(w, [8]) ? X.touch : cups.length && plates.length ? X.mixed : cups.length ? X.cupLow : X.plateHigh);
  }

  // ── 마당 2 · 3 ──
  private toggle(i: number): void {
    if (this.hold()) return;
    if (this.tab === 2) {
      if (this.pack < 0) return void this.res?.set('info', X.packFirst);
      if (!this.tried) return void this.res?.set('info', this.guess < 0 ? X.guessFirst : X.guessed);
    }
    const at = this.pick.indexOf(i);
    if (at >= 0) this.pick.splice(at, 1);
    else if (this.count(i < 6 ? 0 : 6) >= 3) return void this.res?.set('info', X.full(i < 6 ? '컵' : '접시'));
    else this.pick.push(i);
    this.model = null;
    this.tk = this.spoonK = -1;
    this.res?.set('', '');
  }
  private teach(): void {
    if (this.hold()) return;
    if (this.tab === 2 && this.pack < 0) return void this.res?.set('info', X.packFirst);
    if (this.tab === 2 && !this.tried) return void this.res?.set('info', this.guess < 0 ? X.guessFirst : X.guessed);
    if (this.count(0) !== 3 || this.count(6) !== 3) return void this.res?.set('info', X.need);
    if (this.tab === 2 && this.isPack()) {
      this.model = learn(this.pick);
      this.tk = this.spoonK = -1;
      return void this.res?.set('info', X.same);
    }
    this.model = learn(this.pick);
    this.tk = this.spoonK = -1;
    this.res?.set('info', X.learned);
  }
  private isPack(): boolean {
    const p = PACKS[this.pack];
    return !!p && p.every((i) => this.pick.includes(i));
  }
  private test(): void {
    if (this.hold()) return;
    if (this.tab === 2 && this.pack < 0) return void this.res?.set('info', X.packFirst);
    if (!this.model) return void this.res?.set('info', X.first);
    if (this.tab === 2 && !this.tried && this.guess < 0) return void this.res?.set('info', X.guessFirst);
    this.tk = 0;
    this.spoonK = -1;
    this.res?.set('', '');
  }
  private tested(): void {
    const w = wrongOf(this.model!).map((i) => NEWS[i]!.name);
    // 작은 접시 글 뒤에 「오목한 접시도」가 오게 거꾸로 잇는다
    const why = [...w].reverse().map((n) => X.why[n] ?? '').join(' ');
    if (this.tab === 1) return this.clear(1, w.length ? why : X.all);
    if (!this.tried) {
      this.tried = true;
      const hit = w.includes(NEWS[this.guess]?.name ?? '');
      const say = this.guess < 0 ? why : `${hit ? X.hit : X.miss(NEWS[this.guess]!.name)} ${why}`;
      return void this.res?.set('bad', `${say} ${X.change}`);
    }
    if (w.length) return void this.res?.set('bad', this.isPack() ? `${why} ${X.same}` : why);
    if (this.showing) return void this.res?.set('info', `${X.fixed} ${X.all}`); // 시범이 한 일은 마친 마당으로 세지 않는다
    this.fixed[this.pack] = true;
    if (this.easy || this.fixed.every(Boolean)) this.clear(2, X.fixed);
    else this.res?.set('info', `${X.fixed} ${X.other}`);
  }
  private choose(i: number): void {
    if (this.hold()) return;
    this.empty();
    this.pack = i;
    this.pick = [...PACKS[i]!];
    this.model = learn(this.pick);
    this.res?.set('info', X.packed);
  }
  private setGuess(i: number): void {
    if (this.hold()) return;
    if (this.tried) return void this.res?.set('info', X.guessLate);
    this.guess = i;
    this.res?.set('info', X.guessed);
  }
  private dropSpoon(): void {
    if (this.hold()) return;
    if (!this.model || this.tk < 6) return void this.res?.set('info', X.spoonFirst);
    this.spoonK = 0;
    this.res?.set('', '');
  }
  private spooned(): void {
    const m = this.model!;
    this.res?.set('info', X.spoonSay(f1(dist(m, 'cup', SPOON)), f1(dist(m, 'plate', SPOON)), KIND_NAME[answer(m, SPOON)]));
  }

  protected demoSteps(): [number, () => void][] {
    const s: [number, () => void][] = [[0.4, () => void this.res?.set('bad', X.tight)]];
    // 선을 (10,10) 에서 (5,5) 로 내린다
    for (let i = 1; i <= 5; i++)
      s.push([
        1.6 + i * 0.4,
        () => {
          this.l = this.r = 10 - i;
          if (i === 5) this.res?.set('info', X.flat);
        }
      ]);
    // 묶음 ㉮: 카드 여섯 장 → 배우기 → 시험
    s.push([6, () => ((this.tab = 2), this.empty(), (this.pack = 0), this.res?.set('', ''))]);
    SET_A.forEach((c, i) => s.push([6.4 + i * 0.35, () => void this.pick.push(c)]));
    s.push([9.2, () => ((this.model = learn(this.pick)), this.res?.set('info', X.learned))]);
    s.push([10.8, () => (this.tk = 0)]);
    // 카드를 바꾸어 묶음 ㉰ 로
    s.push([18.6, () => ((this.model = null), (this.tk = -1), this.res?.set('info', X.change))]);
    [SET_A[1]!, SET_A[2]!, SET_A[5]!].forEach((c, i) => s.push([19.4 + i * 0.35, () => (this.pick = this.pick.filter((v) => v !== c))]));
    SET_C.filter((c) => !SET_A.includes(c)).forEach((c, i) => s.push([20.6 + i * 0.35, () => void this.pick.push(c)]));
    s.push([22, () => ((this.model = learn(this.pick)), this.res?.set('info', X.learned))]);
    s.push([23.2, () => (this.tk = 0)]);
    return s;
  }

  tick(dt: number, _t: number): void {
    if (this.tk >= 0 && this.tk < 6) {
      this.tk = Math.min(6, this.tk + dt / EACH);
      if (this.tk >= 6) this.tested();
    }
    if (this.spoonK >= 0 && this.spoonK < 1) {
      this.spoonK = Math.min(1, this.spoonK + dt / EACH);
      if (this.spoonK >= 1) this.spooned();
    }
    const first = this.tab === 0;
    const m = this.model;
    const look: TableLook = {
      on: CARDS.map((_, i) => first || this.pick.includes(i)),
      bad: first && (this.easy || !this.open) ? lineWrong(this.l, this.r) : [],
      line: first ? [[0, this.l], [30, this.r]] : m ? border(m) : null,
      pins: this.pins ? m : null,
      tests: m && this.tk >= 0 ? NEWS.map((q, i) => ({ k: this.tk - i, ok: answer(m, q.at) === q.kind })) : null,
      spoon: this.spoonK,
      split: first || !!m
    };
    this.table.draw(look, dt);
  }
}

export function buildTeach(f: Frame): Part {
  const lab = new TeachLab(f);
  lab.mount({ dist: 3.7, h: 3.6, look: 0.05, lookX: 0, notes: X.notes, bubbleY: 2.3, wide: 1.12 });
  return { update: (dt, t) => lab.update(dt, t) };
}

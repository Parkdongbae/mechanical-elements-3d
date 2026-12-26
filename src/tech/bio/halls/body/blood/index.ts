// ★ body-blood 「혈액형과 수혈」 — 북쪽 작업대 마당(겉모습) + 전용 장면 체험.
// 세 단계: 1 표지 알아보기(네 혈액형 완성) · 2 섞어 보기(주는 피톨·받는 사람·예상) · 3 모두 찾기(엉기지 않는 피톨 모두 + 실제 병원의 원칙).
// 규칙은 sim.ts, 장면은 scene.ts, 글은 data.ts 의 BLOOD. 단계 칸은 열 때 모두 짓고 보임만 바꾼다 — 단계를 오가도 맞춘 것이 남고, 누르고 있던 단추가 사라지지 않는다.
// 개발 중에는 window.__bodyBlood 로 상태를 읽고 fast 로 시간을 빠르게 돌린다(검증 스크립트).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, btn, el, ensureCss, holdLamp, infoInto, resultLine, B_COLOR } from '../common';
import { BLOOD, STATIONS, TYPES, UI, fill } from '../data';
import { type Slot, YARD_X } from '../zone';
import { noteEl } from '../../../../shared/note';
import { warmIsolated } from '../../../../soc/halls/warm';
import { Multi, PAINTED, type Seg, addRow, paintAll, pickSeg } from '../kit';
import { ORIGIN, buildBloodScene, yardG, type BloodScene } from './scene';
import { clumps, hasAnti, hasMark, meets } from './sim';

const T = STATIONS['body-blood'];
const NAMES = TYPES.map((t) => fill(BLOOD.type, { 형: t }));
const mark = (k: number): string => fill(BLOOD.mark, { 표지: TYPES[k]! });
const anti = (k: number): string => fill(BLOOD.anti, { 표지: TYPES[k]! });
/** 3단계의 받는 사람(혈액형 번호): 쉬움 하나, 보통 둘 */
const TAKERS = [[0], [1, 2]];
const GOAL = [3, 5];
const MIX = 2.6;

/** 마당 겉모습 + 전시대 */
export function buildBloodYard(c: Ctx, s: Slot, tags: TagBag): Part {
  const yard = paintAll(yardG());
  yard.translate(YARD_X, 0, -7.25);
  PAINTED.list.push(yard);
  c.kit.collider.addBox(YARD_X, -7.25, 1.85, 0.7);
  tags.add(T.title, [YARD_X, 0.52, -6.62], { yaw: s.yaw, color: B_COLOR });

  const scene = buildBloodScene(c);
  c.kit.root.add(scene.group);
  const exp = new BloodExp(scene, c.kit.root);
  let frames = 0;
  let gone = false;
  c.kit.station({ id: s.id, title: T.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.5, verb: T.verb, experience: exp, desc: T.desc });
  return {
    update() {
      // 미리 짓기: 두 번 그려 그림자 셰이더까지 엮어 둔다
      if (frames < 40) {
        frames++;
        if ((frames === 3 || frames === 40) && !exp.isOpen()) warmIsolated(c.kit, scene.group, { pos: [ORIGIN.x, 2.6, ORIGIN.z + 8], target: [ORIGIN.x, 1.6, ORIGIN.z] }, () => !gone && !exp.isOpen());
      }
    },
    dispose() {
      gone = true;
      exp.exit();
    }
  };
}

class BloodExp implements Experience {
  private x: ExperienceCtx | null = null;
  private hosts: HTMLElement[] = [];
  private stageSeg: Seg | null = null;
  private res: ReturnType<typeof resultLine> | null = null;
  private resultBox: HTMLElement | null = null;
  private help: HTMLElement | null = null;
  private tableBtn: HTMLButtonElement | null = null;
  private stage = 0;
  private easy = true;
  private open = false; // 보통에서 표를 열었나
  private done = [false, false, false];
  private demo = false;
  /** 시범이 끝까지 가서 답이 차 있나 — 다음 조작 때 비운다(한 번만 눌러 「마침」이 되지 않게) */
  private demoLeft = false;
  private t = 0;
  private timers: { at: number; fn: () => void }[] = [];
  /** 섞는 중(초, −1 = 아님)과 섞은 뒤인가 */
  private busy = -1;
  private mixed = false;
  // 1단계
  private type = 0;
  private made = [false, false, false, false];
  private typeSeg: Seg | null = null;
  private parts = new Multi([mark(0), mark(1), anti(0), anti(1)], () => this.hand(), () => this.changed1());
  private left1: HTMLElement | null = null;
  // 2단계
  private give = 1;
  private take = 0;
  private giveSeg: Seg | null = null;
  private takeSeg: Seg | null = null;
  private guess = new Multi(BLOOD.guesses, () => this.hand(), () => this.unmix(), true);
  private pairs = new Set<string>();
  private left2: HTMLElement | null = null;
  // 3단계
  private who = 0; // 받는 사람 칸(0·1)
  private whoSeg: Seg | null = null;
  private last = 0; // 창에 보이는 피톨
  private picks = [0, 1].map((w) => new Multi(NAMES, () => this.hand(), () => this.changed3(w)));
  private rules = [0, 1].map(() => new Multi(NAMES, () => this.hand(), () => this.ruled(), true));
  private boxes: HTMLElement[] = [];
  private found = [false, false];
  private ruleOk = [false, false];
  /** 검증용 시간 배속(개발 중만) */
  fast = 1;

  constructor(private s: BloodScene, private root: THREE.Object3D) {
    if (import.meta.env.DEV) (window as unknown as { __bodyBlood?: BloodExp }).__bodyBlood = this;
  }

  state(): Record<string, unknown> {
    return {
      open: !!this.x,
      stage: this.stage,
      easy: this.easy,
      done: [...this.done],
      demo: this.demo,
      busy: this.busy >= 0 || this.timers.length > 0,
      type: this.type,
      made: [...this.made],
      parts: [...this.parts.on],
      pairs: this.pairs.size,
      found: [...this.found],
      picks: this.picks.map((p) => p.list),
      ruleOk: [...this.ruleOk],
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
      this.fresh();
    });
    this.stageSeg = pickSeg(p, '', BLOOD.stages, 'stage', (i) => {
      this.stopDemo();
      this.go(i);
    });
    const rule = el('p', 'mk-exp-note');
    rule.append(noteEl(BLOOD.rule), ' ', noteEl(BLOOD.real));
    this.help = el('p', 'mk-exp-note');
    this.tableBtn = btn(BLOOD.table[0]!, 'table', () => {
      this.open = !this.open;
      this.draw();
    });
    p.body.append(rule, this.help);
    addRow(p, this.tableBtn);
    // 단계 칸 셋을 한꺼번에 짓는다
    this.hosts = [0, 1, 2].map((i) => {
      const h = p.body.appendChild(el('div', 'bd-host'));
      h.appendChild(el('p', '', BLOOD.how[i]!));
      return h;
    });
    /** 창 도우미가 p.body 끝에 붙인 것을 칸으로 옮긴다 */
    const seg = (h: HTMLElement, title: string, labels: string[], key: string, at: number, on: (i: number) => void): Seg => {
      const n0 = p.body.childElementCount;
      const r = pickSeg(p, title, labels, key, (i) => (this.hand(), on(i)), at);
      while (p.body.childElementCount > n0) h.appendChild(p.body.children[n0]!);
      return r;
    };
    const row = (h: HTMLElement, ...b: HTMLElement[]): void => {
      const r = el('div', 'bd-row');
      r.append(...b);
      h.appendChild(r);
    };
    const [h0, h1, h2] = this.hosts as [HTMLElement, HTMLElement, HTMLElement];
    this.typeSeg = seg(h0, BLOOD.pickType, NAMES, 'type', 0, (i) => this.setType(i));
    this.parts.ui(h0, BLOOD.have, 'part');
    row(h0, btn(UI.check, 'check1', () => (this.hand(), this.judge1()), 'mk-btn mk-btn-primary'));
    this.left1 = h0.appendChild(el('p', 'bd-state'));

    this.giveSeg = seg(h1, BLOOD.give, NAMES, 'give', 1, (i) => ((this.give = i), this.pairChanged()));
    this.takeSeg = seg(h1, BLOOD.take, NAMES, 'take', 0, (i) => ((this.take = i), this.pairChanged()));
    this.guess.ui(h1, BLOOD.guess, 'guess');
    row(h1, btn(BLOOD.mix, 'mix', () => (this.hand(), this.mix()), 'mk-btn mk-btn-primary'));
    this.left2 = h1.appendChild(el('p', 'bd-state'));

    // 받는 사람 칸: 쉬움은 하나라 단추 대신 글로
    const w0 = h2.appendChild(el('div'));
    this.whoSeg = seg(w0, BLOOD.take, TAKERS[1]!.map((q) => NAMES[q]!), 'who', 0, (i) => this.setWho(i));
    this.boxes = [w0];
    [0, 1].forEach((w) => {
      const b = h2.appendChild(el('div', 'bd-host'));
      this.picks[w]!.ui(b, BLOOD.set, `set${w}_`);
      row(b, btn(UI.check, `check3_${w}`, () => (this.hand(), this.judge3()), 'mk-btn mk-btn-primary'));
      this.rules[w]!.ui(b, BLOOD.rulePick, `rule${w}_`, [3, 1, 0, 2]);
      this.boxes.push(b);
    });

    this.res = resultLine(p.body);
    addRow(p, btn(UI.demo, 'demo', () => this.startDemo()), btn(UI.reset, 'reset', () => this.resetAll()));
    this.resultBox = el('div');
    p.body.appendChild(this.resultBox);
    p.text(BLOOD.words);
    p.text(T.desc);
    const n = el('p', 'mk-exp-note');
    n.append(noteEl(BLOOD.drops), ' ', noteEl(BLOOD.only), ' ', noteEl('simple'));
    p.body.appendChild(n);
    infoInto(p, T, B_COLOR);
    this.stage = 0;
    this.fresh();
  }

  exit(): void {
    if (!this.x) return;
    holdLamp(this.root, false);
    this.s.group.visible = false;
    this.x = null;
    this.hosts = [];
    this.boxes = [];
    this.res = null;
    this.resultBox = this.help = this.left1 = this.left2 = null;
    this.tableBtn = null;
    this.stageSeg = this.typeSeg = this.giveSeg = this.takeSeg = this.whoSeg = null;
    this.timers = [];
    this.demo = false;
    this.busy = -1;
  }

  private view(): void {
    const x = this.x;
    if (!x) return;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.65 : 1.25;
    x.focus({ pos: [ORIGIN.x, 1.95 + 0.4 * k, ORIGIN.z + 4.1 * k], target: [ORIGIN.x, 1.95, ORIGIN.z - 0.1] }, 0.8);
    x.setOrbitLimits(1.6, 9);
  }

  private after(sec: number, fn: () => void): void {
    this.timers.push({ at: this.t + sec, fn });
  }

  // ───── 처음 꼴 ─────

  /** 모든 단계를 처음부터(열 때·난이도를 바꿀 때) */
  private fresh(): void {
    this.demo = this.demoLeft = false;
    this.timers = [];
    this.done = [false, false, false];
    this.open = false;
    if (this.resultBox) this.resultBox.innerHTML = '';
    for (let i = 0; i < 3; i++) this.clearStage(i);
    this.stageLabels();
    this.go(this.stage);
  }
  private resetAll(): void {
    this.stage = 0;
    this.fresh();
  }
  /** 단계 하나를 처음 꼴로 */
  private clearStage(i: number): void {
    this.busy = -1;
    this.mixed = false;
    if (i === 0) {
      this.type = 0;
      this.made = [false, false, false, false];
      this.typeSeg?.set(0);
      this.parts.clear();
    } else if (i === 1) {
      this.give = 1;
      this.take = 0;
      this.giveSeg?.set(1);
      this.takeSeg?.set(0);
      this.guess.clear();
      this.pairs.clear();
    } else {
      this.who = 0;
      this.last = this.takers()[0]!;
      this.prev = [];
      this.whoSeg?.set(0);
      this.found = [false, false];
      this.ruleOk = [false, false];
      for (const q of [...this.picks, ...this.rules]) q.clear();
    }
  }
  private go(i: number): void {
    this.stage = i;
    this.busy = -1;
    this.mixed = false;
    this.stageSeg?.set(i);
    this.hosts.forEach((h, k) => h.classList.toggle('bd-hide', k !== i));
    this.res?.set('', '');
    this.s.mix(false);
    this.draw();
    this.view();
  }

  private stageLabels(): void {
    this.stageSeg?.el.querySelectorAll('button').forEach((b, i) => (b.textContent = this.done[i] ? `${BLOOD.stages[i]} · ${BLOOD.done}` : BLOOD.stages[i]!));
  }

  /** 시범이 돌고 있거나 막 끝났으면 그 단계를 처음부터 */
  private stopDemo(): void {
    if (!this.demo && !this.demoLeft) return;
    this.demo = this.demoLeft = false;
    this.timers = [];
    this.clearStage(this.stage);
    this.draw();
  }
  private hand(): void {
    this.stopDemo();
    this.res?.set('', '');
  }

  private takers(): number[] {
    return TAKERS[this.easy ? 0 : 1]!;
  }
  private taker(): number {
    return this.takers()[this.who]!;
  }

  // ───── 글·장면 맞추기 ─────

  private draw(): void {
    const st = this.stage;
    if (this.help) this.help.textContent = fill((this.easy ? BLOOD.easys : BLOOD.normals)[st]!, { 형: TYPES[this.taker()]! });
    this.tableBtn?.classList.toggle('bd-hide', this.easy);
    if (this.tableBtn) this.tableBtn.textContent = BLOOD.table[this.open ? 1 : 0]!;
    const rest = NAMES.filter((_, i) => !this.made[i]);
    if (this.left1) this.left1.textContent = rest.length ? fill(BLOOD.left, { 수: rest.join(', ') }) : '';
    if (this.left2) this.left2.textContent = this.pairLine();
    this.boxes[0]?.classList.toggle('bd-hide', this.easy);
    [0, 1].forEach((w) => this.boxes[w + 1]?.classList.toggle('bd-hide', w !== this.who));
    const g = st === 0 ? this.type : st === 1 ? this.give : this.last;
    const r = st === 1 ? this.take : st === 2 ? this.taker() : this.type;
    const on = this.parts.on;
    this.s.show({
      stage: st,
      marks: st === 0 ? [on[0]!, on[1]!] : [hasMark(g, 0), hasMark(g, 1)],
      antis: st === 0 ? [on[2]!, on[3]!] : [hasAnti(r, 0), hasAnti(r, 1)],
      link: st === 0 || !this.mixed ? [] : meets(g, r),
      give: g,
      take: r,
      rows: TYPES.map((_, i) => this.easy || this.open || (st === 0 && this.made[i]!))
    });
  }

  // ───── 1 표지 알아보기 ─────

  private setType(i: number): void {
    this.type = i;
    this.typeSeg?.set(i);
    this.parts.clear();
    // 이미 완성한 혈액형은 맞춘 것을 그대로 보여 준다
    if (this.made[i]) for (let k = 0; k < 2; k++) this.parts.set(hasMark(i, k) ? k : k + 2, true);
    this.draw();
  }
  private changed1(): void {
    this.draw();
  }
  private judge1(): void {
    const on = this.parts.on;
    const v = (k: number): Record<string, string> => ({ 형: TYPES[this.type]!, 표지: TYPES[k]! });
    for (let k = 0; k < 2; k++) if (hasMark(this.type, k) && !on[k]) return void this.res?.set('bad', fill(BLOOD.need, v(k)));
    for (let k = 0; k < 2; k++) if (!hasMark(this.type, k) && on[k]) return void this.res?.set('bad', fill(BLOOD.extra, v(k)));
    for (let k = 0; k < 2; k++) if (on[k] && on[k + 2]) return void this.res?.set('bad', fill(BLOOD.self, v(k)));
    for (let k = 0; k < 2; k++) if (hasAnti(this.type, k) && !on[k + 2]) return void this.res?.set('bad', fill(BLOOD.needAnti, v(k)));
    this.made[this.type] = true;
    this.draw();
    const rest = NAMES.filter((_, i) => !this.made[i]);
    const ok = fill(BLOOD.made, v(0));
    if (rest.length) this.res?.set('info', ok + fill(BLOOD.left, { 수: rest.join(', ') }));
    else this.succeed(0, ok + BLOOD.s1ok);
  }

  // ───── 2 섞어 보기 ─────

  private goal(): number {
    return GOAL[this.easy ? 0 : 1]!;
  }
  private kinds(): boolean[] {
    const l = [...this.pairs].map((q) => clumps(Number(q[0]), Number(q[1])));
    return [l.includes(true), l.includes(false)];
  }
  private pairLine(): string {
    const n = this.pairs.size;
    const k = this.kinds();
    const more = n >= this.goal() - 1 && !k.every(Boolean) ? ` — ${BLOOD.needKind[k[0] ? 1 : 0]}` : '';
    return fill(BLOOD.count, { 수: n, 모두: this.goal() }) + more;
  }
  private unmix(): void {
    this.busy = -1;
    this.mixed = false;
    this.s.mix(false);
    this.draw();
  }
  private pairChanged(): void {
    this.giveSeg?.set(this.give);
    this.takeSeg?.set(this.take);
    this.guess.clear();
    this.unmix();
  }
  private mix(): void {
    if (this.guess.one < 0) return void this.res?.set('info', BLOOD.guessFirst);
    this.mixed = true;
    this.draw();
    this.s.mix(true);
    this.busy = 0;
    this.res?.set('info', BLOOD.mixing);
  }
  private why(g: number, r: number): string {
    const m = meets(g, r);
    if (m.length) return fill(BLOOD.clump, { 항: m.map(anti).join('와 '), 표: m.map(mark).join('와 ') });
    if (g === r) return BLOOD.same;
    return hasMark(g, 0) || hasMark(g, 1) ? BLOOD.noAnti : BLOOD.noMark;
  }
  private mixedDone(): void {
    this.busy = -1;
    if (this.stage !== 1) return;
    const yes = clumps(this.give, this.take);
    const line = this.why(this.give, this.take);
    if ((this.guess.one === 0) !== yes) {
      this.guess.mark(this.guess.one, 'bad');
      return void this.res?.set('bad', BLOOD.wrong + line + BLOOD.arrow);
    }
    this.guess.mark(this.guess.one, 'good');
    const id = `${this.give}${this.take}`;
    const again = this.pairs.has(id);
    this.pairs.add(id);
    this.draw();
    if (this.pairs.size >= this.goal() && this.kinds().every(Boolean)) return this.succeed(1, `${BLOOD.right}${line} ${fill(BLOOD.s2ok, { 수: this.pairs.size })}`);
    this.res?.set('info', BLOOD.right + line + (again ? BLOOD.again : ''));
  }

  // ───── 3 모두 찾기 ─────

  private setWho(i: number): void {
    this.who = i;
    this.whoSeg?.set(i);
    this.prev = this.picks[i]!.list;
    this.last = this.prev[0] ?? this.taker();
    this.unmix();
  }
  private changed3(w: number): void {
    const l = this.picks[w]!.list;
    // 방금 켠 것을 창에 보인다
    const add = l.find((q) => !this.prev.includes(q));
    this.prev = l;
    if (add !== undefined) this.last = add;
    // 고른 것이 바뀌면 원칙도 다시 고른다
    this.found[w] = this.ruleOk[w] = false;
    this.rules[w]!.clear();
    this.unmix();
  }
  private prev: number[] = [];
  private play(type: number): void {
    this.last = type;
    this.mixed = true;
    this.draw();
    this.s.mix(true);
  }
  private judge3(): void {
    const w = this.who;
    const r = this.taker();
    const l = this.picks[w]!.list;
    if (!l.length) return void this.res?.set('info', BLOOD.setNone);
    const bad = l.find((q) => clumps(q, r));
    for (const q of l) this.picks[w]!.mark(q, clumps(q, r) ? 'bad' : 'good');
    if (bad !== undefined) {
      this.play(bad);
      const m = meets(bad, r);
      return void this.res?.set('bad', fill(BLOOD.setBad, { 형: TYPES[bad]!, 항: m.map(anti).join('와 '), 표: m.map(mark).join('와 ') }));
    }
    this.play(l[l.length - 1]!);
    const miss = TYPES.map((_, i) => i).filter((q) => !clumps(q, r) && !l.includes(q));
    if (miss.length) {
      const hint = miss.includes(r) ? BLOOD.hintSame : !hasAnti(r, 0) && !hasAnti(r, 1) ? BLOOD.hintNoAnti : BLOOD.hintNoMark;
      return void this.res?.set('info', BLOOD.setMore + hint);
    }
    this.found[w] = true;
    if (this.ruleOk[w]) return this.ruled();
    this.res?.set('info', BLOOD.setOk);
  }
  private ruled(): void {
    const w = this.who;
    const i = this.rules[w]!.one;
    if (i < 0) {
      this.ruleOk[w] = false;
      return;
    }
    if (!this.found[w]) {
      this.rules[w]!.clear();
      return void this.res?.set('info', BLOOD.setFirst);
    }
    const r = this.taker();
    this.ruleOk[w] = i === r;
    this.rules[w]!.mark(i, i === r ? 'good' : 'bad');
    if (i !== r) return void this.res?.set('bad', clumps(i, r) ? BLOOD.ruleBad : BLOOD.ruleBadNone);
    if (this.takers().every((_, k) => this.found[k] && this.ruleOk[k])) return this.succeed(2, BLOOD.ruleOk + BLOOD.s3ok);
    this.res?.set('info', BLOOD.ruleOk + BLOOD.nextTaker);
  }

  private succeed(stage: number, text: string): void {
    this.res?.set('ok', text);
    if (this.demo) {
      this.demo = false;
      this.demoLeft = true;
      this.timers = [];
      return;
    }
    this.done[stage] = true;
    this.stageLabels();
    const b = this.resultBox;
    if (!b || b.childElementCount || !this.done.every(Boolean)) return;
    b.appendChild(el('div', 'bd-res ok', BLOOD.result));
  }

  // ───── 시범(지금 단계) ─────

  private startDemo(): void {
    this.timers = [];
    this.clearStage(this.stage);
    this.s.mix(false);
    this.draw();
    this.demoLeft = false;
    this.demo = true;
    const st = this.stage;
    this.res?.set('info', BLOOD.demo[st]!);
    let a = 1.2;
    const act = (gap: number, f: () => void): void => {
      this.after(a, f);
      a += gap;
    };
    if (st === 0) {
      for (let i = 0; i < 4; i++) {
        act(0.7, () => this.setType(i));
        for (let k = 0; k < 2; k++) act(0.7, () => (this.parts.set(hasMark(i, k) ? k : k + 2, true), this.draw()));
        act(1.8, () => this.judge1());
      }
    } else if (st === 1) {
      const list = this.easy ? [[1, 0], [3, 0], [0, 3]] : [[1, 0], [3, 0], [0, 3], [2, 2], [2, 1]];
      for (const [g, r] of list as [number, number][]) {
        act(1.1, () => ((this.give = g), (this.take = r), this.pairChanged()));
        act(0.9, () => this.guess.set(clumps(g, r) ? 0 : 1, true));
        act(MIX + 2.4, () => this.mix());
      }
    } else {
      this.takers().forEach((r, w) => {
        act(0.9, () => this.setWho(w));
        TYPES.forEach((_, q) => {
          if (!clumps(q, r)) act(0.8, () => (this.picks[w]!.set(q, true), (this.last = q), this.draw()));
        });
        act(3, () => this.judge3());
        act(2.6, () => (this.rules[w]!.set(r, true), this.ruled()));
      });
    }
  }

  // ───── 매 틀 ─────

  update(dt0: number): void {
    if (!this.x) return;
    const dt = Math.min(0.05, dt0) * this.fast;
    this.t += dt;
    if (this.busy >= 0) {
      this.busy += dt;
      if (this.busy >= MIX) this.mixedDone();
    }
    const due = this.timers.filter((q) => q.at <= this.t);
    if (due.length) {
      this.timers = this.timers.filter((q) => q.at > this.t);
      for (const q of due.sort((a, b) => a.at - b.at)) q.fn();
    }
    this.s.update(dt, this.t);
  }
}

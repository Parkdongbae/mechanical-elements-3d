// ★ gene-recomb 「자르고 잇기」 — 북쪽 작업대 마당(겉모습) + 전용 장면 체험.
// 세 단계: 1 끝 맞춰 보기(튀어나온 글자의 짝과 같은 끝을 만드는 효소) · 2 자르고 잇기(효소 고르기 → 자르기 → 맞대기 → 이음 효소 → 흔들어 보기) · 3 세균에 넣기.
// 결과는 sim.ts 가 글자 차례에서 셈하고, 장면은 scene.ts, 글은 data.ts 의 RECOMB. 단계 칸은 열 때 모두 짓고 보임만 바꾼다 — 단계를 오가도 맞춘 것이 남고, 누르던 단추가 사라지지 않는다.
// 개발 중에는 window.__geneRecomb 로 상태를 읽고 fast 로 시간을 빠르게 돌린다(검증 스크립트).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, btn, el, ensureCss, holdLamp, infoInto, resultLine, B_COLOR } from '../common';
import { RECOMB as B, STATIONS, UI, fill } from '../data';
import { type Slot, YARD_X } from '../zone';
import { noteEl } from '../../../../shared/note';
import { warmIsolated } from '../../../../soc/halls/warm';
import { Letters, Multi, PAINTED, type Seg, addRow, paintAll, pickSeg } from '../kit';
import { BASES, LETTER_COL, PAIR, paired } from '../dna';
import { ORIGIN, type RecombScene, buildRecombScene, yardG } from './scene';
import { MOLS, REC, cutDonor, cutRing, endOf, endsMatch, grows, stuckOut } from './sim';

const T = STATIONS['gene-recomb'];
/** 1단계에서 끝을 만든 효소(쉬움·보통) */
const FIRST = [0, 1];
/** 단추에 보이는 효소 이름: 색 이름 + 알아보는 차례(막대 = 자르는 자리) */
const enzName = (e: number): string => [B.enz[e]!, REC[e]![0]! + '|' + REC[e]!.slice(1)].join(' ');

/** 마당 겉모습 + 전시대 */
export function buildRecombYard(c: Ctx, s: Slot, tags: TagBag): Part {
  const yard = paintAll(yardG());
  yard.translate(YARD_X, 0, -7.25);
  PAINTED.list.push(yard);
  c.kit.collider.addBox(YARD_X, -7.25, 1.9, 0.7);
  tags.add(T.title, [YARD_X, 0.52, -6.62], { yaw: s.yaw, color: B_COLOR });

  const scene = buildRecombScene(c);
  c.kit.root.add(scene.group);
  const exp = new RecombExp(scene, c.kit.root);
  let frames = 0;
  let gone = false;
  c.kit.station({ id: s.id, title: T.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.6, verb: T.verb, experience: exp, desc: T.desc });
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
      const w = window as unknown as { __geneRecomb?: RecombExp };
      if (import.meta.env.DEV && w.__geneRecomb === exp) delete w.__geneRecomb;
    }
  };
}

class RecombExp implements Experience {
  private x: ExperienceCtx | null = null;
  private hosts: HTMLElement[] = [];
  private stageSeg: Seg | null = null;
  private res: ReturnType<typeof resultLine> | null = null;
  private resultBox: HTMLElement | null = null;
  private help: HTMLElement | null = null;
  private stage = 0;
  private easy = true;
  private done = [false, false, false];
  private demo = false;
  /** 시범이 끝까지 가서 답이 차 있나 — 다음 조작 때 비운다(한 번만 눌러 「마침」이 되지 않게) */
  private demoLeft = false;
  private t = 0;
  /** 앞 장을 그린 때(ms). 0 = 막 열었다 */
  private last = 0;
  private timers: { at: number; fn: () => void }[] = [];
  // 1단계
  private let1 = new Letters(4, BASES, () => this.hand(), () => this.show());
  private enz1 = new Multi([0, 1, 2].map(enzName), () => this.hand(), () => this.show(), true);
  private ok1 = false;
  // 2단계
  private donor = new Multi([0, 1, 2].map(enzName), () => this.hand(), () => this.fresh2(), true);
  private ring = new Multi([0, 1, 2].map(enzName), () => this.hand(), () => this.fresh2(), true);
  private cut = false;
  private place: 0 | 1 | 2 = 0;
  private glued = false;
  private ok2 = false;
  private seqBox: HTMLElement | null = null;
  // 3단계
  private what = new Multi(B.whats, () => this.hand(), () => this.stop3(), true);
  private where = new Multi(B.wheres, () => this.hand(), () => this.stop3(), true);
  private run = false;
  private judged = false;
  private log = [false, false, false];
  /** 검증용 시간 배속(개발 중만) */
  fast = 1;

  constructor(private s: RecombScene, private root: THREE.Object3D) {
    if (import.meta.env.DEV) (window as unknown as { __geneRecomb?: RecombExp }).__geneRecomb = this;
  }

  state(): Record<string, unknown> {
    return {
      open: !!this.x,
      stage: this.stage,
      easy: this.easy,
      done: [...this.done],
      demo: this.demo,
      busy: this.timers.length > 0 || (this.run && !this.judged),
      letters: [...this.let1.pick],
      enz1: this.enz1.one,
      donor: this.donor.one,
      ring: this.ring.one,
      cut: this.cut,
      place: this.place,
      glued: this.glued,
      links: this.s.links(),
      grown: this.s.grown(),
      log: [...this.log],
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
    this.stageSeg = pickSeg(p, '', B.stages, 'stage', (i) => {
      this.stopDemo();
      this.go(i);
    });
    this.help = el('p', 'mk-exp-note');
    p.body.append(this.help);
    this.hosts = [0, 1, 2].map((i) => {
      const h = p.body.appendChild(el('div', 'gn-host'));
      h.appendChild(el('p', '', B.how[i]!));
      return h;
    });
    const row = (h: HTMLElement, ...b: HTMLElement[]): void => {
      const r = el('div', 'gn-row');
      r.append(...b);
      h.appendChild(r);
    };
    const act = (h: HTMLElement, t: string, k: string, f: () => void, main = false): HTMLButtonElement => {
      const b = btn(t, k, () => (this.hand(), f()), main ? 'mk-btn mk-btn-primary' : 'mk-btn');
      row(h, b);
      return b;
    };
    const [h0, h1, h2] = this.hosts as [HTMLElement, HTMLElement, HTMLElement];
    this.let1.ui(h0, 'let');
    this.enz1.ui(h0, B.same, 'enz');
    act(h0, UI.check, 'check1', () => this.judge1(), true);

    this.seqBox = h1.appendChild(el('div', 'gn-seqs'));
    this.donor.ui(h1, B.donor, 'donor');
    this.ring.ui(h1, B.ring, 'ring');
    act(h1, B.cut, 'cut', () => this.doCut(), true);
    row(h1, btn(B.place, 'place', () => (this.hand(), this.doPlace())), btn(B.glue, 'glue', () => (this.hand(), this.doGlue())));
    act(h1, B.shake, 'shake', () => this.doShake());

    this.what.ui(h2, B.what, 'what');
    this.where.ui(h2, B.where, 'where');
    act(h2, B.grow, 'grow', () => this.doGrow(), true);

    this.res = resultLine(p.body);
    addRow(p, btn(UI.demo, 'demo', () => this.startDemo()), btn(UI.reset, 'reset', () => this.resetAll()));
    this.resultBox = el('div');
    p.body.appendChild(this.resultBox);
    p.text(B.words);
    p.text(T.desc);
    const n = el('p', 'mk-exp-note');
    n.append(noteEl(B.rule), ' ', noteEl(B.letters), ' ', noteEl(B.size), ' ', noteEl(B.only));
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
    this.res = null;
    this.resultBox = this.help = this.seqBox = null;
    this.stageSeg = null;
    this.last = 0;
    this.timers = [];
    this.demo = this.demoLeft = false;
    this.run = false;
  }

  private view(): void {
    const x = this.x;
    if (!x) return;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.4 : 1.25;
    x.focus({ pos: [ORIGIN.x, 1.95 + 0.25 * k, ORIGIN.z + 4.2 * k], target: [ORIGIN.x, 1.95, ORIGIN.z - 0.1] }, 0.8);
    x.setOrbitLimits(1.6, 9);
  }

  private after(sec: number, fn: () => void): void {
    this.timers.push({ at: this.t + sec, fn });
  }
  private get mol(): (typeof MOLS)[number] {
    return MOLS[this.easy ? 0 : 1]!;
  }
  private get e1(): number {
    return FIRST[this.easy ? 0 : 1]!;
  }

  // ───── 처음 꼴 ─────

  private fresh(): void {
    this.demo = this.demoLeft = false;
    this.timers = [];
    this.done = [false, false, false];
    if (this.resultBox) this.resultBox.innerHTML = '';
    for (let i = 0; i < 3; i++) this.clearStage(i);
    // 쉬움은 효소가 둘이다
    for (const h of this.hosts) h.querySelectorAll<HTMLElement>('[data-k="enz2"],[data-k="donor2"],[data-k="ring2"]').forEach((b) => b.classList.toggle('gn-hide', this.easy));
    const out = stuckOut(this.e1);
    for (let i = 0; i < 4; i++) this.let1.name(i, fill(B.row, { 수: B.nth[i]!, 가: out[i]! }));
    this.drawSeq();
    this.stageLabels();
    this.go(this.stage);
  }
  private resetAll(): void {
    this.stage = 0;
    this.fresh();
  }
  private clearStage(i: number): void {
    if (i === 0) {
      this.let1.clear();
      this.enz1.clear();
      this.ok1 = false;
    } else if (i === 1) {
      this.donor.clear();
      this.ring.clear();
      this.cut = this.glued = this.ok2 = false;
      this.place = 0;
    } else {
      this.what.clear();
      this.where.clear();
      this.run = this.judged = false;
      this.log = [false, false, false];
    }
  }
  private go(i: number): void {
    this.stage = i;
    this.stageSeg?.set(i);
    this.hosts.forEach((h, k) => h.classList.toggle('gn-hide', k !== i));
    if (this.help) this.help.textContent = (this.easy ? B.easys : B.normals)[i]!;
    this.run = this.judged = false;
    this.res?.set('', '');
    this.s.setStage(i, this.easy);
    this.show();
    this.view();
  }
  private stageLabels(): void {
    this.stageSeg?.el.querySelectorAll('button').forEach((b, i) => (b.textContent = this.done[i] ? `${B.stages[i]} · ${B.done}` : B.stages[i]!));
  }
  private stopDemo(): void {
    if (!this.demo && !this.demoLeft) return;
    this.demo = this.demoLeft = false;
    this.timers = [];
    this.clearStage(this.stage);
    this.show();
  }
  private hand(): void {
    this.stopDemo();
    this.res?.set('', '');
  }

  /** 두 디엔에이의 글자를 창에도 보여 준다(좁은 화면에서도 읽고 찾을 수 있게). 색 밑줄 = 유전자·꼭 필요한 자리 */
  private drawSeq(): void {
    const h = this.seqBox;
    if (!h) return;
    h.textContent = '';
    const m = this.mol;
    const line = (title: string, seq: string, [a, b]: [number, number], col: string): void => {
      h.appendChild(el('div', 'gn-sec', title));
      const d = el('div', 'gn-seq');
      [...seq].forEach((q, i) => {
        const e = el('i', '', q);
        e.style.color = '#fff';
        e.style.background = `#${LETTER_COL[BASES.indexOf(q as 'A')]!.toString(16).padStart(6, '0')}`;
        if (i >= a && i < b) e.style.boxShadow = `0 4px 0 ${col}`;
        d.appendChild(e);
      });
      h.appendChild(d);
    };
    line(B.tagDonor, m.donor, m.gene, '#35a060');
    line(B.tagRing, m.ring, m.ori, '#a97be0');
  }

  private show(): void {
    if (this.stage === 0) this.s.one(this.e1, this.let1.pick.map((k) => BASES[k] ?? ''), this.ok1);
    else if (this.stage === 1) this.s.two({ de: this.donor.one, re: this.ring.one, cut: this.cut, place: this.place, glued: this.glued });
    else this.s.three(this.what.one, this.where.one, this.run, this.log);
    if (this.stage === 0 && this.ok1 && !this.right1()) {
      // 맞춘 뒤에 글자나 효소를 바꾸면 다시 떨어진다
      this.ok1 = false;
      this.show();
    }
  }

  // ───── 1 끝 맞춰 보기 ─────

  private right1(): boolean {
    const o = stuckOut(this.e1);
    return this.let1.pick.every((k, i) => k >= 0 && paired(BASES[k]!, o[i]!)) && this.enz1.one >= 0 && endOf(this.enz1.one) === this.let1.pick.map((k) => BASES[k]).join('');
  }
  private judge1(): void {
    const o = stuckOut(this.e1);
    const p = this.let1.pick;
    const none = p.indexOf(-1);
    if (none >= 0) return void this.res?.set('info', fill(B.empty, { 수: B.nth[none]! }));
    const bad = p.findIndex((k, i) => !paired(BASES[k]!, o[i]!));
    p.forEach((k, i) => this.let1.mark(i, paired(BASES[k]!, o[i]!) ? 'good' : 'bad'));
    if (bad >= 0) return void this.res?.set('bad', fill(B.badLetter, { 수: B.nth[bad]!, 가: o[bad]!, 나: PAIR[o[bad]!]! }));
    const e = this.enz1.one;
    if (e < 0) return void this.res?.set('info', B.enzFirst);
    const mine = p.map((k) => BASES[k]).join('');
    if (endOf(e) !== mine) {
      this.enz1.mark(e, 'bad');
      return void this.res?.set('bad', fill(B.enzBad, { 효소: B.enz[e]!, 끝: endOf(e), 글: mine }));
    }
    this.enz1.mark(e, 'good');
    this.ok1 = true;
    this.show();
    this.succeed(0, B.s1ok);
  }

  // ───── 2 자르고 잇기 ─────

  /** 효소를 바꾸면 자르기 전으로 */
  private fresh2(): void {
    this.cut = this.glued = this.ok2 = false;
    this.place = 0;
    this.show();
  }
  private doCut(): void {
    if (this.ok2) return void this.res?.set('info', B.s2done);
    if (this.cut) return void this.res?.set('info', B.cutAgain);
    const [d, r] = [this.donor.one, this.ring.one];
    if (d < 0 || r < 0) return void this.res?.set('info', B.pickEnz);
    this.cut = true;
    this.show();
    const a = cutDonor(this.mol, d).kind;
    if (a !== 'ok') {
      this.donor.mark(d, 'bad');
      return void this.res?.set('bad', B[a]);
    }
    if (cutRing(this.mol, r).kind !== 'ok') {
      this.ring.mark(r, 'bad');
      return void this.res?.set('bad', B.oriCut);
    }
    this.res?.set('info', B.cutDone);
  }
  /** 자른 것이 쓸 만한가(아니면 그 까닭을 다시 알린다) */
  private usable(): boolean {
    const a = cutDonor(this.mol, this.donor.one).kind;
    const why = a !== 'ok' ? B[a] : cutRing(this.mol, this.ring.one).kind !== 'ok' ? B.oriCut : '';
    if (why) this.res?.set('bad', why);
    return !why;
  }
  private doPlace(): void {
    if (this.ok2) return void this.res?.set('info', B.s2done);
    if (!this.cut) return void this.res?.set('info', B.cutFirst);
    if (!this.usable()) return;
    if (this.place === 1) return void this.res?.set('info', this.glued ? B.gluedAgain : B.placedAgain);
    const [d, r] = [this.donor.one, this.ring.one];
    if (!endsMatch(this.mol, d, r)) {
      this.place = 2;
      this.show();
      return void this.res?.set('bad', fill(B.mismatch, { 가: endOf(d), 나: endOf(r) }));
    }
    this.place = 1;
    this.show();
    this.res?.set('info', B.placed);
  }
  private doGlue(): void {
    if (this.ok2) return void this.res?.set('info', B.s2done);
    if (!this.cut) return void this.res?.set('info', B.glueNoCut);
    if (this.glued) return void this.res?.set('info', B.gluedAgain);
    if (!this.usable()) return;
    if (this.place !== 1) {
      this.cut = false;
      this.place = 0;
      this.show();
      return void this.res?.set('bad', B.selfClose);
    }
    this.glued = true;
    this.show();
    this.res?.set('info', B.glued);
  }
  private doShake(): void {
    if (this.place !== 1) return void this.res?.set('info', B.shakeFirst);
    this.s.shake();
    if (!this.glued) {
      this.place = 0;
      this.show();
      return void this.res?.set('bad', B.loose);
    }
    this.ok2 = true;
    this.succeed(1, B.s2ok);
  }

  // ───── 3 세균에 넣기 ─────

  private stop3(): void {
    this.run = this.judged = false;
    this.show();
  }
  private doGrow(): void {
    if (this.what.one < 0 || this.where.one < 0) return void this.res?.set('info', B.pickBoth);
    this.run = this.judged = false;
    this.show();
    this.run = true;
    this.show();
    this.res?.set('info', B.growing);
  }
  private grown(): void {
    this.judged = true;
    const [w, h] = [this.what.one, this.where.one];
    const got = grows(w, h);
    if (!got.germ) return void this.res?.set('bad', B.noGerm);
    this.log[w] = true;
    this.show();
    if (!got.product) {
      if (w === 0 && !this.easy && this.log[2]) return this.succeed(2, B.plain + B.s3ok);
      return void this.res?.set(w === 0 && !this.easy ? 'info' : 'bad', (w === 0 ? B.plain : B.bare) + (w === 0 && !this.easy ? B.needNew : ''));
    }
    if (this.easy) return this.succeed(2, B.works);
    if (this.log[0]) return this.succeed(2, B.works + B.s3ok);
    this.res?.set('info', B.works + B.needPlain);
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
    b.appendChild(el('div', 'gn-res ok', B.result));
  }

  // ───── 시범(지금 단계) ─────

  private startDemo(): void {
    this.timers = [];
    this.clearStage(this.stage);
    this.s.setStage(this.stage, this.easy);
    this.show();
    this.demoLeft = false;
    this.demo = true;
    const st = this.stage;
    this.res?.set('info', st === 2 && !this.easy ? B.demoPlain : B.demo[st]!);
    let a = 1.2;
    const act = (gap: number, f: () => void): void => {
      this.after(a, f);
      a += gap;
    };
    if (st === 0) {
      const o = stuckOut(this.e1);
      for (let i = 0; i < 4; i++) act(0.9, () => (this.let1.set(i, BASES.indexOf(PAIR[o[i]!] as 'A')), this.show()));
      act(1, () => (this.enz1.set(this.e1, true), this.show()));
      act(1, () => this.judge1());
    } else if (st === 1) {
      act(0.9, () => (this.donor.set(0, true), this.fresh2()));
      act(1.2, () => (this.ring.set(0, true), this.fresh2()));
      act(2.6, () => this.doCut());
      act(3, () => this.doPlace());
      act(2.2, () => this.doGlue());
      act(1, () => this.doShake());
    } else {
      for (const w of this.easy ? [2] : [0, 2]) {
        act(0.9, () => (this.what.set(w, true), this.stop3()));
        act(0.9, () => (this.where.set(1, true), this.stop3()));
        act(6.4, () => this.doGrow());
      }
    }
  }

  // ───── 매 틀 ─────

  update(dt0: number): void {
    if (!this.x) return;
    // 본 고리가 주는 dt 는 0.05초에서 잘린다. 화면이 아주 느린 기기(1초에 한두 장)에서는 시범이 첫 글에 수십 초 머무르므로 실제 시계로 잰다(한 장에 0.25초까지)
    const now = performance.now();
    const real = this.last ? (now - this.last) / 1000 : dt0;
    this.last = now;
    const dt = Math.min(0.25, real) * this.fast;
    this.t += dt;
    const due = this.timers.filter((q) => q.at <= this.t);
    if (due.length) {
      this.timers = this.timers.filter((q) => q.at > this.t);
      for (const q of due.sort((a, b) => a.at - b.at)) q.fn();
    }
    this.s.update(dt, this.t);
    if (this.stage === 2 && this.run && !this.judged && this.s.grown() >= 1) this.grown();
  }
}

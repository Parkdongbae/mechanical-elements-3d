// ★ grow-pea 「멘델의 완두 교배」 — 북쪽 완두 마당(겉모습) + 전용 장면 체험.
// 네 단계: 1 순종끼리(부모 고르기 + 예상) · 2 숨은 성질(앞 세대 둥근 씨끼리, 100알) · 3 많이 세기(10 · 100 · 1,000알) · 4 생각 카드.
// 셈은 sim.ts(뽑기), 장면은 scene.ts, 글은 data.ts 의 PEA. 개발 중에는 window.__growPea 로 상태를 읽고 fast 로 시간을 빠르게 돌린다(검증 스크립트).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, btn, el, ensureCss, infoInto, photoStand, resultLine, B_COLOR } from '../common';
import { PEA, STATIONS, UI, fill } from '../data';
import { type Slot, YARD_X } from '../zone';
import { noteEl } from '../../../../shared/note';
import { warmIsolated } from '../../../../soc/halls/warm';
import { PAINTED, type Seg, addRow, boxG, paint, paintAll, pickSeg } from '../kit';
import { furrowG, peaFlowerG, peaG } from '../plants';
import { ORIGIN, benchG, buildPeaScene, flowersG, potAt, type PeaScene } from './scene';
import { COUNTS, FIRST, REPEAT, type Seeds, cross, ratio } from './sim';

const T = STATIONS['grow-pea'];

/** 마당 겉모습 + 전시대 */
export function buildPeaYard(c: Ctx, s: Slot, tags: TagBag): Part {
  // 실험대(화분 둘) 뒤로 완두 두 줄 — 모두 움직이지 않는다
  const out: THREE.BufferGeometry[] = [...benchG(), ...[-1, 1].map((k) => flowersG().translate(...potAt(k)))];
  const bench = paintAll(out);
  bench.translate(YARD_X, 0, -7.25);
  const rows: THREE.BufferGeometry[] = [];
  for (const z of [-9.1, -9.9]) {
    rows.push(furrowG(5.8, 0.6, 1, 0.12).translate(YARD_X, 0, z));
    for (let i = 0; i < 9; i++) {
      const x = YARD_X - 2.56 + i * 0.64;
      rows.push(peaG(1.05, (i % 4) + 1).translate(x, 0.14, z));
      for (const y of [0.55, 0.85]) rows.push(peaFlowerG(1.1, i % 2 ? 0xffffff : 0xf0d8ec).rotateY((i % 3) - 1).translate(x + 0.08, y + (i % 3) * 0.05, z + 0.12));
    }
  }
  PAINTED.list.push(bench, paintAll(rows), paint(0xa9763f, boxG(6.2, 0.05, 0.05, YARD_X, 1.15, -9.1), boxG(6.2, 0.05, 0.05, YARD_X, 1.15, -9.9)));
  c.kit.collider.addBox(YARD_X, -7.25, 1.65, 0.75);
  c.kit.collider.addBox(YARD_X, -9.5, 3.1, 0.8);
  tags.add(T.title, [YARD_X, 0.45, -6.56], { yaw: s.yaw, color: B_COLOR });
  photoStand(c, s, 0, { lx: -2.35, lz: -1.9, y: 1.5, width: 0.8, index: 0 });
  photoStand(c, s, 0, { lx: 2.35, lz: -1.9, y: 1.5, width: 0.8, index: 1 });

  const scene = buildPeaScene(c);
  c.kit.root.add(scene.group);
  const exp = new PeaExp(scene);
  let frames = 0;
  let gone = false;
  c.kit.station({ id: s.id, title: T.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.6, verb: T.verb, experience: exp, desc: T.desc });
  return {
    update() {
      if (frames < 3 && ++frames === 3 && !exp.isOpen()) warmIsolated(c.kit, scene.group, { pos: [ORIGIN.x, 2.6, ORIGIN.z + 8], target: [ORIGIN.x, 1.4, ORIGIN.z] }, () => !gone && !exp.isOpen());
    },
    dispose() {
      gone = true;
      exp.exit();
    }
  };
}

class PeaExp implements Experience {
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
  private mother = 0;
  private father = 0;
  private guess = -1;
  private cnt = 0;
  private seeds: Seeds | null = null;
  /** 둘째 단계를 마칠 때 센 씨 */
  private second: Seeds | null = null;
  private busy = false;
  private hist: Seeds[][] = [[], [], []];
  private segs: Record<string, Seg> = {};
  private guessB: HTMLButtonElement[] = [];
  private cards: HTMLButtonElement[] = [];
  private left: HTMLElement | null = null;
  /** 검증용 시간 배속(개발 중만) */
  fast = 1;

  constructor(private s: PeaScene) {
    if (import.meta.env.DEV) (window as unknown as { __growPea?: PeaExp }).__growPea = this;
  }

  state(): Record<string, unknown> {
    return {
      open: !!this.x,
      stage: this.stage,
      easy: this.easy,
      done: [...this.done],
      demo: this.demo,
      busy: this.busy,
      mother: this.mother,
      father: this.father,
      guess: this.guess,
      cnt: this.cnt,
      round: this.seeds?.round ?? -1,
      wrinkle: this.seeds?.wrinkle ?? -1,
      hist: this.hist.map((a) => a.map((q) => q.wrinkle)),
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
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const p = x.panel;
    p.title(T.title, T.line);
    pickSeg(p, '', UI.levels, 'lv', (i) => {
      this.easy = i === 0;
      this.hist = [[], [], []];
      this.render();
    });
    this.stageSeg = pickSeg(p, '', PEA.stages, 'stage', (i) => {
      this.stage = i;
      this.render();
    });
    this.host = el('div', 'gw-host');
    p.body.appendChild(this.host);
    addRow(
      p,
      btn(UI.demo, 'demo', () => this.startDemo()),
      btn(UI.reset, 'reset', () => this.resetAll())
    );
    this.resultBox = el('div');
    p.body.appendChild(this.resultBox);
    p.text([PEA.explain, ...T.desc]);
    const n = el('p', 'mk-exp-note');
    n.append(noteEl('simple'), ' ', noteEl(PEA.note));
    p.body.appendChild(n);
    infoInto(p, T, B_COLOR);
    this.stage = 0;
    this.easy = true;
    this.done = [false, false, false, false];
    this.hist = [[], [], []];
    this.render();
  }

  exit(): void {
    if (!this.x) return;
    this.s.group.visible = false;
    this.s.clear();
    this.x = null;
    this.host = this.resultBox = this.left = null;
    this.res = null;
    this.stageSeg = null;
    this.segs = {};
    this.cards = [];
    this.guessB = [];
    this.timers = [];
    this.demo = this.busy = false;
  }

  private view(): void {
    const x = this.x;
    if (!x) return;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const tall = asp < 0.7;
    const k = asp >= 1.3 ? 1 : tall ? 1.5 : 1.2;
    x.focus({ pos: [ORIGIN.x, 1.95 + 0.55 * k, ORIGIN.z + 3.75 * k], target: [ORIGIN.x, tall ? 1.85 : 1.84, ORIGIN.z - 0.2] }, 0.8);
    x.setOrbitLimits(1.6, 9);
  }

  private after(sec: number, fn: () => void): void {
    this.timers.push({ at: this.t + sec, fn });
  }

  private resetAll(): void {
    this.done = [false, false, false, false];
    this.stage = 0;
    this.stageSeg?.set(0);
    this.hist = [[], [], []];
    if (this.resultBox) this.resultBox.innerHTML = '';
    this.render();
  }

  // ───── 화면 짓기 ─────

  private render(): void {
    const h = this.host;
    const p = this.x?.panel;
    if (!h || !p) return;
    h.innerHTML = '';
    this.demo = this.busy = false;
    this.timers = [];
    this.segs = {};
    this.cards = [];
    this.guessB = [];
    this.left = null;
    this.seeds = null;
    this.guess = -1;
    this.s.clear();
    const st = this.stage;
    // 생각을 정리할 때는 둘째 단계에서 센 씨를 다시 보여 준다
    if (st === 3 && this.done[1] && this.second) {
      this.seeds = this.second;
      this.s.put(this.second);
    }
    this.mother = this.father = st < 2 ? 0 : 2;
    this.cnt = 0;
    // 규칙 꼬리표는 늘 맨 위에
    const rule = el('p', 'mk-exp-note');
    rule.append(noteEl(PEA.rule));
    h.append(el('p', '', PEA.how[st]), rule, el('p', 'mk-exp-note', st === 2 ? PEA.times[this.easy ? 0 : 1] : this.easy ? PEA.easy : PEA.normal));
    const seg = (key: string, title: string, labels: string[], cur: number, on: (i: number) => void): void => {
      const n0 = p.body.childElementCount;
      this.segs[key] = pickSeg(p, title, labels, key, (i) => (this.hand(), this.wipe(), on(i), this.board()), cur);
      while (p.body.childElementCount > n0) h.appendChild(p.body.children[n0] as HTMLElement);
    };
    if (st < 2) {
      const kinds = st ? PEA.kinds : PEA.kinds.slice(0, 2);
      seg('mother', PEA.mother, kinds, 0, (i) => (this.mother = i));
      seg('father', PEA.father, kinds, 0, (i) => (this.father = i));
    }
    if (st === 0) {
      h.appendChild(el('div', 'gw-sec', PEA.guess));
      const box = el('div', 'gw-pick');
      this.guessB = PEA.guesses.map((g, i) => btn(g, `guess${i}`, () => (this.hand(), this.wipe(), this.setGuess(i)), ''));
      box.append(...this.guessB);
      h.appendChild(box);
    }
    if (st === 1) seg('count', PEA.count, PEA.counts.slice(0, 2), 0, (i) => (this.cnt = i));
    if (st === 2) seg('count', PEA.count, PEA.counts, 0, (i) => (this.cnt = i));
    if (st < 3) {
      const r = el('div', 'gw-row');
      r.appendChild(btn(st === 2 ? PEA.again : PEA.go, 'go', () => (this.hand(), this.go()), 'mk-btn mk-btn-primary'));
      h.appendChild(r);
    }
    if (st === 2) {
      this.left = el('p', 'gw-state');
      h.appendChild(this.left);
      this.showLeft();
    }
    if (st === 3) {
      h.appendChild(el('div', 'gw-sec', UI.think));
      const box = el('div', 'gw-why');
      this.cards = [];
      for (const i of [1, 0, 3, 2]) {
        const b = btn(PEA.cards[i]!, `card${i}`, () => (this.hand(), this.card(i)), '');
        this.cards[i] = b;
        box.appendChild(b);
      }
      h.appendChild(box);
    }
    this.res = resultLine(h);
    this.stageLabels();
    this.board();
    this.view();
  }

  private stageLabels(): void {
    this.stageSeg?.el.querySelectorAll('button').forEach((b, i) => (b.textContent = this.done[i] ? `${PEA.stages[i]} · ${PEA.done}` : PEA.stages[i]!));
  }

  private board(): void {
    this.s.show({ stage: this.stage, easy: this.easy, mother: this.mother, father: this.father, seeds: this.seeds, hist: this.hist.map((a) => a.slice()) });
  }

  private setGuess(i: number): void {
    this.guess = i;
    this.guessB.forEach((b, k) => b.classList.toggle('sel', k === i));
  }

  private need(): number {
    return (this.easy ? 1 : 2) * REPEAT;
  }
  private missing(): number[] {
    return [0, 1, 2].filter((i) => this.hist[i]!.length < this.need());
  }
  private showLeft(): void {
    if (this.left) this.left.textContent = this.missing().length ? fill(PEA.left, { 수: this.missing().map((i) => PEA.counts[i]).join(', ') }) : '';
  }

  /** 사용자가 손댔다 — 시범이면 멈춘다 */
  private hand(): void {
    if (!this.demo) return;
    this.demo = this.busy = false;
    this.timers = [];
    this.res?.set('', '');
    this.wipe();
  }
  /** 고른 것이 바뀌었다 — 앞 결과와 세던 씨를 지운다 */
  private wipe(): void {
    if (this.busy) {
      this.busy = false;
      this.timers = [];
    }
    this.seeds = null;
    this.s.clear();
    this.res?.set('', '');
  }

  // ───── 교배와 판정 ─────

  private go(): void {
    if (this.busy) return;
    if (this.stage === 0 && this.guess < 0) return void this.res?.set('info', PEA.guessFirst);
    this.seeds = null;
    this.busy = true;
    const n = this.stage === 0 ? FIRST : COUNTS[this.cnt]!;
    const runs = Array.from({ length: this.stage === 2 ? REPEAT : 1 }, () => cross(this.mother, this.father, n, Math.random));
    // 접시에는 마지막에 센 씨를 놓는다
    const s = runs[runs.length - 1]!;
    this.s.play(s);
    this.board();
    this.res?.set('info', PEA.crossing);
    this.after(2.6, () => this.res?.set('info', PEA.counting));
    this.after(4.4, () => {
      this.busy = false;
      this.seeds = s;
      if (this.stage === 2) this.hist[this.cnt] = [...this.hist[this.cnt]!, ...runs].slice(-2 * REPEAT);
      this.board();
      [() => this.judge1(), () => this.judge2(), () => this.judge3()][this.stage]?.();
    });
  }

  private judge1(): void {
    if (this.mother === this.father) this.res?.set('bad', PEA.s1same);
    else if (this.guess === 1) this.res?.set('bad', PEA.s1blend);
    else if (this.guess === 2) this.res?.set('bad', PEA.s1wr);
    else this.succeed(0, PEA.s1ok);
  }

  private judge2(): void {
    const k = [this.mother, this.father];
    if (!k.includes(2)) this.res?.set('bad', PEA.s2pure);
    else if (k.includes(1)) this.res?.set('bad', PEA.s2wr);
    else if (k.includes(0)) this.res?.set('bad', PEA.s2one);
    else if (this.cnt === 0) this.res?.set('bad', PEA.s2few);
    else {
      if (!this.demo) this.second = this.seeds;
      this.succeed(1, fill(PEA.s2ok, { 비: ratio(this.seeds!) }));
    }
  }

  private judge3(): void {
    this.showLeft();
    if (!this.missing().length) this.succeed(2, PEA.s3ok);
    else this.res?.set('info', [PEA.s3few, PEA.s3mid, PEA.s3many][this.cnt]!);
  }

  private card(i: number): void {
    for (const q of this.cards) q.classList.remove('good', 'bad');
    if (!this.done[1]) return void this.res?.set('bad', PEA.s4lock);
    this.cards[i]!.classList.add(i === 0 ? 'good' : 'bad');
    if (i === 0) this.succeed(3, PEA.s4ok);
    else this.res?.set('bad', PEA.s4bad[i]!);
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
    b.appendChild(el('div', 'gw-res ok', PEA.result));
  }

  // ───── 시범(지금 단계) ─────

  private startDemo(): void {
    if (this.stage === 2) this.hist = [[], [], []];
    this.render();
    this.demo = true;
    const st = this.stage;
    this.res?.set('info', PEA.demo[st]!);
    if (st === 0) {
      this.after(1.0, () => ((this.father = 1), this.segs.father?.set(1), this.board()));
      this.after(2.2, () => this.setGuess(0));
      this.after(3.4, () => this.go());
    } else if (st === 1) {
      this.after(1.0, () => ((this.mother = 2), this.segs.mother?.set(2), this.board()));
      this.after(1.8, () => ((this.father = 2), this.segs.father?.set(2), this.board()));
      this.after(2.6, () => ((this.cnt = 1), this.segs.count?.set(1)));
      this.after(3.6, () => this.go());
    } else if (st === 2) {
      const seq = this.easy ? [0, 1, 2] : [0, 0, 1, 1, 2, 2];
      seq.forEach((k, i) =>
        this.after(0.8 + i * 6.2, () => {
          this.cnt = k;
          this.segs.count?.set(k);
          this.go();
        })
      );
    } else {
      this.after(1.4, () => {
        if (!this.done[1]) {
          this.demo = false;
          this.res?.set('bad', PEA.s4lock);
          return;
        }
        this.cards[0]?.classList.add('good');
        this.succeed(3, PEA.s4ok);
      });
    }
  }

  // ───── 매 틀 ─────

  update(dt0: number): void {
    if (!this.x) return;
    const dt = Math.min(0.05, dt0) * this.fast;
    this.t += dt;
    const due = this.timers.filter((q) => q.at <= this.t);
    if (due.length) {
      this.timers = this.timers.filter((q) => q.at > this.t);
      for (const q of due.sort((a, b) => a.at - b.at)) q.fn();
    }
    this.s.update(dt, this.t);
  }
}

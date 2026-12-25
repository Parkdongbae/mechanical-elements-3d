// ★ 종이 다리 체험 진행 — 여섯 단계 창(앞 단계를 마쳐야 다음이 열린다):
//   문제 확인(육하원칙) → 정보 수집(두 바구니) → 탐색 및 선정(넓히기 → 점수로 좁히기) → 구체화(스케치 → 구상도·크기)
//   → 실행(살피기·자르기·가위 제자리·접기·붙이기) → 평가(추 올리기·다섯 기준·앞 단계로 돌아가 고치기). 한 번은 돌아가 고쳐 다시 시험해야 끝난다.
// 검증 훅: window.__solveBridge — state(), fast(배속), startDemo().

import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { sfx } from '../../../../../musk/kit/audio';
import { noteEl } from '../../../../shared/note';
import { type ResLine, C_COLOR, btn, ease, el, ensureCss, infoInto, levelRow, resultLine, setHook } from '../common';
import { BRIDGE, STATIONS, STEPS6, SYMBOL, UI, fill } from '../data';
import { Steps, flash, pickRow, setSlot, slotGrid } from '../a/svkit';
import { ORIGIN, PAD_SAG, SC_HOME, SC_USE, type LabScene } from './scene';
import { type Cfg, type FormId, cfgKey, racks, sagCm } from './sim';
import { type Grid, type Trial, drawBaskets, drawChart, drawIdeas, drawMake, drawPlan, drawSix } from './draw';

const T = BRIDGE;
const N = T.num;
const GOAL = N.goal / N.step;
const MAX = N.max / N.step;
/** 답 카드를 섞은 차례 */
const ANS = [3, 0, 5, 2, 4, 1];
/** 정보 카드를 섞은 차례 */
const INFO = [3, 0, 4, 1, 5, 2];

type MakeKey = 'look' | 'cut' | 'fold' | 'tape' | 'put';

const formOf = (id: FormId): (typeof T.forms)[number] => T.forms.find((f) => f.id === id)!;

function cfgName(c: Cfg): string {
  return [formOf(c.form).name, c.fold ? T.s4.fixFold : '', c.tri ? T.s4.fixTri : ''].filter(Boolean).join(' + ');
}

/** 쓴 재료(체험용): 접기 고침 +1장, 세모 덧대기 +2장·30 cm */
function used(c: Cfg): { sheets: number; tape: number } {
  const f = formOf(c.form);
  return { sheets: f.sheets + (c.fold ? 1 : 0) + (c.tri ? 2 : 0), tape: f.tape + (c.tri ? 30 : 0) };
}

export class BridgeLab implements Experience {
  fast = 1;
  private x: ExperienceCtx | null = null;
  private res: ResLine | null = null;
  private host: HTMLElement | null = null;
  private loadEl: HTMLElement | null = null;
  private stepBtns: HTMLButtonElement[] = [];
  private seq = new Steps();
  private easy = true;
  private step = 0;
  /** 마친 단계 수(0~6) */
  private done = 0;
  // 1
  private six: boolean[] = [];
  private selAns = -1;
  private like = '';
  // 2
  private read: boolean[] = [];
  private put: (null | 't' | 's')[] = [];
  // 3
  private up: boolean[] = [];
  private open = false;
  private score: number[][] = [];
  private scored = false;
  private pick = -1;
  private weak = '';
  // 4
  private cfg: Cfg | null = null;
  private sketch = false;
  private plan = false;
  private grid: Grid = 'iso';
  private size: [boolean, boolean, boolean] = [false, false, false];
  // 5
  private mk: Record<MakeKey, boolean> = { look: false, cut: false, fold: false, tape: false, put: false };
  private cutT = 0;
  // 6
  private n = 0;
  private sag = 0;
  private drop = 0;
  private auto = false;
  private autoT = 0;
  private failed = false;
  private tested = false;
  private self: number[] = [];
  private returned = 0;
  private backing = false;
  private trials: Trial[] = [];
  private finished = false;
  private demo = false;

  constructor(private s: LabScene) {}

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const p = x.panel;
    p.title(T.title, T.line);
    levelRow(p, T.easy, T.normal, (e) => {
      this.easy = e;
      this.render();
    });
    const st = el('div', 'sv-steps');
    this.stepBtns = STEPS6.map((t, i) => {
      const b = el('button', '', `${i + 1} ${t}`);
      b.type = 'button';
      b.addEventListener('click', () => this.go(i));
      st.appendChild(b);
      return b;
    });
    p.body.appendChild(st);
    p.body.appendChild(el('p', 'sv-four', T.fourNote));
    // 결과 줄은 창을 내려도 위에 붙어 보이게 한다
    const stick = el('div');
    Object.assign(stick.style, { position: 'sticky', top: '0', zIndex: '4', background: '#2b2c35', borderRadius: '10px' });
    p.body.appendChild(stick);
    this.res = resultLine(stick);
    this.host = el('div');
    p.body.appendChild(this.host);
    const row = el('div', 'sv-row');
    btn(row, UI.demo, () => this.startDemo());
    btn(row, UI.reset, () => this.reset());
    p.body.appendChild(row);
    p.text(T.desc);
    const nt = el('p', 'mk-exp-note', T.note + ' ');
    nt.append(noteEl(SYMBOL));
    p.body.appendChild(nt);
    infoInto(p, STATIONS[T.id], C_COLOR);
    this.easy = true;
    x.setOrbitLimits(1, 8);
    this.reset();
    setHook('__solveBridge', this);
  }

  exit(): void {
    this.seq.cancel();
    this.auto = false;
    this.x = this.res = this.host = this.loadEl = null;
    this.stepBtns = [];
    this.shown = -1;
    this.s.bridge.build(null, 'done');
    setHook('__solveBridge', null);
  }

  isOpen(): boolean {
    return !!this.x;
  }

  state(): unknown {
    return {
      step: this.step + 1,
      done: this.done,
      easy: this.easy,
      demo: this.demo,
      cfg: this.cfg && cfgKey(this.cfg),
      n: this.n,
      sag: +this.sag.toFixed(2),
      failed: this.failed,
      tested: this.tested,
      returned: this.returned,
      trials: this.trials.map((t) => ({ key: t.key, pts: t.pts.map((v) => +v.toFixed(2)) })),
      finished: this.finished,
      kind: this.res?.kind() ?? '',
      text: this.res?.text() ?? ''
    };
  }

  // ── 흐름 ──

  private reset(): void {
    this.seq.cancel();
    this.demo = false;
    this.step = this.done = 0;
    this.six = Array<boolean>(6).fill(false);
    this.selAns = -1;
    this.like = '';
    this.read = Array<boolean>(6).fill(false);
    this.put = Array<null>(6).fill(null);
    this.up = Array<boolean>(6).fill(false);
    this.open = false;
    this.clearScore();
    this.cfg = null;
    this.sketch = this.plan = false;
    this.size = [false, false, false];
    this.returned = 0;
    this.backing = false;
    this.trials = [];
    this.finished = false;
    this.clearMake();
    this.res?.set('', '');
    this.render();
    this.look(0);
  }
  private clearScore(): void {
    this.score = T.forms.map(() => T.s3.criteria.map(() => 3));
    this.scored = false;
    this.pick = -1;
    this.weak = '';
  }
  private clearMake(): void {
    this.mk = { look: false, cut: false, fold: false, tape: false, put: false };
    this.cutT = 0;
    this.clearTest();
    this.self = Array<number>(5).fill(0);
    this.tested = false;
    this.s.scissors.position.copy(SC_HOME);
    this.s.bridge.build(null, 'done');
  }
  private clearTest(): void {
    this.n = 0;
    this.sag = this.drop = 0;
    this.auto = false;
    this.failed = false;
  }

  /** 단계 탭: 지난 단계는 다시 볼 수만 있다(고치기는 평가의 「돌아가기」로) */
  private go(i: number): void {
    if (i === this.step) return;
    if (i > this.done) {
      this.res?.set('bad', this.done === 0 ? T.s1.bad : this.done === 1 ? T.s2.badRead : T.stepLocked);
      flash(this.stepBtns[i]);
      return;
    }
    this.auto = false;
    this.step = i;
    this.res?.set('', '');
    this.render();
    this.look(i);
  }
  private finishStep(i: number, msg: string): void {
    this.done = Math.max(this.done, i + 1);
    this.res?.set('ok', msg);
    this.render();
  }

  /** 카메라: 1~4 는 게시판, 5·6 은 다리와 게시판(창이 덮는 만큼은 박물관 카메라가 알아서 옆으로 민다) */
  private look(i: number): void {
    const wide = window.innerWidth / Math.max(1, window.innerHeight) >= 1.1;
    let t: [number, number, number];
    let o: [number, number, number];
    if (i < 4) {
      t = wide ? [0, 2.2, -1.57] : [0, 1.45, -1.57];
      o = wide ? [0, 0.02, 3.2] : [0, 0.2, 4.7];
    } else {
      t = wide ? [0, 1.62, 0] : [0, 0.75, 0];
      o = wide ? [0.1, 0.5, 2.7] : [0, 0.9, 4.0];
    }
    const X = ORIGIN;
    this.x?.focus({ pos: [X.x + t[0] + o[0], t[1] + o[1], X.z + t[2] + o[2]], target: [X.x + t[0], t[1], X.z + t[2]] }, 0.9);
  }

  // ── 창 ──

  private sec(t: string): void {
    this.host!.appendChild(el('div', 'sv-sec', t));
  }
  private row(): HTMLElement {
    const r = el('div', 'sv-row');
    this.host!.appendChild(r);
    return r;
  }
  private tip(t: string): void {
    if (this.easy) this.host!.appendChild(el('p', 'sv-tip', t));
  }
  private next(i: number): void {
    if (this.done > i && i < 5) btn(this.row(), UI.next, () => this.go(i + 1), true).classList.add('sv-blink');
  }
  private input(ph: string, v: string, on: (v: string) => void): void {
    const inp = el('input', 'sv-in');
    inp.placeholder = ph;
    inp.setAttribute('aria-label', ph);
    inp.value = v;
    inp.maxLength = 60;
    inp.addEventListener('input', () => on(inp.value));
    inp.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') e.stopPropagation();
    });
    this.host!.appendChild(inp);
  }
  private select(v: number, label: string, off: boolean, on: (v: number) => void, blank = false): HTMLSelectElement {
    const s = el('select');
    s.setAttribute('aria-label', label);
    if (blank) s.appendChild(new Option('–', '0'));
    for (let k = 1; k <= 5; k++) s.appendChild(new Option(String(k), String(k)));
    s.value = String(v);
    s.disabled = off;
    s.addEventListener('change', () => on(Number(s.value)));
    return s;
  }

  private render(): void {
    if (!this.host || !this.x) return;
    const body = this.x.panel.body;
    // 처음 그릴 때는 굴린 자리를 묻지 않는다(창 전체 자리 셈을 그 자리에서 시키느라 들어가는 순간이 멈췄다)
    const first = this.shown < 0;
    const top = first ? 0 : body.scrollTop;
    this.stepBtns.forEach((b, i) => {
      b.classList.toggle('on', i === this.step);
      b.classList.toggle('done', i < this.done);
      b.style.opacity = i > this.done ? '0.5' : '';
    });
    this.host.replaceChildren();
    if (this.step === 0) this.ui1();
    else if (this.step === 1) this.ui2();
    else if (this.step === 2) this.ui3();
    else if (this.step === 3) this.ui4();
    else if (this.step === 4) this.ui5();
    else this.ui6();
    // 단계가 바뀌거나 끝나면 단계 탭이 보이게 위로, 아니면 보던 자리 그대로
    const key = this.finished ? 9 : this.step;
    if (!first) body.scrollTop = key === this.shown ? top : 0;
    if (key !== this.shown && this.shown >= 0 && window.innerWidth < 760) body.scrollTop = this.stepBtns[0]!.getBoundingClientRect().top - body.getBoundingClientRect().top - 6;
    this.shown = key;
    this.paint();
  }
  private shown = -1;

  private paint(): void {
    this.s.board.setDraw((g) => {
      if (this.step === 0) drawSix(g, this.six);
      else if (this.step === 1) drawBaskets(g, this.put);
      else if (this.step === 2) drawIdeas(g, this.up, T.forms.map((_, i) => (this.open && this.up[i] ? this.sum(i) : null)), this.pick);
      else if (this.step === 3) drawPlan(g, this.cfg, { sketch: this.sketch, plan: this.plan, grid: this.grid, size: this.size });
      else if (this.step === 4) drawMake(g, this.cfg, this.grid, this.makeSteps().map((k) => ({ t: k.t, on: this.mk[k.k] })));
      else drawChart(g, this.trials);
    });
  }

  // 1 문제 확인
  private ui1(): void {
    const h = this.host!;
    const S = T.s1;
    this.sec(S.head);
    this.tip(S.why);
    const cards = pickRow(h, ANS.map((k) => S.q6[k]!.a), (i) => {
      const k = ANS[i]!;
      if (this.six[k]) return;
      this.selAns = this.selAns === k ? -1 : k;
      this.render();
    });
    cards.forEach((b, i) => {
      b.classList.toggle('sel', ANS[i] === this.selAns);
      b.classList.toggle('used', this.six[ANS[i]!]!);
    });
    const slots = slotGrid(h, 6, '', (j) => this.answer(j));
    slots.forEach((b, j) => {
      setSlot(b, S.q6[j]!.q, '', this.six[j] ? S.q6[j]!.a : '');
      b.classList.toggle('fill', this.six[j]!);
      b.classList.toggle('sv-blink', this.easy && this.selAns === j);
    });
    this.sec(S.likeHead);
    this.input(S.likePh, this.like, (v) => (this.like = v));
    if (this.done < 1) btn(this.row(), S.go, () => this.res?.set('bad', S.bad));
    this.next(0);
  }
  private answer(j: number): void {
    if (this.selAns < 0 || this.six[j]) return;
    if (this.selAns !== j) {
      this.res?.set('bad', T.s1.badWrong);
      flash(this.host?.querySelectorAll<HTMLElement>('.sv-slots button')[j]);
      return;
    }
    this.six[j] = true;
    this.selAns = -1;
    if (this.six.every(Boolean)) this.finishStep(0, T.s1.ok);
    else {
      this.res?.set('info', `${T.s1.q6[j]!.q}: ${T.s1.q6[j]!.a}`);
      this.render();
    }
  }

  // 2 정보 수집
  private ui2(): void {
    const S = T.s2;
    this.sec(S.head);
    this.tip(S.badSort);
    INFO.forEach((k, n) => {
      const c = S.cards[k]!;
      const d = el('div', 'sv-tip');
      if (!this.read[k]) {
        btn(d, `${n + 1} · ${S.open}`, () => {
          this.read[k] = true;
          this.render();
        }).style.width = '100%';
      } else {
        d.appendChild(el('div', '', c.t));
        if (this.put[k]) d.appendChild(el('b', '', `→ ${this.put[k] === 't' ? S.tech : S.sit}`));
        else {
          const r = el('div', 'sv-row');
          btn(r, S.sit, () => this.sort(k, 's'));
          btn(r, S.tech, () => this.sort(k, 't'));
          d.appendChild(r);
        }
      }
      this.host!.appendChild(d);
    });
    this.next(1);
  }
  private sort(k: number, to: 't' | 's'): void {
    if (T.s2.cards[k]!.kind !== to) {
      this.res?.set('bad', T.s2.badSort);
      return;
    }
    this.put[k] = to;
    if (this.put.every(Boolean)) this.finishStep(1, T.s2.ok);
    else {
      this.res?.set('info', `${to === 't' ? T.s2.tech : T.s2.sit}: ${this.put.filter((v) => v === to).length}`);
      this.render();
    }
  }

  // 3 탐색 및 선정
  private sum(i: number): number {
    return this.score[i]!.reduce((a, b) => a + b, 0);
  }
  private best(): number {
    return Math.max(...T.forms.map((_, k) => (this.up[k] ? this.sum(k) : 0)));
  }
  private ui3(): void {
    const h = this.host!;
    const S = T.s3;
    const locked = this.done > 2;
    if (!this.open) {
      this.sec(S.headWide);
      const cards = pickRow(h, T.forms.map((f) => f.name), (i) => {
        this.up[i] = !this.up[i];
        this.render();
      });
      cards.forEach((b, i) => b.classList.toggle('sel', this.up[i]!));
      if (this.easy) {
        this.sec(S.scamper);
        for (const q of S.scamperQ) h.appendChild(el('p', 'mk-exp-note', q));
      }
      const r = this.row();
      btn(r, S.scoreBtn, () => this.res?.set('bad', S.badScore)).style.opacity = '0.55';
      btn(r, S.unlock, () => this.unlock(), true);
      h.appendChild(el('p', 'mk-exp-note', S.locked));
      return;
    }
    if (this.backing && !locked) h.appendChild(el('p', 'sv-tip', S.back));
    this.sec(S.headNarrow);
    this.tip(S.badNoScore);
    const tb = el('table', 'sv-mx');
    const hr = el('tr');
    hr.appendChild(el('th'));
    for (const c of S.criteria) hr.appendChild(el('th', '', c));
    hr.appendChild(el('th', '', T.board.sum));
    tb.appendChild(hr);
    T.forms.forEach((f, i) => {
      if (!this.up[i]) return;
      const tr = el('tr');
      tr.appendChild(el('td', '', f.name));
      const total = el('td', '', String(this.sum(i)));
      S.criteria.forEach((c, k) => {
        const td = el('td');
        td.appendChild(
          this.select(this.score[i]![k]!, `${f.name} ${c}`, locked, (v) => {
            this.score[i]![k] = v;
            this.scored = true;
            total.textContent = String(this.sum(i));
            this.paint();
          })
        );
        tr.appendChild(td);
      });
      tr.appendChild(total);
      tb.appendChild(tr);
    });
    h.appendChild(tb);
    if (!locked) {
      this.sec(S.pick);
      const ids = T.forms.map((_, i) => i).filter((i) => this.up[i]);
      const cards = pickRow(h, ids.map((i) => T.forms[i]!.name), (n) => this.choose(ids[n]!));
      cards.forEach((b, n) => b.classList.toggle('sel', ids[n] === this.pick));
      this.input(S.weakPh, this.weak, (v) => (this.weak = v));
      btn(this.row(), S.decide, () => this.decide(), true);
    }
    this.next(2);
  }
  private unlock(): void {
    if (this.up.filter(Boolean).length < 4) {
      this.res?.set('bad', T.s3.badFew);
      return;
    }
    this.open = true;
    this.res?.set('info', T.s3.headNarrow);
    this.render();
  }
  private choose(i: number): void {
    if (!this.scored || this.sum(i) < this.best()) {
      this.res?.set('bad', T.s3.badNoScore);
      return;
    }
    this.pick = i;
    this.res?.set('info', T.forms[i]!.name);
    this.render();
  }
  private decide(): void {
    if (this.pick < 0 || this.sum(this.pick) < this.best()) {
      this.res?.set('bad', T.s3.badNoScore);
      return;
    }
    if (!this.weak.trim()) {
      this.res?.set('bad', T.s3.badWeak);
      return;
    }
    const f = T.forms[this.pick]!;
    this.cfg = { form: f.id as FormId, fold: false, tri: false };
    this.sketch = this.plan = false;
    this.size = [false, false, false];
    this.finishStep(2, fill(T.s3.ok, { 안: f.name }));
  }

  // 4 구체화
  private ui4(): void {
    const S = T.s4;
    const off = this.done > 3;
    this.sec(S.head);
    this.tip(S.sketchLine);
    if (this.backing && !off && this.cfg) {
      this.sec(S.fix);
      const r = this.row();
      btn(r, S.fixFold, () => this.fix('fold')).classList.toggle('sv-on', this.cfg.fold);
      btn(r, S.fixTri, () => this.fix('tri')).classList.toggle('sv-on', this.cfg.tri);
    }
    const r1 = this.row();
    btn(r1, S.sketch, () => {
      this.sketch = true;
      this.res?.set('info', S.sketchLine);
      this.render();
    }).classList.toggle('sv-on', this.sketch);
    btn(r1, S.plan, () => {
      if (!this.sketch) {
        this.res?.set('bad', S.badOrder);
        return;
      }
      this.plan = true;
      this.res?.set('info', S.badSize);
      this.render();
    }).classList.toggle('sv-on', this.plan);
    const gr = pickRow(this.host!, [S.gridIso, S.gridObl], (i) => {
      this.grid = i ? 'obl' : 'iso';
      this.render();
    });
    gr[this.grid === 'iso' ? 0 : 1]!.classList.add('sel');
    this.sec(S.size);
    const sz = pickRow(this.host!, [S.sizeL, S.sizeW, S.sizeH], (i) => {
      if (off) return;
      if (!this.plan) {
        this.res?.set('bad', this.sketch ? S.badSize : S.badOrder);
        return;
      }
      this.size[i] = true;
      this.render();
    });
    sz.forEach((b, i) => b.classList.toggle('sel', this.size[i]!));
    if (!off) btn(this.row(), S.finish, () => this.finishPlan(), true);
    this.next(3);
  }
  private fix(k: 'fold' | 'tri'): void {
    if (!this.cfg) return;
    this.cfg = { ...this.cfg, [k]: !this.cfg[k] };
    // 꼴이 바뀌었으니 높이를 다시 적는다
    this.size[2] = false;
    this.res?.set('info', cfgName(this.cfg));
    this.render();
  }
  private finishPlan(): void {
    const S = T.s4;
    const last = this.trials[this.trials.length - 1];
    if (!this.sketch) this.res?.set('bad', S.badOrder);
    else if (!this.plan || !this.size.every(Boolean)) this.res?.set('bad', S.badSize);
    else if (this.backing && last?.key === cfgKey(this.cfg!)) this.res?.set('bad', T.s6.badSame);
    else {
      this.clearMake();
      this.finishStep(3, S.ok);
    }
  }

  // 5 실행
  private makeSteps(): { k: MakeKey; t: string }[] {
    const S = T.s5;
    const c = this.cfg;
    const plain = !!c && (c.form === 'flat' || c.form === 'thick') && !c.fold && !c.tri;
    const all: { k: MakeKey; t: string }[] = [
      { k: 'look', t: S.look },
      { k: 'cut', t: S.cut },
      { k: 'put', t: S.put },
      { k: 'fold', t: S.fold },
      { k: 'tape', t: S.tape }
    ];
    return plain ? all.filter((a) => a.k !== 'fold') : all;
  }
  private ui5(): void {
    const S = T.s5;
    this.sec(S.head);
    this.tip(`${S.badLook} ${S.badPut}`);
    const u = used(this.cfg!);
    this.host!.appendChild(el('p', 'sv-count', fill(S.used, { 장: u.sheets, 테: u.tape })));
    const list = this.makeSteps();
    const r = this.row();
    const nextK = list.find((k) => !this.mk[k.k])?.k;
    for (const k of list) {
      const b = btn(r, k.t, () => this.make(k.k));
      b.classList.toggle('sv-on', this.mk[k.k]);
      b.classList.toggle('sv-blink', this.easy && k.k === nextK);
    }
    if (this.done < 5) btn(this.row(), S.goTest, () => this.goTest(), true);
    this.next(4);
  }
  /** 이 일을 지금 하면 안 되는 까닭(없으면 빈 글) */
  private makeWhy(k: MakeKey): string {
    const S = T.s5;
    const m = this.mk;
    if (k === 'look') return '';
    if (k === 'cut') return m.look ? '' : S.badLook;
    if (!m.cut) return S.badOrder;
    if (k === 'put') return '';
    if (!m.put) return S.badPut;
    return k === 'tape' && !m.fold && this.makeSteps().some((q) => q.k === 'fold') ? S.badOrder : '';
  }
  private make(k: MakeKey): void {
    const S = T.s5;
    if (this.mk[k] || this.done > 4) return;
    const why = this.makeWhy(k);
    if (why) {
      this.res?.set('bad', why);
      return;
    }
    this.mk[k] = true;
    if (k === 'cut') {
      this.cutT = 1.2;
      this.s.bridge.build(this.cfg, 'cut');
    } else if (k === 'fold') this.s.bridge.build(this.cfg, 'fold');
    else if (k === 'tape') this.s.bridge.build(this.cfg, 'done');
    sfx('blip');
    this.res?.set('info', k === 'look' ? S.badLook : k === 'put' ? S.badPut : this.makeSteps().find((q) => q.k === k)!.t);
    this.render();
  }
  private goTest(): void {
    const S = T.s5;
    const m = this.mk;
    if (!this.makeSteps().every((k) => m[k.k])) {
      this.res?.set('bad', !m.look ? S.badLook : m.cut && !m.put ? S.badPut : S.badOrder);
      return;
    }
    this.done = Math.max(this.done, 5);
    this.startTrial();
    this.go(5);
    this.res?.set('info', S.ok);
  }

  // 6 평가
  private startTrial(): void {
    this.clearTest();
    const c = this.cfg!;
    const key = cfgKey(c);
    const last = this.trials[this.trials.length - 1];
    if (last && last.key === key) last.pts = [0];
    else this.trials.push({ key, name: cfgName(c), pts: [0] });
  }
  private loadText(): string {
    return fill(T.s6.load, { g: this.n * N.step, d: this.sag.toFixed(1) });
  }
  private ui6(): void {
    const h = this.host!;
    const S = T.s6;
    if (this.finished) {
      this.sec(T.result.title);
      h.appendChild(el('p', 'sv-res ok', T.result.body));
      btn(this.row(), T.result.again, () => this.reset(), true);
    }
    this.sec(S.head);
    h.appendChild(el('p', 'mk-exp-note', `${S.goal}. ${S.limit}`));
    this.loadEl = el('p', 'sv-count', this.loadText());
    h.appendChild(this.loadEl);
    h.appendChild(noteEl(S.model));
    if (!this.finished) {
      const r = this.row();
      btn(r, S.add, () => this.addWeight(), true);
      btn(r, S.auto, () => {
        this.auto = true;
        this.autoT = 0;
      });
      btn(r, S.reset, () => {
        this.startTrial();
        this.tested = false;
        this.res?.set('', '');
        this.render();
      });
    }
    this.sec(S.selfHead);
    const tb = el('table', 'sv-mx');
    const hr = el('tr');
    const vr = el('tr');
    S.criteria.forEach((c, i) => {
      hr.appendChild(el('th', '', c));
      const td = el('td');
      td.style.textAlign = 'center';
      td.appendChild(this.select(this.self[i]!, c, !this.tested || this.finished, (v) => (this.self[i] = v), true));
      vr.appendChild(td);
    });
    tb.append(hr, vr);
    h.appendChild(tb);
    if (this.finished) return;
    this.sec(S.backHead);
    this.tip(S.hint);
    const r2 = this.row();
    const b3 = btn(r2, S.back3, () => this.back(2));
    const b4 = btn(r2, S.back4, () => this.back(3));
    if (this.easy && this.tested && (this.failed || !this.returned)) (this.cfg?.form === 'flat' ? b3 : b4).classList.add('sv-blink');
    btn(this.row(), S.end, () => this.end());
  }
  private addWeight(): void {
    if (this.failed || this.finished || this.n >= MAX || !this.cfg) return;
    this.n++;
    this.drop = 1;
    const c = this.cfg;
    const s = sagCm(c, this.n);
    const S = T.s6;
    const tr = this.trials[this.trials.length - 1]!;
    sfx('blip');
    if (s > N.limit) {
      this.failed = this.tested = true;
      this.auto = false;
      tr.pts.push(PAD_SAG);
      const why = racks(c) ? `${S.rack} ${S.badRack} ${S.sag}` : c.form === 'flat' || c.form === 'thick' ? `${S.sag} ${S.badFlat}` : S.sag;
      this.res?.set('bad', why);
      this.render();
      return;
    }
    tr.pts.push(s);
    const held = fill(S.held, { g: this.n * N.step });
    if (this.n < GOAL) {
      this.res?.set('info', held);
      this.paint();
      return;
    }
    this.tested = true;
    if (this.n === GOAL) {
      // 앞 시험보다 덜 처졌을 때만 「덜 처져요」라고 말한다
      const prev = this.trials[this.trials.length - 2];
      const better = !!prev && s < (prev.pts[GOAL] ?? PAD_SAG);
      this.res?.set('ok', `${held} ${better ? S.better : S.ready}`);
    } else this.res?.set('info', held);
    if (this.n === GOAL || this.n >= MAX) this.auto = false;
    this.render();
  }
  private judged(): boolean {
    if (!this.tested) this.res?.set('bad', T.s6.badTest);
    else if (!this.self.every((v) => v > 0)) this.res?.set('bad', T.s6.badSelf);
    else return true;
    return false;
  }
  private back(to: 2 | 3): void {
    if (!this.judged()) return;
    this.backing = true;
    this.returned++;
    this.done = to;
    this.clearMake();
    if (to === 2) this.clearScore();
    this.step = to;
    this.res?.set('info', to === 2 ? T.s3.back : T.s4.fix);
    this.render();
    this.look(to);
  }
  private end(): void {
    const S = T.s6;
    if (!this.judged()) return;
    // 목표(500 g 까지 2 cm 안쪽)에 닿은 적이 없으면 고치러 간다
    const at = this.trials[this.trials.length - 1]!.pts[GOAL];
    if (at === undefined || at > N.limit) this.res?.set('bad', S.badEnd);
    // 돌아가 고친 다리(앞 시험과 다른 꼴)로 다시 시험해야 끝난다
    else if (!this.returned || this.trials.length < 2) this.res?.set('bad', S.badOnce);
    else {
      this.finished = true;
      this.auto = false;
      this.done = 6;
      sfx('badge');
      this.res?.set('ok', T.result.title);
      this.render();
    }
  }

  // ── 시범: 네모 뼈대 → 찌그러짐 → 구체화로 돌아가 세모 덧대기 → 성공 ──
  startDemo(): void {
    this.reset();
    this.demo = true;
    const q = this.seq;
    this.res?.set('info', UI.demo);
    for (let j = 0; j < 6; j++)
      q.add(0.45, () => {
        this.selAns = j;
        this.answer(j);
      });
    q.add(1.2, () => this.go(1));
    for (const k of INFO) {
      q.add(0.5, () => {
        this.read[k] = true;
        this.render();
      });
      q.add(0.7, () => this.sort(k, T.s2.cards[k]!.kind));
    }
    q.add(1.2, () => this.go(2));
    for (let i = 0; i < 6; i++)
      q.add(0.35, () => {
        this.up[i] = true;
        this.render();
      });
    q.add(0.6, () => this.unlock());
    const box = T.forms.findIndex((f) => f.id === 'box');
    q.add(0.8, () => {
      this.score[box] = [4, 4, 4, 4];
      this.scored = true;
      this.render();
    });
    q.add(0.6, () => this.choose(box));
    q.add(0.6, () => {
      this.weak = T.s6.badRack;
      this.decide();
    });
    q.add(1.2, () => this.go(3));
    const draw = (): void => {
      q.add(0.7, () => {
        this.sketch = true;
        this.render();
      });
      q.add(0.7, () => {
        this.plan = true;
        this.render();
      });
      for (const i of [0, 1, 2] as const)
        q.add(0.45, () => {
          this.size[i] = true;
          this.render();
        });
      q.add(0.8, () => this.finishPlan());
      q.add(1.0, () => this.go(4));
      for (const k of ['look', 'cut', 'put', 'fold', 'tape'] as const) q.add(k === 'put' ? 1.5 : 0.9, () => this.make(k));
      q.add(0.9, () => this.goTest());
    };
    const test = (n: number): void => {
      for (let i = 0; i < n; i++) q.add(0.95, () => this.addWeight());
      q.add(2.2, () => {
        this.self = [3, n < GOAL ? 2 : 4, 3, 3, 3];
        this.render();
      });
    };
    draw();
    test(3);
    q.add(1.2, () => this.back(3));
    q.add(1.0, () => this.fix('tri'));
    draw();
    test(GOAL);
    q.add(1.4, () => {
      this.end();
      this.demo = false;
    });
  }

  update(dt0: number): void {
    if (!this.x) return;
    const dt = dt0 * this.fast;
    this.seq.update(dt);
    const c = this.cfg;
    if (this.auto) {
      this.autoT -= dt;
      if (this.autoT <= 0) {
        this.autoT = this.easy ? 1.1 : 0.5;
        this.addWeight();
      }
    }
    this.drop = ease(this.drop, 0, dt, 9);
    const testing = this.step === 5 && this.mk.tape;
    const goal = !c || !testing ? 0 : this.failed ? PAD_SAG : sagCm(c, this.n);
    this.sag = ease(this.sag, goal, dt, this.failed ? 3.5 : 6);
    if (Math.abs(this.sag - goal) < 0.004) this.sag = goal;
    if (this.loadEl?.isConnected) this.loadEl.textContent = this.loadText();
    // 가위: 자르는 동안 종이 옆에서 움직이고, 「제자리에 두기」를 누르면 돌아간다
    this.cutT = Math.max(0, this.cutT - dt);
    const use = this.mk.cut && !this.mk.put;
    const to = use ? SC_USE : SC_HOME;
    const v = this.s.scissors.position;
    v.set(ease(v.x, to.x + (use ? (1.2 - this.cutT) * 0.18 : 0), dt, 5), ease(v.y, to.y, dt, 5), ease(v.z, to.z, dt, 5));
    this.s.pose({ cfg: this.mk.cut ? c : null, sag: this.sag, n: this.n, drop: this.drop, force: testing && this.n > 0, pan: testing });
  }
}

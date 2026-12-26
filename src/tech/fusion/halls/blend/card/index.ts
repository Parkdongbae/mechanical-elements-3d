// ★ blend-card 「융합 기술이란 — 기술 카드 합치기」 — 첫째 구역 북쪽의 띠 공방(겉모습: 네 사례가 차례로 합쳐진다) + 전용 장면 체험.
// 세 단계: 1 둘을 합치기(드론 · 모바일 건강 관리) · 2 셋을 합치기(스마트 냉장고 · 나노 바이오 센서) · 3 내 아이디어(자유 조합 + 한 줄 → 내 아이디어 수첩). 점수 없음.
// 실패: 문제 없음 / 한 장 / 같은 일을 하는 기술(카메라 + 영상 촬영) / 필요한 기술이 빠짐(카드마다 까닭) / 쓰지 않는 카드 / 더 나아지는 점이 틀림·비움.
// 「카메라」 카드는 「영상 촬영」 과 같은 일로 인정한다. 적은 글은 창을 닫으면 사라진다(어디에도 보내지 않는다).
// 장면은 scene.ts, 글은 data.ts 의 CARD. 개발 중에는 window.__blendCard 로 상태를 읽고 fast 로 시간을 빠르게 돌린다(검증 스크립트).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, btn, el, ensureCss, infoInto, mixInto, resultLine, tag, A_COLOR } from '../common';
import { CARD, STATIONS, UI, fill } from '../data';
import { type Slot, YARD_X, YARD_FRONT, YARD_W } from '../zone';
import { noteEl } from '../../../../shared/note';
import { type Seg, addRow, pickSeg } from '../kit';
import { CardRig, ORIGIN, buildCardScene, freshAtlas, type CardScene } from './scene';
import { compileThen } from '../../../../shared/compileThen';

const T = STATIONS['blend-card'];
const FREE = 4;

/** 공방 겉모습 + 전시대 */
export function buildCardYard(c: Ctx, s: Slot): Part {
  const tex = freshAtlas();
  const show = new CardRig(c, tex, false);
  show.group.position.set(YARD_X, 0, -9.7);
  show.group.remove(show.fixed);
  show.fixed.position.copy(show.group.position);
  c.statics.add(show.fixed);
  c.kit.root.add(show.group);
  const t = tag(CARD.tag, 0.15, A_COLOR);
  t.position.set(YARD_X, 3.35, -10.4);
  c.kit.root.add(t);
  c.kit.collider.addBox(YARD_X, (-11.9 + YARD_FRONT) / 2 - 0.4, YARD_W / 2 - 0.6, (YARD_FRONT + 11.9) / 2 - 0.4);

  const scene = buildCardScene(c, tex);
  c.kit.root.add(scene.group);
  const exp = new CardExp(scene);
  let frames = 0;
  let gone = false;
  let auto = 0;
  c.kit.station({ id: s.id, title: T.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.7, verb: T.verb, experience: exp, desc: T.desc });
  return {
    update(dt, time) {
      if (frames < 3 && ++frames === 3 && !exp.isOpen()) warmScene(c, scene, () => !gone && !exp.isOpen());
      if (exp.isOpen()) return;
      const d = Math.min(dt, 0.1);
      auto = (auto + d) % 40;
      const k = CARD.cases[Math.floor(auto / 10)]!;
      const u = auto % 10;
      const v = show.v;
      v.problem = k.problem;
      v.result = CARD.cases.indexOf(k);
      v.picks = k.need.slice(0, Math.max(0, Math.floor((u - 0.6) / 0.8)));
      v.mode = u > 4 ? 'joined' : 'idle';
      v.better = u > 6 ? k.benefit[0]! : '';
      show.update(d, time);
    },
    dispose() {
      gone = true;
      exp.exit();
    }
  };
}

/**
 * 체험 장면의 그림 프로그램과 그림을 미리 올려 둔다(처음 들어갈 때 화면이 멈추지 않게) — 에너지 박물관 renew/pv/index.ts 의 방법 그대로.
 * 들어간 때와 같은 조명 구성을 한순간 만들어 작은 그림판에 엮고 그린 뒤 곧바로 되돌린다(화면에는 보이지 않는다).
 */
function warmScene(c: Ctx, scene: CardScene, alive: () => boolean): void {
  const r = c.kit.renderer;
  const root = c.kit.root;
  const world = c.kit.scene;
  const staged = (f: () => void): void => {
    const saved: [THREE.Object3D, boolean][] = [];
    const put = (o: THREE.Object3D, v: boolean): void => {
      saved.push([o, o.visible]);
      o.visible = v;
    };
    for (const o of root.children) put(o, o === scene.group);
    world.traverse((o) => {
      if ((o as THREE.PointLight).isPointLight && o.visible) put(o, false);
    });
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    const prev = r.getRenderTarget();
    try {
      r.setRenderTarget(rt);
      scene.group.traverse((o) => put(o, true));
      f();
    } catch (e) {
      console.warn('[blend] warm', e);
    } finally {
      r.setRenderTarget(prev);
      rt.dispose();
      for (const [o, v] of saved.reverse()) o.visible = v;
    }
  };
  const draw = (): void => {
    if (!alive()) return;
    staged(() => {
      const cam = new THREE.PerspectiveCamera(60, 1.6, 0.1, 60);
      cam.layers.mask = c.kit.camera.layers.mask;
      cam.position.set(ORIGIN.x, 2.4, ORIGIN.z + 6);
      cam.lookAt(ORIGIN.x, 1.4, ORIGIN.z);
      cam.updateMatrixWorld();
      // 그림자 프로그램은 바로 앞 틀의 조명 구성으로 엮이므로 두 번 그려야 체험 장면의 것이 나온다
      r.render(world, cam);
      r.render(world, cam);
    });
  };
  staged(() => {
    root.remove(scene.group); // compile 이 장면과 묶음의 조명을 따로 세므로 두 번 세지 않게
    try {
      scene.group.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m?.map) r.initTexture(m.map);
      });
      compileThen(r, scene.group, c.kit.camera, world, alive, draw);
    } finally {
      root.add(scene.group);
    }
  });
}

/** 「영상 촬영」 과 「카메라」 는 같은 일을 하는 카드다 */
const kindOf = (i: number): string => CARD.cards[i]!.kind ?? String(i);
const has = (picks: number[], need: number): boolean => picks.some((p) => kindOf(p) === kindOf(need));

class CardExp implements Experience {
  private x: ExperienceCtx | null = null;
  private host: HTMLElement | null = null;
  private stageSeg: Seg | null = null;
  private res: ReturnType<typeof resultLine> | null = null;
  private resultBox: HTMLElement | null = null;
  private after2: HTMLElement | null = null;
  private count: HTMLElement | null = null;
  private tip: HTMLElement | null = null;
  private ta: HTMLTextAreaElement | null = null;
  private probs: HTMLButtonElement[] = [];
  private cards = new Map<number, HTMLButtonElement>();
  private stage = 0;
  private easy = true;
  private done = [false, false, false];
  private solved = CARD.cases.map(() => false);
  private book: { tech: string; line: string }[] = [];
  private demo = false;
  private t = 0;
  private timers: { at: number; fn: () => void }[] = [];
  /** 고른 문제(단계 안 차례) */
  private prob = -1;
  private picks: number[] = [];
  private joined = false;
  /** 검증용 시간 배속(개발 중만) */
  fast = 1;

  constructor(private s: CardScene) {
    if (import.meta.env.DEV) (window as unknown as { __blendCard?: CardExp }).__blendCard = this;
  }

  state(): Record<string, unknown> {
    return { open: !!this.x, stage: this.stage, easy: this.easy, done: [...this.done], demo: this.demo, prob: this.prob, picks: this.picks.map((p) => CARD.cards[p]!.name), joined: this.joined, book: [...this.book], kind_: this.res?.kind() ?? '', text: this.res?.el.textContent ?? '', result: this.resultBox?.textContent ?? '' };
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
    mixInto(p.body, T.mix);
    pickSeg(p, '', UI.levels, 'lv', (i) => {
      this.easy = i === 0;
      this.render();
    });
    this.stageSeg = pickSeg(p, '', CARD.stages, 'stage', (i) => {
      this.stage = i;
      this.render();
    });
    this.host = el('div', 'bl-host');
    p.body.appendChild(this.host);
    addRow(
      p,
      btn(UI.demo, 'demo', () => this.startDemo()),
      btn(UI.reset, 'resetAll', () => this.resetAll())
    );
    this.resultBox = el('div');
    p.body.appendChild(this.resultBox);
    p.text(T.desc);
    const n = el('p', 'mk-exp-note');
    n.append(noteEl(CARD.note), ' ', noteEl('simple'), ' ', noteEl(UI.bandNote));
    p.body.appendChild(n);
    infoInto(p, T, A_COLOR);
    this.stage = 0;
    this.easy = true;
    this.clearAll();
    this.render();
  }

  private clearAll(): void {
    this.done = [false, false, false];
    this.solved = CARD.cases.map(() => false);
    this.book = [];
  }

  exit(): void {
    if (!this.x) return;
    this.s.group.visible = false;
    this.x = null;
    this.host = this.resultBox = this.after2 = this.count = this.tip = null;
    this.ta = null;
    this.res = null;
    this.stageSeg = null;
    this.probs = [];
    this.cards.clear();
    this.timers = [];
    this.demo = false;
  }

  private view(): void {
    const x = this.x;
    if (!x) return;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.75 : 1.3;
    x.focus({ pos: [ORIGIN.x + 0.1, 1.75 + 0.55 * k, ORIGIN.z + 4.7 * k], target: [ORIGIN.x, asp < 0.7 ? 1.0 : 1.62, ORIGIN.z - 0.2] }, 0.8);
    x.setOrbitLimits(2.4, 8.4);
  }

  private later(sec: number, fn: () => void): void {
    this.timers.push({ at: this.t + sec, fn });
  }

  private resetAll(): void {
    this.clearAll();
    this.stage = 0;
    this.stageSeg?.set(0);
    if (this.resultBox) this.resultBox.innerHTML = '';
    this.render();
  }

  // ───── 화면 짓기 ─────

  /** 이 단계의 사례 번호들(자유 단계는 빈 줄) */
  private ids(): number[] {
    return CARD.cases.flatMap((k, i) => (k.stage === this.stage ? [i] : []));
  }
  private problems(): string[] {
    return this.stage === 2 ? CARD.freeProblems : this.ids().map((i) => CARD.cases[i]!.problem);
  }

  private render(): void {
    const h = this.host;
    if (!h) return;
    h.innerHTML = '';
    this.demo = false;
    this.timers = [];
    this.prob = -1;
    this.picks = [];
    this.joined = false;
    this.ta = null;
    h.appendChild(el('p', '', CARD.how[this.stage]));
    h.appendChild(el('p', 'mk-exp-note', this.easy ? CARD.easy : CARD.normal));
    h.appendChild(el('div', 'bl-sec', CARD.problem));
    const pb = el('div', 'bl-why');
    this.probs = this.problems().map((t, i) => {
      const b = btn(t, `prob${i}`, () => (this.hand(), this.setProb(i)), '');
      pb.appendChild(b);
      return b;
    });
    h.appendChild(pb);
    this.tip = el('p', 'bl-tip');
    h.appendChild(this.tip);
    h.appendChild(el('div', 'bl-sec', CARD.tech));
    const g = el('div', 'bl-grid');
    this.cards.clear();
    for (const i of CARD.use[this.stage]!) {
      const b = btn(CARD.cards[i]!.name, `card${i}`, () => (this.hand(), this.toggle(i)), '');
      this.cards.set(i, b);
      g.appendChild(b);
    }
    h.appendChild(g);
    this.count = el('p', 'bl-count');
    h.appendChild(this.count);
    const r = el('div', 'bl-row');
    r.appendChild(btn(CARD.join, 'join', () => (this.hand(), this.join()), 'mk-btn mk-btn-primary'));
    h.appendChild(r);
    this.res = resultLine(h);
    this.after2 = el('div');
    h.appendChild(this.after2);
    this.sync();
    this.stageLabels();
    this.drawBook();
    this.view();
  }

  private stageLabels(): void {
    this.stageSeg?.el.querySelectorAll('button').forEach((b, i) => (b.textContent = this.done[i] ? `${CARD.stages[i]} · ${CARD.done}` : CARD.stages[i]!));
  }

  private caseNow(): (typeof CARD.cases)[number] | null {
    return this.stage < 2 && this.prob >= 0 ? CARD.cases[this.ids()[this.prob]!]! : null;
  }

  /** 단추·3D 를 지금 상태에 맞춘다 */
  private sync(): void {
    const ids = this.ids();
    this.probs.forEach((b, i) => {
      b.classList.toggle('good', this.stage < 2 && !!this.solved[ids[i]!]);
      b.style.borderColor = i === this.prob ? '#f2c230' : '';
      b.style.background = i === this.prob ? 'rgba(242,194,48,.3)' : '';
      b.setAttribute('aria-pressed', String(i === this.prob));
    });
    this.cards.forEach((b, i) => {
      b.classList.toggle('sel', this.picks.includes(i));
      b.setAttribute('aria-pressed', String(this.picks.includes(i)));
    });
    if (this.count) this.count.textContent = fill(CARD.picked, { 수: this.picks.length });
    const k = this.caseNow();
    if (this.tip) this.tip.textContent = this.easy && k ? k.hint : '';
    const v = this.s.rig.v;
    v.problem = this.prob >= 0 ? this.problems()[this.prob]! : '';
    v.picks = [...this.picks];
    v.deck = CARD.use[this.stage]!;
  }

  /** 합친 것을 풀고 지난 글을 지운다 */
  private undo(): void {
    this.joined = false;
    this.res?.set('', '');
    if (this.after2) this.after2.innerHTML = '';
    this.ta = null;
    const v = this.s.rig.v;
    v.mode = 'idle';
    v.better = '';
  }

  /** 사용자가 손댔다 — 시범이면 멈춘다 */
  private hand(): void {
    if (!this.demo) return;
    this.demo = false;
    this.timers = [];
    this.res?.set('', '');
  }

  private setProb(i: number): void {
    this.undo();
    this.prob = i;
    if (this.stage < 2) this.picks = [];
    this.sync();
  }

  private toggle(i: number): void {
    const at = this.picks.indexOf(i);
    if (at < 0 && this.picks.length >= 3) return void this.res?.set('bad', CARD.tooMany);
    this.undo();
    if (at >= 0) this.picks.splice(at, 1);
    else this.picks.push(i);
    this.sync();
  }

  // ───── 판정 ─────

  /** 어긋난 까닭을 보이고, 띠는 조금 꼬이다 풀린다 */
  private bad(text: string, kind: 'bad' | 'info' = 'bad'): void {
    this.res?.set(kind, text);
    const v = this.s.rig.v;
    v.mode = this.picks.length > 1 ? 'try' : 'idle';
    this.later(1.4, () => {
      if (!this.joined) v.mode = 'idle';
    });
  }

  private join(): void {
    this.undo();
    if (this.prob < 0) return void this.res?.set('bad', CARD.noProblem);
    if (!this.picks.length) return void this.res?.set('bad', CARD.zero);
    if (this.picks.length === 1) return this.bad(CARD.one);
    for (let a = 0; a < this.picks.length; a++)
      for (let b = a + 1; b < this.picks.length; b++)
        if (kindOf(this.picks[a]!) === kindOf(this.picks[b]!)) return this.bad(fill(CARD.same, { 가: CARD.cards[this.picks[a]!]!.name, 나: CARD.cards[this.picks[b]!]!.name }));
    const k = this.caseNow();
    if (k) {
      const gone = k.need.flatMap((n, i) => (has(this.picks, n) ? [] : [i]));
      const swap = (i: number): number | undefined => k.alt[i]!.find((p) => this.picks.includes(p));
      const miss = gone.find((i) => swap(i) === undefined);
      if (miss !== undefined) return this.bad(k.miss[miss]!);
      // 다른 카드로도 말이 되는 때는 틀렸다고 하지 않고, 교과서 사례에 쓰인 카드로 바꿔 보게 한다
      if (gone.length) return this.bad(fill(CARD.alt, { 대신: gone.map((i) => CARD.cards[swap(i)!]!.name).join(', '), 필요: gone.map((i) => CARD.cards[k.need[i]!]!.name).join(', ') }), 'info');
      const extra = this.picks.filter((p) => !k.need.some((n) => kindOf(n) === kindOf(p)));
      if (extra.length) return this.bad(fill(CARD.extra, { 카드: extra.map((p) => CARD.cards[p]!.name).join(', ') }));
    }
    this.joined = true;
    const v = this.s.rig.v;
    v.mode = 'joined';
    v.result = k ? CARD.cases.indexOf(k) : this.match() >= 0 ? this.match() : FREE;
    this.res?.set('info', k ? CARD.joined : CARD.joinedFree);
    if (k) this.askBenefit(k);
    else this.askLine();
  }

  /** 자유 조합이 교과서 사례와 같으면 그 번호 */
  private match(): number {
    return CARD.cases.findIndex((k) => k.need.length === this.picks.length && k.need.every((n) => has(this.picks, n)));
  }

  private askBenefit(k: (typeof CARD.cases)[number]): void {
    const a = this.after2!;
    a.appendChild(el('div', 'bl-sec', CARD.benefit));
    const box = el('div', 'bl-why');
    const n = CARD.cases.indexOf(k);
    const order = [[1, 0, 2], [2, 1, 0], [0, 2, 1], [1, 2, 0]][n]!;
    const bs: HTMLButtonElement[] = [];
    for (const i of order) {
      const b = btn(
        k.benefit[i]!,
        `ben${i}`,
        () => {
          this.hand();
          for (const q of bs) q.classList.remove('good', 'bad');
          b.classList.add(i === 0 ? 'good' : 'bad');
          if (i) {
            this.s.rig.v.better = '';
            this.res?.set('bad', k.benefitBad[i]!);
          } else this.solve(n);
        },
        ''
      );
      bs.push(b);
      box.appendChild(b);
    }
    a.appendChild(box);
  }

  private solve(n: number): void {
    const k = CARD.cases[n]!;
    this.s.rig.v.better = k.benefit[0]!;
    const byDemo = this.demo;
    this.demo = false;
    if (!byDemo) this.solved[n] = true;
    const all = this.ids().every((i) => this.solved[i]);
    if (all) this.done[this.stage] = true;
    this.res?.set('ok', `${fill(CARD.found, { 이름: k.result })} ${k.fact}${byDemo ? '' : ` ${all ? CARD.stageOk : CARD.other}`}`);
    this.sync();
    this.finish();
  }

  private askLine(): void {
    const a = this.after2!;
    a.appendChild(el('div', 'bl-sec', CARD.write));
    const ta = el('textarea', 'bl-in');
    ta.maxLength = 60;
    ta.placeholder = CARD.ph;
    ta.dataset.k = 'line';
    ta.setAttribute('aria-label', CARD.write);
    ta.addEventListener('input', () => this.hand());
    this.ta = ta;
    const r = el('div', 'bl-row');
    r.appendChild(btn(CARD.save, 'save', () => (this.hand(), this.save()), 'mk-btn mk-btn-primary'));
    a.append(ta, r);
  }

  private save(): void {
    const line = this.ta?.value.trim() ?? '';
    if (!line) return void this.res?.set('bad', CARD.emptyLine);
    const m = this.match();
    const byDemo = this.demo;
    this.demo = false;
    this.s.rig.v.better = line;
    if (!byDemo) {
      this.book.push({ tech: this.picks.map((p) => CARD.cards[p]!.name).join(' + '), line });
      this.done[2] = true;
    }
    this.res?.set('ok', m >= 0 ? fill(CARD.savedBook, { 이름: CARD.cases[m]!.result }) : CARD.saved);
    this.drawBook();
    this.finish();
  }

  private drawBook(): void {
    const h = this.host;
    if (!h) return;
    h.querySelector('[data-book]')?.remove();
    if (this.stage !== 2 || !this.book.length) return;
    const b = el('div');
    b.dataset.book = '1';
    b.appendChild(el('div', 'bl-sec', CARD.book));
    const ul = el('ul', 'bl-list');
    for (const k of this.book) ul.appendChild(el('li', '', `${k.tech} — ${k.line}`));
    b.appendChild(ul);
    h.appendChild(b);
  }

  private finish(): void {
    this.stageLabels();
    const b = this.resultBox;
    if (!b || b.childElementCount || !this.done.every(Boolean)) return;
    b.appendChild(el('div', 'bl-res ok', CARD.result));
  }

  // ───── 시범(지금 단계) ─────

  private startDemo(): void {
    this.render();
    this.demo = true;
    this.res?.set('info', CARD.demo[this.stage]!);
    const say = (): void => this.res?.set('info', CARD.demo[this.stage]!);
    const need = this.stage === 0 ? [0, 1] : this.stage === 1 ? [5, 6, 7] : [5, 10];
    this.later(1.0, () => (this.setProb(this.stage === 2 ? 1 : 0), say()));
    need.forEach((n, i) => this.later(2.0 + i * 1.0, () => (this.toggle(n), say())));
    const t0 = 2.4 + need.length;
    this.later(t0, () => this.join());
    this.later(t0 + 3.2, () => {
      if (this.stage < 2) {
        this.after2?.querySelector('[data-k="ben0"]')?.classList.add('good');
        this.solve(this.ids()[0]!);
      } else {
        if (this.ta) this.ta.value = CARD.demoLine;
        this.save();
      }
    });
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
    this.s.rig.update(dt, this.t);
  }
}

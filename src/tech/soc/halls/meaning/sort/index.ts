// ★ meaning-sort 과학일까 기술일까 가려내기(주인) — 방 안에는 움직이지 않는 탁자(scene.ts buildRoomTable)를 두고, [E] 로 들어가면
// 전용 장면(buildScene, isolate)에서 한다. 단계: 0 기준 읽기 → 1 바구니에 담기(카드 8) → 2 짝 맞추기(줄 모양 + 네 쌍) → 3 다섯 칸(덤, 영역 카드 6).
// 쉬움 = 기준 판이 늘 펴져 있고 담을 때마다 바로 알려 준다. 보통 = 기준 판이 접히고 8장을 다 담은 뒤 채점, 다섯 칸에 뜻 풀이가 없다.
// 실패 까닭(글은 data.ts SORT): 1단계 badPlace(하는 곳에 끌림)·badTool(도구에 끌림)·badNew(과학 물음을 기술에)·badMake(기술을 과학에),
// 2단계 badTopic·sameKind·badFirst(「과학이 먼저」로 네 쌍), 3단계 badBridge·defs(맞는 칸의 뜻)·badOne(로봇을 한 칸에만)·notAll.
// 검증 훅은 window.__socMeaning(아래 hook).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type ResLine, Timeline, addStation, btn, el, ensureCss, infoInto, levelRow, light, pickOn, resultLine, row, setHook, B_COLOR } from '../common';
import { NOTE_SYMBOL, SORT, STATIONS, UI, fill } from '../data';
import { SORT_X, SORT_Z, type Slot, type Zone } from '../zone';
import { warmIsolated } from '../../warm';
import { DOMAINS, ORIGIN, TOP, buildRoomTable, buildScene, homePose, topicName, type Kind, type SortScene } from './scene';

type Stage = 0 | 1 | 2 | 3;
const CARDS = SORT.cards;
const DOM = SORT.s3.cards;
type Card = (typeof CARDS)[number];
const cardOf = (id: string): Card | undefined => CARDS.find((c) => c.id === id);
const domOf = (id: string): (typeof DOM)[number] | undefined => DOM.find((c) => c.id === id);
const ROBOT = 'd-robot';
/** 하는 곳이 엇갈리게 이끄는 카드 */
const BY_PLACE = ['s-clay', 't-boil'];

function reason(id: string): string {
  const c = cardOf(id)!;
  if (BY_PLACE.includes(id)) return SORT.s1.badPlace;
  if (c.tool) return SORT.s1.badTool;
  return c.kind === 'sci' ? SORT.s1.badNew : SORT.s1.badMake;
}

class SortExp implements Experience {
  private x: ExperienceCtx | null = null;
  private stage: Stage = 0;
  private easy = true;
  private sel: string | null = null;
  private placed = new Map<string, Kind>();
  private marked = new Set<string>();
  private both = true;
  private linked = new Set<string>();
  private dom = new Map<string, Set<string>>();
  private done: boolean[] = [false, false, false, false];
  private demo = false;
  private tl = new Timeline();
  private host: HTMLElement | null = null;
  private res: ResLine | null = null;
  private stageCtl: { set(i: number): void } | null = null;
  private levelCtl: { set(i: number): void } | null = null;
  private unpick: (() => void) | null = null;
  /** 단추를 다시 칠하는 함수(단계마다 바뀜) */
  private paintUi: () => void = () => undefined;

  constructor(private c: Ctx, private s: SortScene) {}

  // ───────── 들어가기·나가기 ─────────

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const p = x.panel;
    p.title(SORT.title, SORT.line);
    this.easy = true;
    this.levelCtl = levelRow(p, SORT.s0.easy, SORT.s0.normal, (e) => this.level(e));
    this.stageCtl = p.choices(SORT.stages, (i) => this.stageTo(i));
    this.host = el('div');
    p.body.appendChild(this.host);
    p.text(SORT.desc);
    infoInto(p, STATIONS[SORT.id], B_COLOR);
    const n = el('p', 'mk-exp-note');
    n.append(noteEl('exp'), ' ', noteEl(NOTE_SYMBOL));
    p.body.appendChild(n);
    p.text(SORT.note, 'mk-exp-note');
    this.clearFrom(0);
    this.open(0);
    // 고른 카드가 없으면 바구니·칸(보이지 않는 상자) 너머의 카드를 집는다 — 담아 둔 카드도 다시 고를 수 있게
    this.unpick = pickOn(this.c, this.s.targets, (h, all) => this.onHit((this.sel ? h : (all.find((q) => q.object.userData.card) ?? h)).object));
    setHook('__socMeaning', this.hook);
  }

  exit(): void {
    if (!this.x) return;
    this.tl.cancel();
    this.unpick?.();
    this.unpick = null;
    this.s.group.visible = false;
    this.x = null;
    this.host = null;
    this.res = null;
    this.stageCtl = null;
    this.levelCtl = null;
    this.paintUi = () => undefined;
    setHook('__socMeaning', null);
  }

  isOpen(): boolean {
    return this.x !== null;
  }

  update(dt: number, t: number): void {
    if (!this.x) return;
    this.tl.update(dt);
    this.s.update(dt, t);
  }

  private view(): void {
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    // 넓은 화면은 창이 오른쪽을 덮으므로 과녁을 오른쪽으로, 좁은 화면은 창이 아래를 덮으므로 아래로 옮긴다
    const wide = asp >= 1.1;
    const dx = wide ? 0.2 : 0;
    const D = wide ? 5.0 * Math.max(1, 1.55 / asp) : 9.4;
    const ty = wide ? 1.3 : -0.55;
    const o = ORIGIN;
    // 짝 맞추기는 카드가 네 줄이라 더 위에서 내려다본다
    const up = this.stage === 2 ? 0.68 : this.stage === 1 ? 0.5 : 0.42;
    this.x?.focus({ pos: [o.x + dx, ty + D * up, o.z + D * Math.sqrt(1 - up * up)], target: [o.x + dx, ty - (up > 0.5 ? 0.15 : 0), o.z - 0.1] }, 0.6);
    this.x?.setOrbitLimits(2, wide ? 8 : 12);
  }

  // ───────── 상태 ─────────

  /** n 단계부터 뒤를 비운다 */
  private clearFrom(n: number): void {
    this.tl.cancel();
    this.demo = false;
    this.sel = null;
    this.marked.clear();
    if (n <= 1) this.placed.clear();
    if (n <= 2) {
      this.linked.clear();
      this.both = true;
    }
    this.dom.clear();
    for (let i = n; i < 4; i++) this.done[i] = false;
  }

  /** 쉬움·보통을 바꾸면 지금 단계부터 다시 한다 */
  private level(easy: boolean): void {
    this.easy = easy;
    this.levelCtl?.set(easy ? 0 : 1);
    const k = this.stage;
    if (k > 0) this.clearFrom(k);
    this.open(k);
  }

  /** 단계로 가기 — 앞 단계를 건너뛰었으면 바르게 채운다 */
  private stageTo(i: number): void {
    const k = Math.max(0, Math.min(3, i)) as Stage;
    this.tl.cancel();
    this.demo = false;
    this.sel = null;
    this.marked.clear();
    let skip = false;
    if (k > 0) this.done[0] = true;
    if (k > 1 && !this.done[1]) {
      for (const c of CARDS) this.placed.set(c.id, c.kind);
      this.done[1] = skip = true;
    }
    if (k > 2 && !this.done[2]) {
      for (const t of SORT.topics) this.linked.add(t.id);
      this.both = this.done[2] = skip = true;
    }
    this.open(k);
    if (skip && !this.done[k]) this.say('info', SORT.skipFill);
  }

  private open(k: Stage): void {
    this.stage = k;
    this.stageCtl?.set(k);
    this.s.show(k);
    this.renderPanel();
    this.layout(true);
    this.view();
    if (this.done[k] && k > 0) this.succeed();
  }

  private say(kind: 'ok' | 'bad' | 'info' | '', text: string): void {
    this.res?.set(kind, text);
    // 채점하기·끝내기는 카드 아래에 있어, 판정 글이 위로 밀려나 있으면 보이게 올린다
    if (kind === 'ok' || kind === 'bad') this.res?.el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  private rightCount(): number {
    return CARDS.filter((c) => this.placed.get(c.id) === c.kind).length;
  }

  /** 카드·판·줄을 지금 상태대로(snap = 날아가지 않고 바로) */
  private layout(snap = false): void {
    const s = this.s;
    s.rule(this.easy || this.stage === 0);
    // 물음 카드
    const n = { sci: 0, tech: 0 };
    CARDS.forEach((c, i) => {
      const cd = s.cards.get(c.id)!;
      const at = this.placed.get(c.id);
      const to = this.stage === 2 ? s.matchPose(c.id) : at ? s.basketPose(at, n[at]++) : homePose(i);
      if (snap && this.stage !== 2) cd.snap(to);
      else cd.go(to);
    });
    // 영역 카드
    DOM.forEach((d, i) => {
      const cd = s.domains.get(d.id)!;
      const at = [...(this.dom.get(d.id) ?? [])];
      const to = at.length ? s.binPose(at[0]!, d.id === ROBOT) : s.domainHome(i);
      if (snap) cd.snap(to);
      else cd.go(to);
      if (d.id !== ROBOT) return;
      const tw = s.domains.get('twin')!;
      const was = tw.mesh.visible;
      tw.mesh.visible = at.length > 1;
      if (at.length > 1 && !was) {
        tw.snap(to);
        tw.go(s.binPose(at[1]!, true));
      }
      s.fuse(this.stage === 3 && at.length > 1);
    });
    // 이음 줄
    s.links(
      [...this.linked].map((topic) => {
        const a = s.matchPose(CARDS.find((c) => c.topic === topic && c.kind === 'sci')!.id).p.clone();
        const b = s.matchPose(CARDS.find((c) => c.topic === topic && c.kind === 'tech')!.id).p.clone();
        a.x += 0.35;
        b.x -= 0.35;
        a.y = b.y = TOP + 0.22;
        return { topic, from: a, to: b };
      }),
      this.both
    );
    this.paint();
  }

  private paint(): void {
    const s = this.s;
    for (const [id, cd] of s.cards) cd.mark(id === this.sel ? 'sel' : this.marked.has(id) ? 'bad' : null);
    for (const [id, cd] of s.domains) cd.mark(id === this.sel ? 'sel' : null);
    /** 보통은 채점하기 전에 맞고 틀림을 드러내지 않는다 */
    const hide = this.stage === 1 && !this.easy && !this.done[1];
    s.lit.clear();
    for (const t of SORT.topics) {
      if (this.stage === 2) {
        if (this.linked.has(t.id)) s.lit.add(t.id);
      } else if (this.stage === 1) {
        if (!hide && CARDS.filter((c) => c.topic === t.id).every((c) => this.placed.get(c.id) === c.kind)) s.lit.add(t.id);
      } else s.lit.add(t.id);
    }
    s.score(hide ? fill(SORT.s1.left, { 수: CARDS.length - this.placed.size }) : fill(SORT.score, { 수: this.rightCount() }));
    this.paintUi();
  }

  /** 단계 성공 */
  private succeed(): void {
    const first = !this.done[this.stage];
    this.done[this.stage] = true;
    this.demo = false;
    this.say('ok', this.stage === 1 ? SORT.s1.success : this.stage === 2 ? SORT.s2.success : SORT.s3.success);
    if (first && this.stage < 3) for (const t of SORT.topics) this.s.flash(t.id);
    this.paint();
  }

  private stopDemo(): void {
    if (!this.demo) return;
    this.tl.cancel();
    this.demo = false;
  }

  // ───────── 1단계: 바구니 ─────────

  private select(id: string): void {
    this.sel = this.sel === id ? null : id;
    this.paint();
  }

  private sortCard(id: string, k: Kind): boolean {
    const c = cardOf(id);
    if (this.stage !== 1 || !c || this.done[1]) return false;
    if (this.easy && this.placed.has(id)) return false;
    this.sel = null;
    this.marked.delete(id);
    if (this.easy) {
      if (c.kind !== k) {
        this.marked.add(id);
        this.s.cards.get(id)!.go(this.s.basketPose(k, 4), 0.35, homePose(CARDS.indexOf(c)));
        this.say('bad', reason(id));
        this.paint();
        return false;
      }
      this.placed.set(id, k);
      this.s.flash(c.topic);
      this.layout();
      if (this.placed.size === CARDS.length) this.succeed();
      else if (!this.demo) this.say('info', fill(SORT.s1.ok, { 기준: SORT.rule[k] }));
      return true;
    }
    this.placed.set(id, k);
    this.layout();
    const left = CARDS.length - this.placed.size;
    if (!this.demo) this.say('info', left ? fill(SORT.s1.left, { 수: left }) : SORT.s1.allIn);
    return true;
  }

  private check(): void {
    if (this.stage !== 1 || this.done[1]) return;
    const left = CARDS.length - this.placed.size;
    if (left) {
      this.say('info', fill(SORT.s1.left, { 수: left }));
      return;
    }
    const wrong = CARDS.filter((c) => this.placed.get(c.id) !== c.kind).map((c) => c.id);
    if (!wrong.length) {
      this.succeed();
      return;
    }
    // 맞게 담은 카드는 그대로 두고 틀린 카드만 빨간 표시를 달아 탁자로 돌려보낸다
    this.marked = new Set(wrong);
    for (const id of wrong) this.placed.delete(id);
    this.layout();
    const why = [...new Set(wrong.map(reason))];
    this.say('bad', `${fill(SORT.score, { 수: this.rightCount() })}. ${SORT.s1.redo} ${why.join(' ')}`);
  }

  // ───────── 2단계: 짝 ─────────

  private tapMatch(id: string): void {
    const c = cardOf(id);
    if (!c || this.linked.has(c.topic)) return;
    if (!this.sel || this.sel === id) {
      this.marked.clear();
      this.select(id);
    } else this.link(this.sel, id);
  }

  private link(a: string, b: string): boolean {
    const p = cardOf(a);
    const q = cardOf(b);
    if (this.stage !== 2 || !p || !q || this.linked.has(p.topic) || this.linked.has(q.topic)) return false;
    this.sel = null;
    if (p.kind === q.kind || p.topic !== q.topic) {
      this.marked = new Set([a, b]);
      this.say('bad', p.kind === q.kind ? SORT.s2.sameKind : SORT.s2.badTopic);
      this.paint();
      return false;
    }
    this.marked.clear();
    this.linked.add(p.topic);
    this.s.flash(p.topic);
    this.layout();
    if (!this.demo) this.say('info', fill(SORT.s2.linked, { 주제: topicName(p.topic) }));
    this.judgeMatch();
    return true;
  }

  private style(both: boolean): void {
    if (this.stage !== 2) return;
    this.both = both;
    if (!both) this.done[2] = false;
    this.layout();
    this.judgeMatch();
  }

  private judgeMatch(): void {
    if (this.linked.size < SORT.topics.length) return;
    if (this.both) this.succeed();
    else this.say('bad', `${SORT.s2.badFirst} ${SORT.s2.fixStyle}`);
  }

  // ───────── 3단계: 다섯 칸 ─────────

  private domain(id: string, slot: string): boolean {
    const d = domOf(id);
    if (this.stage !== 3 || !d || !DOMAINS.includes(slot as never)) return false;
    const at = this.dom.get(id) ?? new Set<string>();
    if (at.has(slot)) return false;
    this.sel = null;
    if (!d.slots.includes(slot)) {
      // 틀린 칸에 닿았다가 돌아온다
      const home = at.size ? this.s.binPose([...at][0]!, id === ROBOT) : this.s.domainHome(DOM.indexOf(d));
      this.s.domains.get(id)!.go(this.s.binPose(slot, true), 0.35, home);
      this.say('bad', id === 'd-build' && slot === 'move' ? SORT.s3.badBridge : SORT.s3.defs[d.slots[0] as keyof typeof SORT.s3.defs]);
      this.paint();
      return false;
    }
    at.add(slot);
    this.dom.set(id, at);
    this.layout();
    if (!this.demo) this.say('info', `${fill(SORT.s3.put, { 칸: SORT.s3.slots[slot as keyof typeof SORT.s3.slots] })}${at.size > 1 ? ` ${SORT.s3.fuse}!` : ''}`);
    return true;
  }

  private finish(): void {
    if (this.stage !== 3) return;
    if (DOM.some((d) => !this.dom.get(d.id)?.size)) this.say('bad', SORT.s3.notAll);
    else if ((this.dom.get(ROBOT)?.size ?? 0) < 2) this.say('bad', SORT.s3.badOne);
    else this.succeed();
  }

  // ───────── 시범 ─────────

  private startDemo(): void {
    const k = this.stage;
    if (!k) return;
    this.clearFrom(k);
    this.renderPanel();
    this.layout();
    this.demo = true;
    const pick = (id: string) => () => {
      this.sel = id;
    };
    const seq = (steps: string[], acts: (() => void)[]): void => {
      steps.forEach((t, i) =>
        this.tl.add(i ? 2.4 : 0.2, () => {
          acts[i]?.();
          this.say('info', t);
          this.paint();
        })
      );
      this.tl.add(1.5, () => {
        this.demo = false;
      });
    };
    if (k === 1)
      seq(SORT.s1.demo, [
        pick('s-bolt'),
        () => {
          this.sortCard('s-bolt', 'sci');
          this.sel = 't-bolt';
        },
        () => this.sortCard('t-bolt', 'tech')
      ]);
    else if (k === 2) seq(SORT.s2.demo, [pick('s-boil'), () => this.link('s-boil', 't-boil')]);
    else seq(SORT.s3.demo, [pick(ROBOT), () => this.domain(ROBOT, 'info'), () => this.domain(ROBOT, 'make')]);
  }

  private restart(): void {
    this.clearFrom(0);
    this.open(0);
  }

  /** 3D 에서 누른 것 */
  private onHit(o: THREE.Object3D): void {
    const d = o.userData as { card?: string; basket?: Kind; bin?: string };
    this.stopDemo();
    if (d.card) {
      if (this.stage === 2) this.tapMatch(d.card);
      else if (this.stage === 1) this.selectSort(d.card);
      else if (this.stage === 3 && domOf(d.card)) this.select(d.card);
    } else if (d.basket && this.sel && this.stage === 1) this.sortCard(this.sel, d.basket);
    else if (d.bin && this.sel && this.stage === 3) this.domain(this.sel, d.bin);
  }

  private selectSort(id: string): void {
    if (cardOf(id) && !this.done[1] && !(this.easy && this.placed.has(id))) this.select(id);
  }

  // ───────── 창 ─────────

  private renderPanel(): void {
    const h = this.host;
    if (!h) return;
    h.innerHTML = '';
    this.paintUi = () => undefined;
    const k = this.stage;
    // 기준: 쉬움은 펴 두고, 보통은 시작하면 접는다(눌러서 다시 펼 수 있다)
    const rule = el('details', 'mn-rule');
    rule.open = this.easy || k === 0;
    const sum = el('summary', '', SORT.ruleTitle);
    sum.style.fontWeight = '900';
    sum.style.cursor = 'pointer';
    rule.append(sum, el('div', 's', SORT.rule.sci), el('div', 't', SORT.rule.tech));
    if (k < 3) h.appendChild(rule);
    if (k === 0) {
      h.append(el('p', '', SORT.s0.head), el('p', '', SORT.s0.go));
      this.res = resultLine(h);
      row(h, [[UI.start, () => this.stageTo(1), true]]);
      return;
    }
    h.appendChild(el('p', '', k === 1 ? SORT.s1.head : k === 2 ? SORT.s2.head : SORT.s3.head));
    const btns = new Map<string, HTMLButtonElement>();
    const box = (cls: string, two: boolean): HTMLElement => {
      const g = el('div', cls);
      if (two) {
        g.style.display = 'grid';
        g.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
      }
      return g;
    };
    const add = (parent: HTMLElement, id: string, text: string, small: string, f: () => void): HTMLButtonElement => {
      const b = el('button', '', text);
      b.type = 'button';
      b.dataset.id = id;
      if (small) b.appendChild(el('small', '', small));
      b.addEventListener('click', () => {
        this.stopDemo();
        f();
      });
      parent.appendChild(b);
      btns.set(id, b);
      return b;
    };

    // 고를 칸(바구니·줄 모양·다섯 칸) → 결과 줄 → 카드 차례: 결과가 늘 창 위쪽에서 보인다
    const cards = box('mn-cards', true);
    if (k === 1) {
      const bins = box('mn-bins', true);
      for (const kd of ['sci', 'tech'] as const)
        add(bins, kd, kd === 'sci' ? SORT.s1.toSci : SORT.s1.toTech, SORT.basketSub[kd], () => {
          if (this.sel) this.sortCard(this.sel, kd);
          else this.say('info', SORT.s1.head);
        }).appendChild(el('em'));
      h.appendChild(bins);
      this.res = resultLine(h);
      // 탁자 위 차례와 같게(주제가 섞이게)
      const order = CARDS.map((c, i) => ({ c, p: homePose(i).p })).sort((a, b) => a.p.z - b.p.z || a.p.x - b.p.x);
      for (const { c } of order) add(cards, c.id, c.text, `${SORT.placeLabel}: ${c.place}${c.tool ? ` · ${SORT.toolLabel}: ${c.tool}` : ''}`, () => this.selectSort(c.id));
    } else if (k === 2) {
      h.appendChild(el('p', 'mn-sec', SORT.s2.styleLabel));
      const chips = box('mn-chips', false);
      for (const s of ['both', 'first'] as const) add(chips, s, SORT.s2.styles[s], '', () => this.style(s === 'both'));
      h.appendChild(chips);
      this.res = resultLine(h);
      const byRow = (kd: Kind): Card[] => CARDS.filter((c) => c.kind === kd).sort((a, b) => this.s.matchPose(a.id).p.z - this.s.matchPose(b.id).p.z);
      const tech = byRow('tech');
      byRow('sci').forEach((c, i) => {
        for (const q of [c, tech[i]!]) add(cards, q.id, q.text, '', () => this.tapMatch(q.id));
      });
    } else {
      const bins = box('mn-bins', false);
      for (const d of DOMAINS)
        add(bins, d, SORT.s3.slots[d], '', () => {
          if (this.sel) this.domain(this.sel, d);
          else this.say('info', SORT.s3.head);
        });
      h.appendChild(bins);
      this.res = resultLine(h);
      for (const d of DOM) add(cards, d.id, d.text, '', () => this.select(d.id));
    }
    h.appendChild(cards);

    const acts = el('div', 'mn-row');
    h.appendChild(acts);
    const act = (label: string, f: () => void): HTMLButtonElement =>
      btn(
        acts,
        label,
        () => {
          this.stopDemo();
          f();
        },
        true
      );
    const chk = k === 1 && !this.easy ? act(UI.check, () => this.check()) : null;
    if (k === 3) act(UI.finish, () => this.finish());
    const next = k < 3 ? act(UI.next, () => this.stageTo(k + 1)) : null;
    const info = el('p', 'mn-count');
    h.appendChild(info);
    row(h, [
      [UI.demo, () => this.startDemo()],
      [UI.reset, () => this.restart()]
    ]);
    if (k === 3 && this.easy) {
      const defs = el('div', 'mn-tip');
      for (const d of DOMAINS) defs.appendChild(el('div', '', SORT.s3.defs[d]));
      h.appendChild(defs);
    }
    const fin = el('div', 'mn-tip');
    fin.append(el('b', '', SORT.result.title), el('div', '', SORT.result.body));
    h.appendChild(fin);

    this.paintUi = () => {
      const ok = this.done[k]!;
      if (next) next.style.display = ok ? '' : 'none';
      if (chk) chk.style.display = ok ? 'none' : '';
      info.textContent = ok ? (k < 3 ? SORT.stageDone : '') : k === 1 ? fill(SORT.s1.left, { 수: CARDS.length - this.placed.size }) : '';
      fin.style.display = ok && k >= 2 ? '' : 'none';
      for (const [id, b] of btns) {
        const c = cardOf(id);
        const d = domOf(id);
        b.classList.toggle('sel', id === this.sel || (id === 'both' && this.both) || (id === 'first' && !this.both));
        if (c) {
          b.classList.toggle('done', k === 1 ? this.placed.has(id) : this.linked.has(c.topic));
          b.classList.toggle('bad', this.marked.has(id));
        } else if (d) b.classList.toggle('done', !!this.dom.get(id)?.size && !(this.easy && this.dom.get(id)!.size < d.slots.length));
        else if (id === 'sci' || id === 'tech') b.querySelector('em')!.textContent = String([...this.placed.values()].filter((v) => v === id).length);
        else if (k === 3) b.classList.toggle('good', [...this.dom.values()].some((s) => s.has(id)));
      }
    };
  }

  // ───────── 검증 훅 ─────────

  private hook = {
    sort: (a: string) => this.sortCard(a.split(':')[0]!, a.split(':')[1] as Kind),
    check: () => this.check(),
    link: (a: string) => this.link(a.split(':')[0]!, a.split(':')[1]!),
    style: (s: string) => this.style(s === 'both'),
    domain: (a: string) => this.domain(a.split(':')[0]!, a.split(':')[1]!),
    finish: () => this.finish(),
    stageTo: (i: number) => this.stageTo(i),
    level: (e: number) => this.level(e === 0),
    demo: () => this.startDemo(),
    reset: () => this.restart(),
    state: () => ({
      stage: this.stage,
      easy: this.easy,
      kind: this.res?.kind() ?? '',
      text: this.res?.text() ?? '',
      demo: this.demo,
      sel: this.sel,
      placed: Object.fromEntries(this.placed),
      marked: [...this.marked],
      both: this.both,
      linked: [...this.linked],
      dom: Object.fromEntries([...this.dom].map(([k, v]) => [k, [...v]])),
      done: [...this.done]
    })
  };
}

export function buildSort(c: Ctx, s: Slot): Zone {
  buildRoomTable(c, SORT_X, SORT_Z);
  c.kit.collider.addBox(SORT_X, SORT_Z, 2.55, 1.2);
  light(c, [SORT_X, 5.2, SORT_Z + 3], [SORT_X, 1.0, SORT_Z], { intensity: 150, angle: 0.62 });
  const scene = buildScene(c);
  const exp = new SortExp(c, scene);
  addStation(c, { id: SORT.id, title: SORT.title, pos: [s.pos[0], s.pos[1]], exp, reach: 2.6, bubbleY: 3.0, verb: SORT.verb });
  let frames = 0;
  let gone = false;
  return {
    stations: 1,
    update() {
      // 처음 들어갈 때 화면이 멈추지 않게 전용 장면을 미리 짓는다
      if (frames < 3 && ++frames === 3 && !exp.isOpen())
        warmIsolated(c.kit, scene.group, { pos: [ORIGIN.x, 3.2, ORIGIN.z + 6], target: [ORIGIN.x, 1.2, ORIGIN.z] }, () => !gone && !exp.isOpen());
    },
    dispose() {
      gone = true;
      exp.exit();
    }
  };
}

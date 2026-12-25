// ★ change-chain 「기술이 바꾼 사회 사슬 잇기」(주인) — 방 안 북쪽 벽 앞에는 사슬 선반 겉모습만 두고, [E] 로 들어가면 전용 장면(scene.ts, isolate)에서 체험한다.
// 1단계: 사슬을 골라 카드 상자의 카드를 앞에서 뒤로 잇는다. 맞으면 카드가 날아가 꽂히고 고리가 걸린다. 틀리면 튕겨 돌아오고 까닭이 뜬다.
//        실패 갈래: 함정 카드(why) · 다른 사슬의 카드(failOther) · 1769년 앞에 1830년 철도(failYear) · 도시를 일찍(failReverse) · 그 밖의 순서(failOrder).
//        사슬 ⑤ 는 첫 칸 뒤 두 갈래(전동기 갈래는 그 칸에서 끝) — 어느 갈래를 먼저 이어도 맞다. 쉬움 = 그 사슬 카드만 + 칸 색, 보통 = 다른 사슬 카드·함정 카드가 섞임.
// 2단계: 저울 두 접시에 좋은·나쁜 영향 카드를 올린다. 실패 갈래: 접시를 바꿔 올림(failPlate) · 나쁜 쪽을 비움(failBadEmpty) · 좋은 쪽을 비움(failGoodEmpty).
//        사슬 ①②③ 의 나쁜 쪽은 채점하지 않는 「내 생각」, 사슬 ④ 는 「고친 일」 자리가 하나 더 있다.
// 3단계: 여섯 사슬을 모두 끝내면 열리는 한 줄 정리(failSummary). 이은 사슬은 관 안에 있는 동안 남는다. 검증 훅: window.__changeChain.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { sfx } from '../../../../../musk/kit/audio';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type OrderGame, type ResLine, Timeline, addStation, btn, el, ensureCss, light, orderGame, pickOn, resultLine, rng, row, setHook } from '../common';
import { CHAIN as T, UI, fill, type Card } from '../data';
import type { Slot, Zone } from '../zone';
import { warmIsolated } from '../../warm';
import { BAL_X, BOX_POS, CARD_Z, FIX_X, ORIGIN, PLATE_X, RACK_CX, ROWS, TABLE_Z, buildChainScene, buildRoomShelf, rowY, slotX, type ChainScene, type RackState } from './scene';

type Plate = 'good' | 'bad' | 'fix';
interface PlateState {
  good: boolean;
  bad: string[];
  fix: boolean;
  mine: string;
}
/** 보통 단계에서 상자에 섞는 다른 사슬 카드 수 */
const MIX = 3;
const RIGHT = 10;
const WRONG = 2;
const N = T.chains.length;
/** 색 숫자 → #rrggbb */
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

function shuffle<A>(a: A[], seed: number): A[] {
  const r = rng(seed);
  const o = [...a];
  for (let k = 0; k < 3; k++) r();
  for (let i = o.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [o[i], o[j]] = [o[j]!, o[i]!];
  }
  return o;
}

interface BoxCard {
  card: Card;
  /** 이 카드가 속한 사슬 */
  chain: number;
  trap?: string;
}

function boxCards(ci: number, easy: boolean): BoxCard[] {
  const list: BoxCard[] = ROWS[ci]!.map((s) => ({ card: s.card, chain: ci }));
  if (!easy) {
    const d = T.chains[ci]!;
    const others = T.chains.flatMap((_, k) => (k === ci ? [] : ROWS[k]!.map((s) => ({ card: s.card, chain: k }))));
    list.push(...shuffle(others, 40 + ci).slice(0, MIX));
    if (d.trap) list.push({ card: d.trap, chain: ci, trap: d.trap.why });
  }
  const out = shuffle(list, 11 + ci * 7);
  // 바른 차례 그대로 나오지 않게
  if (out.slice(0, 2).every((b, i) => b.card.key === ROWS[ci]![i]?.card.key)) out.reverse();
  return out;
}

interface Fly {
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  ok: boolean;
  r: number;
  i: number;
}

class ChainExp implements Experience {
  private x: ExperienceCtx | null = null;
  private stage = 0;
  private ci = 3;
  private easy = true;
  private st: RackState;
  private plates: PlateState[];
  private score = 0;
  private sumDone = false;
  private sumPlaced: string[] = [];
  private fly: Fly | null = null;
  private tl = new Timeline();
  private demo = false;
  private snap: { placed: boolean[][]; plate: PlateState; fin: boolean; ci: number; score: number } | null = null;
  private selCard: string | null = null;
  private fast = 1;
  private res: ResLine | null = null;
  private host: HTMLElement | null = null;
  private seg: { set(i: number): void } | null = null;
  private game: OrderGame | null = null;
  private unpick: (() => void) | null = null;
  private viewKey = '';

  constructor(
    private c: Ctx,
    private s: ChainScene,
    st: RackState
  ) {
    this.st = st;
    this.plates = T.chains.map(() => ({ good: false, bad: [], fix: false, mine: '' }));
  }

  // ── 들고 남 ──

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const p = x.panel;
    p.title(T.title, T.line);
    this.seg = p.choices(T.stages, (i) => {
      this.stopDemo();
      this.go(i);
    });
    // 카드 상자까지 창을 내려도 결과 글이 늘 보이게 위에 붙여 둔다
    const stick = el('div');
    Object.assign(stick.style, { position: 'sticky', top: '0', zIndex: '3', background: '#20282b', borderRadius: '10px' });
    p.body.appendChild(stick);
    this.res = resultLine(stick);
    this.host = el('div');
    p.body.appendChild(this.host);
    p.text(T.desc);
    const n = el('p', 'mk-exp-note');
    n.append(noteEl('exp'));
    p.body.appendChild(n);
    p.text(T.note, 'mk-exp-note');
    p.text(T.more, 'mk-exp-note');
    this.unpick = pickOn(this.c, this.s.picks, (h) => {
      if (this.stage !== 1) return;
      this.stopDemo();
      if (this.selCard) this.plate(this.selCard, h.object.name as Plate);
    });
    this.viewKey = '';
    this.go(this.allFin() && !this.sumDone ? 2 : 0);
    setHook('__changeChain', this.hook);
  }

  exit(): void {
    if (!this.x) return;
    this.stopDemo();
    this.tl.cancel();
    this.landNow();
    this.s.marker.hide();
    this.s.group.visible = false;
    this.unpick?.();
    this.unpick = null;
    this.x = null;
    this.res = null;
    this.host = null;
    this.seg = null;
    this.game = null;
    setHook('__changeChain', null);
  }

  // ── 상태 ──

  private allFin(): boolean {
    return this.st.fin.every(Boolean);
  }
  private linked(ci: number): boolean {
    return this.st.placed[ci]!.every(Boolean);
  }
  private say(k: 'ok' | 'bad' | 'info' | '', t: string): void {
    this.res?.set(k, t);
  }
  private name(ci = this.ci): string {
    return `${T.chains[ci]!.no} ${T.chains[ci]!.name}`;
  }

  private go(i: number): void {
    this.landNow();
    this.stage = i;
    this.seg?.set(i);
    this.selCard = null;
    this.s.marker.hide();
    this.say('', '');
    if (i === 1 && !this.linked(this.ci)) {
      const k = T.chains.findIndex((_, a) => this.linked(a) && !this.st.fin[a]);
      const any = T.chains.findIndex((_, a) => this.linked(a));
      if (k >= 0) this.ci = k;
      else if (any >= 0) this.ci = any;
    }
    this.sync();
  }

  /** 지금 상태대로 3D 와 창을 다시 맞춘다 */
  private sync(): void {
    this.st.active = this.stage < 2 ? this.ci : -1;
    this.st.easy = this.easy;
    this.s.rack.paint();
    this.syncPlates();
    this.s.setSummary(this.stage === 2 && this.allFin() ? this.sumWords() : null);
    if (this.stage !== 2) this.syncPlates();
    this.render();
    this.view();
  }

  private sumWords(): string[] {
    return this.sumPlaced.map((k) => T.summary.find((c) => c.key === k)!.text);
  }

  private syncPlates(): void {
    const d = T.chains[this.ci]!;
    const p = this.plates[this.ci]!;
    const show = this.linked(this.ci);
    const badCard = d.bad?.filter((b) => p.bad.includes(b.key)).pop();
    const bad = d.bad ? (badCard?.text ?? null) : p.mine ? `${T.mine}: ${p.mine}` : null;
    this.s.setPlates({ good: show && p.good ? d.good.text : null, bad: show ? bad : null, fix: show && p.fix && d.fix ? d.fix.text : null });
    this.s.tilt = (bad ? 1 : 0) - (p.good ? 1 : 0);
  }

  // ── 1단계 ──

  private slotOf(key: string): number {
    return ROWS[this.ci]!.findIndex((s) => s.card.key === key);
  }
  private openSlot(): number {
    const p = this.st.placed[this.ci]!;
    return ROWS[this.ci]!.findIndex((s, i) => !p[i] && (s.prev < 0 || p[s.prev]));
  }

  /** 카드를 이어 본다 */
  private put(key: string): void {
    const bc = boxCards(this.ci, this.easy).find((b) => b.card.key === key);
    if (!bc) return;
    this.landNow();
    this.s.marker.hide();
    const p = this.st.placed[this.ci]!;
    const i = bc.trap || bc.chain !== this.ci ? -1 : this.slotOf(key);
    if (i >= 0 && p[i]) return;
    const row2 = ROWS[this.ci]!;
    const ok = i >= 0 && (row2[i]!.prev < 0 || p[row2[i]!.prev]!);
    if (ok) {
      p[i] = true;
      if (!this.demo) this.score += RIGHT;
      this.launch(bc, i, true);
      const d = T.chains[this.ci]!;
      if (this.linked(this.ci)) this.say('ok', fill(T.chainDone, { 사슬: this.name() }));
      else if (row2[i]!.end) this.say('ok', `${T.slotOk} ${T.branchEnd}`);
      else if (d.branch && i === d.branch.at - 1) this.say('ok', `${T.slotOk} ${T.branchNote}`);
      else this.say('ok', T.slotOk);
      this.render();
      return;
    }
    if (!this.demo) this.score = Math.max(0, this.score - WRONG);
    let why = T.failOrder;
    if (bc.trap) why = bc.trap;
    else if (bc.chain !== this.ci) why = T.failOther;
    else if (key === 's4' && !p[0]) why = T.failYear;
    else if (key === 's5') why = T.failReverse;
    this.say('bad', why);
    this.launch(bc, this.openSlot(), false);
    this.render();
  }

  private launch(bc: BoxCard, i: number, ok: boolean): void {
    const slot = Math.max(0, i);
    const to = new THREE.Vector3(slotX(slot), rowY(this.ci), CARD_Z - 0.03);
    this.s.setFly(bc.card, T.chains[bc.chain]!.color);
    this.s.fly.visible = true;
    if (ok) {
      this.s.rack.flying.add(`${this.ci}:${slot}`);
      this.s.rack.paint();
    }
    this.fly = { from: new THREE.Vector3(BOX_POS[0], BOX_POS[1] + 0.35, BOX_POS[2]), to, t: 0, ok, r: this.ci, i: slot };
    this.s.fly.position.copy(this.fly.from);
    this.view();
  }

  private landNow(): void {
    const f = this.fly;
    if (!f) return;
    this.fly = null;
    this.s.fly.visible = false;
    if (f.ok) {
      this.s.rack.flying.delete(`${f.r}:${f.i}`);
      this.s.rack.paint();
      sfx('ok');
    }
  }

  // ── 2단계 ──

  private plate(key: string, to: Plate): void {
    if (!this.linked(this.ci)) return;
    const d = T.chains[this.ci]!;
    const p = this.plates[this.ci]!;
    this.s.marker.hide();
    const right: Plate | null = d.good.key === key ? 'good' : d.bad?.some((b) => b.key === key) ? 'bad' : d.fix?.key === key ? 'fix' : null;
    if (!right) return;
    this.selCard = null;
    if (right !== to) {
      this.say('bad', T.failPlate);
      if (!this.demo) this.score = Math.max(0, this.score - WRONG);
      const mx = to === 'good' ? BAL_X - PLATE_X : to === 'bad' ? BAL_X + PLATE_X : FIX_X;
      this.s.marker.at(this.s.group, [mx, 0.8, TABLE_Z + 0.25]);
      this.render();
      return;
    }
    if (!this.demo) this.score += RIGHT;
    if (right === 'good') p.good = true;
    else if (right === 'bad') p.bad.push(key);
    else p.fix = true;
    if (right === 'fix') this.say('ok', T.smogLine);
    else this.say('ok', `${right === 'good' ? T.goodPlate : T.badPlate} · ${(right === 'good' ? d.good : d.bad!.find((b) => b.key === key)!).text}`);
    this.syncPlates();
    this.render();
  }

  private finish(): void {
    if (!this.linked(this.ci)) return;
    const d = T.chains[this.ci]!;
    const p = this.plates[this.ci]!;
    this.s.marker.hide();
    if (!p.good) {
      this.say('bad', T.failGoodEmpty);
      this.s.marker.at(this.s.group, [BAL_X - PLATE_X, 0.7, TABLE_Z + 0.25]);
      return;
    }
    if (d.bad && !p.bad.length) {
      this.say('bad', T.failBadEmpty);
      this.s.marker.at(this.s.group, [BAL_X + PLATE_X, 0.7, TABLE_Z + 0.25]);
      return;
    }
    this.st.fin[this.ci] = true;
    this.s.rack.paint();
    this.say('ok', fill(T.plateDone, { 사슬: this.name() }) + (d.fix ? ` ${T.smogLine}` : ''));
    this.render();
  }

  // ── 창 ──

  private chainRow(h: HTMLElement, enabled: (i: number) => boolean): void {
    h.appendChild(el('p', 'cg-sec', T.pickChain));
    const g = el('div', 'cg-pick');
    T.chains.forEach((d, i) => {
      const b = el('button', i === this.ci ? 'sel' : '', `${this.name(i)}${this.st.fin[i] ? ' ✓' : ''}`);
      b.type = 'button';
      b.style.borderLeft = `5px solid ${hex(d.color)}`;
      b.style.flex = '1 1 30%';
      b.disabled = !enabled(i);
      if (b.disabled) b.classList.add('used');
      b.addEventListener('click', () => {
        this.stopDemo();
        this.landNow();
        this.ci = i;
        this.selCard = null;
        this.s.marker.hide();
        this.say('', '');
        this.sync();
      });
      g.appendChild(b);
    });
    h.appendChild(g);
  }

  private cardButton(card: Card, color: number, used: boolean, onClick: () => void, mark = ''): HTMLButtonElement {
    const b = el('button', used ? 'used' : '');
    b.type = 'button';
    b.dataset.key = card.key;
    b.disabled = used;
    b.style.borderLeft = `7px solid ${hex(color)}`;
    if (card.year) b.appendChild(el('small', '', card.year));
    b.appendChild(el('span', '', card.text));
    if (mark) b.appendChild(el('b', '', mark));
    b.addEventListener('click', onClick);
    return b;
  }

  private status(): string {
    return `${fill(T.score, { 점: this.score })} · ${T.done} ${this.st.fin.filter(Boolean).length}/${N}`;
  }

  private render(): void {
    const h = this.host;
    if (!h) return;
    h.textContent = '';
    h.appendChild(el('p', 'cg-count', this.status()));
    if (this.stage === 0) this.renderLink(h);
    else if (this.stage === 1) this.renderPlates(h);
    else this.renderSummary(h);
  }

  private renderLink(h: HTMLElement): void {
    this.chainRow(h, () => true);
    if (this.linked(this.ci) && !this.demo) {
      btn(h, `${T.stages[1]!} →`, () => this.go(1), true).classList.add('cg-blink');
    } else {
      const lv = el('div', 'mk-exp-seg');
      UI.levels.forEach((t, i) => {
        const b = el('button', (i === 0) === this.easy ? 'is-on' : '', t);
        b.type = 'button';
        b.addEventListener('click', () => {
          this.stopDemo();
          this.easy = i === 0;
          this.s.marker.hide();
          this.say('', '');
          this.sync();
        });
        lv.appendChild(b);
      });
      h.appendChild(lv);
      h.appendChild(el('p', 'mk-exp-note', this.easy ? T.easy : T.normal));
    }
    h.appendChild(el('div', 'cg-tip', T.how1));
    h.appendChild(el('p', 'cg-sec', `${T.box} · ${this.name()}`));
    const list = el('div', 'cg-cards');
    const p = this.st.placed[this.ci]!;
    for (const bc of boxCards(this.ci, this.easy)) {
      const i = bc.trap || bc.chain !== this.ci ? -1 : this.slotOf(bc.card.key);
      const used = i >= 0 && !!p[i];
      list.appendChild(
        this.cardButton(
          bc.card,
          T.chains[bc.chain]!.color,
          used,
          () => {
            this.stopDemo();
            this.put(bc.card.key);
          },
          used ? '✓' : ''
        )
      );
    }
    h.appendChild(list);
    row(h, [
      [UI.demo, () => this.startDemo()],
      [UI.reset, () => this.resetChain()]
    ]);
  }

  private renderPlates(h: HTMLElement): void {
    this.chainRow(h, (i) => this.linked(i));
    if (!this.linked(this.ci)) {
      h.appendChild(el('div', 'cg-tip', T.how1));
      btn(h, `← ${T.stages[0]!}`, () => this.go(0), true);
      row(h, [[UI.demo, () => this.startDemo()]]);
      return;
    }
    const d = T.chains[this.ci]!;
    const p = this.plates[this.ci]!;
    if (this.st.fin[this.ci] && !this.demo) {
      if (this.allFin()) btn(h, `${T.stages[2]!} →`, () => this.go(2), true).classList.add('cg-blink');
      else {
        const k = [...T.chains.keys()].map((a) => (this.ci + 1 + a) % N).find((a) => !this.st.fin[a])!;
        btn(h, `${this.name(k)} →`, () => {
          this.ci = k;
          this.go(this.linked(k) ? 1 : 0);
        }, true).classList.add('cg-blink');
      }
    }
    h.appendChild(el('div', 'cg-tip', T.how2));
    h.appendChild(el('p', 'cg-sec', `${T.box} · ${this.name()}`));
    const list = el('div', 'cg-cards');
    const cards = shuffle([d.good, ...(d.bad ?? []), ...(d.fix ? [d.fix] : [])], 5 + this.ci);
    for (const cd of cards) {
      const used = (cd === d.good && p.good) || p.bad.includes(cd.key) || (cd === d.fix && p.fix);
      const b = this.cardButton(cd, d.color, used, () => {
        this.stopDemo();
        this.selCard = this.selCard === cd.key ? null : cd.key;
        this.render();
      }, used ? '✓' : '');
      if (this.selCard === cd.key) b.classList.add('sel');
      list.appendChild(b);
    }
    h.appendChild(list);
    const pk = el('div', 'cg-pick');
    const names: [Plate, string][] = [
      ['good', T.goodPlate],
      ['bad', T.badPlate]
    ];
    if (d.fix) names.push(['fix', T.fixSlot]);
    for (const [k, t] of names) {
      const b = el('button', '', t);
      b.type = 'button';
      b.dataset.plate = k;
      b.disabled = !this.selCard || (k === 'bad' && !d.bad);
      if (b.disabled) b.classList.add('used');
      else b.classList.add('cg-blink');
      b.addEventListener('click', () => {
        this.stopDemo();
        if (this.selCard) this.plate(this.selCard, k);
      });
      pk.appendChild(b);
    }
    h.appendChild(pk);
    if (!d.bad) {
      h.appendChild(el('p', 'cg-sec', `${T.badPlate} · ${T.mine}`));
      const inp = el('input');
      inp.type = 'text';
      inp.maxLength = 40;
      inp.placeholder = T.minePlaceholder;
      inp.setAttribute('aria-label', T.mine);
      inp.value = p.mine;
      Object.assign(inp.style, { width: '100%', boxSizing: 'border-box', padding: '9px 10px', borderRadius: '9px', border: '1px solid rgba(42,138,118,.6)', font: 'inherit', fontSize: '14px', background: 'rgba(255,255,255,.95)', color: '#1c2320' });
      // 적는 동안 걷기 단축키가 먹지 않게
      for (const ev of ['keydown', 'keyup', 'keypress'] as const) inp.addEventListener(ev, (e) => (e as KeyboardEvent).key !== 'Escape' && e.stopPropagation());
      inp.addEventListener('input', () => {
        p.mine = inp.value.trim();
        this.syncPlates();
      });
      h.appendChild(inp);
      h.appendChild(el('p', 'mk-exp-note', T.mineNote));
    }
    btn(h, T.finish, () => {
      this.stopDemo();
      this.finish();
    }, !this.st.fin[this.ci]);
    row(h, [
      [UI.demo, () => this.startDemo()],
      [UI.reset, () => this.resetPlates()]
    ]);
  }

  private renderSummary(h: HTMLElement): void {
    this.game = null;
    if (!this.allFin()) {
      h.appendChild(el('div', 'cg-tip', fill(T.needAll, { 수: this.st.fin.filter(Boolean).length })));
      btn(h, `← ${T.stages[0]!}`, () => this.go(0), true);
      return;
    }
    if (this.sumDone) {
      h.appendChild(el('p', 'cg-sec', T.result.title));
      for (const t of T.result.body) h.appendChild(el('div', 'cg-tip', t));
    } else h.appendChild(el('div', 'cg-tip', T.how3));
    this.game = orderGame(h, {
      cards: T.summary,
      answer: T.summary.map((c) => c.key),
      easy: this.easy,
      showYear: false,
      seed: 21,
      why: () => T.failSummary,
      onPlace: (k) => {
        this.sumPlaced.push(k);
        this.s.setSummary(this.sumWords());
        this.s.marker.hide();
        this.say('ok', T.slotOk);
      },
      onFail: (_k, slot, why) => {
        this.say('bad', why);
        this.s.marker.at(this.s.group, [RACK_CX - 2.8 + (5.6 * 0.92 * (slot + 0.5)) / 4, 0.92, TABLE_Z + 0.4]);
      },
      onDone: () => {
        this.sumDone = true;
        this.say('ok', T.result.title);
        // 결과 글을 보이려고 창만 다시 그린다(놓은 카드는 orderGame 이 다시 채우지 않으므로 상자는 감춘다)
        setTimeout(() => this.x && this.stage === 2 && this.sumDone && this.render(), 700);
      }
    });
    if (this.sumDone) {
      this.game.el.style.display = 'none';
    }
    row(h, [[UI.reset, () => this.resetSummary()]]);
  }

  // ── 처음부터 ──

  private resetChain(): void {
    this.stopDemo();
    this.landNow();
    this.st.placed[this.ci]!.fill(false);
    this.st.fin[this.ci] = false;
    this.plates[this.ci] = { good: false, bad: [], fix: false, mine: '' };
    this.s.marker.hide();
    this.say('', '');
    this.sync();
  }
  private resetPlates(): void {
    this.stopDemo();
    this.plates[this.ci] = { good: false, bad: [], fix: false, mine: '' };
    this.st.fin[this.ci] = false;
    this.selCard = null;
    this.s.marker.hide();
    this.say('', '');
    this.sync();
  }
  private resetSummary(): void {
    this.sumDone = false;
    this.sumPlaced = [];
    this.s.marker.hide();
    this.say('', '');
    this.sync();
  }

  // ── 시범(하던 것은 그대로 두었다가 되돌린다) ──

  private startDemo(): void {
    this.stopDemo();
    this.landNow();
    const S4 = 3;
    this.snap = { placed: this.st.placed.map((r) => [...r]), plate: { ...this.plates[S4]!, bad: [...this.plates[S4]!.bad] }, fin: this.st.fin[S4]!, ci: this.ci, score: this.score };
    this.demo = true;
    this.ci = S4;
    this.selCard = null;
    this.s.marker.hide();
    const step = (after: number, f: () => void): void => this.tl.add(after, () => this.demo && f());
    if (this.stage === 0) {
      this.st.placed[S4]!.fill(false);
      this.sync();
      this.say('info', T.demo1);
      step(1.2, () => this.put('s1'));
      step(1.9, () => this.put('s2'));
      step(3.2, () => this.stopDemo());
    } else {
      this.st.placed[S4]!.fill(true);
      this.plates[S4] = { good: false, bad: [], fix: false, mine: '' };
      this.sync();
      this.say('info', T.demo2);
      step(1.4, () => this.plate('sg', 'good'));
      step(1.8, () => this.plate('sb', 'bad'));
      step(1.8, () => this.plate('sf', 'fix'));
      step(4.0, () => this.stopDemo());
    }
  }

  private stopDemo(): void {
    if (!this.demo) return;
    this.demo = false;
    this.tl.cancel();
    this.landNow();
    const s = this.snap;
    this.snap = null;
    if (s) {
      s.placed.forEach((r, i) => (this.st.placed[i] = r));
      this.plates[3] = s.plate;
      this.st.fin[3] = s.fin;
      this.ci = s.ci;
      this.score = s.score;
    }
    this.s.marker.hide();
    this.say('', '');
    if (this.x) this.sync();
  }

  // ── 카메라 ──

  private view(): void {
    const x = this.x;
    if (!x) return;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const tan = Math.tan(THREE.MathUtils.degToRad(this.c.kit.camera.fov) / 2);
    let tx: number;
    let ty: number;
    let d: number;
    let key: string;
    if (asp >= 0.9) {
      // 창이 오른쪽을 덮는다: 남은 왼쪽 자리에 선반 전체가 들어오게
      const use = Math.max(0.55, (window.innerWidth - 385) / window.innerWidth);
      const needW = 6.6;
      const needH = 6.45;
      d = Math.max(needH / 2 / tan, needW / use / (2 * tan * asp));
      const full = 2 * d * tan * asp;
      // 박물관이 이미 화면을 창 반대쪽으로 비켜 준다(너비의 16 %, 210 px 까지) — 모자란 만큼만 더 옮긴다
      const given = window.innerWidth > 760 ? Math.min(210, window.innerWidth * 0.16) / window.innerWidth : 0;
      tx = RACK_CX + ((1 - use) / 2 - given) * full;
      ty = 2.64;
      key = `w${this.stage}`;
    } else {
      // 창이 아래를 덮는다: 1단계는 다음 칸 둘레 석 장, 2·3단계는 앞 탁자
      const wide = this.stage === 0 ? 2.75 : this.stage === 1 ? 5.0 : 6.4;
      d = wide / (2 * tan * asp);
      const full = 2 * d * tan;
      const o = Math.max(0, this.openSlot());
      const cx = this.stage === 0 ? Math.max(slotX(0) - 0.45, Math.min(slotX(4), slotX(o))) : this.stage === 1 ? 0.75 : RACK_CX;
      const cyy = this.stage === 0 ? rowY(this.ci) : 0.95;
      tx = cx;
      ty = cyy + full * (this.stage === 0 ? -0.02 : 0.03);
      key = `n${this.stage}:${cx}:${cyy}`;
    }
    if (key === this.viewKey) return;
    const first = this.viewKey === '';
    this.viewKey = key;
    const o = ORIGIN;
    x.focus({ pos: [o.x + tx, o.y + ty + 0.35, o.z + d + (this.stage && asp < 0.9 ? TABLE_Z : 0)], target: [o.x + tx, o.y + ty, o.z + (this.stage && asp < 0.9 ? TABLE_Z : 0)] }, first ? 0.05 : 0.7);
    x.setOrbitLimits(2, d * 1.4);
  }

  isOpen(): boolean {
    return this.x !== null;
  }

  update(dt0: number, t: number): void {
    if (!this.x) return;
    const dt = dt0 * this.fast;
    this.tl.update(dt);
    this.s.update(dt, t);
    const f = this.fly;
    if (!f) return;
    f.t += dt;
    const fg = this.s.fly;
    const go = 0.7;
    const e = (v: number): number => v * v * (3 - 2 * v);
    if (f.t < go) {
      const k = e(f.t / go);
      fg.position.lerpVectors(f.from, f.to, k);
      fg.position.z += Math.sin(k * Math.PI) * 0.7;
      fg.rotation.z = Math.sin(k * Math.PI) * 0.12;
    } else if (f.ok) this.landNow();
    else {
      // 튕겨 돌아옴: 붉은 고리로 자리를 짚고 상자로
      if (!this.s.marker.mesh.visible) this.s.marker.at(this.s.group, [f.to.x, f.to.y, 0.2]);
      const k = Math.min(1, (f.t - go) / 0.9);
      const b = e(k);
      fg.position.lerpVectors(f.to, f.from, b);
      fg.position.z += 0.15 + Math.sin(b * Math.PI) * 0.8;
      fg.rotation.z = Math.sin(k * 14) * 0.16 * (1 - k);
      if (k >= 1) this.landNow();
    }
  }

  /** 검증용(개발 중에만) */
  private hook = (() => {
    const self = this as ChainExp;
    return {
      get fast(): number {
        return self.fast;
      },
      set fast(v: number) {
        self.fast = v;
      },
      put: (k: string) => self.put(k),
      pick: (i: number) => {
        self.ci = i;
        self.go(0);
      },
      /** 한 사슬을 끝까지(카드 → 접시 → 끝내기) 잇는다 */
      solve: (i: number) => {
        self.ci = i;
        self.go(0);
        for (const s of ROWS[i]!) self.put(s.card.key);
        self.go(1);
        const d = T.chains[i]!;
        self.plate(d.good.key, 'good');
        if (d.bad) self.plate(d.bad[0]!.key, 'bad');
        if (d.fix) self.plate(d.fix.key, 'fix');
        self.finish();
        return self.st.fin[i];
      },
      state: () => ({ stage: self.stage, chain: T.chains[self.ci]!.key, easy: self.easy, demo: self.demo, placed: self.st.placed[self.ci]!.map(Number).join(''), fin: self.st.fin.map(Number).join(''), plate: self.plates[self.ci], score: self.score, sum: self.sumPlaced, sumDone: self.sumDone, kind: self.res?.kind() ?? '', text: self.res?.el.textContent ?? '' })
    };
  })();
}

export function buildChainShelf(c: Ctx, s: Slot): Zone {
  // 방 안 겉모습: 북쪽 벽에 붙인 선반(남쪽을 봄)
  const shelf = buildRoomShelf(c);
  const k = 0.86;
  shelf.scale.setScalar(k);
  shelf.position.set(s.pos[0] - RACK_CX * k, 0, -10.62);
  shelf.name = 'cg:chainShelf';
  c.kit.root.add(shelf);
  c.kit.collider.addBox(s.pos[0], -10.1, 2.85, 0.95);
  light(c, [s.pos[0] - 1.4, 6.0, -6.4], [s.pos[0] - 1.0, 2.2, -10.6], { intensity: 230, angle: 0.5 });
  light(c, [s.pos[0] + 1.4, 6.0, -6.4], [s.pos[0] + 1.0, 2.2, -10.6], { intensity: 230, angle: 0.5 });
  // 전용 장면
  const st: RackState = { placed: ROWS.map((r) => r.map(() => false)), fin: ROWS.map(() => false), active: 3, easy: true };
  const scene = buildChainScene(c, st);
  c.kit.root.add(scene.group);
  const exp = new ChainExp(c, scene, st);
  addStation(c, { id: s.id, title: T.title, pos: [s.pos[0], s.pos[1] - 1.2], exp, desc: T.desc, reach: 3.0, bubbleY: 2.4, verb: T.verb });
  let frames = 0;
  let gone = false;
  return {
    stations: 1,
    update() {
      // 처음 들어갈 때 화면이 멈추지 않게 전용 장면을 미리 짓는다
      if (frames < 3 && ++frames === 3 && !exp.isOpen())
        warmIsolated(c.kit, scene.group, { pos: [ORIGIN.x, 2.4, ORIGIN.z + 9], target: [ORIGIN.x, 1.6, ORIGIN.z] }, () => !gone && !exp.isOpen());
    },
    dispose() {
      gone = true;
      setHook('__changeChain', null);
    }
  };
}

// 전시대 도우미 — 받침 위 좌표계(frameOf), 움직이는 덩어리(solid), 이름표 모으기(LBL), 체험 창 뼈대(Lab: 쉬움/보통 · 결과 줄 · 시범 · 처음부터),
// 막대 계기(bar), 여럿 가운데 고르기(picks), 손잡이(slide), 카드 나누기(Sorter), 물음(AskRun), 할 일 목록(Todo), 시간표 시범(Script).
//
// 단추 약속: 단추는 build 때 한 번만 짓고, 그 뒤에는 글과 상태만 바꾼다(누르고 있는 단추가 사라져 클릭이 없어지지 않게).
// 조작 약속: 사람의 조작은 모두 Lab.act 로 감싼다 — 시범 중이거나 시범이 끝난 모습이면 처음 상태로 되돌린 뒤 그 조작을 하고,
//   다 끝낸 뒤면 끝낸 글과 함께 「처음부터」를 알려 준다(after 를 준 조작은 끝낸 뒤에도 된다).
// 시범 약속: 시범이 할 걸음이 남아 있으면 「시범이 끝났어요」 를 붙이지 않는다(남은 걸음까지 마친 뒤에 붙인다).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { noteEl } from '../../../shared/note';
import { type Ctx, type Result, type View, TagBag, Exp, addStation, infoInto, plinthFor, el, btn, resultLine, clamp01, tagSheet, forceLegend, ZONE_COLOR, ZONE_GLOW } from './common';
import { UI, type StationText } from './data';
import type { Slot } from './zone';
import type { V3 } from './mech';

/** 모형 이름표(작은 글자) — 전시대가 모으고 index.ts 가 한 판(그리기 호출 1)으로 */
export const LBL = new TagBag(0.056);
/** 전시대 제목 이름표 */
export const TITLES = new TagBag(0.095);

/** 받침 위 좌표계: 로컬 x = 보는 사람의 오른쪽, 로컬 z = 보는 사람 쪽(통로), y = 받침 윗면에서 위로 */
export interface Frame {
  c: Ctx;
  slot: Slot;
  g: THREE.Group;
  top: number;
  W(lx: number, y: number, lz: number): V3;
  /** 색칠한 채 움직이지 않는 덩어리(c.painted 에 모였다가 index.ts 에서 관 전체가 한 판으로 합쳐진다). 넘긴 기하는 이 함수가 가져간다 */
  still(geo: THREE.BufferGeometry): void;
  /** 움직이거나 숨기는 덩어리(꼭짓점 색 재질) */
  solid(geo: THREE.BufferGeometry, x?: number, y?: number, z?: number): THREE.Mesh;
  /** 서 있는 부품의 이름표 */
  label(text: string, lx: number, y: number, lz: number, tilt?: number): void;
  /** 이름표 여럿을 한 판으로(그리기 호출 1, 부모의 자식으로 붙는다 — 켜고 끄거나 움직이는 것) */
  tags(parent: THREE.Object3D, list: readonly (readonly [string, number, number, number])[], h?: number, tilt?: number): THREE.Mesh;
}

export function frameOf(c: Ctx, s: Slot): Frame {
  const top = plinthFor(c, s, c.M[ZONE_GLOW[s.zone]]);
  const [x, z] = s.pos;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  g.name = s.id;
  c.kit.root.add(g);
  const W = (lx: number, y: number, lz: number): V3 => [x + lx * fz + lz * fx, top + y, z - lx * fx + lz * fz];
  return {
    c,
    slot: s,
    g,
    top,
    W,
    still(geo) {
      c.painted.push(geo.rotateY(s.yaw).translate(x, top, z));
    },
    solid(geo, px = 0, py = 0, pz = 0) {
      const m = new THREE.Mesh(geo, c.M.vc);
      m.position.set(px, py, pz);
      g.add(m);
      return m;
    },
    label(text, lx, y, lz, tilt = 0) {
      LBL.add(text, W(lx, y, lz), { yaw: s.yaw, tilt, color: ZONE_COLOR[s.zone] });
    },
    tags(parent, list, h = 0.056, tilt = 0) {
      const m = tagSheet(list.map(([text, px, py, pz]) => ({ text, pos: [px, py, pz] as V3, tilt, color: ZONE_COLOR[s.zone] })), h);
      parent.add(m);
      return m;
    }
  };
}

export function addRow(parent: HTMLElement, ...items: HTMLElement[]): HTMLElement {
  const r = el('div', 'cty-row');
  r.append(...items);
  parent.appendChild(r);
  return r;
}

/** 글이 달라졌을 때만 바꾼다(누르는 도중 글 마디가 새로 생기지 않게) */
export function setText(e: HTMLElement | null, t: string): void {
  if (e && e.textContent !== t) e.textContent = t;
}
export function show(e: HTMLElement | null, on: boolean): void {
  if (e) e.style.display = on ? '' : 'none';
}
/** 다음에 누를 단추만 반짝이게 */
export function blinkOnly(all: readonly (HTMLElement | undefined)[], on: HTMLElement | undefined | null): void {
  for (const b of all) b?.classList.toggle('cty-blink', b === on);
}

/** 시범을 멈춘 까닭을 남긴다: 그 조작이 알린 말이 없으면 통째로 쓰고, 있으면 그 앞에 짧게 붙인다 */
export function cutNote(r: Result, ended: boolean): void {
  const k = r.kind();
  const t = r.el.textContent ?? '';
  const head = ended ? UI.demoOver : UI.demoCutShort;
  if (k === 'info' || k === 'bad') r.set(k, `${head} ${t}`);
  else if (k === '') r.set('info', `${head} ${UI.demoGo}`);
}
/** 시범이 끝까지 갔나(끝난 뒤의 조작에 「멈추고」라고 하지 않는다) */
export const demoOver = (r: Result | null): boolean => !!r?.el.textContent?.includes(UI.demoEnd);

export interface Bar {
  root: HTMLElement;
  set(k: number, text: string, color?: string): void;
}
/** 막대 계기: set(0~1, 글, 색). band = 알맞은 띠(0~1 의 두 끝) */
export function bar(parent: HTMLElement, label: string, band?: readonly [number, number]): Bar {
  const d = el('div', 'cty-bar');
  const i = el('i');
  const b = el('b');
  d.append(i);
  if (band) {
    const u = el('u');
    u.style.left = `${band[0] * 100}%`;
    u.style.width = `${(band[1] - band[0]) * 100}%`;
    d.append(u);
  }
  d.append(b);
  parent.appendChild(d);
  return {
    root: d,
    set(k, text, color = 'rgba(224,150,60,.8)') {
      i.style.width = `${clamp01(k) * 100}%`;
      i.style.background = color;
      setText(b, text ? `${label} · ${text}` : label);
    }
  };
}

export interface Picks {
  set(i: number): void;
  buttons: HTMLButtonElement[];
  root: HTMLElement;
}
/** 여러 단추 가운데 하나 고르기. data-k = `${key}${번호}`. 고른 표시는 set 으로만 바꾼다. head = 묶음 위 작은 제목 */
export function picks(parent: HTMLElement, key: string, items: readonly string[], active: number, onPick: (i: number) => void, head = ''): Picks {
  const root = el('div');
  if (head) root.appendChild(el('p', 'cty-sec', head));
  const row = el('div', 'cty-pick');
  row.setAttribute('role', 'group');
  if (head) row.setAttribute('aria-label', head);
  const buttons = items.map((t, i) => btn(t, `${key}${i}`, () => onPick(i), ''));
  row.append(...buttons);
  root.appendChild(row);
  const set = (i: number): void =>
    buttons.forEach((b, k) => {
      b.classList.toggle('sel', k === i);
      b.setAttribute('aria-pressed', String(k === i));
    });
  set(active);
  parent.appendChild(root);
  return { set, buttons, root };
}

export interface Slide {
  el: HTMLElement;
  input: HTMLInputElement;
  set(v: number): void;
}
/** 손잡이 하나(data-k 를 달아 검증 스크립트가 끈다). 자리는 sync 에서 set 으로 되맞춘다 */
export function slide(p: ExpPanel, key: string, o: { label: string; min: number; max: number; step?: number; value: number; format?: (v: number) => string; ends?: [string, string]; onInput: (v: number) => void }): Slide {
  const s = p.slider(o);
  s.input.dataset.k = key;
  let last = o.value;
  return {
    el: s.el,
    input: s.input,
    set(v) {
      if (Number(s.input.value) === v && last === v) return;
      last = v;
      s.set(v);
    }
  };
}

// ───────── 카드 나누기 · 물음 ─────────

export interface SortCard {
  name: string;
  /** 쉬움에서 보이는 실마리 */
  hint: string;
  bin: number;
}
/** 카드를 하나 고르고 칸을 눌러 넣기. 단추는 한 번만 짓고 update 로 상태만 바꾼다. data-k = card번호 · bin번호 */
export class Sorter {
  readonly root = el('div');
  readonly cards: HTMLButtonElement[];
  private hints: HTMLElement[];
  private bins: HTMLButtonElement[];
  private got: HTMLElement[];
  constructor(
    parent: HTMLElement,
    private list: readonly SortCard[],
    binText: readonly (readonly [string, string])[],
    onPick: (i: number) => void,
    onDrop: (bin: number) => void,
    three = false
  ) {
    const row = el('div', 'cty-pick');
    this.hints = [];
    this.cards = list.map((q, i) => {
      const b = btn('', `card${i}`, () => onPick(i), '');
      const h = el('small', '', q.hint);
      b.append(el('span', '', q.name), h);
      this.hints.push(h);
      row.appendChild(b);
      return b;
    });
    const box = el('div', `cty-bins${three ? ' three' : ''}`);
    this.got = [];
    this.bins = binText.map(([t, sub], k) => {
      const b = btn('', `bin${k}`, () => onDrop(k), '');
      const g = el('small');
      b.append(el('span', '', t), el('small', '', sub), g);
      this.got.push(g);
      box.appendChild(b);
      return b;
    });
    this.root.append(row, box);
    parent.appendChild(this.root);
  }
  /** lock = 넣은 카드를 잠근다(시범 중에는 잠그지 않아 눌러서 멈출 수 있게) */
  update(easy: boolean, sel: number, put: readonly boolean[], lock = true): void {
    this.list.forEach((_, i) => {
      const b = this.cards[i]!;
      b.style.flex = '1 1 45%';
      b.disabled = put[i]! && lock;
      b.className = put[i] ? 'done' : i === sel ? 'sel' : '';
      show(this.hints[i]!, easy);
    });
    this.bins.forEach((b, k) => {
      b.classList.toggle('ready', sel >= 0);
      setText(this.got[k]!, this.list.filter((q, i) => put[i] && q.bin === k).map((q) => `●\u00a0${q.name.replace(/ /g, '\u00a0')}`).join(' '));
    });
  }
}

export interface Ask {
  q: string;
  a: readonly string[];
  ok: number;
  /** 답마다 알려 줄 말(맞는 답·틀린 답 모두) */
  why: readonly string[];
}
/** 물음 하나와 답 단추(가장 많은 답 수만큼 한 번만 짓는다). data-k = ans번호 */
class Asker {
  readonly root = el('div');
  private head = el('p', 'cty-tip');
  private buttons: HTMLButtonElement[];
  private texts: HTMLElement[];
  constructor(parent: HTMLElement, max: number, onPick: (i: number) => void) {
    const row = el('div', 'cty-pick');
    this.texts = [];
    this.buttons = Array.from({ length: max }, (_, i) => {
      const b = btn('', `ans${i}`, () => onPick(i), '');
      b.style.flex = '1 1 100%';
      const s = el('span');
      b.appendChild(s);
      this.texts.push(s);
      row.appendChild(b);
      return b;
    });
    this.root.append(this.head, row);
    parent.appendChild(this.root);
    this.show(null, -1);
  }
  /** bad = 틀리게 고른 답 */
  show(q: Ask | null, bad: number): void {
    show(this.root, !!q);
    if (!q) return;
    setText(this.head, q.q);
    this.buttons.forEach((b, i) => {
      show(b, i < q.a.length);
      setText(this.texts[i]!, q.a[i] ?? '');
      b.className = i === bad ? 'bad' : '';
    });
  }
}

/** 물음 여럿을 차례로 푼다. 지금 물음 번호 i, 다 풀면 over */
export class AskRun {
  i = 0;
  private bad = -1;
  private asker: Asker | null = null;
  constructor(readonly list: readonly Ask[]) {}
  mount(parent: HTMLElement, onPick: (i: number) => void): void {
    this.asker = new Asker(parent, Math.max(...this.list.map((q) => q.a.length)), onPick);
  }
  reset(): void {
    this.i = 0;
    this.bad = -1;
  }
  get over(): boolean {
    return this.i >= this.list.length;
  }
  /** 답을 고른다. 맞으면 다음 물음으로 넘어간다 */
  pick(a: number): { ok: boolean; why: string } {
    const q = this.list[this.i]!;
    const ok = a === q.ok;
    this.bad = ok ? -1 : a;
    if (ok) this.i++;
    return { ok, why: q.why[a]! };
  }
  /** on = 물음을 보일 때인가 */
  view(on: boolean): void {
    this.asker?.show(on && !this.over ? this.list[this.i]! : null, this.bad);
  }
}

/**
 * 차례 맞추기: 섞어 놓은 카드를 차례대로 누른다. 맞는 카드만 놓이므로 놓은 수 n 이 곧 어디까지 했는지다.
 * 단추는 한 번만 짓는다. data-k = `${key}${차례 번호}`
 */
export class Order {
  n = 0;
  private bad = -1;
  readonly root = el('div');
  private buttons: HTMLButtonElement[] = [];
  /** mix = 화면에 놓는 순서(차례 번호들) */
  constructor(
    parent: HTMLElement,
    key: string,
    readonly names: readonly string[],
    mix: readonly number[],
    onPick: (i: number) => void,
    head = ''
  ) {
    if (head) this.root.appendChild(el('p', 'cty-sec', head));
    const row = el('div', 'cty-pick');
    for (const i of mix) {
      const b = btn(names[i]!, `${key}${i}`, () => onPick(i), '');
      b.style.flex = '1 1 45%';
      this.buttons[i] = b;
      row.appendChild(b);
    }
    this.root.appendChild(row);
    parent.appendChild(this.root);
  }
  reset(): void {
    this.n = 0;
    this.bad = -1;
  }
  get over(): boolean {
    return this.n >= this.names.length;
  }
  /** 카드를 누른다: 맞으면 놓고 true */
  pick(i: number): boolean {
    const ok = i === this.n;
    this.bad = ok ? -1 : i;
    if (ok) this.n++;
    return ok;
  }
  /** 카드에 보일 글을 바꾼다(쉬움에서 실마리를 덧붙일 때). update 뒤에 부른다 */
  label(f: (name: string, i: number) => string): void {
    this.buttons.forEach((b, i) => setText(b, i < this.n ? `${i + 1}. ${f(this.names[i]!, i)}` : f(this.names[i]!, i)));
  }
  /** hint = 다음 카드를 반짝인다(쉬움), lock = 놓은 카드를 잠근다(시범에서는 잠그지 않아 눌러서 멈출 수 있게) */
  update(hint: boolean, lock: boolean): void {
    this.buttons.forEach((b, i) => {
      const put = i < this.n;
      setText(b, put ? `${i + 1}. ${this.names[i]!}` : this.names[i]!);
      b.disabled = put && lock;
      b.className = put ? 'done' : i === this.bad ? 'bad' : '';
      b.classList.toggle('cty-blink', hint && i === this.n);
    });
  }
}

/** 할 일 목록(해낸 것에 표시) */
export class Todo {
  readonly root = el('ul', 'cty-list');
  private items: HTMLElement[];
  constructor(parent: HTMLElement, texts: readonly string[]) {
    this.items = texts.map((t) => {
      const li = el('li', '', t);
      this.root.appendChild(li);
      return li;
    });
    parent.appendChild(this.root);
  }
  set(on: readonly boolean[]): void {
    this.items.forEach((li, i) => li.classList.toggle('on', !!on[i]));
  }
}

export type Step = [number, () => void];

/** 정해진 차례(시범 보기)를 시간에 맞춰 한 번씩 부른다 */
export class Script {
  private t = -1;
  private i = 0;
  private steps: Step[] = [];
  start(steps: Step[]): void {
    this.steps = steps;
    this.i = 0;
    this.t = 0;
  }
  stop(): void {
    this.t = -1;
  }
  get on(): boolean {
    return this.t >= 0;
  }
  /** 아직 하지 않은 걸음이 남아 있나(걸음을 하는 도중에 물어도 맞다) */
  get left(): boolean {
    return this.t >= 0 && this.i < this.steps.length;
  }
  update(dt: number): void {
    if (this.t < 0) return;
    this.t += dt;
    while (this.t >= 0 && this.i < this.steps.length && this.t >= this.steps[this.i]![0]) this.steps[this.i++]![1]();
    if (this.i >= this.steps.length) this.t = -1;
  }
}

/** 검증용 시간 배속과 상태 읽기(개발 중만 window.__city 로 열린다) */
export const DEV: { fast: number; report: Record<string, () => unknown> } = { fast: 1, report: {} };

export interface MountOpts {
  /** 보는 거리 · 받침 윗면에서 눈높이 · 보는 높이 */
  dist?: number;
  h?: number;
  look?: number;
  /** 보는 자리를 오른쪽(+)으로 옮김. 오른쪽 창을 비켜 화면을 미는 일은 박물관 틀이 하므로(setViewOffset) 여기서는 모형의 가운데만 맞춘다 */
  lookX?: number;
  /** 눈만 옆으로 */
  side?: number;
  bubbleY?: number;
  wide?: number;
  notes?: readonly string[];
  /** 힘의 색 풀이를 둔다(빈 글 = 눌림·당김만, 글 = 밖에서 미는 힘 풀이도) */
  legend?: string;
}

/** 체험 하나의 뼈대. 자식은 build(조작 칸)·reset(처음 상태)·demoSteps·tick·sync 를 채운다 */
export abstract class Lab {
  easy = true;
  open = false;
  res: Result | null = null;
  /** 다 끝냈나(성공 글이 떠 있다) */
  protected done = false;
  private doneText = '';
  private demoed = false;
  /** 시범이 할 걸음을 다 한 뒤에 붙일 「끝났어요」 가 남아 있나 */
  private owed = false;
  readonly script = new Script();
  constructor(
    readonly f: Frame,
    readonly st: StationText,
    readonly lv: { how: string; easy: string; normal: string }
  ) {}
  /** 조작 칸(단추는 여기서 한 번만 짓는다) */
  protected abstract build(b: HTMLElement, p: ExpPanel, x: ExperienceCtx): void;
  /** 처음 상태로(열 때·쉬움/보통 바꿀 때·처음부터·닫을 때). 뒤이어 sync 를 부른다 */
  protected abstract reset(): void;
  protected abstract demoSteps(): Step[];
  /** 늘 부른다(창이 닫혀 있어도). dt 는 0.02 초를 넘지 않는다 */
  abstract tick(dt: number, t: number): void;
  /** 조작 칸의 글·상태를 지금 값에 맞춘다. 조작이 끝날 때마다 부른다 */
  protected abstract sync(): void;

  /** 시범을 보는 중이거나 시범이 만든 모습이 남아 있나 */
  protected get showing(): boolean {
    return this.demoed;
  }
  /** 사람의 조작 하나. after = 다 끝낸 뒤에도 할 수 있는 조작 */
  protected act(f: () => void, after = false): void {
    if (this.demoed) {
      const ended = demoOver(this.res);
      this.restart();
      f();
      if (this.res) cutNote(this.res, ended);
    } else if (this.done && !after) this.res?.set('ok', `${this.doneText} ${UI.again}`);
    else f();
    this.sync();
  }
  /** 지금 보이는 물음에 답하기 같은 조작: 시범의 모습이면 처음으로만 되돌린다 */
  protected stay(f: () => void, after = false): void {
    if (this.demoed) this.act(() => undefined);
    else this.act(f, after);
  }
  protected finish(text: string): void {
    if (this.demoed) {
      this.owed = this.script.left;
      this.res?.set('info', this.owed ? text : `${text} ${UI.demoEnd}`);
      return;
    }
    this.done = true;
    this.doneText = text;
    this.res?.set('ok', text);
  }
  update(dt0: number, t: number): void {
    // 멀리 있는 진열은 멈춰 둔다(보는 사람이 다가오면 이어서 움직인다)
    if (!this.open && this.f.c.kit.camera.position.distanceTo(this.f.g.position) > 14) return;
    const dt = Math.min(dt0, 0.1) * DEV.fast;
    const n = Math.max(1, Math.ceil(dt / 0.02));
    for (let i = 0; i < n; i++) {
      if (this.script.on) {
        this.script.update(dt / n);
        this.sync();
      }
      if (this.owed && !this.script.on) {
        this.owed = false;
        const e = this.res?.el.textContent ?? '';
        if (!e.endsWith(UI.demoEnd)) this.res?.set('info', `${e} ${UI.demoEnd}`.trim());
      }
      this.tick(dt / n, t);
    }
  }
  /** 처음 상태로. 자식이 편을 바꿀 때도 쓴다 */
  protected restart(): void {
    this.script.stop();
    this.demoed = false;
    this.owed = false;
    this.done = false;
    this.res?.set('', '');
    this.reset();
    this.sync();
  }
  /** 전시대를 단다 */
  mount(o: MountOpts = {}): void {
    const { f, st: t } = this;
    const s = f.slot;
    const fx = Math.sin(s.yaw);
    const fz = Math.cos(s.yaw);
    const lx = o.lookX ?? 0;
    const sx = lx + (o.side ?? 0);
    const D = o.dist ?? 2.8;
    const view: View = {
      pos: [s.pos[0] + fx * D + sx * fz, f.top + (o.h ?? 0.95), s.pos[1] + fz * D - sx * fx],
      target: [s.pos[0] + lx * fz, f.top + (o.look ?? 0.4), s.pos[1] - lx * fx]
    };
    // 좁은 화면에서는 창이 아래에 있으므로 옆으로 옮기지 않는다
    if (window.innerWidth / Math.max(1, window.innerHeight) < 0.9) {
      view.pos[0] -= lx * fz;
      view.target[0] -= lx * fz;
    }
    const color = ZONE_COLOR[s.zone];
    const exp = new Exp({
      title: t.title,
      line: t.line,
      desc: t.desc,
      view,
      wide: o.wide,
      orbit: [0.9, 6],
      build: (x, p) => {
        this.open = true;
        this.easy = true;
        this.done = false;
        // 창에 같은 제목이 있으니 받침 앞의 큰 제목은 체험하는 동안 숨긴다(화면 아래에서 반쯤 잘려 보이지 않게)
        this.titles(false);
        const b = p.body;
        const help = el('p', 'mk-exp-note', this.lv.easy);
        p.choices([...UI.levels], (i) => {
          this.easy = i === 0;
          setText(help, this.easy ? this.lv.easy : this.lv.normal);
          this.restart();
        });
        b.append(el('p', '', this.lv.how), help);
        this.build(b, p, x);
        this.res = resultLine(b);
        addRow(
          b,
          btn(UI.demo, 'demo', () => {
            this.restart();
            this.demoed = true;
            this.script.start(this.demoSteps());
            this.sync();
          }),
          btn(UI.reset, 'reset', () => this.restart())
        );
        if (o.legend !== undefined) forceLegend(b, o.legend);
        const n = el('p', 'mk-exp-note');
        for (const k of o.notes ?? ['exp', 'simple']) n.append(noteEl(k), ' ');
        b.appendChild(n);
        this.reset();
        this.sync();
      },
      after: (_x, p) => {
        this.extra(p.body);
        infoInto(p, t, color);
      },
      exit: () => {
        this.script.stop();
        this.demoed = false;
        this.owed = false;
        this.open = false;
        this.done = false;
        this.titles(true);
        this.res = null;
        this.easy = true;
        this.closed();
        this.reset();
      }
    });
    addStation(f.c, { id: t.id, title: t.title, pos: [s.pos[0] + fx * (s.half[1] + 0.25), s.pos[1] + fz * (s.half[1] + 0.25)], exp, reach: 2.6, bubbleY: o.bubbleY ?? 2.4, verb: t.verb });
    this.reset(); // 닫혀 있을 때의 진열 모습을 처음부터 맞춘다
    this.tick(0, 0); // 멀리 있어 아직 움직이지 않는 동안에도 제자리에 놓여 있게
    TITLES.add(t.title, [s.pos[0] + fx * (s.half[1] + 0.03), f.top - Math.min(0.22, f.top / 2), s.pos[1] + fz * (s.half[1] + 0.03)], { yaw: s.yaw, color });
  }
  private titles(on: boolean): void {
    const m = this.f.c.kit.root.getObjectByName('ct:titles');
    if (m) m.visible = on;
  }
  /** 설명 글과 여섯 물음 사이에 더 붙일 것(카드) */
  protected extra(_b: HTMLElement): void {}
  /** 창을 닫을 때 DOM 손잡이를 놓는다 */
  protected closed(): void {}
}

/** 짧은 카드 글 묶음 */
export function cards(parent: HTMLElement, list: readonly (readonly [string, string])[]): void {
  for (const [t, text] of list) {
    const d = el('p', 'tm-six-also');
    d.append(el('b', '', t), el('span', '', text));
    parent.appendChild(d);
  }
}

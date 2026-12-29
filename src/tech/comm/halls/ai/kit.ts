// 전시대 도우미 — 짜임은 반도체와 자동화의 관(src/tech/manu/halls/chip/kit.ts)과 같다: 받침 위 좌표계(frameOf), 움직이는 덩어리(solid), 이름표 모으기(LBL),
// 체험 창 뼈대(Lab: 쉬움/보통 · 결과 줄 · 시범 · 처음부터), 여럿 가운데 고르기(picks), 차례 카드(Order), 물음(Asker), 할 일 목록(Todo), 시간표 시범(Script).
//
// 단추 약속: 단추는 build 때 한 번만 짓고, 그 뒤에는 글과 상태만 바꾼다(누르고 있는 단추가 사라져 클릭이 없어지지 않게).
// 조작 약속: 사람의 조작은 모두 Lab.act 로 감싼다 — 시범 중이거나 시범이 끝난 모습이면 처음 상태로 되돌린 뒤 그 조작을 하고, 다 끝낸 뒤면 끝낸 글과 함께 「처음부터」를 알려 준다.
// 시범 약속: 시범이 스스로 끝난 뒤(차례가 다 지나고 busy 도 아닐 때)에만 「시범이 끝났어요」를 붙인다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { noteEl } from '../../../shared/note';
import { type Ctx, type Result, type View, TagBag, Exp, infoInto, plinthFor, el, btn, resultLine, tagSheet, ZONE_COLOR, ZONE_GLOW } from './common';
import { UI, type LevelText, type StationText } from './data';
import { join, type V3 } from './mech';
import type { Slot } from './zone';

/** 모형 이름표(작은 글자) — 전시대가 모으고 index.ts 가 한 판(그리기 호출 1)으로 */
export const LBL = new TagBag(0.05);
/** 전시대 제목 이름표 */
export const TITLES = new TagBag(0.095);

/** 움직이지 않는 색칠한 기하 모음(방 좌표) — index.ts 가 끝에 flushStill 로 한 덩어리(그리기 호출 1)로 만든다 */
const STILL: THREE.BufferGeometry[] = [];
export function flushStill(c: Ctx): void {
  if (!STILL.length) return;
  const m = new THREE.Mesh(join(STILL.splice(0)), c.M.vc);
  m.name = 'ai:still';
  m.castShadow = m.receiveShadow = true;
  c.kit.root.add(m);
}
/** 관을 나갈 때 모듈 전역 목록을 비운다 */
export function clearLists(): void {
  for (const g of STILL.splice(0)) g.dispose();
  LBL.clear();
  TITLES.clear();
}

/** 받침 위 좌표계: 로컬 x = 보는 사람의 오른쪽, 로컬 z = 보는 사람 쪽(통로), y = 받침 윗면에서 위로 */
export interface Frame {
  c: Ctx;
  slot: Slot;
  g: THREE.Group;
  top: number;
  W(lx: number, y: number, lz: number): V3;
  /** 움직이지 않는 색칠한 기하(paint 한 것)를 관 전체 한 덩어리에 */
  still(geos: THREE.BufferGeometry[]): void;
  /** 움직이는 덩어리(꼭짓점 색 재질). parent 를 주면 그 자식으로 */
  solid(geos: THREE.BufferGeometry[], x?: number, y?: number, z?: number, parent?: THREE.Object3D): THREE.Mesh;
  /** 서 있는 부품의 이름표 */
  label(text: string, lx: number, y: number, lz: number): void;
  /** 이름표 여럿을 한 판으로(그리기 호출 1, 부모의 자식으로 붙는다) */
  tags(parent: THREE.Object3D, list: readonly [string, number, number, number][], h?: number): THREE.Mesh;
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
    still(geos) {
      STILL.push(join(geos).rotateY(s.yaw).translate(x, top, z));
    },
    solid(geos, px = 0, py = 0, pz = 0, parent = g) {
      const m = new THREE.Mesh(join(geos), c.M.vc);
      m.position.set(px, py, pz);
      parent.add(m);
      return m;
    },
    label(text, lx, y, lz) {
      // 이름표가 받침 윗면에 반쯤 묻히지 않게
      LBL.add(text, W(lx, Math.max(y, 0.055), lz), { yaw: s.yaw, color: ZONE_COLOR[s.zone] });
    },
    tags(parent, list, h = 0.05) {
      const m = tagSheet(list.map(([text, px, py, pz]) => ({ text, pos: [px, py, pz] as V3, color: ZONE_COLOR[s.zone] })), h);
      parent.add(m);
      return m;
    }
  };
}

export function addRow(parent: HTMLElement, ...items: HTMLElement[]): HTMLElement {
  const r = el('div', 'aih-row');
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
/** 작은 제목 줄 */
export function head(parent: HTMLElement, text: string): HTMLElement {
  const h = el('p', 'aih-sec', text);
  parent.appendChild(h);
  return h;
}

export interface Picks {
  /** i 를 고른 모습으로(−1 = 없음). good = 해낸 것(초록), bad = 틀리게 고른 것 */
  set(i: number, good?: readonly boolean[], bad?: number): void;
  buttons: HTMLButtonElement[];
  row: HTMLElement;
}
/** 여러 단추 가운데 하나 고르기. data-k = `${key}${번호}`. 고른 표시는 set 으로만 바꾼다 */
export function picks(parent: HTMLElement, key: string, items: readonly string[], onPick: (i: number) => void, basis = '30%'): Picks {
  const row = el('div', 'aih-pick');
  row.setAttribute('role', 'group');
  const buttons = items.map((t, i) => {
    const b = btn(t, `${key}${i}`, () => onPick(i), '');
    b.style.flexBasis = basis;
    return b;
  });
  row.append(...buttons);
  const set = (i: number, good?: readonly boolean[], bad = -1): void =>
    buttons.forEach((b, k) => {
      b.className = k === bad ? 'bad' : k === i ? 'sel' : good?.[k] ? 'good' : '';
      b.setAttribute('aria-pressed', String(k === i));
    });
  set(-1);
  parent.appendChild(row);
  return { set, buttons, row };
}

/**
 * 차례 카드: 맞는 차례대로 하나씩 누른다. mix = 화면에 놓는 차례(카드 번호 = 맞는 차례). 단추는 한 번만 짓고 놓인 카드에는 번호를 붙인다(잠그지 않는다).
 * data-k = `${key}${카드번호}`
 */
export class Order {
  readonly root = el('div', 'aih-pick');
  private buttons: HTMLButtonElement[] = [];
  private names: HTMLElement[] = [];
  private subs: HTMLElement[] = [];
  constructor(parent: HTMLElement, key: string, private cards: readonly (readonly [string, string])[], private mix: readonly number[], onPick: (i: number) => void) {
    for (const i of mix) {
      const b = btn('', `${key}${i}`, () => onPick(i), '');
      b.style.flex = '1 1 45%';
      const s = el('span');
      const t = el('small', '', cards[i]![1]);
      b.append(s, t);
      this.buttons.push(b);
      this.names.push(s);
      this.subs.push(t);
      this.root.appendChild(b);
    }
    parent.appendChild(this.root);
    this.set(0);
  }
  /** 앞에서부터 n 장을 놓은 모습으로. bad = 방금 틀리게 누른 카드, hint = 다음 카드를 반짝이기, sub = 작은 글 보이기(놓은 카드는 늘 보인다) */
  set(n: number, bad = -1, hint = false, sub = true): void {
    this.mix.forEach((i, k) => {
      setText(this.names[k]!, i < n ? `${i + 1}. ${this.cards[i]![0]}` : this.cards[i]![0]);
      show(this.subs[k]!, sub || i < n);
      this.buttons[k]!.className = i < n ? 'good' : i === bad ? 'bad' : hint && i === n ? 'aih-blink' : '';
    });
  }
}

/** 물음 하나와 답 단추(한 번만 짓는다). data-k = ans번호 */
export class Asker {
  readonly root = el('div');
  private head = el('p', 'aih-tip');
  private buttons: HTMLButtonElement[];
  constructor(parent: HTMLElement, max: number, onPick: (i: number) => void) {
    const row = el('div', 'aih-pick');
    this.buttons = Array.from({ length: max }, (_, i) => {
      const b = btn('', `ans${i}`, () => onPick(i), '');
      b.style.flex = max > 2 ? '1 1 100%' : '1 1 45%';
      b.appendChild(el('span'));
      row.appendChild(b);
      return b;
    });
    this.root.append(this.head, row);
    parent.appendChild(this.root);
    this.show(null);
  }
  /** good = 맞힌 답(초록 테), bad = 틀리게 고른 답, sel = 고른 것(맞고 틀림 없음) */
  show(q: { q: string; a: readonly string[] } | null, good = -1, bad = -1, sel = -1): void {
    show(this.root, !!q);
    if (!q) return;
    setText(this.head, q.q);
    this.buttons.forEach((b, i) => {
      show(b, i < q.a.length);
      setText(b.firstElementChild as HTMLElement, q.a[i] ?? '');
      b.className = i === good ? 'good' : i === bad ? 'bad' : i === sel ? 'sel' : '';
    });
  }
}

/** 할 일 목록(해낸 것에 표시) */
export class Todo {
  readonly root = el('ul', 'aih-list');
  private items: HTMLElement[];
  constructor(parent: HTMLElement, texts: readonly string[]) {
    this.items = texts.map((t) => {
      const li = el('li', '', t);
      this.root.appendChild(li);
      return li;
    });
    parent.appendChild(this.root);
  }
  set(...on: boolean[]): void {
    on.forEach((v, i) => this.items[i]?.classList.toggle('on', v));
  }
  /** i 번째 할 일을 보이거나 숨긴다 */
  only(i: number, on: boolean): void {
    show(this.items[i] ?? null, on);
  }
}

/** 정해진 차례(시범 보기)를 시간에 맞춰 한 번씩 부른다 */
export class Script {
  private t = -1;
  private i = 0;
  private steps: [number, () => void][] = [];
  start(steps: [number, () => void][]): void {
    this.steps = steps;
    this.i = 0;
    this.t = 0;
  }
  stop(): void {
    this.t = -1;
    this.steps = [];
  }
  get on(): boolean {
    return this.t >= 0;
  }
  update(dt: number): void {
    if (this.t < 0) return;
    this.t += dt;
    while (this.t >= 0 && this.i < this.steps.length && this.t >= this.steps[this.i]![0]) this.steps[this.i++]![1]();
    if (this.i >= this.steps.length) this.t = -1;
  }
}

/** 검증용 시간 배속과 상태 읽기(개발 중만 window.__ai 로 열린다) */
export const DEV: { fast: number; report: Record<string, () => unknown> } = { fast: 1, report: {} };

/** 시범을 멈춘 까닭을 남긴다(그 조작이 낸 글이 있으면 그 앞에 붙인다) */
export function cutNote(r: Result | null, over = false): void {
  // over = 시범이 다 끝난 뒤에 누른 것(멈춘 것이 아니라 시범의 모습을 치운 것)
  const [short, full] = over ? [UI.demoClearShort, UI.demoClear] : [UI.demoCutShort, UI.demoCut];
  if (!r || r.text().startsWith(short)) return;
  r.set(r.kind() === 'bad' ? 'bad' : 'info', r.kind() && r.text() !== full ? `${short} ${r.text()}` : full);
}

export interface MountOpts {
  dist?: number;
  h?: number;
  notes: readonly string[];
  look?: number;
  bubbleY?: number;
  side?: number;
  lookX?: number;
  wide?: number;
  /** 쉬움/보통을 나누지 않는 전시대 */
  oneLevel?: boolean;
}

/** 체험 하나의 뼈대. 자식은 build(조작 칸)·reset(처음 상태)·demoSteps·tick 을 채운다 */
export abstract class Lab {
  easy = true;
  open = false;
  res: Result | null = null;
  /** 다 끝냈나(성공 글이 떠 있다) */
  protected done = false;
  private doneText = '';
  private demoed = false;
  private demoOver = false;
  /** 시범에 끼어든 조작이 마지막으로 들어온 때(ms) */
  private cutAt = -1e9;
  private cutOver = false;
  private lv: { how: HTMLElement; help: HTMLElement } | null = null;
  readonly script = new Script();
  constructor(readonly f: Frame, readonly st: StationText) {}
  /** 지금 보일 하는 법(마당이 여럿인 전시대는 고른 것에 따라 바뀐다) */
  protected abstract level(): LevelText;
  /** 조작 칸(단추는 여기서 한 번만 짓는다) */
  protected abstract build(p: ExpPanel, x: ExperienceCtx): void;
  /** 처음 상태로(열 때·쉬움/보통 바꿀 때·처음부터·닫을 때) */
  protected abstract reset(): void;
  protected abstract demoSteps(): [number, () => void][];
  /** 늘 부른다(창이 닫혀 있어도). dt 는 0.02 초를 넘지 않는다 */
  abstract tick(dt: number, t: number): void;
  /** 단추·손잡이·글을 지금 값으로 맞춘다 */
  protected abstract sync(): void;
  /** 아직 움직이는 것이 있나(시범이 끝났다고 말하기 전에 기다린다) */
  protected busy(): boolean {
    return false;
  }
  /** 창을 닫을 때 DOM 손잡이를 놓는다 */
  protected abstract closed(): void;
  /** 설명 글과 여섯 물음 사이에 더 붙일 것(표) */
  protected extra(_p: ExpPanel): void {}

  /** 시범을 보는 중이거나 시범이 만든 모습이 남아 있나 */
  protected get showing(): boolean {
    return this.demoed;
  }
  /**
   * 사람의 조작 하나. 시범 중이거나 시범이 끝난 모습이면 먼저 처음으로 되돌린 뒤 그 조작을 한다
   * (시범이 해 놓은 것에 한 번만 더 눌러 「마침」이 되지 않게). after = 다 끝낸 뒤에도 할 수 있는 조작
   */
  protected act(f: () => void, after = false): void {
    if (this.demoed) {
      const over = this.demoOver;
      this.restart();
      this.cutOver = over;
      f();
      cutNote(this.res, over);
      this.cutAt = performance.now();
      this.sync();
      return;
    }
    // 손잡이를 끄는 동안에는 조작이 잇따라 들어온다: 끌기가 이어지는 동안 까닭 글을 지우지 않는다
    if (performance.now() - this.cutAt < 1000) {
      f();
      if (!this.done) cutNote(this.res, this.cutOver);
      this.cutAt = performance.now();
      this.sync();
      return;
    }
    if (this.done && !after) {
      this.sync();
      this.res?.set('ok', `${this.doneText} ${UI.again}`);
      return;
    }
    f();
    this.sync();
  }
  /** 쉬움/보통 바꾸기: 처음으로 되돌린다. 시범을 보던 중이면 멈춘 까닭을 남긴다 */
  protected turn(f: () => void): void {
    const cut = this.demoed && !this.demoOver;
    f();
    this.restart();
    if (cut) this.res?.set('info', UI.demoCut);
  }
  /** 물음에 답하기처럼 지금 보이는 것에 대한 조작: 시범의 모습이면 처음으로만 되돌린다(되돌린 뒤의 답은 다른 물음의 답으로 읽힌다) */
  protected stay(f: () => void, after = false): void {
    if (this.demoed) this.act(() => undefined);
    else this.act(f, after);
  }
  protected finish(text: string): void {
    this.doneText = text;
    if (this.demoed) {
      this.res?.set('info', text);
      return;
    }
    this.done = true;
    if (this.lv) setText(this.lv.help, UI.again); // 다 했으면 할 일 글을 남기지 않는다
    this.res?.set('ok', text);
  }
  update(dt0: number, t: number): void {
    // 멀리 있는 진열은 멈춰 둔다(보는 사람이 다가오면 이어서 움직인다)
    if (!this.open && this.f.c.kit.camera.position.distanceTo(this.f.g.position) > 15) return;
    const dt = Math.min(dt0, 0.1) * DEV.fast;
    // 배속일 때도 한 걸음은 작게(움직임 계산이 튀지 않게)
    const n = Math.max(1, Math.ceil(dt / 0.02));
    for (let i = 0; i < n; i++) {
      const on = this.script.on || this.busy(); // 움직임이 막 끝난 걸음에도 단추를 맞춘다
      this.script.update(dt / n);
      this.tick(dt / n, t);
      if (on) this.sync();
      if (this.demoed && !this.demoOver && !this.script.on && !this.busy()) {
        this.demoOver = true;
        const last = this.res?.text() ?? '';
        this.res?.set('info', `${last} ${UI.demoEnd}`.trim());
        this.sync();
      }
    }
  }
  /** 처음 상태로(시범·끝냄 표시도 지운다) */
  protected restart(): void {
    this.script.stop();
    this.demoed = false;
    this.demoOver = false;
    this.done = false;
    this.doneText = '';
    this.cutAt = -1e9;
    this.res?.set('', '');
    this.reset();
    this.texts();
    this.sync();
  }
  /** 하는 법 글을 지금 마당·쉬움/보통에 맞춘다 */
  protected texts(): void {
    const q = this.lv;
    if (!q) return;
    const v = this.level();
    setText(q.how, v.how);
    setText(q.help, this.done ? UI.again : this.easy ? v.easy : v.normal);
  }
  /** 전시대를 단다. dist·h = 보는 거리·높이, look = 보는 곳 높이, side = 보는 자리를 옆으로, lookX = 보는 곳을 옆으로 */
  mount(o: MountOpts): void {
    const { f, st: t } = this;
    const s = f.slot;
    const fx = Math.sin(s.yaw);
    const fz = Math.cos(s.yaw);
    const lx = o.lookX ?? 0;
    const view: View = { pos: f.W(lx + (o.side ?? 0), o.h ?? 0.95, (o.dist ?? 2.6) * 1.1), target: f.W(lx, o.look ?? 0.5, 0) };
    const color = ZONE_COLOR[s.zone];
    const exp = new Exp({
      title: t.title,
      line: t.line,
      desc: t.desc,
      view,
      wide: o.wide,
      orbit: [0.9, 7],
      build: (x, p) => {
        this.open = true;
        this.easy = true;
        // 창에 같은 제목이 있으니, 받침 앞의 큰 제목은 체험하는 동안 숨긴다(화면 아래에서 반쯤 잘려 보이지 않게)
        this.titles(false);
        if (!o.oneLevel) p.choices([...UI.levels], (i) => this.turn(() => (this.easy = i === 0)));
        const how = p.text('');
        const help = el('p', 'mk-exp-note');
        how.replaceChildren(el('p'));
        p.body.append(help);
        this.lv = { how: how.firstElementChild as HTMLElement, help };
        this.build(p, x);
        this.res = resultLine(p.body);
        addRow(
          p.body,
          btn(UI.demo, 'demo', () => {
            this.restart();
            this.demoed = true;
            this.script.start(this.demoSteps());
          }),
          btn(UI.reset, 'reset', () => this.restart())
        );
        if (o.notes.length) {
          const n = el('p', 'mk-exp-note');
          for (const k of o.notes) n.append(noteEl(k), ' ');
          p.body.appendChild(n);
        }
        this.restart();
      },
      after: (_x, p) => {
        this.extra(p);
        infoInto(p, t, color);
      },
      exit: () => {
        this.open = false;
        this.titles(true);
        this.res = null;
        this.lv = null;
        this.closed();
        this.easy = true;
        this.restart();
      }
    });
    f.c.kit.station({ id: t.id, title: t.title, pos: [s.pos[0] + fx * (s.half[1] + 0.1), s.pos[1] + fz * (s.half[1] + 0.1)], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: o.bubbleY ?? 2.45, verb: t.verb, experience: exp });
    this.reset(); // 닫혀 있을 때의 진열 모습을 처음부터 맞춘다
    this.tick(0, 0); // 멀리 있어 아직 움직이지 않는 동안에도 제자리에 놓여 있게
    TITLES.add(t.title, f.W(0, -Math.min(0.22, f.top / 2), s.half[1] + 0.03), { yaw: s.yaw, color });
  }
  private titles(on: boolean): void {
    // 벽 패널과 구역 표지도 함께 숨긴다 — 체험 화면 뒤에서 글이 모형이나 창에 잘려 보이지 않게
    for (const n of ['ai:titles', 'ai:panels', 'ai:zoneSigns']) {
      const m = this.f.c.kit.root.getObjectByName(n);
      if (m) m.visible = on;
    }
  }
}

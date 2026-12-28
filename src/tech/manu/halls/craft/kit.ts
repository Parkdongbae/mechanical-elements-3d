// 전시대 도우미 — 받침 위 좌표계(frameOf), 움직이는 덩어리(solid), 이름표 모으기(LBL), 체험 창 뼈대(Lab: 쉬움/보통 · 결과 줄 · 시범 · 처음부터),
// 막대 계기(bar), 여럿 가운데 고르기(picks), 카드 나누기(Sorter), 물음(Asker), 할 일 목록(Todo), 시간표 시범(Script).
//
// 단추 약속: 단추는 build 때 한 번만 짓고, 그 뒤에는 글과 상태만 바꾼다(누르고 있는 단추가 사라져 클릭이 없어지지 않게).
// 조작 약속: 사람의 조작은 모두 Lab.act 로 감싼다 — 시범 중이거나 시범이 끝난 모습이면 처음 상태로 되돌린 뒤 그 조작을 하고, 다 끝낸 뒤면 끝낸 글과 함께 「처음부터」를 알려 준다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { noteEl } from '../../../shared/note';
import { type Ctx, type Result, TagBag, Exp, addStation, infoInto, plinthFor, slotView, el, btn, resultLine, levelRow, clamp01, tagSheet, ZONE_COLOR, ZONE_GLOW } from './common';
import { UI, type StationText } from './data';
import { join } from './mech';
import type { Slot } from './zone';

type Pt = [number, number, number];

/** 모형 이름표(작은 글자) — 전시대가 모으고 index.ts 가 한 판(그리기 호출 1)으로 */
export const LBL = new TagBag(0.05);
/** 전시대 제목 이름표 */
export const TITLES = new TagBag(0.095);

/** 움직이지 않는 색칠한 기하 모음(방 좌표) — index.ts 가 끝에 flushStill 로 한 덩어리(그리기 호출 1)로 만든다 */
const STILL: THREE.BufferGeometry[] = [];
/** 방 좌표로 바로 넣기(★ 마당처럼 받침 없는 것) */
export function addStill(geo: THREE.BufferGeometry): void {
  STILL.push(geo);
}
export function flushStill(c: Ctx): void {
  if (!STILL.length) return;
  const m = new THREE.Mesh(join(STILL.splice(0)), c.M.vc);
  m.name = 'craft:still';
  m.castShadow = m.receiveShadow = true;
  c.kit.root.add(m);
}

/** 받침 위 좌표계: 로컬 x = 보는 사람의 오른쪽, 로컬 z = 보는 사람 쪽(통로), y = 받침 윗면에서 위로 */
export interface Frame {
  c: Ctx;
  slot: Slot;
  g: THREE.Group;
  top: number;
  W(lx: number, y: number, lz: number): Pt;
  /** 움직이지 않는 메시를 정적 묶음에(로컬 자리) */
  S(geo: THREE.BufferGeometry, mat: THREE.Material, lx?: number, ly?: number, lz?: number): void;
  /** 움직이지 않는 색칠한 기하(paint 한 것)를 관 전체 한 덩어리에 — 관을 다 지은 뒤 한 번에 그린다 */
  still(geos: THREE.BufferGeometry[]): void;
  /** 움직이는 덩어리(꼭짓점 색 재질). shine = 쇠붙이·유약처럼 번들거리게 */
  solid(geo: THREE.BufferGeometry, x?: number, y?: number, z?: number, shine?: boolean): THREE.Mesh;
  /** 서 있는 부품의 이름표 */
  label(text: string, lx: number, y: number, lz: number): void;
  /** 움직이는 부품을 따라다니는 이름표(부모의 자식으로 붙는다) */
  tag(parent: THREE.Object3D, text: string, x: number, y: number, z: number, h?: number): THREE.Mesh;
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
  const W = (lx: number, y: number, lz: number): Pt => [x + lx * fz + lz * fx, top + y, z - lx * fx + lz * fz];
  return {
    c,
    slot: s,
    g,
    top,
    W,
    S(geo, mat, lx = 0, ly = 0, lz = 0) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(...W(lx, ly, lz));
      m.rotation.y = s.yaw;
      c.statics.add(m);
    },
    still(geos) {
      STILL.push(join(geos).rotateY(s.yaw).translate(x, top, z));
    },
    solid(geo, px = 0, py = 0, pz = 0, shine = false) {
      const m = new THREE.Mesh(geo, shine ? c.M.vcShine : c.M.vc);
      m.position.set(px, py, pz);
      g.add(m);
      return m;
    },
    label(text, lx, y, lz) {
      LBL.add(text, W(lx, y, lz), { yaw: s.yaw, color: ZONE_COLOR[s.zone] });
    },
    tag(parent, text, px, py, pz, h = 0.05) {
      const m = tagSheet([{ text, pos: [px, py, pz], color: ZONE_COLOR[s.zone] }], h);
      parent.add(m);
      return m;
    }
  };
}

const tmpV = new THREE.Vector3();
/** 이름표(부모 g 의 자식)를 움직이는 물체 obj 곁으로 옮긴다 — 이름표는 돌지 않고 자리만 따라간다 */
export function follow(tag: THREE.Object3D, g: THREE.Object3D, obj: THREE.Object3D, dx = 0, dy = 0, dz = 0): void {
  obj.updateWorldMatrix(true, false);
  obj.getWorldPosition(tmpV);
  g.worldToLocal(tmpV);
  tag.position.set(tmpV.x + dx, tmpV.y + dy, tmpV.z + dz);
}

/** 켜고 끄는 작은 불 하나(빛을 내지는 않고 색만 바뀐다) */
export class Lamp {
  readonly mesh: THREE.Mesh;
  private m: THREE.MeshBasicMaterial;
  private on = false;
  constructor(parent: THREE.Object3D, r: number, x: number, y: number, z: number, private color = 0x5ee08a, private dark = 0x3a4048) {
    this.m = new THREE.MeshBasicMaterial({ color: dark });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), this.m);
    this.mesh.position.set(x, y, z);
    parent.add(this.mesh);
  }
  set(on: boolean, color = this.color): void {
    if (on === this.on && color === this.color) return;
    this.on = on;
    this.color = color;
    this.m.color.setHex(on ? color : this.dark);
  }
}

export function addRow(parent: HTMLElement, ...items: HTMLElement[]): HTMLElement {
  const r = el('div', 'crf-row');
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

export interface Bar {
  set(k: number, text: string, color?: string): void;
  /** 표시 띠를 보이거나 숨긴다(보통에서는 띠 없이 맞춘다) */
  band(on: boolean): void;
  root: HTMLElement;
}
/** 막대 계기: set(0~1, 글, 색). band = 표시 띠(0~1 두 끝) */
export function bar(parent: HTMLElement, label: string, band?: [number, number], bandColor = ''): Bar {
  const d = el('div', 'crf-bar');
  const i = el('i');
  const b = el('b');
  d.append(i);
  const u = el('u');
  if (band) {
    Object.assign(u.style, { left: `${band[0] * 100}%`, width: `${(band[1] - band[0]) * 100}%` });
    if (bandColor) Object.assign(u.style, { background: bandColor, borderColor: bandColor });
    d.append(u);
  }
  d.append(b);
  parent.appendChild(d);
  return {
    root: d,
    band: (on) => show(u, on),
    set(k, text, color = 'rgba(224,138,60,.8)') {
      i.style.width = `${clamp01(k) * 100}%`;
      i.style.background = color;
      setText(b, text ? `${label} · ${text}` : label);
    }
  };
}

export interface Picks {
  set(i: number): void;
  buttons: HTMLButtonElement[];
  row: HTMLElement;
}
/** 여러 단추 가운데 하나 고르기. data-k = `${key}${번호}`. 고른 표시는 set 으로만 바꾼다 */
export function picks(parent: HTMLElement, key: string, items: readonly string[], active: number, onPick: (i: number) => void): Picks {
  const row = el('div', 'crf-pick');
  row.setAttribute('role', 'group');
  const buttons = items.map((t, i) => btn(t, `${key}${i}`, () => onPick(i), ''));
  row.append(...buttons);
  const set = (i: number): void =>
    buttons.forEach((b, k) => {
      b.classList.toggle('sel', k === i);
      b.setAttribute('aria-pressed', String(k === i));
    });
  set(active);
  parent.appendChild(row);
  return { set, buttons, row };
}

// ───────── 카드 나누기 · 물음 · 누르고 있는 단추 ─────────

export interface SortCard {
  name: string;
  /** 쉬움에서 보이는 하는 일 */
  hint: string;
  bin: number;
}
/** 카드를 하나 고르고 칸을 눌러 넣기. 단추는 한 번만 짓고 update 로 상태만 바꾼다. data-k = card번호 · bin번호 */
export class Sorter {
  readonly root = el('div');
  private cards: HTMLButtonElement[];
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
    const row = el('div', 'crf-pick');
    this.hints = [];
    this.cards = list.map((q, i) => {
      const b = btn('', `card${i}`, () => onPick(i), '');
      const h = el('small', '', q.hint);
      b.append(el('span', '', q.name), h);
      this.hints.push(h);
      row.appendChild(b);
      return b;
    });
    const box = el('div', `crf-bins${three ? ' three' : ''}`);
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
      b.style.flex = easy ? '1 1 45%' : '1 1 30%';
      b.disabled = put[i]! && lock;
      b.className = put[i] ? 'done' : i === sel ? 'sel' : '';
      show(this.hints[i]!, easy);
    });
    this.bins.forEach((b, k) => {
      b.classList.toggle('ready', sel >= 0);
      setText(this.got[k]!, this.list.filter((q, i) => put[i] && q.bin === k).map((q) => q.name).join(' · '));
    });
  }
}

/**
 * 차례 카드: 맞는 차례대로 하나씩 누른다. mix = 화면에 놓는 차례(카드 번호 = 맞는 차례). 단추는 한 번만 짓고 놓인 카드에는 번호를 붙인다(잠그지 않는다).
 * data-k = ord카드번호
 */
export class Order {
  readonly root = el('div');
  n = 0;
  private buttons: HTMLButtonElement[] = [];
  private spans: HTMLElement[] = [];
  private order: number[];
  constructor(parent: HTMLElement, private cards: readonly string[], mix: readonly number[], onPick: (i: number) => void) {
    const row = el('div', 'crf-pick');
    this.order = [...mix];
    for (const i of mix) {
      const b = btn('', `ord${i}`, () => onPick(i), '');
      b.style.flex = '1 1 45%';
      const s = el('span');
      b.appendChild(s);
      this.buttons.push(b);
      this.spans.push(s);
      row.appendChild(b);
    }
    this.root.appendChild(row);
    parent.appendChild(this.root);
    this.set(0);
  }
  /** 앞에서부터 n 장을 놓은 모습으로. bad = 방금 틀리게 누른 카드, hint = 다음 카드를 반짝이기 */
  set(n: number, bad = -1, hint = false): void {
    this.n = n;
    this.order.forEach((i, k) => {
      setText(this.spans[k]!, i < n ? `${i + 1}. ${this.cards[i]!}` : this.cards[i]!);
      this.buttons[k]!.className = i < n ? 'good' : i === bad ? 'bad' : hint && i === n ? 'crf-blink' : '';
    });
  }
}

export interface Ask {
  q: string;
  a: readonly string[];
  /** 맞는 답 번호(여럿일 수 있다) */
  ok: readonly number[];
  /** 답마다 알려 줄 말(맞는 답·틀린 답 모두) */
  why: readonly string[];
}
/** 앞의 답 n 개만 쓰고 rot 칸 돌려 놓는다(맞는 답이 늘 첫째에 있지 않게) */
export function turnAsk(q: Ask, n: number, rot: number): Ask {
  const ids = Array.from({ length: n }, (_, i) => (i + rot) % n);
  return { q: q.q, a: ids.map((i) => q.a[i]!), ok: ids.flatMap((i, k) => (q.ok.includes(i) ? [k] : [])), why: ids.map((i) => q.why[i]!) };
}
/** 물음 하나와 답 단추(가장 많은 답 수만큼 한 번만 짓는다). data-k = ans번호 */
export class Asker {
  readonly root = el('div');
  private head = el('p', 'crf-tip');
  private buttons: HTMLButtonElement[];
  private texts: HTMLElement[];
  constructor(parent: HTMLElement, max: number, onPick: (i: number) => void) {
    const row = el('div', 'crf-pick');
    this.texts = [];
    this.buttons = Array.from({ length: max }, (_, i) => {
      const b = btn('', `ans${i}`, () => onPick(i), '');
      b.style.flex = '1 1 45%';
      const s = el('span');
      b.appendChild(s);
      this.texts.push(s);
      row.appendChild(b);
      return b;
    });
    this.root.append(this.head, row);
    parent.appendChild(this.root);
    this.show(null);
  }
  /** good = 맞힌 답(초록 테), bad = 틀리게 고른 답 */
  show(q: Ask | null, good: readonly number[] = [], bad = -1): void {
    show(this.root, !!q);
    if (!q) return;
    setText(this.head, q.q);
    this.buttons.forEach((b, i) => {
      show(b, i < q.a.length);
      setText(this.texts[i]!, q.a[i] ?? '');
      b.className = good.includes(i) ? 'good' : i === bad ? 'bad' : '';
    });
  }
}

/** 할 일 목록(해낸 것에 표시) */
export class Todo {
  private items: HTMLElement[];
  constructor(parent: HTMLElement, texts: readonly string[]) {
    const ul = el('ul', 'crf-list');
    this.items = texts.map((t) => {
      const li = el('li', '', t);
      ul.appendChild(li);
      return li;
    });
    parent.appendChild(ul);
  }
  set(i: number, on: boolean): void {
    this.items[i]?.classList.toggle('on', on);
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

/** 검증용 시간 배속과 상태 읽기(개발 중만 window.__craft 로 열린다) */
export const DEV: { fast: number; report: Record<string, () => unknown> } = { fast: 1, report: {} };

/** 체험 하나의 뼈대. 자식은 build(조작 칸)·reset(처음 상태)·demoSteps·tick 을 채운다 */
export abstract class Lab {
  easy = true;
  open = false;
  res: Result | null = null;
  /** 다 끝냈나(성공 글이 떠 있다) */
  protected done = false;
  private doneText = '';
  private demoed = false;
  /** 시범이 다 끝난 뒤에 붙일 「끝났어요」 가 남아 있나 */
  private owed = false;
  readonly script = new Script();
  constructor(
    readonly f: Frame,
    readonly st: StationText,
    readonly lv: { how: string; easy: string; normal: string }
  ) {}
  /** 조작 칸(단추는 여기서 한 번만 짓는다) */
  protected abstract build(p: ExpPanel, x: ExperienceCtx): void;
  /** 처음 상태로(열 때·쉬움/보통 바꿀 때·처음부터·닫을 때) */
  protected abstract reset(): void;
  protected abstract demoSteps(): [number, () => void][];
  /** 늘 부른다(창이 닫혀 있어도). dt 는 0.02 초를 넘지 않는다 */
  abstract tick(dt: number, t: number): void;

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
      this.restart();
      this.res?.set('info', UI.demoCut);
      f();
      // 시범을 멈춘 까닭을 남긴다: 그 조작이 결과 글을 지웠으면 다시 쓰고, 제 글을 썼으면 그 앞에 붙인다
      const r = this.res;
      const k = r?.kind();
      if (k === '') r!.set('info', UI.demoCut);
      else if ((k === 'info' || k === 'bad') && r!.el.textContent !== UI.demoCut) r!.set(k, `${UI.demoCutShort} ${r!.el.textContent}`);
      return;
    }
    if (this.done && !after) {
      this.sync();
      this.res?.set('ok', `${this.doneText} ${UI.again}`);
      return;
    }
    f();
  }
  /** 받아들이지 않은 조작 뒤에 손잡이 자리를 지금 값으로 되돌린다 */
  protected sync(): void {}
  /** 물음에 답하기처럼 지금 보이는 것에 대한 조작: 시범의 모습이면 처음으로만 되돌린다(되돌린 뒤의 답은 다른 물음의 답으로 읽힌다) */
  protected stay(f: () => void, after = false): void {
    if (this.demoed) this.act(() => undefined);
    else this.act(f, after);
  }
  protected finish(text: string): void {
    if (this.demoed) {
      // 시범이 할 걸음이 남아 있으면 아직 「끝났어요」 라고 하지 않는다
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
    if (!this.open && this.f.c.kit.camera.position.distanceTo(this.f.g.position) > 15) return;
    const dt = Math.min(dt0, 0.1) * DEV.fast;
    // 배속일 때도 한 걸음은 작게(움직임 계산이 튀지 않게)
    const n = Math.max(1, Math.ceil(dt / 0.02));
    for (let i = 0; i < n; i++) {
      this.script.update(dt / n);
      // 끝낸 글이 먼저 나온 시범은 남은 걸음까지 마친 뒤에 「끝났어요」 를 붙인다
      if (this.owed && !this.script.on) {
        const e = this.res?.el.textContent ?? '';
        if (!e.endsWith(UI.demoEnd)) this.res?.set('info', `${e} ${UI.demoEnd}`.trim());
        this.owed = false;
      }
      this.tick(dt / n, t);
    }
  }
  private restart(): void {
    this.script.stop();
    this.demoed = false;
    this.owed = false;
    this.done = false;
    this.res?.set('', '');
    this.reset();
  }
  /** 전시대를 단다. side: 보는 자리를 오른쪽(+)으로 옮김 */
  mount(o: { dist?: number; h?: number; notes?: string[]; look?: number; bubbleY?: number; side?: number; lookX?: number; wide?: number } = {}): void {
    const { f, st: t } = this;
    const s = f.slot;
    const v = slotView(s, f.top, o.dist ?? 2.6, o.h ?? 0.95);
    v.target[1] = f.top + (o.look ?? 0.5);
    const lx = o.lookX ?? 0;
    v.target[0] += lx * Math.cos(s.yaw);
    v.pos[0] += ((o.side ?? 0) + lx) * Math.cos(s.yaw);
    v.pos[2] -= (o.side ?? 0) * Math.sin(s.yaw);
    const color = ZONE_COLOR[s.zone];
    const exp = new Exp({
      title: t.title,
      line: t.line,
      desc: t.desc,
      view: v,
      wide: o.wide,
      orbit: [0.9, 6],
      build: (x, p) => {
        this.open = true;
        this.easy = true;
        this.done = false;
        // 창에 같은 제목이 있으니, 받침 앞의 큰 제목은 체험하는 동안 숨긴다(화면 아래에서 반쯤 잘려 보이지 않게)
        this.titles(false);
        levelRow(p, this.lv.easy, this.lv.normal, (e) => {
          this.easy = e;
          this.restart();
        });
        p.text(this.lv.how);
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
        const n = el('p', 'mk-exp-note');
        for (const k of o.notes ?? ['exp', 'simple']) n.append(noteEl(k), ' ');
        p.body.appendChild(n);
        this.reset();
      },
      after: (_x, p) => {
        this.extra(p);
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
        this.closed();
        this.reset();
      }
    });
    const fx = Math.sin(s.yaw);
    const fz = Math.cos(s.yaw);
    addStation(f.c, { id: t.id, title: t.title, pos: [s.pos[0] + fx * 0.9, s.pos[1] + fz * 0.9], exp, reach: 2.6, bubbleY: o.bubbleY ?? 2.45, verb: t.verb });
    this.tick(0, 0); // 멀리 있어 아직 움직이지 않는 동안에도 제자리에 놓여 있게
    TITLES.add(t.title, [s.pos[0] + fx * (s.half[1] + 0.03), f.top - Math.min(0.22, f.top / 2), s.pos[1] + fz * (s.half[1] + 0.03)], { yaw: s.yaw, color });
  }
  private titles(on: boolean): void {
    const m = this.f.c.kit.root.getObjectByName('craft:titles');
    if (m) m.visible = on;
  }
  /** 설명 글과 여섯 물음 사이에 더 붙일 것(표) */
  protected extra(_p: ExpPanel): void {}
  /** 창을 닫을 때 DOM 손잡이를 놓는다 */
  protected closed(): void {}
}
